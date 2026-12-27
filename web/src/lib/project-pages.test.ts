import { expect, test } from "bun:test";
import { projectPage, projectSlug } from "./project-pages";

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
