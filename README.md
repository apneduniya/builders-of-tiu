<h1 align="center">Builders of TIU 🧱</h1>

<p align="center">The leaderboard for <b>Techno India University</b> students, ranked by <b>what they ship on GitHub</b> and <b>solve on LeetCode</b>. With a river, a podium and a very lazy cat 🐈</p>

<div align="center">

[![Live at buildersof.tech](https://img.shields.io/badge/Live-buildersof.tech-2F5BEA?style=for-the-badge)](https://buildersof.tech)
[![Pull requests welcome](https://img.shields.io/badge/PRs-welcome-1a7f37?style=for-the-badge&logo=github&logoColor=white)](CONTRIBUTING.md)
[![Next.js](https://img.shields.io/badge/Next.js-ISR-111114?style=for-the-badge&logo=nextdotjs&logoColor=white)](web)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](pipeline)
[![MIT licence](https://img.shields.io/badge/Licence-MIT-E8590C?style=for-the-badge)](LICENSE)

</div>

<p align="center">
  <a href="https://buildersof.tech"><img src=".github/assets/site.webp" alt="The live site: boats on a pixel river, the top three on brick podiums, then the board with a sleeping cat that wakes up when poked" width="1000"></a>
</p>

<p align="center"><i>The real site, not a mockup. Yes, you can poke the cat.</i></p>

## 🎥 DEMO

**👉 [buildersof.tech](https://buildersof.tech)**

| The GitHub board | A profile |
|---|---|
| [![The GitHub board, ranked by BQ](.github/assets/board.webp)](https://buildersof.tech) | [![A profile with level, BQ, rank and projects](.github/assets/profile.webp)](https://buildersof.tech/u/apneduniya/) |
| **The LeetCode board**: kept separate, because solving and shipping are different skills | **What TIU is building**: merged PRs, launches and level ups |
| [![The LeetCode board](.github/assets/leetcode.webp)](https://buildersof.tech/leetcode/) | [![The activity feed](.github/assets/activity.webp)](https://buildersof.tech/activity/) |
| **Every rule, published**: no secret formula | **Keep the streak**: a tiny runner game at the end of the board |
| [![How ranking works](.github/assets/method.webp)](https://buildersof.tech/method/) | [![The cat runner game](.github/assets/game.webp)](https://buildersof.tech) |

## 📙 Features

- 🏆 **Two boards**: GitHub for what you ship, LeetCode for what you solve. No confusing combined rank.
- 🔍 **Every rank explains itself**: open any profile, press *All stats*, and see exactly where the points came from.
- 🛡️ **Hard to game**: bot commits, course templates, one-day commit dumps and stars from throwaway accounts don't count.
- 📣 **Activity feed**: who got a PR merged, launched something or levelled up.
- ✅ **Claim your profile**: sign in with GitHub and get the blue tick. It never changes your score.
- 📌 **README badge**: put your level on your own GitHub. It updates itself.<br><a href="https://buildersof.tech/u/apneduniya/"><img src="https://buildersof.tech/u/apneduniya/badge.png" alt="Adarsh Gupta on Builders of TIU" width="260"></a>
- 📅 **[Hackathons in Kolkata](https://buildersof.tech/hackathons/)**: dates, venues, team sizes and deadlines in one place.
- 🐈 **A cat**: it sleeps on the board. Stroke it and it purrs.

## 🎖️ Five levels

Your work becomes a **BQ** (builder quotient) out of 10, and it reads like a 10-point grade: about 6 is real, steady work, and 9 is rare.

| <picture><source media="(prefers-color-scheme: dark)" srcset="design/emblems/svg/top-dark.svg"><img src="design/emblems/svg/top.svg" width="48" height="48" alt="Top"></picture> | <picture><source media="(prefers-color-scheme: dark)" srcset="design/emblems/svg/strong-dark.svg"><img src="design/emblems/svg/strong.svg" width="48" height="48" alt="Strong"></picture> | <picture><source media="(prefers-color-scheme: dark)" srcset="design/emblems/svg/builder-dark.svg"><img src="design/emblems/svg/builder.svg" width="48" height="48" alt="Builder"></picture> | <picture><source media="(prefers-color-scheme: dark)" srcset="design/emblems/svg/starting-dark.svg"><img src="design/emblems/svg/starting.svg" width="48" height="48" alt="Getting started"></picture> | <picture><source media="(prefers-color-scheme: dark)" srcset="design/emblems/svg/newcomer-dark.svg"><img src="design/emblems/svg/newcomer.svg" width="48" height="48" alt="Newcomer"></picture> |
|:---:|:---:|:---:|:---:|:---:|
| **Top** | **Strong** | **Builder** | **Getting started** | **Newcomer** |
| BQ 9 and above | BQ 8 to 9 | BQ 6 to 8 | BQ 4 to 6 | BQ below 4 |

## 🧠 How it works

A thousand empty commits score less than one project other people use. Getting that right is most of the code here.

```mermaid
flowchart TB
    A[GitHub] --> C[Collect public work]
    B[LeetCode] --> C
    C --> D[Filter out bots, clones and dumps]
    D --> E[Score every part, each with a cap]
    E --> F[buildersof.tech, within minutes]
```

| What counts on GitHub | Points |
|---|---|
| 📁 Projects you keep working on | up to 28 |
| 🤝 Code merged into other people's projects | up to 24 |
| 📆 Weeks you really built something | up to 16 |
| ⭐ Stars and forks from real accounts | up to 16 |
| 🧰 Languages you use | up to 6 |
| 🚀 Projects that are live | up to 6 |
| 🎂 Time on GitHub | up to 4 |

The full rules are in [docs/SCORING.md](docs/SCORING.md). The site shows that same file, so the rules and the ranks can't disagree.

### By the numbers

On 24 December 2026:

| | |
|---|---|
| Students and graduates listed | **570+** |
| Building right now | **170** |
| Pull requests merged into other people's projects | **552** |
| Projects that passed the filters | **1,833** |
| New work shows up | **within minutes** |

## 🚀 Quick Start

**You need:** [Bun](https://bun.sh) and Node.js 24. No keys and no accounts. On Windows, use [WSL](https://learn.microsoft.com/windows/wsl/install).

1. Clone and install.

```bash
git clone https://github.com/apneduniya/builders-of-tiu.git
cd builders-of-tiu
(cd pipeline && bun install)
cd web && bun install
```

2. Start it.

```bash
bun run dev:sample
```

3. Open http://localhost:3000.

> 💡 On your laptop the board is filled with made-up students, so you can break anything without touching a real profile.

## 🗂 Project layout

| Path | What's inside |
|---|---|
| [`pipeline`](pipeline) | Finds students, reads their public work, filters and scores it (TypeScript on Bun) |
| [`web`](web) | The site: Next.js on a Cloudflare Worker, drawn when its data changes, React, Tailwind |
| [`web/functions`](web/functions) | The small API for claiming a profile (same Worker, with D1) |
| [`design`](design) | Scripts that draw the pixel emblems, icons and their animations |
| [`docs`](docs) | [Scoring](docs/SCORING.md), [decisions and why](docs/adr), [threat model](docs/THREAT-MODEL.md), [running the live site](docs/OPERATIONS.md) |
| [`docs/changelog`](docs/changelog) | What changed on the site, shown on [/changelog](https://buildersof.tech/changelog/) |

## 🛣 Roadmap

- 📅 Add a hackathon to your calendar in one tap ([#53](https://github.com/apneduniya/builders-of-tiu/issues/53))
- 🧩 More tools recognised on project cards ([#54](https://github.com/apneduniya/builders-of-tiu/issues/54))
- 📰 A weekly digest of what TIU built
- ⚔️ Codeforces and CodeChef
- 🏫 Other Kolkata colleges, then college vs college

## 🤗 Contributing

**Your PR counts on your own rank.** If you're on the board, code merged here is a contribution to someone else's project, scored by [the same rules](docs/SCORING.md) as any other. Typo and README fixes are welcome too, they just don't earn points.

1. Pick a [first issue](https://github.com/apneduniya/builders-of-tiu/contribute), or [open one](https://github.com/apneduniya/builders-of-tiu/issues/new/choose).
2. Fork the repository.
3. Create a new branch: `git checkout -b feature-name`.
4. Make your changes, and run `bun run check:fast` in `web`.
5. Push your branch: `git push origin feature-name`.
6. Create a pull request.

First time doing this? [CONTRIBUTING.md](CONTRIBUTING.md) walks you through it. And if you like the project, a ⭐ helps other students find it.

## 🙏 Acknowledgements

- [Pixelarticons](https://github.com/halfmage/pixelarticons) for the icons, and [Devicon](https://github.com/devicons/devicon) for the tool logos.
- [shadcn/ui](https://ui.shadcn.com) for components.
- [Platane/snk](https://github.com/Platane/snk) for the snake that eats your contributions.

Every borrowed part and its licence is in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## 🧾 License

[MIT](LICENSE). A student project, not run by the university.

<p align="center">Made with ❤️ by <a href="https://thatsmeadarsh.com">Adarsh Gupta</a></p>
