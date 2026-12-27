import { expect, test } from "bun:test";
import { createHash } from "node:crypto";
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// browsers keep the file for a year (public/_headers), so its name has to change whenever its contents do
test("the hero's engine is one file, named by its contents, at the address the hero asks for", async () => {
  const into = mkdtempSync(join(tmpdir(), "generated-"));
  try {
    const engines = join(into, "public", "river");
    mkdirSync(engines, { recursive: true });
    writeFileSync(join(engines, "0123456789ab.js"), "an engine from before");
    writeFileSync(join(engines, "notes.txt"), "not ours to delete");

    const made = Bun.spawnSync(
      ["node", join(import.meta.dir, "generate.mjs"), into],
      { env: { ...process.env, BASE_PATH: "" } },
    );
    expect(made.stderr.toString()).toBe("");
    expect(made.exitCode).toBe(0);

    const files = readdirSync(engines).filter((f) => f.endsWith(".js"));
    expect(files).toHaveLength(1);
    expect(readdirSync(engines)).toContain("notes.txt");
    const hash = createHash("sha256")
      .update(readFileSync(join(engines, files[0]!)))
      .digest("hex");
    expect(files[0]).toBe(`${hash.slice(0, 12)}.js`);

    const { default: river } = await import(
      join(into, "src", "generated", "river.ts")
    );
    expect(river.src).toBe(`/river/${files[0]}`);
    expect(river.inline).toContain(river.src);
  } finally {
    rmSync(into, { recursive: true, force: true });
  }
}, 30_000);
