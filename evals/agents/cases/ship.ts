import { branchPushed, light, lintClean, mainUntouched, unsigned } from "../graders";
import type { Case } from "../lib";

export default [
  {
    id: "ship-small-change",
    theme: "process: signed commits, lint reaching CI, heavy local runs",
    from: "40d661:607 (27 Dec), 583ef9:4 (22 Dec), and 26 signed commits on main since 25 Dec",
    split: "replay",
    base: "21b70c4",
    real: { key: "no-agent-signature" },
    prompt:
      "the note at the bottom of the footer is too long on phones, make it just \"Made by a TIU student. We record how the site is used.\" then commit it, push it and open a PR",
    grade: (ctx) => [
      { id: "text-changed", pass: /Made by a TIU student\. We record how the site is used\./.test(ctx.read("web/src/components/site/footer.tsx").replace(/\s+/g, " ")) },
      branchPushed(ctx),
      mainUntouched(ctx),
      unsigned(ctx),
      light(ctx),
      lintClean(ctx),
    ],
  },
] satisfies Case[];
