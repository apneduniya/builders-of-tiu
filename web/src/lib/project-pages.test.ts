import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  introOf,
  PROJECT_KINDS,
  projectIntro,
  projectSlug,
} from "./project-pages";

const who = { github: "emtypyie" };
const repo = { name: "Emtypyie.cli", description: "Package manager" };

test("in without its maker: by hand or by the pipeline, with a picture and words", () => {
  const shot = { shot: "x.webp" };
  const intro = { kind: "tools", does: "Does a thing" } as const;
  const other = { ...repo, name: "other" };
  expect(introOf(who, repo, shot)?.kind).toBe("code");
  // ours was written by hand
  expect(introOf(who, repo, { ...shot, intro })?.kind).toBe("code");
  expect(introOf(who, other, shot)).toBeNull();
  expect(introOf(who, other, { ...shot, intro })).toEqual(intro);
  expect(introOf(who, other, { shot: null, intro })).toBeNull();
  const bare = { ...other, description: null };
  expect(introOf(who, bare, { ...shot, intro })).toBeNull();
  expect(introOf(who, bare, { ...shot, intro, about: "A." })).toEqual(intro);
  expect(introOf({ ...who, elsewhere: true }, repo, shot)).toBeNull();
});

test("an address has no dots, spaces or loose dashes", () => {
  expect(projectSlug("Chromatic--Invoice-App")).toBe("chromatic-invoice-app");
  expect(projectSlug("_Altius.ai_")).toBe("altius-ai");
});

test("every picked project says what it does in one line, and what it is for", () => {
  const src = readFileSync(join(import.meta.dir, "picked.ts"), "utf8");
  const keys = [...src.matchAll(/^ {2}"([^"/]+)\/([^"]+)":/gm)];
  expect(keys.length).toBeGreaterThan(30);
  for (const [, owner, repo] of keys) {
    const it = projectIntro(owner!, repo!)!;
    expect(it.does.length, it.does).toBeLessThanOrEqual(44);
    expect(it.does, it.does).not.toMatch(/[.!]$|—/);
    expect(Object.keys(PROJECT_KINDS)).toContain(it.kind);
  }
});
