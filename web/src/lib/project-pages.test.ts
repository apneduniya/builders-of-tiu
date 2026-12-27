import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  PROJECT_KINDS,
  projectIntro,
  projectPage,
  projectSlug,
} from "./project-pages";

const who = { id: "emtypyie", github: "emtypyie" };
const repo = { name: "Emtypyie.cli", description: "Package manager" };

test("only a picked project with a picture and a description has a page", () => {
  expect(projectPage(who, repo, { shot: "x.webp" })).toBe(
    "/u/emtypyie/p/emtypyie-cli",
  );
  expect(projectPage(who, repo, null)).toBeNull();
  expect(
    projectPage(who, { ...repo, description: null }, { shot: "x" }),
  ).toBeNull();
  expect(
    projectPage(who, { ...repo, name: "other" }, { shot: "x" }),
  ).toBeNull();
  expect(
    projectPage({ ...who, elsewhere: true }, repo, { shot: "x" }),
  ).toBeNull();
});

test("an address has no dots, spaces or loose dashes", () => {
  expect(projectSlug("Chromatic--Invoice-App")).toBe("chromatic-invoice-app");
  expect(projectSlug("_Altius.ai_")).toBe("altius-ai");
});

test("every picked project says what it does in one line, and what it is for", () => {
  const src = readFileSync(join(import.meta.dir, "project-pages.ts"), "utf8");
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
