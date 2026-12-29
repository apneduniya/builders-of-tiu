import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import {
  type APIRequestContext,
  type Browser,
  expect,
  type Page,
  test,
} from "@playwright/test";
import { claimIndexOf } from "../src/lib/claim-index";
import { displayName } from "../src/lib/format";
import type { Release } from "../src/lib/release";

// The whole claim flow (docs/specs/claim-profile.md) against the real Worker, a fresh local database and bucket, and a mock
// GitHub/LeetCode (test/worker). Tests run in order and share the database.
const MOCK = "http://127.0.0.1:4411";
const { people } = JSON.parse(
  readFileSync(".fixture/snapshot.json", "utf8"),
) as Release["snapshot"];
const index = claimIndexOf(people);
// some of the made-up people are built as already claimed, and who comes first changes with the date
const [[ownerNode, ownerId], [otherNode, otherId]] = Object.entries(
  index.byNode,
).filter(([, id]) => !index.people[id]!.claimed) as [string, string][];
const owner = {
  node_id: ownerNode,
  login: index.people[ownerId]!.github!,
  email: "owner@example.com",
};
const other = { node_id: otherNode, login: index.people[otherId]!.github! };

/** What the instant-join service writes for someone who just joined. */
function placed(node: string, at: { rank: number; bq: number }) {
  const data = JSON.stringify({
    name: "New Person",
    photo: null,
    of: 174,
    level: "top",
    score: 87,
    why: "4 projects",
    linkedin: null,
    website: null,
    year: "2nd",
    dept: "IT",
    activity: Array(35).fill(1),
    projects: 4,
    prs: 2,
    parts: [{ key: "projects", label: "Projects", points: 28, max: 28 }],
    ...at,
  });
  execFileSync("node", [
    "node_modules/wrangler/bin/wrangler.js",
    "d1",
    "execute",
    "DB",
    "-c",
    "wrangler.live.jsonc",
    "--local",
    "--persist-to",
    ".wrangler/e2e-claims",
    "--command",
    `INSERT INTO instant (github_id, at, data) VALUES ('${node}', '2026-12-24', '${data}')`,
  ]);
}

const KEY = "e2e-release-key-that-is-long-enough-000000"; // test/worker/serve.sh
const release = (
  request: APIRequestContext,
  key: string,
  version: string,
  changed: { profiles?: string[]; frame?: boolean } = {},
) =>
  request.post("internal/release", {
    headers: { Authorization: `Bearer ${key}` },
    data: { version, ...changed },
  });

/** Someone who isn't signed in opens this person's page: what everyone sees. */
async function asVisitor<T>(
  browser: Browser,
  id: string,
  look: (page: Page) => Promise<T>,
): Promise<T> {
  const context = await browser.newContext();
  try {
    const page = await context.newPage();
    await page.goto(`u/${id}/`);
    return await look(page);
  } finally {
    await context.close();
  }
}
const tick = (page: Page) =>
  page.locator("h1").getByRole("img", { name: /^Claimed/ });

