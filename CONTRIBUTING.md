# Contributing to gofunc

Thanks for helping. Small, focused pull requests are the easiest to review and merge.

## Good first contributions

- Add a lab: a small Go program that shows one concurrency idea, with a minimal, a realistic and a broken variant, a question and an answer. Labs live in `internal/labs/catalog.json`.
- Add a Go kata or challenge: an exercise in `web/src/challenges.json` with a clear goal and a test command.
- Improve docs: fix anything unclear in the README, `docs/RUNBOOK.md` or `docs/REFERENCE.md`.

Issues labelled [good first issue](https://github.com/atharvamhaske/gofunc/labels/good%20first%20issue) are scoped for newcomers.

## Setup

```sh
git clone https://github.com/atharvamhaske/gofunc.git
cd gofunc
bun install --frozen-lockfile
make dev
```

Go 1.26.5+ and Bun are required. `make dev` starts the runner and the browser lab at `localhost:7070`.

## Before you open a pull request

- `go test ./...` and `go vet ./...` pass.
- `bun run check:web` and `bun run build` pass for web changes.
- Commits follow Conventional Commits (`feat:`, `fix:`, `docs:`…) and are signed off (`git commit -s`) for the DCO check.
- Describe what changed and how you tested it.

## Reporting bugs

Open an issue with the command or page, what you expected, what happened, and your Go version and OS. A trace or capture file helps a lot.
