---
title: Getting Started with gofunc: Your First Go Execution Trace
description: Your Go program printed a few numbers. Underneath, fourteen goroutines ran, waited and woke. This guide shows you how to see all of it, from your first trace to your own services.
image: /blog/getting-started/timeline.webp
imageAlt: The gofunc goroutine timeline for the Worker Pool lab, with wait reasons on every interval
tags: Getting started, Go execution trace, Go concurrency, pprof, Tutorial
date: 2026-12-13
published: true
---

Your Go program printed a few numbers and exited. Underneath, fourteen goroutines started, blocked on channels, slept, got woken up and raced each other to the finish. None of that shows up in your terminal.

That gap is where most concurrency bugs live: the goroutine that waits a little too long, the worker that never gets scheduled, the leak that only appears under load. gofunc is a free, open source lab that closes it. You capture a run, then follow every goroutine, processor and allocation in your browser or your terminal.

This guide takes you from zero to reading your first execution trace in about ten minutes, then shows you how to point gofunc at your own code.

![The gofunc landing page](/blog/getting-started/landing.webp)

## What you need

- A Mac or a Linux machine
- Go installed, to compile the programs you trace

## 1. Install the CLI

Pick whichever fits your setup:

```sh
brew install atharvamhaske/tap/gofunc
```

```sh
go install github.com/atharvamhaske/gofunc/cmd/gofunc@latest
```

```sh
curl -fsSL https://raw.githubusercontent.com/atharvamhaske/gofunc/main/install.sh | sh
```

The install script needs no sudo. It checks the download against the release's `SHA256SUMS` before installing into `~/.local`. Run `gofunc version` to confirm.

## 2. Capture your first trace

Every lab in gofunc is a small, real Go program. Worker Pool sends eight jobs through three workers, which is small enough to read on one screen and shows the patterns you meet in real services. Capture it:

```sh
gofunc lab worker-pool -mode trace > worker-pool.gofunc.json
```

You can read it straight away in the terminal:

```sh
gofunc tui worker-pool.gofunc.json
```

![The gofunc terminal UI listing goroutines and the stack behind a wait](/blog/getting-started/tui.webp)

Use ↑ and ↓ to move between goroutines and ← and → to step through each one's intervals. For every wait you get the state, how long it lasted and the exact stack frames where it happened.

## 3. Read the goroutine timeline

The browser lab shows the same capture with more room. Open [gofunc.xyz/lab](https://gofunc.xyz/lab), choose **Import a capture** and select the JSON file. It is parsed in your browser by a WebAssembly build of the Go trace parser, so the file never leaves your machine.

![The goroutine timeline with channel receive, sleep and select waits, and one wait selected](/blog/getting-started/timeline.webp)

Each row is a goroutine and each colored interval is a state: running, runnable, in a syscall, or waiting. Waits are colored by their reason, such as a channel receive, a sleep or a select. Click one and the inspector tells you which goroutine waited, for how long, and where in your code. That is the question gofunc is built to answer: not just that a goroutine waited, but on what.

## 4. Watch the scheduler place goroutines

Switch to **G-M-P** to see the run from the scheduler's side. Each row is a processor, and the bars show which goroutine ran on it and when.

![The G-M-P view with goroutines on processor rows](/blog/getting-started/scheduler.webp)

With `GOMAXPROCS` set to 2 you can watch three workers share two processors. Change **P** in the toolbar and run again to see how the same program behaves on one processor or four.

## 5. Follow the heap and the garbage collector

**Memory & GC** charts heap in use against the garbage collector's target over the length of the run. Select a sample to read its value and time.

![The Memory and GC view with heap in use and the GC target](/blog/getting-started/memory.webp)

## 6. Find hot code with pprof flame graphs

Run the same lab in profile mode to capture CPU and memory profiles:

```sh
gofunc lab worker-pool -mode profile > worker-pool-profile.gofunc.json
```

Import it and open **Profiles**. Width shows sample weight, not elapsed time. Click a frame to inspect it, double click to zoom in, and use the function list for flat and cumulative weight.

![A pprof allocation flame graph in the Profiles view](/blog/getting-started/profiles.webp)

## 7. Compare two runs

Changed a buffer size or the number of workers? **Compare** puts two runs side by side: wall time, trace duration, goroutines, total waiting, allocations and GC cycles, with one click to rerun at a different `GOMAXPROCS`.

![The Compare view with two Worker Pool runs side by side](/blog/getting-started/compare.webp)

## 8. Learn by predicting

Each of the 46 labs comes with a question, a short explanation and three variants: minimal, realistic and broken. Predict what will happen, run it, then check your answer against the trace.

![The Worker Pool lab with its Learn panel](/blog/getting-started/learn.webp)

## 9. Run your own code from the browser

To compile and run code from the website, pair it with a runner on your machine:

```sh
gofunc serve -allow-origin https://gofunc.xyz
```

![The gofunc serve runner card with a masked session token](/blog/getting-started/runner-card.webp)

The runner listens only on `127.0.0.1`. Press `c` to copy the session token, then open **Runner settings → My computer** in the lab and paste it.

![The Connect a runner dialog on gofunc.xyz](/blog/getting-started/runner-settings.webp)

From then on the browser talks straight to `127.0.0.1` with that token. Nothing passes through gofunc's servers, and stopping the runner revokes the token. Pair only a site you trust, because it can run code with your user permissions.

## 10. Point it at your real services

- **Trace your own project:** `gofunc trace -dir /path/to/repo -- go test .`
- **Capture a service that is already running:** if it imports `net/http/pprof`, `gofunc attach localhost:6060` records a 5 second execution trace, a CPU profile and goroutine and heap snapshots, without a restart.
- **Diff two captures:** `gofunc diff before.json after.json`
- **Give your AI assistant the same view:** `gofunc mcp` starts an MCP server for Claude Code, Cursor and other assistants. See the [MCP guide](/mcp).

## Conclusion

Concurrency stops being guesswork once you can see it. In a few minutes you went from a program that printed a few numbers to a full picture of what ran underneath: which goroutines waited and why, how the scheduler placed them, where memory went, and how two runs differ.

The best next step is to break something on purpose. Open [Goroutine Leak](/labs/goroutine-leak) or [Deadlock](/labs/deadlock), predict what the trace will show, and run it. Then capture one of your own services with `gofunc attach` and see what it has been doing all along.

gofunc is free, MIT licensed and [open source on GitHub](https://github.com/atharvamhaske/gofunc). If it helped you, a star helps other Go developers find it, and issues and pull requests are always welcome.

**[Open the lab →](/lab)**
