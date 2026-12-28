import { expect, test } from "bun:test";
import { readmeAbout } from "../src/readme-media";

const ONE = "Snip is a small app that cuts ads and trackers out of the pages you open, on a phone or a laptop.";
const TWO = "It runs on your own machine, and nothing you read ever leaves it.";

test("the README's opening, as plain words", () => {
  const md = `# Snip\n\n[![CI](https://x/badge.svg)](https://x)\n\n<p align="center"><img src="a.png"></p>\n\n**Snip** is a [small app](https://snip.dev) that cuts ads and trackers out of the pages you open, on a phone or a laptop.\n\n${TWO}\n\n## Install\n\nRun this very long command in a terminal, then wait for it to finish before you go on.`;
  expect(readmeAbout(md)).toBe(`${ONE}\n\n${TWO}`);
  expect(readmeAbout(`## About\n${ONE}\n- a list`)).toContain("Snip is a small app");
});

test("nothing when it has no prose, or holds a contact detail", () => {
  expect(readmeAbout("# Title\n\n- one\n- two\n\n```\nnpm install a very long line of code that goes on and on, and on and on and on, and on and on.\n```")).toBeNull();
  expect(readmeAbout(`${ONE} Write to someone@example.com for help.`)).toBeNull();
  expect(readmeAbout("")).toBeNull();
  // how to get it, what changed, and asks aren't what it is
  for (const h of ["Installation", "What's new in 2.0", "Tech stack"]) expect(readmeAbout(`# Snip\n\n## ${h}\n\n${ONE}`)).toBeNull();
  expect(readmeAbout(`# Snip\n\n## One\n\n## Two\n\n## Three\n\n${ONE}`)).toBeNull();
  expect(readmeAbout("⭐ Star this repo if it made you laugh, or if it helped you win an argument with someone today!")).toBeNull();
  expect(readmeAbout(`${ONE}\n1. first\n2. second`)).toBe(ONE);
});