async function nextSignIn(
  request: APIRequestContext,
  who: { node_id: string; login: string; deny?: boolean },
) {
  await request.post(`${MOCK}/__next`, { data: who });
}
async function claim(page: Page, id: string) {
  await page.goto(`claim/${id}/`);
  await page.getByLabel("I'm 18 or older").check();
  await page.getByRole("button", { name: "Continue with GitHub" }).click();
}
/** Someone who isn't on the board yet signs in and fills in the join form. */
async function join(page: Page) {
  await page.goto("api/auth/start?mode=signin");
  await page.getByLabel("Graduating in").selectOption("2028");
  await page.getByLabel("Department").selectOption("CSE");
  await page.getByLabel("I study at Techno India University").check();
  await page.getByLabel("I'm 18 or older").check();
  await page.getByRole("button", { name: "Join the board" }).click();
}
/** Signed in as the owner on /me/, claiming first if an earlier test unclaimed. */
async function signInOwner(page: Page, request: APIRequestContext) {
  await nextSignIn(request, owner);
  await page.goto("me/");
  await expect(
    page
      .getByRole("heading", { name: /^(About you|Manage your profile)$/i })
      .first(),
  ).toBeVisible();
  if (await page.getByRole("button", { name: "Connect GitHub" }).isVisible()) {
    await page.getByRole("button", { name: "Connect GitHub" }).click();
    await expect(
      page.getByRole("heading", { name: /^(About you|Found you)$/i }).first(),
    ).toBeVisible();
    if (await page.getByLabel("I'm 18 or older").isVisible()) {
      await page.getByLabel("I'm 18 or older").check();
      await page.getByRole("button", { name: "Claim my profile" }).click();
      await expect(page).toHaveURL(/\/welcome\//);
      await page.goto("me/");
    }
  }
  await expect(page.getByRole("heading", { name: "About you" })).toBeVisible();
}
const serious = async (page: Page) => {
  // a notice still fading in has half-faded text, which reads as low contrast
  await page.waitForFunction(() =>
    [...document.querySelectorAll("[data-sonner-toast]")].every(
      (n) =>
        n.getAttribute("data-mounted") === "true" &&
        n.getAnimations({ subtree: true }).length === 0,
    ),
  );
  return (await new AxeBuilder({ page }).analyze()).violations.filter(
    (v) => v.impact === "serious" || v.impact === "critical",
  );
};

test.describe
  .serial("claim a profile", () => {
    test("the consent page explains what is shared and needs the 18+ box", async ({
      page,
    }) => {
      await page.goto(`claim/${ownerId}/`);
      await expect(
        page.getByRole("heading", { name: "Claim your profile" }),
      ).toBeVisible();
      await expect(
        page.getByText("Not your code or private repos."),
      ).toBeVisible();
      await page.getByRole("button", { name: "Continue with GitHub" }).click();
      // the browser blocks the submit until the box is ticked: still on the page
      await expect(page).toHaveURL(new RegExp(`/claim/${ownerId}/`));
      expect(
        await page
          .getByLabel("I'm 18 or older")
          .evaluate((el: HTMLInputElement) => el.validity.valueMissing),
      ).toBe(true);
      expect(await serious(page)).toEqual([]);
    });

    test("skipping the box server-side sends you back with a note", async ({
      page,
    }) => {
      await page.goto(`api/auth/start?u=${ownerId}&mode=claim`);
      await expect(
        page.getByText("Tick the box to confirm you're 18 or older"),
      ).toBeVisible();
    });

    test("cancelling on GitHub shares nothing", async ({ page, request }) => {
      await nextSignIn(request, { ...owner, deny: true });
      await claim(page, ownerId);
      await expect(
        page.getByRole("heading", { name: "Nothing was shared" }),
      ).toBeVisible();
      expect(
        (await page.context().cookies()).find((c) => c.name === "s"),
      ).toBeUndefined();
    });

    test("signing in as someone else doesn't claim, and points to your own profile", async ({
      page,
      request,
    }) => {
      await nextSignIn(request, other);
      await claim(page, ownerId);
      await expect(
        page.getByRole("heading", { name: "This profile isn't yours" }),
      ).toBeVisible();
      await expect(
        page.getByRole("link", { name: "Claim your own profile" }),
      ).toHaveAttribute("href", "/claim/join/");
      expect(
        (await page.context().cookies()).find((c) => c.name === "s"),
      ).toBeUndefined();
      expect(await serious(page)).toEqual([]);
    });

    test("the owner claims: settings open, the grant is deleted, and only the email address is asked for", async ({
      page,
      request,
      browser,
    }) => {
      // drawn and kept without the tick, so the next test would catch the old page
      await asVisitor(browser, ownerId, (p) => expect(tick(p)).toHaveCount(0));
      await nextSignIn(request, owner);
      const before = (await (await request.get(`${MOCK}/__stats`)).json()) as {
        revoked: number;
      };
      const lists: string[] = [];
      page.on("request", (r) => {
        // the page they claimed from can still be starting as the sign-in cookie comes, and ask before it is left. Only here:
        // the mock answers at once, where GitHub has a page of its own in between
        if (new URL(r.frame().url()).pathname !== "/welcome/") return;
        const { pathname } = new URL(r.url());
        if (pathname.endsWith("-index.json")) lists.push(pathname);
      });
      await claim(page, ownerId);
      await expect(page).toHaveURL(/\/welcome\/$/);
      await expect(
        page.getByRole("heading", { name: /You're builder no\. \d+/ }),
      ).toBeVisible();
      // their name and photo come from what the header asks about them, and no list of everyone is fetched
      const me = index.people[ownerId]!;
      await expect(page.locator(".px-wl .plq")).toHaveText(
        displayName(me.name),
      );
      await expect(
        page.locator(`.px-wl-photo img[src*="/avatars/${ownerId}-"]`),
      ).toHaveCount(me.avatar ? 1 : 0);
      expect(lists).toEqual([]);
      // the river cuts the number into the brick
      await expect(page.locator(".px-wl .blk")).toHaveAttribute(
        "data-mark",
        "1",
      );
      await expect(page.locator("[data-confetti]")).toBeAttached();
      await expect(page.locator("[data-confetti]")).toHaveCount(0); // cleans up after itself
      // the river ends in stone on the footer's wall, with no white between them or under it
      const gaps = await page.evaluate(() => {
        const at = (q: string) =>
          (document.querySelector(q) as Element).getBoundingClientRect();
        return [
          at(".px-wall").top - at(".px-wl").bottom,
          Math.max(0, window.innerHeight - at(".px-wall").bottom),
        ].map(Math.round);
      });
      expect(gaps).toEqual([0, 0]);
      await expect(
        page.getByRole("link", { name: "See my profile" }),
      ).toHaveAttribute("href", `/u/${ownerId}/`);
      const stats = (await (await request.get(`${MOCK}/__stats`)).json()) as {
        revoked: number;
        lastAuthorize: Record<string, string>;
      };
      expect(stats.revoked).toBe(before.revoked + 1);
      expect(stats.lastAuthorize.scope).toBe("user:email");
      // kept for Adarsh, never handed back to a page
      expect(await (await page.request.get("/api/me")).text()).not.toContain(
        "owner@example.com",
      );
      expect(stats.lastAuthorize.code_challenge_method).toBe("S256");
      const cookies = await page.context().cookies();
      expect(cookies.find((c) => c.name === "s")?.httpOnly).toBe(true);
      expect(cookies.find((c) => c.name === "bt_in")?.value).toBe(ownerId);
      expect(await serious(page)).toEqual([]);
    });

    test("everyone sees the blue tick at once, and only on the claimed page", async ({
      browser,
    }) => {
      await asVisitor(browser, ownerId, (p) => expect(tick(p)).toBeVisible());
      await asVisitor(browser, otherId, (p) => expect(tick(p)).toHaveCount(0));
    });

    test("the profile shows Edit profile to its owner, and the header shows their avatar", async ({
      page,
      request,
    }) => {
      await signInOwner(page, request);
      await page.goto(`u/${ownerId}/`);
      await expect(
        page.getByRole("link", { name: "Edit profile" }),
      ).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Account menu" }),
      ).toBeVisible();
      await page.goto(`u/${otherId}/`);
      await expect(
        page.getByRole("link", { name: "Claim profile" }),
      ).toBeVisible();
    });
  });

// Settings, in three parts that don't need each other: CI gives each a machine, and so a database, of its own.
test.describe
  .serial("settings: about you", () => {
    test.beforeEach(async ({ page, request }) => {
      await signInOwner(page, request);
    });

    test("a pick from a list saves itself, says so, and survives a reload", async ({
      page,
    }) => {
      const about = page.locator("#about");
      await about.getByLabel("Graduating in").selectOption("2028");
      await expect(
        about.getByText(/Shows as \d(st|nd|rd|th) year/),
      ).toBeVisible();
      await expect(page.getByText("Graduating year saved")).toBeVisible();
      await about.getByLabel("Department").selectOption("CSE");
      await expect(page.getByText("Department saved")).toBeVisible();
      expect(await serious(page)).toEqual([]);
      await page.reload();
      await expect(about.getByLabel("Graduating in")).toHaveValue("2028");
      await expect(about.getByLabel("Department")).toHaveValue("CSE");
    });

    test("everyone sees a saved change on the next load, with no publish in between", async ({
      page,
      browser,
      request,
    }) => {
      const about = page.locator("#about");
      // someone comes back to the page, and to its data (RSC), with the copy from before each change
      const url = `u/${ownerId}/`;
      const back = await (await browser.newContext()).newPage();
      await back.goto(url);
      const had = { "0": '"none"', "1": '"none"' };
      const sent = async (RSC: "0" | "1") => {
        const res = await request.get(url, {
          headers: { RSC, "if-none-match": had[RSC] },
        });
        expect(res.status(), `RSC ${RSC}`).toBe(200);
        had[RSC] = res.headers().etag!;
        return res.text();
      };
      for (const rsc of ["0", "1"] as const) await sent(rsc);
      // each is drawn and kept before the next change, so an old page would be caught
      for (const dept of ["ECE", "CSE"]) {
        await about.getByLabel("Department").selectOption(dept);
        await expect(page.getByText("Department saved").first()).toBeVisible();
        await expect
          .poll(() =>
            page.evaluate(() =>
              fetch("/api/me").then(async (r) => (await r.json()).dept),
            ),
          )
          .toBe(dept);
        for (const rsc of ["0", "1"] as const)
          expect(await sent(rsc)).toContain(dept);
        await back.goto(url);
        await expect(
          back.locator("main").getByText(dept).first(),
        ).toBeVisible();
        // what is only theirs is always sent
        const me = await page.request.get("api/me", {
          headers: { "if-none-match": "*" },
        });
        expect(me.status()).toBe(200);
        await asVisitor(browser, ownerId, (p) =>
          expect(p.locator("main").getByText(dept).first()).toBeVisible(),
        );
      }
      await back.context().close();
    });

    test("Undo puts the last pick back, on the server too", async ({
      page,
    }) => {
      const dept = page.locator("#about").getByLabel("Department");
      await expect(dept).toHaveValue("CSE");
      await dept.selectOption("IT");
      await expect(page.getByText("Department saved")).toBeVisible();
      await page.getByRole("button", { name: "Undo" }).click();
      await expect(page.getByText("Department put back")).toBeVisible();
      await expect(dept).toHaveValue("CSE");
      await page.reload();
      await expect(dept).toHaveValue("CSE");
    });

    test("picks made while one is saving: the last one wins", async ({
      page,
    }) => {
      const sent: string[] = [];
      let letGo = () => {};
      const held = new Promise<void>((done) => {
        letGo = done;
      });
      await page.route("**/api/me", async (r) => {
        if (r.request().method() === "PATCH") {
          sent.push(r.request().postDataJSON().dept);
          if (sent.length === 1) await held;
        }
        await r.fallback();
      });
      const dept = page.locator("#about").getByLabel("Department");
      for (const d of ["IT", "ECE", "CSE", "IT"]) await dept.selectOption(d);
      letGo();
      await expect(page.getByText("Department saved")).toBeVisible();
      for (const d of ["ECE", "CSE"]) await dept.selectOption(d);
      await expect(dept).toHaveValue("CSE");
      await expect(async () => {
        const kept = await page.evaluate(() =>
          fetch("/api/me").then((r) => r.json()),
        );
        expect(kept.dept).toBe("CSE");
      }).toPass();
      expect(sent.length).toBeLessThan(6); // not one request per pick
    });

    test("a pick that can't be saved goes back, and can be tried again", async ({
      page,
    }) => {
      const dept = page.locator("#about").getByLabel("Department");
      await page.route("**/api/me", (r) =>
        r.request().method() === "PATCH" ? r.abort() : r.fallback(),
      );
      await dept.selectOption("IT");
      await expect(page.getByText("Department not saved")).toBeVisible();
      await expect(dept).toHaveValue("CSE");
      await page.unroute("**/api/me");
      await page.getByRole("button", { name: "Try again" }).click();
      await expect(page.getByText("Department saved")).toBeVisible();
      await expect(dept).toHaveValue("IT");
    });

    test("a change saved in another tab arrives, without wiping what is being typed here", async ({
      page,
      context,
    }) => {
      await page.locator("#links").getByLabel("LinkedIn").fill("half typed");
      const second = await context.newPage();
      await second.goto("me/");
      const there = second.locator("#about");
      await there.getByLabel("Department").selectOption("ECE");
      await expect(second.getByText("Department saved")).toBeVisible();
      await page.evaluate(() =>
        document.dispatchEvent(
          new Event("visibilitychange", { bubbles: true }),
        ),
      );
      await expect(page.locator("#about").getByLabel("Department")).toHaveValue(
        "ECE",
      );
      await expect(page.locator("#links").getByLabel("LinkedIn")).toHaveValue(
        "half typed",
      );
    });
  });

test.describe
  .serial("settings: signing out, links and private work", () => {
    test.beforeEach(async ({ page, request }) => {
      await signInOwner(page, request);
    });

    test("a sign-out that didn't reach us says so", async ({ page }) => {
      await page.route("**/api/auth/signout", (r) => r.abort());
      await page.getByRole("button", { name: "Log out" }).first().click();
      await expect(page.getByText("You're still logged in.")).toBeVisible();
      await expect(page).toHaveURL(/\/me\//);
    });

    test("Log out in the header ends the session", async ({ page }) => {
      await page.getByRole("button", { name: "Account menu" }).click();
      await page
        .locator(".px-acct")
        .getByRole("button", { name: "Log out" })
        .click();
      await expect(
        page.getByRole("banner").locator(".px-connect"),
      ).toBeVisible();
      const left = (await page.context().cookies()).map((c) => c.name);
      expect(left).not.toContain("s");
      expect(left).not.toContain("bt_in");
    });

    test("LinkedIn must be a profile link", async ({ page }) => {
      const links = page.locator("#links");
      await links
        .getByLabel("LinkedIn")
        .fill("https://linkedin.com/company/acme");
      await links.getByRole("button", { name: "Save" }).click();
      await expect(links.getByText("Use your profile link")).toBeVisible();
      // kept without the slash, and the field shows what was kept, so it doesn't still read as unsaved
      await links
        .getByLabel("LinkedIn")
        .fill("https://www.linkedin.com/in/test-person/");
      await links.getByRole("button", { name: "Save" }).click();
      await expect(page.getByText("LinkedIn saved")).toBeVisible();
      await expect(links.getByLabel("LinkedIn")).toHaveValue(
        "linkedin.com/in/test-person",
      );
      await links.getByLabel("LinkedIn").fill("");
      await links.getByRole("button", { name: "Save" }).click();
      await expect(page.getByText("LinkedIn removed")).toBeVisible();
      await expect(page.getByText("It leaves the site in a")).toBeVisible();
    });

    test("a list that didn't load doesn't make anyone new here, and an error is red", async ({
      page,
    }) => {
      await page.route("**/api/person?*", (r) => r.abort());
      await page.route("**/api/me/leetcode/verify", (r) => r.abort());
      await page.goto("me/");
      await expect(
        page.getByRole("link", { name: "View profile" }).first(),
      ).toBeVisible();
      await expect(page.getByText("We couldn't load yours")).toBeVisible();
      await expect(page.getByText("join your page in a minute")).toHaveCount(0);
      expect(await serious(page)).toEqual([]);
      await page.goto("me/?app=error");
      await expect(page.locator("#private .text-destructive")).toHaveCSS(
        "color",
        "rgb(193, 0, 7)",
      );
    });

    test("a profile once picked with This is me can be let go", async ({
      page,
    }) => {
      await page.context().clearCookies();
      await page.goto("u/student-020/");
      await page.evaluate(() =>
        localStorage.setItem("standings:me", "student-020"),
      );
      await page.reload();
      const picked = page.getByRole("button", { name: "This is you" });
      await picked.click();
      await expect(picked).toHaveCount(0);
      expect(
        await page.evaluate(() => localStorage.getItem("standings:me")),
      ).toBeNull();
    });

    test("the LeetCode board asks someone it doesn't have, in its hero, and leads to where they link it", async ({
      page,
    }) => {
      let leetcode: string | null = null;
      await page.route("**/api/person?*", async (route) => {
        const res = await route.fetch();
        return route.fulfill({ json: { ...(await res.json()), leetcode } });
      });
      const offer = page
        .locator(".px-sky")
        .getByRole("link", { name: /^Link (your account|LeetCode)$/ });
      await page.goto("leetcode/");
      await expect(offer).toHaveText("Link your account");
      await expect(page.getByText("Updated").first()).toBeVisible();
      expect(await serious(page)).toEqual([]);
      // one ask at a time on a phone: the button stands where the update line was
      await page.setViewportSize({ width: 390, height: 844 });
      await expect(offer).toHaveText("Link LeetCode");
      await expect(page.locator(".px-sky .px-kick")).toBeHidden();
      await offer.click();
      await expect(
        page.getByRole("button", { name: "Link LeetCode" }),
      ).toBeInViewport();
      // the GitHub board has nothing to ask them
      await page.goto("");
      await expect(page.locator(".px-sky .px-kick")).toBeVisible();
      await expect(offer).toHaveCount(0);
      // on the board already, by a link on their GitHub profile
      leetcode = "owner-lc";
      const known = page.waitForResponse("**/api/person?*");
      await page.goto("leetcode/");
      await known;
      await expect(offer).toHaveCount(0);
    });

    test("LeetCode links only with the code in the summary", async ({
      page,
      request,
    }) => {
      await page.getByRole("button", { name: "Link LeetCode" }).click();
      const dialog = page.getByRole("dialog");
      await dialog.getByLabel("Your LeetCode username").fill("owner-lc");
      await request.post(`${MOCK}/__lc`, {
        data: { handle: "owner-lc", about: "I like graphs" },
      });
      await dialog.getByRole("button", { name: "Get code" }).click();
      const code = (await dialog.locator("code").textContent())!;
      expect(code).toMatch(/^tiu-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
      await dialog.getByRole("button", { name: "Check my summary" }).click();
      await expect(dialog.getByText("We can't see the code")).toBeVisible();
      await request.post(`${MOCK}/__lc`, {
        data: { handle: "owner-lc", about: `I like graphs ${code}` },
      });
      await dialog.getByRole("button", { name: "Check my summary" }).click();
      // read before the dialog goes, and the keyboard goes on from the button that took its place
      await expect(dialog.getByText("Linked. You can delete")).toBeVisible();
      await expect(dialog).toBeHidden();
      await expect(page.locator("#links").getByText("Verified")).toBeVisible();
      await expect(
        page.locator("#links").getByRole("button", { name: "Remove" }),
      ).toBeFocused();
      await expect(
        page.locator("#links").getByText("leetcode.com/u/owner-lc"),
      ).toBeVisible();
      // the published page still has the account from before, or none: say when that changes
      await expect(
        page.locator("#links").getByText("Your profile shows it in a minute"),
      ).toBeVisible();
    });

    test("when LeetCode is unreachable the check is queued", async ({
      page,
      request,
    }) => {
      await page
        .locator("#links")
        .getByRole("button", { name: "Remove" })
        .click();
      await page.getByRole("button", { name: "Link LeetCode" }).click();
      const dialog = page.getByRole("dialog");
      await dialog.getByLabel("Your LeetCode username").fill("blocked-lc");
      await request.post(`${MOCK}/__lc`, {
        data: { handle: "blocked-lc", about: "blocked" },
      });
      await dialog.getByRole("button", { name: "Get code" }).click();
      await dialog.getByRole("button", { name: "Check my summary" }).click();
      await expect(
        dialog.getByText("we'll check it again in a few minutes"),
      ).toBeVisible();
    });

    test("verified private work: install on your own account, not someone else's, then remove", async ({
      page,
      request,
    }) => {
      // build and run with the same NEXT_PUBLIC_GITHUB_APP_SLUG to test it
      test.skip(
        !process.env.NEXT_PUBLIC_GITHUB_APP_SLUG,
        "phase 3 is hidden unless built with NEXT_PUBLIC_GITHUB_APP_SLUG",
      );
      await request.post(`${MOCK}/__app`, {
        data: { id: 43, node_id: other.node_id },
      });
      await page.goto("api/app/setup?installation_id=43&setup_action=install");
      await expect(
        page.getByText("That install isn't on your own GitHub account"),
      ).toBeVisible();
      await expect(
        page.getByText("Verify private work (optional)"),
      ).toBeVisible();
      await request.post(`${MOCK}/__app`, {
        data: { id: 42, node_id: owner.node_id },
      });
      await page.goto("api/app/setup?installation_id=42&setup_action=install");
      await expect(page.getByText("Private work verified")).toBeVisible();
      await expect(
        page.getByText(
          "Connected. Your verified weeks show up in a few minutes.",
        ),
      ).toBeVisible();
      await expect(
        page.getByRole("link", { name: "Change repos" }),
      ).toHaveAttribute("href", /github\.com\/apps\/.+\/installations\/new/);
      const before = (await (await request.get(`${MOCK}/__stats`)).json()) as {
        uninstalled: number;
      };
      await page
        .locator("#private")
        .getByRole("button", { name: "Remove" })
        .click();
      await expect(
        page.getByText("Verify private work (optional)"),
      ).toBeVisible();
      await expect
        .poll(
          async () =>
            (
              (await (await request.get(`${MOCK}/__stats`)).json()) as {
                uninstalled: number;
              }
            ).uninstalled,
        )
        .toBe(before.uninstalled + 1);
    });
  });

test.describe
  .serial("settings: projects, and leaving", () => {
    test.beforeEach(async ({ page, request }) => {
      await signInOwner(page, request);
    });

    test("projects are picked like GitHub pins: up to six, in the order ticked", async ({
      page,
      browser,
    }) => {
      const tile = page.locator("#projects");
      await expect(tile.getByText("Automatic")).toBeVisible();
      await tile.getByRole("button", { name: "Choose projects" }).click();
      const dialog = page.getByRole("dialog");
      const box = (name: string) =>
        dialog.getByRole("checkbox", { name, exact: true });
      await expect(box("repo-1")).toBeVisible();
      await expect(box("a-fork")).toHaveCount(0);
      await expect(box("a-secret")).toHaveCount(0);
      await dialog.getByLabel("Find a repo").fill("oldest");
      await expect(dialog.getByRole("checkbox")).toHaveCount(1);
      await box("the-oldest").check();
      await dialog.getByLabel("Find a repo").fill("");
      for (const n of [3, 1, 2, 4, 5]) await box(`repo-${n}`).check();
      await expect(dialog.getByText("6 of 6 picked")).toBeVisible();
      await expect(box("repo-6")).toBeDisabled();
      await box("repo-2").uncheck();
      await expect(box("repo-6")).toBeEnabled();
      expect(await serious(page)).toEqual([]);
      await dialog.getByRole("button", { name: "Save" }).click();
      await expect(dialog).toBeHidden();
      await expect(page.getByText("Projects saved")).toBeVisible();
      await page.reload();
      await expect(
        tile.getByText("the-oldest, repo-3, repo-1, repo-4, repo-5"),
      ).toBeVisible();
      // and on the profile, for everyone, in that order
      const picked = ["the-oldest", "repo-3", "repo-1", "repo-4", "repo-5"];
      await asVisitor(browser, ownerId, async (p) => {
        const cards = p.locator("li.px-proj");
        await expect(cards).toHaveCount(picked.length);
        for (const [i, name] of picked.entries())
          await expect(cards.nth(i)).toContainText(name);
      });
      // none ticked hands the choice back to the site; what is pinned is at the top of the list
      await tile.getByRole("button", { name: "Choose projects" }).click();
      await expect(dialog.getByRole("checkbox").first()).toHaveAccessibleName(
        "the-oldest",
      );
      for (const n of ["the-oldest", "repo-3", "repo-1", "repo-4", "repo-5"])
        await box(n).uncheck();
      await dialog.getByRole("button", { name: "Save" }).click();
      await expect(tile.getByText("Automatic")).toBeVisible();
    });

    test("a project is added with a picture, shows to everyone at once, is changed, and taken down", async ({
      page,
      request,
      browser,
    }) => {
      await signInOwner(page, request);
      await page.goto("projects/");
      await page.getByRole("link", { name: "Add your project" }).click();
      await page.getByLabel("Repository").selectOption(`${owner.login}/repo-3`);
      // most of it is there already
      await expect(page.getByLabel("Name")).toHaveValue("repo-3");
      await expect(page.getByLabel("Live link")).toHaveValue(
        "https://repo-3.example.com",
      );
      await expect(page.getByLabel("About")).toHaveValue(/every lecture note/);
      expect(await serious(page)).toEqual([]);

      const publish = page.getByRole("button", { name: "Publish" });
      // said in the browser when a field is left, before anything is sent
      let sent = 0;
      page.on("request", (r) => {
        if (r.method() === "POST" && r.url().endsWith("/api/me/projects"))
          sent++;
      });
      const live = page.getByLabel("Live link");
      await live.fill("javascript:alert(1)");
      await expect(live).not.toHaveAttribute("aria-invalid", "true");
      await live.blur();
      await expect(live).toHaveAttribute("aria-invalid", "true");
      await expect(page.getByLabel("Name")).not.toHaveAttribute(
        "aria-invalid",
        "true",
      );
      await page.getByLabel("Name").fill("Notes Shelf");
      await publish.click();
      const does = page.getByLabel("What it does, in one line");
      await expect(does).toBeFocused();
      await expect(does).toHaveAttribute("aria-invalid", "true");
      await expect(page.getByText("3 things to fix")).toBeVisible();
      await does.fill("Shares lecture notes by course");
      // put right as it is typed
      await expect(does).not.toHaveAttribute("aria-invalid", "true");
      expect(sent).toBe(0);
      expect(await serious(page)).toEqual([]);
      // none of ours fits: a tag of their own
      await page.getByRole("button", { name: "Other", exact: true }).click();
      const tag = page.getByLabel("Your own tag");
      await expect(tag).toBeFocused();
      await tag.fill("Campus life");
      await page.getByLabel("Live link").fill("https://gone.example.com");
      await publish.click();
      await expect(page.getByLabel("Live link")).toBeFocused();
      await expect(
        page
          .locator("main")
          .getByText(/couldn't open/)
          .first(),
      ).toBeVisible();
      await page.getByLabel("Live link").fill("https://notes.example.com");
      const picture = {
        name: "home.png",
        mimeType: "image/png",
        buffer: await page.screenshot(),
      };
      await page.getByLabel("Add", { exact: true }).setInputFiles(picture);
      await expect(page.getByAltText("Yours, 1")).toBeVisible();
      await page.getByRole("button", { name: "Frontend" }).click();
      await publish.click();

      await expect(page).toHaveURL(new RegExp(`/u/${ownerId}/p/repo-3/$`));
      await expect(
        page.getByRole("heading", { name: "Notes Shelf", level: 1 }),
      ).toBeVisible();
      expect(await serious(page)).toEqual([]);

      // someone who isn't signed in: the gallery, the profile, and the picture itself
      const context = await browser.newContext();
      const visitor = await context.newPage();
      await visitor.goto("projects/");
      const tile = visitor
        .getByRole("listitem")
        .filter({ hasText: "Notes Shelf" });
      await expect(tile).toBeVisible();
      const shot = (await tile.locator("img.shot").getAttribute("src"))!;
      expect(shot).toMatch(/^\/uploads\//);
      expect((await request.get(shot)).status()).toBe(200);
      // their tag is one of the switches
      const theirs = visitor.getByRole("button", { name: /^Campus life/ });
      // drawn before the page's script is there to answer
      await expect(async () => {
        if ((await theirs.getAttribute("aria-pressed")) === "false")
          await theirs.click();
        await expect(theirs).toHaveAttribute("aria-pressed", "true", {
          timeout: 1_000,
        });
      }).toPass();
      await expect(visitor).toHaveURL(/for=x-campus-life/);
      await expect(tile).toBeVisible();
      await tile.getByRole("link", { name: "Notes Shelf" }).click();
      await expect(visitor.getByText("Looking for")).toBeVisible();
      await expect(visitor.getByRole("link", { name: "Edit" })).toHaveCount(0);

      await page.getByRole("link", { name: "Edit" }).click();
      await expect(
        page.getByRole("heading", { name: "Edit your project" }),
      ).toBeVisible();
      await page.getByLabel("Name").fill("Notes Shelf 2");
      await page.getByRole("button", { name: "Save" }).click();
      await expect(
        page.getByRole("heading", { name: "Notes Shelf 2", level: 1 }),
      ).toBeVisible();
      await visitor.reload();
      await expect(
        visitor.getByRole("heading", { name: "Notes Shelf 2", level: 1 }),
      ).toBeVisible();

      await page.getByRole("link", { name: "Edit" }).click();
      await page.getByRole("button", { name: "Take it down" }).click();
      await page.getByRole("button", { name: "Yes, take it down" }).click();
      await expect(page).toHaveURL(/\/projects\/$/);
      await expect(page.getByText("Notes Shelf")).toHaveCount(0);
      expect((await visitor.reload())!.status()).toBe(404);
      await context.close();
    });

    test("a project GitHub doesn't show any more, or under a new name, can still be taken down", async ({
      page,
      request,
    }) => {
      await signInOwner(page, request);
      const repo = `${owner.login}/repo-3`;
      const add = async () => {
        const res = await page.request.post("api/me/projects", {
          data: {
            repo,
            name: "Short Lived",
            does: "Shares lecture notes by course",
            kind: "study",
            live: "https://notes.example.com",
            about: "",
            demo: "",
            looking: [],
            shots: [],
          },
          headers: { Origin: "http://127.0.0.1:4410" },
        });
        expect(res.status()).toBe(200);
      };
      const takeDown = async () => {
        await page.goto("projects/new/");
        await page.getByRole("button", { name: "Short Lived" }).click();
        await page.getByRole("button", { name: "Take it down" }).click();
        await page.getByRole("button", { name: "Yes, take it down" }).click();
        await expect(page).toHaveURL(/\/projects\/$/);
        await expect(page.getByText("Short Lived")).toHaveCount(0);
      };
      const asked = "**/api/me/projects?repo=*";

      await add();
      await page.route(asked, (route) =>
        route.request().method() === "GET"
          ? route.fulfill({
              status: 404,
              json: {
                error: "invalid",
                field: "repo",
                message: "We can't find a public repository with that name.",
              },
            })
          : route.fallback(),
      );
      await page.goto(`projects/new/?repo=${repo}`);
      await expect(page.getByText(/can't find a public/)).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Take it down" }),
      ).toBeVisible();
      expect(await serious(page)).toEqual([]);
      // one that isn't theirs has nothing to take down
      await page.goto("projects/new/?repo=acme/nowhere");
      await expect(page.getByText(/can't find a public/)).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Take it down" }),
      ).toHaveCount(0);
      await takeDown();
      await page.unroute(asked);

      await add();
      await page.route(asked, async (route) => {
        if (route.request().method() !== "GET") return route.fallback();
        const res = await route.fetch();
        return route.fulfill({
          json: { ...(await res.json()), repo: `${owner.login}/renamed` },
        });
      });
      await takeDown();
    });

    test("Publish sends what is on the form now, not what was wrong with it before", async ({
      page,
    }) => {
      let sent = 0;
      await page.route("**/api/me/projects", (route) => {
        if (route.request().method() !== "POST") return route.fallback();
        sent++;
        return route.fulfill({
          status: 503,
          json: { error: "test", message: "Not this time." },
        });
      });
      const open = async () => {
        await page.goto(`projects/new/?repo=${owner.login}/repo-3`);
        await expect(page.getByLabel("Name")).toHaveValue("repo-3");
      };
      const does = page.getByLabel("What it does, in one line");
      const kind = page.getByRole("button", { name: "Study", exact: true });
      // top to bottom: leaving the line checks the form, and nothing is picked yet
      await open();
      await does.fill("Shares lecture notes by course");
      await kind.click();
      await page.getByRole("button", { name: "Publish" }).click();
      await expect.poll(() => sent).toBe(1);
      await expect(page.getByText("Pick what it is for.")).toHaveCount(0);
      // a line put right and sent with Enter, without leaving it
      await open();
      await does.fill("Hm");
      await kind.click();
      await expect(does).toHaveAttribute("aria-invalid", "true");
      await does.fill("Shares lecture notes by course");
      await does.press("Enter");
      await expect.poll(() => sent).toBe(2);
    });

    test("what someone typed isn't lost to a stray click, and nobody is asked when nothing changed", async ({
      page,
    }) => {
      const asked: string[] = [];
      let answer = false;
      page.on("dialog", (d) => {
        asked.push(d.message());
        return answer ? d.accept() : d.dismiss();
      });
      const url = `projects/new/?repo=${owner.login}/repo-3`;
      const open = async () => {
        await page.goto(url);
        await expect(page.getByLabel("Name")).toHaveValue("repo-3");
      };
      const activity = page
        .getByRole("contentinfo")
        .getByRole("link", { name: "Activity", exact: true });
      await open();
      for (const group of ["What it is for", "Pictures"])
        await expect(page.getByRole("group", { name: group })).toBeVisible();
      await page.getByLabel("Name").click();
      await activity.click();
      await expect(page).toHaveURL(/\/activity\/$/);
      expect(asked).toEqual([]);

      await open();
      const does = page.getByLabel("What it does, in one line");
      await does.fill("Shares lecture notes by course");
      await activity.click();
      await page.getByLabel("Repository").selectOption(`${owner.login}/repo-1`);
      expect(asked).toHaveLength(2);
      await expect(page).toHaveURL(/repo-3/);
      await expect(does).toHaveValue("Shares lecture notes by course");
      answer = true;
      await activity.click();
      await expect(page).toHaveURL(/\/activity\/$/);
      expect(asked).toHaveLength(3);
    });

    test("the browser's Back button doesn't lose what was typed", async ({
      page,
    }) => {
      const does = page.getByLabel("What it does, in one line");
      const study = page.getByRole("button", { name: "Study", exact: true });
      const opened = () => expect(page.getByLabel("Name")).toHaveValue(/./);
      await page.goto("projects/");
      await page.getByRole("link", { name: "Add your project" }).click();
      await page.getByLabel("Repository").selectOption(`${owner.login}/repo-3`);
      await opened();
      await does.fill("Shares lecture notes by course");
      await study.click();
      await page.goBack();
      await expect(page).toHaveURL(/\/projects\/$/);
      // forward again, and from the start
      await page.goForward();
      await expect(does).toHaveValue("Shares lecture notes by course");
      await expect(study).toHaveAttribute("aria-pressed", "true");
      await page.goBack();
      await page.getByRole("link", { name: "Add your project" }).click();
      await page.getByLabel("Repository").selectOption(`${owner.login}/repo-3`);
      await expect(does).toHaveValue("Shares lecture notes by course");
      // another project has its own, and leaving without saving lets go of it
      page.on("dialog", (d) => d.accept());
      await page.getByLabel("Repository").selectOption(`${owner.login}/repo-1`);
      await expect(page.getByLabel("Name")).toHaveValue("repo-1");
      await expect(does).toHaveValue("");
      await page.getByLabel("Repository").selectOption(`${owner.login}/repo-3`);
      await expect(page.getByLabel("Name")).toHaveValue("repo-3");
      await expect(does).toHaveValue("");
    });

    test("a picture added while another is on its way doesn't stop Publish", async ({
      page,
    }) => {
      let sent = 0;
      await page.route("**/api/me/projects", (route) => {
        if (route.request().method() !== "POST") return route.fallback();
        sent++;
        return route.fulfill({
          status: 503,
          json: { error: "test", message: "Not this time." },
        });
      });
      await page.goto(`projects/new/?repo=${owner.login}/repo-3`);
      await page
        .getByLabel("What it does, in one line")
        .fill("Shares lecture notes by course");
      await page.getByRole("button", { name: "Study", exact: true }).click();
      // both wait until the second was picked
      const both = Promise.withResolvers<void>();
      await page.route("**/api/me/picture", async (route) => {
        await both.promise;
        return route.continue();
      });
      const add = page.getByLabel("Add", { exact: true });
      const picture = (name: string) => ({
        name,
        mimeType: "image/png",
        buffer: shot,
      });
      const shot = await page.screenshot();
      await add.setInputFiles(picture("one.png"));
      await expect(page.getByText("Adding…")).toBeVisible();
      await add.setInputFiles(picture("two.png"));
      both.resolve();
      await expect(page.getByAltText("Yours, 2")).toBeVisible();
      await page.getByRole("button", { name: "Publish" }).click();
      await expect.poll(() => sent).toBe(1);
    });

    test("only a project you worked on can be added, and only once", async ({
      page,
      request,
      browser,
    }) => {
      await signInOwner(page, request);
      await page.goto("projects/new/");
      const find = async (link: string) => {
        await page.getByLabel("Repository").selectOption("?");
        await page.getByLabel("Its GitHub link").fill(link);
        await page.getByRole("button", { name: "Find it" }).click();
      };
      await find("https://github.com/acme/nowhere");
      await expect(page.getByText(/can't find a public/)).toBeVisible();
      await find("acme/theirs");
      await expect(page.getByText(/haven't contributed/)).toBeVisible();
      await find("github.com/acme/shared.git");
      await expect(page.getByLabel("Name")).toHaveValue("shared");

      const said = {
        repo: "acme/shared",
        name: "Shared",
        does: "Shares things between people",
        kind: "tools",
        live: "https://shared.example.com",
        about: "",
        demo: "",
        looking: [],
        shots: [],
      };
      const send = (data: object, api = page.request) =>
        api.post("api/me/projects", {
          data,
          headers: { Origin: "http://127.0.0.1:4410" },
        });
      // a script as its address, someone else's picture, a repo they never touched
      for (const wrong of [
        { live: "javascript:alert(1)" },
        { shots: ["someone-else-aaaaaaaaaaaaaaaa.webp"] },
        { repo: "acme/theirs" },
      ])
        expect((await send({ ...said, ...wrong })).status()).toBe(400);
      expect((await send(said)).status()).toBe(200);
      expect(
        (await page.request.post("api/me/projects", { data: said })).status(),
        "no Origin",
      ).toBe(403);
      expect(
        (
          await page.request.post("api/me/picture", {
            data: Buffer.from("<svg onload=alert(1)>"),
            headers: {
              Origin: "http://127.0.0.1:4410",
              "Content-Type": "image/webp",
            },
          })
        ).status(),
      ).toBe(415);
      expect((await send(said, request)).status()).toBe(401);
      // someone else who worked on it comes second
      const context = await browser.newContext();
      const second = await context.newPage();
      await nextSignIn(request, { node_id: "U_second", login: "second-dev" });
      await join(second);
      await expect(second).toHaveURL(/\/welcome\/$/);
      const late = await send(said, second.request);
      expect(late.status()).toBe(409);
      expect((await late.json()).message).toContain("added this one already");
      await context.close();
      // left up on purpose: leaving the site takes it along (the unclaim test)
      expect(await (await request.get("projects/")).text()).toContain("Shared");
    });

    test("people cheer a project, say why, and talk about it", async ({
      page,
      request,
      browser,
    }) => {
      const at = `u/${ownerId}/p/shared/`; // added above
      const site = "http://127.0.0.1:4410";
      const visiting = await browser.newContext();
      const visitor = await visiting.newPage();
      await visitor.goto(at);
      const heart = (p: Page) =>
        p.getByRole("button", { name: /^Cheer Shared/ });
      // nobody is signed in: it asks, and saves nothing
      await expect(async () => {
        await heart(visitor).click();
        await expect(
          visitor.getByText("Connect your GitHub to cheer"),
        ).toBeVisible({ timeout: 1_000 });
      }).toPass();
      await expect(heart(visitor)).toHaveAttribute("aria-pressed", "false");
      await expect(
        visitor.getByRole("button", { name: "Connect GitHub to comment" }),
      ).toBeVisible();
      expect(await serious(visitor)).toEqual([]);

      // someone else comes in from that very button
      const theirs = await browser.newContext();
      const fan = await theirs.newPage();
      await nextSignIn(request, other);
      await claim(fan, otherId);
      await expect(fan).toHaveURL(/\/welcome\//);
      await fan.goto(at);
      await expect(heart(fan)).toBeVisible();
      await expect(fan.getByLabel("Your comment")).toBeVisible();
      await heart(fan).click();
      await expect(heart(fan)).toHaveAttribute("aria-pressed", "true");
      await fan.getByRole("button", { name: "Clever idea" }).click();
      await expect(fan.getByRole("heading", { name: "1 cheer" })).toBeVisible();

      // checked here first: nothing is sent
      let sent = 0;
      fan.on("request", (r) => {
        if (r.url().endsWith("/api/comments")) sent++;
      });
      const box = fan.getByLabel("Your comment");
      await fan.getByRole("button", { name: "Post" }).click();
      await expect(fan.getByText("Write something first.")).toBeVisible();
      await expect(box).toBeFocused();
      await box.fill("Write to me@example.com");
      await expect(fan.getByText(/Leave out the email/)).toBeVisible();
      expect(sent).toBe(0);
      await box.fill("Handy. <img src=x onerror=alert(1)> Is there an app?");
      await fan.getByRole("button", { name: "Post" }).click();
      const comment = fan.getByRole("listitem").filter({ hasText: "Handy." });
      await expect(comment).toContainText("<img src=x onerror=alert(1)>");
      await expect(comment).toContainText("Clever idea");
      await expect(box).toHaveValue("");
      expect(await serious(fan)).toEqual([]);

      // everyone sees it, and the maker answers
      await visitor.goto(at);
      await expect(visitor.getByText("Handy.")).toBeVisible();
      await expect(
        visitor.getByRole("heading", { name: "1 cheer" }),
      ).toBeVisible();
      await signInOwner(page, request);
      await page.goto(at);
      await expect(page.getByLabel("Your comment")).toBeVisible();
      await expect(heart(page)).toHaveCount(0); // their own
      await page.getByRole("button", { name: /^Reply/ }).click();
      await page.getByLabel("Your reply").fill("Soon, thanks.");
      await page.getByRole("button", { name: "Reply", exact: true }).click();
      await expect(page.getByText("Soon, thanks.")).toBeVisible();
      await expect(page.getByText("Maker", { exact: true })).toBeVisible();
      await expect(
        page.getByRole("heading", { name: /^Comments\s*2$/ }),
      ).toBeVisible();

      // the gallery's heart is the same one
      await fan.goto("projects/");
      await expect(heart(fan)).toHaveAttribute("aria-pressed", "true");
      await heart(fan).click();
      await expect(heart(fan)).toHaveAttribute("aria-pressed", "false");
      await fan.goto(at);
      await expect(heart(fan)).toHaveAttribute("aria-pressed", "false");
      await expect(fan.getByRole("heading", { name: /cheer/ })).toHaveCount(0);

      // what the API lets nobody do
      const talk = await (
        await fan.request.get("api/talk?repo=acme/shared")
      ).json();
      const [first] = talk.threads;
      const headers = { Origin: site };
      const post = (p: Page, path: string, data: object, h = headers) =>
        p.request.post(`api/${path}`, { data, headers: h });
      const good = { repo: "acme/shared", text: "One more" };
      expect((await post(visitor, "comments", good)).status()).toBe(401);
      expect((await post(fan, "comments", good, {} as never)).status()).toBe(
        403,
      );
      expect(
        (await post(fan, "comments", { ...good, repo: "acme/none" })).status(),
      ).toBe(404);
      expect(
        (await post(fan, "comments", { ...good, github_id: "x" })).status(),
      ).toBe(400);
      expect((await post(fan, "comments", good)).status()).toBe(200);
      expect((await post(fan, "comments", good)).status()).toBe(409); // twice
      expect(
        (await post(page, "cheer", { repo: "acme/shared", on: true })).status(),
      ).toBe(403);
      const drop = (p: Page, id: string) =>
        p.request.delete(`api/comments?id=${id}`, { headers });
      expect((await drop(visitor, first.id)).status()).toBe(401);
      expect((await drop(fan, first.replies[0].id)).status()).toBe(403);
      expect(
        (
          await page.request.patch("api/comments", {
            data: { id: first.id },
            headers,
          })
        ).status(),
      ).toBe(200);

      // an answered comment leaves its place; whoever leaves takes their words along
      await fan.reload();
      const own = fan.getByRole("listitem").filter({ hasText: "Handy." });
      await own
        .getByRole("button", { name: /^Delete/ })
        .first()
        .click();
      await own.getByRole("button", { name: "Yes, delete it" }).click();
      await expect(fan.getByText("This comment was deleted.")).toBeVisible();
      await expect(fan.getByText("Soon, thanks.")).toBeVisible();
      await expect(fan.getByText("One more")).toBeVisible();
      expect((await post(fan, "me/unclaim", {})).status()).toBe(200);
      await visitor.goto(at);
      await expect(visitor.getByText("Soon, thanks.")).toBeVisible();
      await expect(visitor.getByText("One more")).toHaveCount(0);
      await theirs.close();
      await visiting.close();
    });

    test("the project form on a phone, signed out and signed in @phone", async ({
      page,
      request,
    }) => {
      await page.context().clearCookies();
      await page.goto("projects/new/");
      await expect(
        page.getByRole("button", { name: "Connect GitHub" }).last(),
      ).toBeVisible();
      expect(await serious(page)).toEqual([]);
      await nextSignIn(request, owner);
      await page
        .locator("main")
        .getByRole("button", { name: "Connect GitHub" })
        .click();
      await expect(page).toHaveURL(/\/projects\/new\/$/);
      await expect(page.getByLabel("Repository")).toBeVisible();
    });

    test("when GitHub doesn't answer, the picker says so and can try again", async ({
      page,
    }) => {
      await page.route("**/api/me/repos", (r) =>
        r.fulfill({
          status: 502,
          json: { error: "github", message: "GitHub didn't answer." },
        }),
      );
      await page.getByRole("button", { name: "Choose projects" }).click();
      const dialog = page.getByRole("dialog");
      await expect(dialog.getByText("GitHub didn't answer.")).toBeVisible();
      await expect(dialog.getByRole("button", { name: "Save" })).toBeDisabled();
      await page.unroute("**/api/me/repos");
      await dialog.getByRole("button", { name: "Try again" }).click();
      await expect(dialog.getByRole("checkbox").first()).toBeVisible();
    });

    test("writes need our own origin and a valid session", async ({
      page,
      request,
    }) => {
      const r1 = await request.patch("api/me", {
        data: { dept: "IT" },
        headers: { Origin: "https://evil.example" },
      });
      expect(r1.status()).toBe(403);
      const r2 = await request.patch("api/me", {
        data: { dept: "IT" },
        headers: {
          Origin: "http://127.0.0.1:4410",
          Cookie: "s=tampered.value",
        },
      });
      expect(r2.status()).toBe(401);
      const s = (await page.context().cookies()).find(
        (c) => c.name === "s",
      )!.value;
      const r3 = await request.patch("api/me", {
        data: { dept: "Astrology" },
        headers: { Origin: "http://127.0.0.1:4410", Cookie: `s=${s}` },
      });
      expect(r3.status()).toBe(400);
      const r4 = await request.patch("api/me", {
        data: { isAdmin: true },
        headers: { Origin: "http://127.0.0.1:4410", Cookie: `s=${s}` },
      });
      expect(r4.status()).toBe(400);
    });

    test("settings on a phone @phone", async ({ page }) => {
      // every control is the header's plate: one height, square, whatever it does
      const boxes = await page
        .locator("main .px-btn, main .px-inp")
        .evaluateAll((all) =>
          all.map((e) => {
            const css = getComputedStyle(e);
            return `${e.getBoundingClientRect().height} ${css.borderRadius}`;
          }),
        );
      expect(new Set(boxes)).toEqual(new Set(["40 0px"]));
      // every section in reach, and nothing hanging off the side
      for (const name of ["About you", "Links", "Projects", "Private work"])
        await expect(page.getByRole("heading", { name })).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        ),
      ).toBeLessThanOrEqual(0);
      expect(await serious(page)).toEqual([]);
    });

    test("unclaim needs a hold, then deletes and signs out", async ({
      page,
      browser,
    }) => {
      await page.getByRole("button", { name: "Unclaim profile" }).click();
      const hold = page.getByRole("button", { name: "Hold to unclaim" });
      await hold.click(); // a tap does nothing
      await expect(page.getByRole("dialog")).toBeVisible();
      const box = (await hold.boundingBox())!;
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.waitForURL((u) => u.pathname === "/", { timeout: 5_000 });
      await page.mouse.up();
      expect(
        (await page.context().cookies()).find((c) => c.name === "s"),
      ).toBeUndefined();
      await page.goto("me/");
      await expect(
        page.getByRole("heading", { name: "Manage your profile" }),
      ).toBeVisible();
      await asVisitor(browser, ownerId, async (p) => {
        await expect(tick(p)).toHaveCount(0);
        // the project they added goes with them
        expect((await p.goto(`u/${ownerId}/p/shared/`))!.status()).toBe(404);
      });
    });
  });

test.describe
  .serial("not on the board", () => {
    test("someone not listed connects GitHub from the board, joins at once, and is celebrated @phone", async ({
      page,
      request,
      isMobile,
    }) => {
      // each project shares the database, so each brings its own newcomer
      const login = isMobile ? "Stranger-Phone" : "Stranger-Dev";
      await nextSignIn(request, { node_id: `U_${login}`, login });
      await page.goto("./");
      // on a phone the board's own button takes the header's place
      await (isMobile
        ? page.getByRole("link", { name: "See your rank" })
        : page
            .getByRole("banner")
            .getByRole("link", { name: "Connect GitHub" })
            .first()
      ).click();
      await expect(
        page.getByRole("heading", { name: "Join the board" }),
      ).toBeVisible();
      await expect(page.getByText(`@${login}`)).toBeVisible();
      expect(await serious(page)).toEqual([]);
      const join = page.getByRole("button", { name: "Join the board" });
      await page.getByLabel("Graduating in").selectOption("2029");
      await page.getByLabel("Department").selectOption("IT");
      await page.getByLabel("I'm 18 or older").check();
      await join.click();
      await expect(page).toHaveURL(/\/claim\/join\//); // the TIU box is still empty
      await page.getByLabel("I study at Techno India University").check();
      await join.click();
      await expect(
        page.getByRole("heading", { name: /You're builder no\. \d+/ }),
      ).toBeVisible();
      await expect(page.locator(".px-wl .plq")).toContainText(login);
      await expect(page.getByText("You're on the board at TIU.")).toBeVisible();
      await expect(page.locator("[data-confetti]")).toBeAttached();
      await expect(page.locator("[data-confetti]")).toHaveCount(0);
      expect(await serious(page)).toEqual([]);
      await expect(page.getByText("Working out your score")).toBeVisible();
      // the instant-join service (pipeline/src/instant.ts) answers within seconds: the page picks it up by itself
      const id = login.toLowerCase();
      // a place each: the projects share the database, so the other one's newcomer may be there already
      const at = isMobile ? 2 : 3;
      placed(`U_${login}`, { rank: at, bq: 9.4 });
      await expect(
        page.getByText(`You're #${at} of 174 on GitHub`),
      ).toBeVisible();
      expect(await serious(page)).toEqual([]);
      await page.getByRole("link", { name: "See my profile" }).click();
      await expect(page).toHaveURL(new RegExp(`/u/${id}/$`));
      await expect(
        page.getByRole("heading", { level: 1, name: "New Person" }),
      ).toBeVisible();
      await expect(page.getByText("Nothing shipped here")).toBeHidden();
      await expect(page).toHaveTitle("New Person · Builders of TIU");
      await expect(page.locator(".px-glance")).toContainText(`#${at}`);
      expect(await serious(page)).toEqual([]);
      // and on the board
      await page.goto("./");
      await expect(page.locator(".px-youchip")).toContainText(`#${at}`);
      const list = page.getByRole("list", { name: "ranked students" });
      const row = list.locator(`> li[data-rank='${at}']`);
      await expect(row).toHaveAttribute("data-id", id);
      // and for everyone, signed out: the podium, search, their page
      await page.context().clearCookies();
      await page.goto("./");
      await expect(page.locator(".px-figs li").nth(at - 1)).toContainText(
        "New Person",
      );
      await expect(list.locator(`> li[data-rank='${at + 1}']`)).toBeVisible();
      expect(await serious(page)).toEqual([]);
      await row.locator("a.px-nm").click();
      await expect(page).toHaveURL(new RegExp(`/u/${id}/?$`));
      await expect(
        page.getByRole("heading", { level: 1, name: "New Person" }),
      ).toBeVisible();
      // their page is published while someone is looking: it takes over by itself
      const address = `**/u/${id}/`;
      await page.route(address, (route) =>
        route.fulfill({
          contentType: "text/html",
          body: "<title>The whole page</title>",
        }),
      );
      const unchanged = { profiles: [], frame: false };
      await release(request, KEY, "fixture-2", unchanged);
      await expect(page).toHaveTitle("The whole page");
      await page.unroute(address);
      await release(request, KEY, "fixture", unchanged);
      await page.goto("u/someone-else/");
      await expect(page.getByText("Nothing shipped here")).toBeVisible();
      await expect(page).toHaveTitle("Page not found · Builders of TIU");
      await nextSignIn(request, { node_id: `U_${login}`, login });
      await page.goto("api/auth/start?mode=signin");
      await expect(
        page.getByText("join your page in a minute or two"),
      ).toBeVisible();
      await expect(page.locator("#about").getByLabel("Department")).toHaveValue(
        "IT",
      );
    });

    test("someone from another college joins like anyone else, without the TIU tick @phone", async ({
      page,
      request,
    }, info) => {
      const login = `elsewhere-${info.project.name}`;
      await nextSignIn(request, { node_id: `U_${login}`, login });
      await page.goto("api/auth/start?mode=signin");
      const college = page.getByLabel("College", { exact: true });
      await expect(college).toHaveValue("Techno India University");
      await college.fill("Jadavpur University");
      await expect(
        page.getByLabel("I study at Techno India University"),
      ).toHaveCount(0);
      expect(await serious(page)).toEqual([]);
      await page.getByLabel("Graduating in").selectOption("2028");
      await page.getByLabel("Department").selectOption("Other");
      await page.getByLabel("I'm 18 or older").check();
      await page.getByRole("button", { name: "Join the board" }).click();
      await expect(page).toHaveURL(/\/welcome\/$/);
      await expect(
        page.getByRole("heading", { name: /You're builder no\. \d+/ }),
      ).toBeVisible();
    });

    test("reduced motion: the same page, no confetti", async ({
      page,
      request,
    }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.clock.install();
      // it clears itself away, so looking for it afterwards would always find nothing: note it as it comes
      await page.addInitScript(() => {
        new MutationObserver(() => {
          if (document.querySelector("[data-confetti]"))
            document.documentElement.dataset.burst = "";
        }).observe(document, { childList: true, subtree: true });
      });
      await nextSignIn(request, { node_id: "U_calm", login: "calm-dev" });
      await join(page);
      await expect(
        page.getByRole("heading", { name: /You're builder no\. \d+/ }),
      ).toBeVisible();
      await page.clock.runFor(3_300); // it would have burst by now
      await expect(page.locator("html")).not.toHaveAttribute("data-burst");
    });

    test("a username that belongs to someone else on the board can't be joined with", async ({
      page,
      request,
    }) => {
      await nextSignIn(request, { node_id: "U_squatter", login: other.login });
      await join(page);
      await expect(
        page.getByText("is on the board under another GitHub account"),
      ).toBeVisible();
    });

    test("a listed person is found, and claims with one tick", async ({
      page,
      request,
    }) => {
      await nextSignIn(request, other);
      await page.goto("me/");
      await page.getByRole("link", { name: "Connect GitHub" }).last().click();
      await expect(
        page.getByRole("heading", { name: "Found you" }),
      ).toBeVisible();
      expect(
        (await page.context().cookies()).find((c) => c.name === "s"),
      ).toBeUndefined();
      await page.getByLabel("I'm 18 or older").check();
      await page.getByRole("button", { name: "Claim my profile" }).click();
      await expect(
        page.getByRole("heading", { name: /You're builder no\. \d+/ }),
      ).toBeVisible();
      expect(
        (await page.context().cookies()).find((c) => c.name === "bt_in")?.value,
      ).toBe(otherId);
      // without that answer the page still comes, with their GitHub name
      await page.route("**/api/person?*", (r) => r.abort());
      await page.goto("welcome/");
      await expect(
        page.getByRole("heading", { name: /You're builder no\. \d+/ }),
      ).toBeVisible();
      await expect(page.locator(".px-wl .plq")).toHaveText(other.login);
    });

    test("the welcome page without a session offers to connect", async ({
      page,
    }) => {
      await page.goto("welcome/");
      await expect(
        page.getByRole("heading", { name: "Connect GitHub first" }),
      ).toBeVisible();
    });
  });

test.describe("what only the pipeline may do", () => {
  test("a release needs the key, and has to be uploaded first", async ({
    request,
  }) => {
    expect((await release(request, "wrong", "fixture")).status()).toBe(404);
    expect((await release(request, KEY, "never-uploaded")).status()).toBe(409);
    expect((await release(request, KEY, "../current")).status()).toBe(400);
    expect((await release(request, KEY, "fixture")).status()).toBe(200);
  });

  test("after a release, the first to open a page gets the new one, and what it doesn't change is kept", async ({
    request,
  }) => {
    const renamed = `u/${people.at(-1)!.id}/`; // in fixture-2 (test/worker/seed.ts)
    const same = [
      `u/${otherId}/`,
      "method/",
      "coding-at-tiu/",
      "hackathons/sample-hack/",
    ];
    const paths = [
      "./",
      "leetcode/",
      "activity/",
      "students/",
      "hackathons/",
      "version.json",
      "pages.json",
      renamed,
    ];
    const isNew = async (path: string) =>
      (await (await request.get(path)).text()).includes("fixture-2");
    const named = {
      profiles: [people.at(-1)!.id],
      pages: ["/hackathons/"],
      frame: false,
    };
    // each names the release it was drawn from; opened twice, so they are kept
    for (const p of [...paths, ...same, ...paths, ...same])
      expect(await isNew(p), p).toBe(false);
    expect((await release(request, KEY, "fixture-2", named)).status()).toBe(
      200,
    );
    // `soft`: says which of them were old, not only the first
    for (const p of paths) expect.soft(await isNew(p), p).toBe(true);
    expect(await (await request.get(renamed)).text()).toContain(
      "Someone Renamed",
    );
    for (const p of same) expect.soft(await isNew(p), p).toBe(false);
    // when nobody says which changed, all are drawn again
    expect((await release(request, KEY, "fixture-2")).status()).toBe(200);
    for (const p of same) expect.soft(await isNew(p), p).toBe(true);
    expect((await release(request, KEY, "fixture")).status()).toBe(200);
    for (const p of [renamed, ...same]) expect(await isNew(p), p).toBe(false);
  });

  test("what a browser already has isn't sent again, until it changes", async ({
    request,
  }) => {
    const named = { profiles: [people.at(-1)!.id], frame: false };
    expect((await release(request, KEY, "fixture")).status()).toBe(200);
    const get = (path: string, has = "", more = {}) =>
      request.get(path, {
        headers: { ...(has && { "if-none-match": has }), ...more },
      });
    const same = `u/${otherId}/`;
    const renamed = `u/${people.at(-1)!.id}/`;
    const rsc = { RSC: "1" };
    const changing = [renamed, "version.json", "search-index.json"];
    const tags: Record<string, string> = {};
    for (const path of [same, "activity.xml", ...changing]) {
      tags[path] = (await get(path)).headers().etag!;
      // drawn just now or kept, it has one name
      const kept = await get(path);
      expect(kept.headers().etag, path).toBe(tags[path]);
      const again = await get(path, `W/${tags[path]}`);
      expect([again.status(), (await again.body()).length], path).toEqual([
        304, 0,
      ]);
      for (const h of ["etag", "vary", "cache-control", "x-frame-options"])
        expect(again.headers()[h], `${path} ${h}`).toBe(kept.headers()[h]);
    }
    // kept for an hour without asking, like a README badge
    const feed = await get("activity.xml");
    expect(feed.headers()["cache-control"]).toBe("public, max-age=3600");
    // a page and its data share an address, not a name
    const data = await get(same, tags[same], rsc);
    expect(data.status()).toBe(200);
    expect((await get(same, data.headers().etag)).status()).toBe(200);
    expect((await get(same, data.headers().etag, rsc)).status()).toBe(304);
    // what isn't there, what has moved and what is private never "haven't changed"
    expect((await get("no-such-page/", "*")).status()).toBe(404);
    const moved = await request.get(same.slice(0, -1), {
      headers: { "if-none-match": "*" },
      maxRedirects: 0,
    });
    expect(moved.status()).toBe(308);
    expect((await get("api/me", "*")).status()).not.toBe(304);

    expect((await release(request, KEY, "fixture-2", named)).status()).toBe(
      200,
    );
    for (const path of changing)
      expect((await get(path, tags[path])).status(), path).toBe(200);
    expect((await get(same, tags[same])).status()).toBe(304);
    expect((await release(request, KEY, "fixture")).status()).toBe(200);
  });

  test("nobody outside can have pages drawn again", async ({ request }) => {
    const page = await (await request.get("")).text();
    // which build it is stands in every page, so it is no secret
    const id = page.match(/\\"b\\":\\"([\w-]+)\\"/)?.[1];
    expect(id).toBeTruthy();
    for (const path of [
      "internal/revalidate",
      "internal/revalidate/",
      "%69nternal/revalidate/",
      `_next/data/${id}/internal/revalidate.json`,
    ]) {
      const r = await request.post(path, {
        data: { tags: ["release"] },
      });
      expect(r.status()).toBe(404);
    }
  });
});
