---
title: Circuit Breakers in Go: Stop Calling the Service That Is Already Down
description: When a dependency fails, every retry you send makes the outage worse. Here is a circuit breaker in about 40 lines of Go, the one-line bug that turns it back into a retry loop, and the race hiding in its half-open state.
image: /blog/circuit-breaker/cover.webp
imageAlt: Ink drawing of a pipe with a tripped breaker valve and a lit blue warning lamp, blue water held back on one side and a single blue drop passing through a thin probe line toward a cracked pump
tags: Go concurrency, Circuit breaker, Resilience, sync.Mutex, Tutorial
date: 2026-12-17
published: true
---

Your payment provider starts timing out at 2:14 am. Your service does the reasonable thing and calls it again. So does every other request, on every pod, each one holding a goroutine, a connection and a 5 second timeout. The provider was struggling with normal traffic. Now it is getting all of it twice, and your own service is running out of goroutines waiting on it.

Nothing in your code is wrong, exactly. It just never decided to stop asking. A circuit breaker is that decision, written down: after enough failures, fail fast without calling, wait, then let one request through to check whether the dependency is back.

## Three states

```text
closed → open → half-open → closed
```

- **Closed:** calls go through. Failures are counted.
- **Open:** calls are rejected immediately with `circuit open`. The dependency gets a rest.
- **Half-open:** the cooldown has passed. Exactly one call, the probe, is allowed through. If it succeeds the breaker closes. If it fails it opens again.

The words "exactly one" are where most hand-written breakers go wrong.

## The code

This is the Minimal variant of the [Circuit Breaker lab](/labs/circuit-breaker):

```go
type breaker struct {
	mu         sync.Mutex
	failures   int
	until      time.Time
	probe      bool
	generation int
}

func (b *breaker) call(now time.Time, operation func() error) error {
	b.mu.Lock()
	if !b.until.IsZero() {
		if now.Before(b.until) || b.probe {
			b.mu.Unlock()
			return fmt.Errorf("circuit open")
		}
		b.probe = true
		fmt.Println("half-open probe")
	}
	generation := b.generation
	b.mu.Unlock()
	err := operation()
	b.mu.Lock()
	defer b.mu.Unlock()
	if generation != b.generation {
		return err
	}
	if err == nil {
		b.failures = 0
		b.until = time.Time{}
		b.probe = false
		fmt.Println("closed")
		return nil
	}
	b.failures++
	if b.probe || b.failures >= 2 {
		b.until = now.Add(time.Duration(delayMS+1) * time.Millisecond)
		b.probe = false
		b.generation++
		fmt.Println("opened")
	}
	return err
}
```

Four details carry the whole design:

1. `until` is the end of the cooldown. While it is set and `now` is before it, the breaker is open and returns before touching the dependency.
2. `probe` marks that a half-open call is already in flight. Any other caller that arrives during it is rejected too.
3. The lock is released around `operation()`. Holding a mutex across a network call would make every caller wait on the slowest one, which is the problem you were trying to fix.
4. `generation` changes every time the breaker opens. A call that started under an older generation still returns its error to its caller, but it is not allowed to change the breaker's state.

`main` calls a failing dependency three times, then once more after the cooldown with a dependency that has recovered:

```text
downstream called
result dependency unavailable
downstream called
opened
result dependency unavailable
result circuit open
half-open probe
closed
recovery <nil>
```

Two real calls, then the breaker opens, and the third call never reaches the dependency. After the cooldown one probe goes through, succeeds, and the breaker closes.

## The one-line bug

The Broken variant changes a single line. The rejection check becomes:

```go
if false {
	b.mu.Unlock()
	return fmt.Errorf("circuit open")
}
```

It still compiles, still prints `opened`, still looks like a circuit breaker in review. Run it:

```text
downstream called
result dependency unavailable
downstream called
opened
result dependency unavailable
half-open probe
downstream called
opened
result dependency unavailable
half-open probe
closed
recovery <nil>
```

Count the `downstream called` lines. Three, not two. The third call went straight to the dependency that the breaker had just declared broken, while the logs said `opened`. In production this is the breaker with the right metrics, the right dashboards and no effect at all. The real version of this bug is rarely `if false`. It is a cooldown compared in the wrong direction, a state read without the lock, or an open breaker that still lets retries through.

## The race in half-open

The cooldown ends. Fifty requests are waiting. Which of them is the probe?

Without the `probe` flag, all of them. Every caller sees that `until` has passed, every caller decides it is the one to check, and the dependency that just came back gets fifty requests at once. That is often enough to knock it over again.

The Production variant proves the flag works. It starts the recovery probe in a goroutine and holds it inside the dependency call, then makes a second call at the same moment, with a dependency that panics if it is ever reached:

```go
<-entered
fmt.Println("parallel probe", b.call(now.Add(time.Duration(delayMS+2)*time.Millisecond), func() error { panic("second probe admitted") }))
close(release)
```

```text
half-open probe
parallel probe circuit open
closed
recovery <nil>
```

The second caller is rejected while the first probe is in flight. The panic never fires.

`generation` covers the other half of the race. A slow call that started while the breaker was closed can finish after it has opened. Without the check, its late failure or success would rewrite the state that newer calls set. With it, an old result only reaches its own caller.

## Before you copy this into production

The lab says what it is and is not:

- It counts consecutive failures. Busy services usually want a failure rate over a rolling window instead, so a few errors among thousands of successes do not trip it.
- It lives in one process. Ten pods means ten breakers, each learning about the outage on its own.
- The clock is passed in, which keeps the example deterministic and makes the real thing easy to test.
- It does not set timeouts. Every dependency call still needs its own `context` deadline, or one hung call holds the probe forever.

Libraries like [sony/gobreaker](https://github.com/sony/gobreaker) handle the rolling windows and callbacks. Knowing the three states, the probe and the generation check is what lets you tell whether one is configured correctly.

## Try it in the lab

You can run all of this in your browser without installing anything.

1. Open the [Circuit Breaker lab](/labs/circuit-breaker).
2. Pick **Broken**, guess how many times `downstream called` will print, then press Run. Compare the console with the output above.
3. Switch to **Minimal** and run it again. Find the `return fmt.Errorf("circuit open")` line that the Broken variant skips.
4. Switch to **Production** and look for `parallel probe circuit open`. On the Timeline, select `main`: it waits on `chan receive` until the probe is inside the dependency, then on `sync` in `wg.Wait` until the probe returns.
5. Edit the code: change `b.failures >= 2` to `>= 3`, or make the recovery call return an error, and predict the new output before you run it.

Prefer the terminal? Capture any variant as a trace file and import it in the lab:

```bash
gofunc lab circuit-breaker -variant broken > broken.gofunc.json
gofunc lab circuit-breaker -variant production > probe.gofunc.json
```

When the breaker makes sense, try the [Retry with Backoff lab](/labs/retry-backoff) and the [Bulkhead lab](/labs/bulkhead), the two patterns it is usually deployed with.

gofunc is free and MIT licensed, and the [source is on GitHub](https://github.com/atharvamhaske/gofunc). Stars help other Go developers find it, and issues and pull requests are always welcome.

[Open the lab →](/labs/circuit-breaker)
