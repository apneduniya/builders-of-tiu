# Faster on phones

Search answers your first letter in about 60 ms on a mid-range phone, down from 1,183 ms. And you can add your own projects.

## Faster

| On a mid-range phone | Before | Now | Change |
|---|---|---|---|
| Type the first letter in search | 1,183 ms | 60 ms | 20× faster |
| Open search | 2,054 ms | 395 ms | 5× faster |
| Turn a level filter off | 524 ms | 89 ms | 6× faster |
| Turn a level filter on | 138 ms | 58 ms | 2.4× faster |
| Work per second while you read Activity | 257 ms | 22 ms | 12× less |

## New

- Add your own project to [the projects page](https://buildersof.tech/projects/), and edit it later ([#117](https://github.com/apneduniya/builders-of-tiu/pull/117)). The form shows what to fix as you go ([#120](https://github.com/apneduniya/builders-of-tiu/pull/120)).
- On a phone, the board's first screen has a button to join ([#118](https://github.com/apneduniya/builders-of-tiu/pull/118)).

## More reliable

- Search and filters start by themselves after a bad connection loses part of the page. Before, they stayed dead until a reload ([#173](https://github.com/apneduniya/builders-of-tiu/pull/173)).
- An open tab keeps its page when the connection drops, and catches up by itself ([#167](https://github.com/apneduniya/builders-of-tiu/pull/167)).
- When our storage doesn't answer, everyone's update waits about a minute, not six ([#180](https://github.com/apneduniya/builders-of-tiu/pull/180)).
- Change your GitHub username and you are listed once, not twice ([#189](https://github.com/apneduniya/builders-of-tiu/pull/189)).

## How this was measured

- A lab test, not visitors' own phones: Chrome at phone size, with a Mac's processor slowed 4 times.
- The site as it was on [27 December, 22:26](https://github.com/apneduniya/builders-of-tiu/commit/74af660) against [28 December, 22:13](https://github.com/apneduniya/builders-of-tiu/commit/7665e1c), both with the same 600 made-up people.
- Each number is the middle one of 5 runs, taken in turns. The Mac was busy with other work, so the multiples are approximate.
- How soon the board first shows showed no clear difference.
