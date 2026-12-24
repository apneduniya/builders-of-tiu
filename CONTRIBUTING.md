# Contributing

Thanks for looking. You don't need to be on the board, at TIU, or experienced to help.

## Set it up

You need [Bun](https://bun.sh) and Node.js 24. On Windows, use [WSL](https://learn.microsoft.com/windows/wsl/install).

1. Fork the repo on GitHub, then clone your fork.
2. Install and start it:
   ```sh
   (cd pipeline && bun install)
   cd web && bun install
   bun run dev:sample
   ```
3. Open http://localhost:3000. The students are made up (`pipeline/src/fixture.ts`), so nothing you do touches real people or needs a key.

Connecting GitHub doesn't work locally, because that needs the live site's secrets. Everything else does.

## Find something to do

- [First issues](https://github.com/apneduniya/builders-of-tiu/contribute) are small and say where to look.
- Something broken or missing? [Open an issue](https://github.com/apneduniya/builders-of-tiu/issues/new/choose).
- For anything bigger than an afternoon, open an issue before you write it, so you don't build something that can't be merged.

| You want to change | Look in |
|---|---|
| How something looks | `web/src/features/`, `web/src/components/`, and read [DESIGN.md](DESIGN.md) first |
| How work is scored | `pipeline/src/score.ts` and [docs/SCORING.md](docs/SCORING.md) |
| What is collected | `pipeline/src/sources/`, `pipeline/src/fetch.ts` |
| Why it is the way it is | [docs/adr/](docs/adr) |

**Scoring changes start with an issue**, because they move real people's ranks. Say what is unfair today, with an example, and what your change does to it. The code and `docs/SCORING.md` change together.

## Before you open a pull request

```sh
cd web && bun run check:fast      # types, lint, unit tests: about a minute
cd pipeline && bun test           # if you touched the pipeline
```

GitHub runs the full browser tests for you. [TESTING.md](TESTING.md) says what to run when.

- One change per pull request, with a line on what was wrong before.
- If it changes how something looks, add a screenshot at desktop and phone width.
- Using AI tools is fine. You're still the author: read it, run it, and be able to explain it.

## Does it count on the board?

Yes. A code change that Adarsh merges is an outside contribution, scored by the same [published rules](docs/SCORING.md) as any other project. Changes under 5 lines, typo fixes and README edits don't earn points, but they're still welcome.

## Please don't

- Put anyone's personal details in an issue, a pull request or a test. Use made-up names.
- Commit anything from `data/`.
- Report a security problem in public: see [SECURITY.md](SECURITY.md).

Be kind to each other. The [code of conduct](CODE_OF_CONDUCT.md) is short.
