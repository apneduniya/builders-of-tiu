// Step 1: collect candidate GitHub logins (and LeetCode hints) from every source we have.
// Public sources can make someone publishable; private seed lists only suggest candidates, unless an entry is confirmed (ADR 0002).
import YAML from "yaml";
import { readClaims } from "./build";
import { joinedRows } from "./claims";
import { paths, readJson, writeJson } from "./lib/paths";
import { rest, searchUsers } from "./sources/github";

export type Candidate = { github?: string; leetcode?: string[]; sources: string[] };
// tiu: Adarsh checked this entry and confirmed the person is at TIU (ADR 0002)
type Seed = { github?: string; leetcode?: string; source: string; tiu?: boolean };

const SEARCHES = [
  '"Techno India University"',
  '"Techno India Univ"',
  "technoindiauniversity",
  '"TIU" kolkata',
  '"TIU" "salt lake"',
];
const ORGS = ["GDG-on-Campus-TIU", "gdg-tiu"];

/** Who is in a TIU organisation, and who works on its repos. While GitHub doesn't answer for all of it, whoever we had from it stays. */
export async function fromOrg(org: string, prev: Candidate[], add: (login: string, source: string) => void, ask: <T>(path: string) => Promise<T> = rest): Promise<string> {
  let failed = "";
  const list = <T>(path: string) =>
    ask<T[]>(`${path}?per_page=100`).catch((e: Error) => {
      failed = e.message;
      return [] as T[];
    });
  const [member, contributor] = [`org-member:${org}`, `org-contributor:${org}`];
  const members = await list<{ login: string }>(`orgs/${org}/public_members`);
  for (const m of members) add(m.login, member);
  const repos = await list<{ name: string; fork: boolean }>(`orgs/${org}/repos`);
  for (const r of repos.filter((r) => !r.fork)) {
    const contribs = await list<{ login: string; type: string }>(`repos/${org}/${r.name}/contributors`);
    for (const c of contribs) if (c.type === "User") add(c.login, contributor);
  }
  if (failed) for (const c of prev) for (const source of [member, contributor]) if (c.github && c.sources.includes(source)) add(c.github, source);
  return `${members.length} public members, ${repos.length} repos${failed ? `; not all of it (${failed}), so those we had from it stay` : ""}`;
}

async function main() {
  const out = new Map<string, Candidate>();
  const add = (login: string, source: string, lc?: string) => {
    const k = login.toLowerCase();
    const c = out.get(k) ?? { github: login, leetcode: [], sources: [] };
    if (!c.sources.includes(source)) c.sources.push(source);
    if (lc && !c.leetcode!.includes(lc)) c.leetcode!.push(lc);
    out.set(k, c);
  };

  for (const q of SEARCHES) {
    const logins = await searchUsers(q);
    logins.forEach((l) => add(l, `github-search:${q}`));
    console.log(`search ${q}: ${logins.length}`);
    await Bun.sleep(2_500);
  }

  const prev = await readJson<Candidate[]>(paths.candidates, []);
  for (const org of ORGS) console.log(`org ${org}: ${await fromOrg(org, prev, add)}`);

  for (const file of [paths.seeds, paths.eventSeeds]) {
    const seedFile = Bun.file(file);
    if (!(await seedFile.exists())) continue;
    const seeds = (YAML.parse(await seedFile.text()) as Seed[] | null) ?? [];
    let lcOnly = 0;
    for (const s of seeds) {
      const sources = [`seed:${s.source}`, ...(s.tiu ? [`confirmed:${s.source}`] : [])];
      if (s.github) for (const src of sources) add(s.github, src, s.leetcode);
      else if (s.leetcode) {
        const k = `lc:${s.leetcode.toLowerCase()}`;
        const c = out.get(k) ?? { leetcode: [s.leetcode], sources: [] };
        for (const src of sources) if (!c.sources.includes(src)) c.sources.push(src);
        out.set(k, c);
        lcOnly++;
      }
    }
    console.log(`seeds ${file.split("/").slice(-2).join("/")}: ${seeds.length} (${lcOnly} LeetCode-only, ${seeds.filter((s) => s.tiu).length} confirmed)`);
  }

  // People who asked to be added on the claim page, and LeetCode accounts owners verified there
  const claims = await readClaims();
  for (const j of claims?.joins ?? []) if (j.status === "pending" || j.status === "approved") add(j.login, "join-request");
  for (const j of joinedRows(claims)) add(j.login, "joined");
  for (const c of claims?.claims ?? []) if (c.leetcode && c.leetcode_verified_at) add(c.login, "claim", c.leetcode);

  await writeJson(paths.candidates, [...out.values()]);
  console.log(`candidates: ${out.size} (was ${prev.length})`);
}

if (import.meta.main) await main();
