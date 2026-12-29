import { expect, test } from "bun:test";
import { dueNow, siteOf, verdict } from "../src/projects";
import { demoVideo, readmeImages, readmeLive } from "../src/readme-media";
import { stackOf } from "../src/stack";

test("stack: framework first, what it is built on left out, language last, three at most", () => {
  const pkg = (d: string[]) => JSON.stringify({ dependencies: Object.fromEntries(d.map((x) => [x, "1"])) });
  expect(stackOf({ package: [pkg(["next", "react", "mongoose", "three"])] }, [], "TypeScript")).toEqual(["nextjs", "threejs", "typescript"]);
  expect(stackOf({ package: [pkg(["expo", "react", "react-native"])] }, ["fastapi"], "TypeScript")).toEqual(["expo", "fastapi", "typescript"]);
  expect(stackOf({ python: ["Flask==2.0\nscikit_learn>=1\n# torch"] }, [], "Python")).toEqual(["flask", "scikitlearn", "python"]);
  expect(stackOf({ python: ['[project]\nname = "x"\nkeywords = ["torch"]\ndependencies = ["fastapi[all]>=0.1", "scikit_learn"]'] }, [], "Python")).toEqual(["fastapi", "scikitlearn", "python"]);
  expect(stackOf({ package: ["not json"] }, [], "HTML")).toEqual(["html5"]);
  expect(stackOf({}, [], null)).toEqual([]);
});

test("stack: recognises Redis and PostgreSQL from their client packages", () => {
  const pkg = (d: string[]) => JSON.stringify({ dependencies: Object.fromEntries(d.map((x) => [x, "1"])) });
  expect(stackOf({ package: [pkg(["ioredis"])] }, [], "TypeScript")).toEqual(["redis", "typescript"]);
  expect(stackOf({ package: [pkg(["pg", "redis"])] }, [], "JavaScript")).toEqual(["postgresql", "redis", "javascript"]);
  // two tools fit before the language: the database, not its cache
  expect(stackOf({ package: [pkg(["express", "ioredis", "pg"])] }, [], "TypeScript")).toEqual(["express", "postgresql", "typescript"]);
  expect(stackOf({ package: [pkg(["postgres"])] }, [], "TypeScript")).toEqual(["postgresql", "typescript"]);
});

test("demo video: only a picture that links to a video counts", () => {
  expect(demoVideo("[![Demo](https://img.youtube.com/vi/OL2nFczDWso/0.jpg)](https://youtu.be/OL2nFczDWso)")?.url).toBe("https://www.youtube.com/watch?v=OL2nFczDWso");
  expect(demoVideo('<a href="https://www.youtube.com/watch?v=OL2nFczDWso"><img src="x.png"></a>')?.url).toContain("OL2nFczDWso");
  expect(demoVideo("[![CI](ci.png)](https://ci.example) Follow [this tutorial](https://youtu.be/OL2nFczDWso)")).toBeNull();
});

test("README pictures are absolute, badges and unknown hosts left out", () => {
  const md = "![b](https://img.shields.io/x.png) ![](./docs/build-badge.png) ![](./docs/home.png) ![](https://github.com/a/b/blob/main/s.png) ![](http://evil.test/p.png) ![](https://evil.test/p.png)";
  expect(readmeImages(md, "a/b")).toEqual(["https://raw.githubusercontent.com/a/b/HEAD/docs/home.png", "https://raw.githubusercontent.com/a/b/main/s.png"]);
});

test("a picture is left out for its own name, not for its repository's or for part of a word", () => {
  const raw = (path: string) => `https://raw.githubusercontent.com/${path}`;
  const kept = ["a/visitor-management/main/home.png", "a/cricket-stats/main/shot.png", "a/logo-maker/main/docs/silicon.png", "a/b/main/logout-page.png"].map(raw);
  const small = ["a/b/main/logo.png", "a/b/main/app-icon.png", "a/b/main/AppIcon.png", "a/b/main/icons/home.png", "a/b/main/build-badge.png", "a/github-readme-stats/main/x.png"].map(raw);
  expect(readmeImages([...kept, ...small].map((u) => `![](${u})`).join(" "), "a/b")).toEqual(kept);
});

test("a website typed with http:// is tried at https://, and one that isn't an address stops nobody", () => {
  expect(siteOf("http://riya.vercel.app")).toBe("https://riya.vercel.app/");
  expect(siteOf("https://riya.vercel.app")).toBe("https://riya.vercel.app");
  for (const not of ["https://", "https://my site.vercel.app", "https://<your-url>", "", null]) expect(siteOf(not)).toBeNull();
});

test("a README address is the project's only when it carries its name", () => {
  expect(readmeLive("Live: https://nlqcat.netlify.app/.", "NLqcat")).toBe("https://nlqcat.netlify.app/");
  expect(readmeLive("![](https://github-readme-stats.vercel.app/api?username=nlqcat)", "NLqcat")).toBeNull();
  expect(readmeLive("https://someone-else.vercel.app", "NLqcat")).toBeNull();
});

test("a live link: gone, paused or behind a login is closed; a timeout or bot check is unknown, not dead", () => {
  expect(verdict(200, "https://x.vercel.app/", "Welcome")).toBe("open");
  expect(verdict(200, "https://vercel.com/login?next=x", "Log in to Vercel")).toBe("closed");
  expect(verdict(200, "https://x.vercel.app/", "DEPLOYMENT_PAUSED")).toBe("closed");
  expect(verdict(503, "https://x.vercel.app/", "")).toBe("closed");
  expect(verdict(404, "https://x.vercel.app/", "")).toBe("closed");
  expect(verdict(200, "https://x.w3spaces.com/", "Notice: This Page Isn't Public Yet")).toBe("closed");
  expect(verdict(200, "https://x.vercel.app/", "We're verifying your browser")).toBe("unknown");
  expect(verdict(403, "https://x.vercel.app/", "")).toBe("unknown");
});

test("projects are looked at once a week: never seen first, then longest ago, a few at a time", () => {
  const DAY = 86_400_000;
  const now = 100 * DAY;
  const ago = (days: number) => ({ checkedAt: now - days * DAY });
  const old = { "a/fresh": ago(1), "a/week": ago(8), "a/month": ago(30) };
  const all = ["a/fresh", "a/week", "a/new", "a/month"].map((key) => ({ key }));
  expect(dueNow(all, old, now).map((x) => x.key)).toEqual(["a/new", "a/month", "a/week"]);
  expect(dueNow(all, old, now, 2).map((x) => x.key)).toEqual(["a/new", "a/month"]);
  // one that couldn't be read is due again a day later, behind those waiting longer
  expect(dueNow(all, { ...old, "a/new": ago(6), "a/month": ago(6) }, now).map((x) => x.key)).toEqual(["a/week"]);
  expect(dueNow(all, { ...old, "a/new": ago(6), "a/month": ago(6) }, now + 1.5 * DAY).map((x) => x.key)).toEqual(["a/week", "a/new", "a/month"]);
});
