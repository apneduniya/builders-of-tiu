import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  isPicked,
  PROJECT_KINDS,
  projectIntro,
  projectSlug,
} from "./project-pages";

const who = { github: "emtypyie" };
const repo = { name: "Emtypyie.cli", description: "Package manager" };

test("only a picked project with a picture and a description has a page", () => {
  const shot = { shot: "x.webp" };
  expect(isPicked(who, repo, shot)).toBe(true);
  expect(isPicked(who, repo, null)).toBe(false);
  expect(isPicked(who, { ...repo, description: null }, shot)).toBe(false);
  expect(isPicked(who, { ...repo, name: "other" }, shot)).toBe(false);
  expect(isPicked({ ...who, elsewhere: true }, repo, shot)).toBe(false);
});

test("an address has no dots, spaces or loose dashes", () => {
  expect(projectSlug("Chromatic--Invoice-App")).toBe("chromatic-invoice-app");
  expect(projectSlug("_Altius.ai_")).toBe("altius-ai");
});

test("every picked project says what it does in one line, and what it is for", () => {
  const src = readFileSync(join(import.meta.dir, "picked.ts"), "utf8");
  const keys = [...src.matchAll(/^ {2}"([^"/]+)\/([^"]+)":/gm)];
  expect(keys.length).toBeGreaterThan(30);
  const used = new Set<string>();
  for (const [, owner, repo] of keys) {
    const it = projectIntro(owner!, repo!)!;
    expect(it.does.length, it.does).toBeLessThanOrEqual(44);
    expect(it.does, it.does).not.toMatch(/[.!]$|—/);
    used.add(it.kind);
  }
  // no filter leads to an empty page
  expect([...used].sort()).toEqual(Object.keys(PROJECT_KINDS).sort());
});
