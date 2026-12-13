---
title: Goroutine Leaks: The Go Bug That Never Crashes
description: A goroutine stuck on a channel send never panics, never logs and never fails a health check. Here is what one looks like in a real execution trace, why waiting alone does not prove a leak, and the fix that ends it.
image: /blog/goroutine-leaks/cover.webp
imageAlt: Ink drawing of a pipeline with cracked couplings, blue water spraying and dripping into a puddle below
tags: Go concurrency, Goroutine leaks, Go execution trace, context, Tutorial
date: 2026-12-13
published: true
featured: true
---

Nothing crashed. The program printed `0`, slept for 50 milliseconds, printed one more line and exited with status 0. For that whole run a second goroutine sat blocked on a channel send that could never complete. In a program that exits, the process takes it down with everything else. In a server that runs for weeks, it stays, holding its stack and everything it references. If that code runs once per request, every request leaves another one beside it.

That is a goroutine leak. It is the most common concurrency bug in Go services, and the hardest to notice, because nothing about it is loud. This guide shows one in a real execution trace, explains how to tell a leak from a goroutine that is just waiting, and walks through the fix.

## The leak

This is the Broken variant of the [Goroutine Leak lab](/labs/goroutine-leak), unchanged:

```go
func run(ctx context.Context) {
	ch := make(chan int)
	go func() {
		for i := 0; i < jobs; i++ {
			ch <- i
		}
	}()
	fmt.Println(<-ch)
	time.Sleep(50 * time.Millisecond)
	fmt.Println("producer remains blocked until process exit")
}
```

`ch` is unbuffered, so every send waits until someone receives. The producer wants to send 8 values. `run` receives exactly one, prints it and moves on. The producer's second send now waits for a receiver that will never come.

Nothing reports it:

- There is no panic. Blocking on a channel is a normal state, not an error.
- The runtime's `all goroutines are asleep - deadlock!` check only fires when no goroutine can make progress. Here `main` is still sleeping and then exits, so the program looks healthy.
- The output is two lines and a clean exit code.

## See it in the trace

Capture the Broken variant with the CLI:

```bash
gofunc lab goroutine-leak -variant broken -mode trace > leak.gofunc.json
```

Import the file in the lab, or open the [lab](/labs/goroutine-leak), pick Broken and run it. Then select the producer's row on the Timeline:

![The gofunc timeline for the broken Goroutine Leak lab, with G38 waiting on chan send for 51.53 ms until the end of the capture and line 23 highlighted](/blog/goroutine-leaks/broken-trace.webp)

Three things in that screenshot carry the whole diagnosis:

1. G38 `run.func1` is the producer. Its row is one solid interval labelled `chan send`.
2. The selected interval reads `G38 · Waiting · 51.53 ms`, from 86.3 µs to 51.62 ms, and it ends at the capture boundary. The goroutine never ran again.
3. The editor highlights line 23, `ch <- i`, because that is the frame the runtime recorded when G38 blocked.

The run summary agrees: the capture ends with 2 goroutines alive, `main` and the producer.

## Waiting is not the same as leaking

The lab asks one question before it shows you anything: does a waiting goroutine prove a leak? No. A goroutine waiting when a capture ends might be released a millisecond later. A worker parked on an empty job queue is waiting by design.

A leak is a lifetime question, and the trace answers only half of it. The other half is in the code. G38 is leaked because nothing that runs later can release it:

- nobody else receives from `ch`
- nobody closes it, and closing would make the next send panic anyway
- the producer never watches a context or any other signal to stop

When you look at a real service, compare captures taken a few minutes apart. A goroutine that waited once is noise. A count of goroutines blocked on the same stack that keeps climbing is a leak.

## The fix

Every goroutine you start needs a way to stop that does not depend on someone else finishing their side of the conversation. This is the Minimal variant of the same lab:

```go
func run(ctx context.Context) {
	ctx, cancel := context.WithCancel(ctx)
	ch := make(chan int)
	done := make(chan struct{})
	go func() {
		defer close(done)
		defer close(ch)
		for i := 0; i < jobs; i++ {
			select {
			case ch <- i:
			case <-ctx.Done():
				return
			}
		}
	}()
	fmt.Println(<-ch)
	cancel()
	<-done
}
```

![Ink drawing of the same pipeline with the cracks mended and the blue valve wheel turned shut](/blog/goroutine-leaks/fixed.webp)

Three changes, each with one job:

1. `context.WithCancel` gives `run` a switch it owns.
2. The send moves into a `select` with `<-ctx.Done()`, so the producer can give up instead of waiting forever.
3. `done` lets `run` wait until the producer has actually returned before `run` returns itself. Without it you would only hope it had stopped.

## Prove it

Capture the fixed version the same way:

```bash
gofunc lab goroutine-leak -variant minimal -mode trace > fixed.gofunc.json
```

![The gofunc timeline for the fixed Goroutine Leak lab, with G7 waiting briefly in select and then exiting](/blog/goroutine-leaks/fixed-trace.webp)

The producer, G7 this time, still blocks on a send, but now inside `select`. When `run` calls `cancel()` on line 34, the trace records G7 moving from Waiting to Runnable with `context.(*cancelCtx).cancel` on the stack. It runs, takes the `ctx.Done()` case and ends. The capture finishes with 1 goroutine alive instead of 2.

Import both files and open Compare to see the two runs side by side:

![gofunc Compare view: trace duration 51.62 ms before and 278.0 µs after, waiting sum 257.02 ms before and 516.3 µs after](/blog/goroutine-leaks/compare.webp)

Read these numbers honestly. Most of the drop in trace duration comes from the broken version's 50 ms sleep, which the fixed version does not have. The evidence that matters is smaller: the producer's last state went from `chan send` until the end of the capture to a clean exit, and the goroutine count at the end went from 2 to 1.

## Find leaks in your own code

- In a running service that imports `net/http/pprof`, run `gofunc attach localhost:6060`. It records an execution trace and goroutine snapshots without a restart. Take two captures a few minutes apart and look for waits on the same stack that grow.
- In tests, Uber's [goleak](https://github.com/uber-go/goleak) can fail a test that leaves goroutines running after it finishes.
- In review, ask one question about every `go` statement: what makes this goroutine return? If the answer is "the other side will receive", add a context.

## Conclusion

Leaks are quiet by nature. The program keeps answering, memory creeps up, and by the time anyone looks there are thousands of goroutines all parked on the same line. A trace turns that into one row you can point at: who is waiting, on what, since when, and the exact line that put it there.

Open the [Goroutine Leak lab](/labs/goroutine-leak), switch to Broken, predict what the timeline will show, then run it. When it makes sense, try the [Deadlock lab](/labs/deadlock), where a send has no possible receiver at all and the program cannot make any progress.

gofunc is free and MIT licensed, and the [source is on GitHub](https://github.com/atharvamhaske/gofunc). Stars help other Go developers find it, and issues and pull requests are always welcome.

[Open the lab →](/labs/goroutine-leak)
