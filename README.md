<a href="https://buildersof.tech"><img src=".github/assets/board.webp" alt="The Builders of TIU board: a pixel river with the top three on a podium, above the ranked list" width="100%"></a>
<sub>The board, shown with made-up students.</sub>

# Builders of TIU

A leaderboard of [Techno India University](https://buildersof.tech/coding-at-tiu/) students, ranked by what they ship on GitHub and solve on LeetCode. Every rule behind a rank is published.

**[Open the site](https://buildersof.tech)** · **[How ranking works](https://buildersof.tech/method/)** · **[Contribute](CONTRIBUTING.md)**

## What's different here

- **It counts work, not activity.** Code merged into someone else's project, projects you keep going back to, and things that are live. A thousand empty commits score less than one project other people use.
- **Every rank explains itself.** Each profile shows the parts of its score, and [docs/SCORING.md](docs/SCORING.md) is the page the site shows, so the rules and the site can't disagree.
- **It's hard to game.** Bot commits, course templates, commit dumps and stars from throwaway accounts don't count.
- **It's for one college.** You're compared with people you can sit next to and ask.

<img src=".github/assets/profile.webp" alt="A profile: level, builder quotient, rank and what the person has built" width="100%">

## Your pull request counts

If you're on the board, a code change merged here is an outside contribution, and those raise your score like any merged pull request to a project that isn't yours. Typo fixes and README edits are welcome too, but [the rules](docs/SCORING.md#filters-what-doesnt-count) don't give points for them, here or anywhere else.

New to open source? Start with a [first issue](https://github.com/apneduniya/builders-of-tiu/contribute) and read [CONTRIBUTING.md](CONTRIBUTING.md).

## Run it on your laptop

You need [Bun](https://bun.sh) and Node.js 24. No keys, accounts or real data: it starts with 120 made-up students.

```sh
git clone https://github.com/apneduniya/builders-of-tiu.git
cd builders-of-tiu
(cd pipeline && bun install)
cd web && bun install
bun run dev:sample
```

Then open http://localhost:3000.

## How it works

```
GitHub + LeetCode  →  pipeline/  →  one snapshot  →  web/  →  buildersof.tech
   public data        finds, links     (JSON)       static      four times a day
                       and scores                     site
```

| Folder | What's in it |
|---|---|
| [`pipeline/`](pipeline) | Finds students, reads their public work, scores it. TypeScript on Bun |
| [`web/`](web) | The site: Next.js static export, React, Tailwind |
| [`web/functions/`](web/functions) | The small API behind claiming a profile, on Cloudflare Pages and D1 |
| [`design/`](design) | The scripts that draw the pixel art |
| [`docs/`](docs) | [Scoring](docs/SCORING.md), [decisions and why](docs/adr), [threat model](docs/THREAT-MODEL.md), [running the live site](docs/OPERATIONS.md) |

The look and its rules are in [DESIGN.md](DESIGN.md).

## Bring it to your college

The code is MIT, so you can run a board for your own college. The name, the search terms and the matching rules are written for TIU today, so expect to change them in `pipeline/` and `web/`. If you try it, [open an issue](https://github.com/apneduniya/builders-of-tiu/issues/new/choose) and say where you got stuck.

## Licence

[MIT](LICENSE) © [Adarsh Gupta](https://thatsmeadarsh.com). Parts from other projects keep their own licences: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). This is a student's project, not run by the university.
