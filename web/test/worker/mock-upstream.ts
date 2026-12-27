// Stand-in for github.com, api.github.com, leetcode.com and the links people add in the claim e2e tests (e2e-claims/).
// Tests set who signs in next with POST /__next, and LeetCode summaries with POST /__lc.
const PORT = Number(process.env.MOCK_PORT ?? 4411);
let next: {
  node_id: string;
  login: string;
  email?: string;
  deny?: boolean;
} = {
  node_id: "U_none",
  login: "nobody",
};
const tokens = new Map<string, typeof next>();
const lc = new Map<string, string | "blocked">();
let revoked = 0;
const installs = new Map<number, { node_id: string; type: string }>();
let uninstalled = 0;
let lastAuthorize: Record<string, string> = {};

Bun.serve({
  port: PORT,
  hostname: "127.0.0.1",
  async fetch(req) {
    const url = new URL(req.url);
    const p = url.pathname;
    if (p === "/__next" && req.method === "POST") {
      next = (await req.json()) as typeof next;
      return Response.json({ ok: true });
    }
    if (p === "/__lc" && req.method === "POST") {
      const b = (await req.json()) as { handle: string; about: string };
      lc.set(b.handle.toLowerCase(), b.about);
      return Response.json({ ok: true });
    }
    if (p === "/__app" && req.method === "POST") {
      const b = (await req.json()) as {
        id: number;
        node_id: string;
        type?: string;
      };
      installs.set(b.id, { node_id: b.node_id, type: b.type ?? "User" });
      return Response.json({ ok: true });
    }
    if (p === "/__stats")
      return Response.json({ revoked, lastAuthorize, uninstalled });
    const inst = p.match(/^\/app\/installations\/(\d+)$/);
    if (inst) {
      // the app JWT must be a three-part RS256 token
      if (
        !/^Bearer [\w-]+\.[\w-]+\.[\w-]+$/.test(
          req.headers.get("authorization") ?? "",
        )
      )
        return new Response("bad jwt", { status: 401 });
      const a = installs.get(Number(inst[1]));
      if (req.method === "DELETE") {
        if (a) uninstalled++;
        installs.delete(Number(inst[1]));
        return new Response(null, { status: 204 });
      }
      return a
        ? Response.json({ id: Number(inst[1]), account: a })
        : new Response("not found", { status: 404 });
    }
    if (p === "/login/oauth/authorize") {
      lastAuthorize = Object.fromEntries(url.searchParams);
      const back = new URL(url.searchParams.get("redirect_uri")!);
      back.searchParams.set("state", url.searchParams.get("state")!);
      if (next.deny) back.searchParams.set("error", "access_denied");
      else {
        const code = crypto.randomUUID();
        tokens.set(`code:${code}`, { ...next });
        back.searchParams.set("code", code);
      }
      return Response.redirect(back.toString(), 302);
    }
    if (p === "/login/oauth/access_token" && req.method === "POST") {
      const b = (await req.json()) as {
        code: string;
        code_verifier?: string;
        client_secret?: string;
      };
      const who = tokens.get(`code:${b.code}`);
      if (!who || !b.code_verifier || b.client_secret !== "test-secret")
        return Response.json({ error: "bad_verification_code" });
      tokens.delete(`code:${b.code}`);
      const t = `tok_${crypto.randomUUID()}`;
      tokens.set(t, who);
      return Response.json({
        access_token: t,
        token_type: "bearer",
        scope: "",
      });
    }
    if (p === "/user/emails") {
      const who = tokens.get(
        (req.headers.get("authorization") ?? "").replace("Bearer ", ""),
      );
      return Response.json(
        who?.email
          ? [
              { email: "old@example.com", primary: false, verified: true },
              { email: who.email, primary: true, verified: true },
            ]
          : [],
      );
    }
    if (p === "/user") {
      const who = tokens.get(
        (req.headers.get("authorization") ?? "").replace("Bearer ", ""),
      );
      return who
        ? Response.json({ ...who, id: 1 })
        : new Response("unauthorized", { status: 401 });
    }
    // 101 repos, so the picker has to ask for a second page; a fork and a private one it must leave out
    if (/^\/users\/[^/]+\/repos$/.test(p)) {
      if (!req.headers.get("authorization")?.startsWith("Basic "))
        return new Response("rate limited", { status: 403 });
      const repo = (name: string, o = {}) => ({
        name,
        description: `About ${name}`,
        stargazers_count: 0,
        language: "TypeScript",
        fork: false,
        private: false,
        ...o,
      });
      const all = [
        repo("a-fork", { fork: true }),
        repo("a-secret", { private: true }),
        ...Array.from({ length: 98 }, (_, i) => repo(`repo-${i + 1}`)),
        repo("the-oldest", { stargazers_count: 7 }),
      ];
      const page = Number(url.searchParams.get("page") ?? 1);
      return Response.json(all.slice((page - 1) * 100, page * 100));
    }
    // one repo, for the project form: "nowhere" isn't there, and only "shared" was written with others
    const one = p.match(/^\/repos\/([^/]+)\/([^/]+)(\/\w+)?$/);
    if (one) {
      const [, owner, name, part] = one as unknown as [
        string,
        string,
        string,
        string?,
      ];
      if (name === "nowhere") return new Response("not found", { status: 404 });
      if (part === "/contributors")
        return Response.json(name === "shared" ? [{ login: next.login }] : []);
      if (part === "/readme")
        return new Response(
          `# ${name}\n\nKeeps every lecture note in one place, so nobody asks for them twice the night before an exam.\n`,
        );
      return Response.json({
        full_name: `${owner}/${name}`,
        name,
        description: `About ${name}`,
        homepage: `https://${name}.example.com`,
        stargazers_count: 3,
        language: "TypeScript",
        private: false,
        owner: { login: owner },
      });
    }
    if (p === "/__open")
      return new Response("", {
        status: url.searchParams.get("u")?.includes("gone") ? 404 : 200,
      });
    if (p.startsWith("/applications/") && req.method === "DELETE") {
      const b = (await req.json()) as { access_token: string };
      if (tokens.delete(b.access_token)) revoked++;
      return new Response(null, { status: 204 });
    }
    if (p === "/graphql" && req.method === "POST") {
      const b = (await req.json()) as { variables: { u: string } };
      const v = lc.get(b.variables.u.toLowerCase());
      if (v === "blocked") return new Response("blocked", { status: 403 });
      return Response.json({
        data: {
          matchedUser:
            v === undefined
              ? null
              : { username: b.variables.u, profile: { aboutMe: v } },
        },
      });
    }
    return new Response("not found", { status: 404 });
  },
});
console.log(`mock upstream on ${PORT}`);
