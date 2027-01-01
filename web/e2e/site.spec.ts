import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import AxeBuilder from "@axe-core/playwright";
import {
  expect,
  type Page,
  type Request,
  type Route,
  test,
} from "@playwright/test";

// `dist:fixture` builds with claims on unless told otherwise. Read from the switch, not from the page: a page that lost
// its account button must fail these tests, not skip them
const CLAIMS = (process.env.NEXT_PUBLIC_CLAIMS ?? "1") === "1";

const errorsOf = (page: Page) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // with its address: "failed to load a resource" alone doesn't say which
  page.on(
    "console",
    (m) =>
      m.type() === "error" && errors.push(`${m.text()} ${m.location().url}`),
  );
  return errors;
};

test("board renders ranked rows, podium and tabs with no errors @smoke @phone", async ({
  page,
}) => {
  const errors = errorsOf(page);
  await page.goto("./");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    /Where TIU ships/,
  );
  await expect(
    page.getByRole("navigation", { name: "Boards" }).getByRole("link"),
  ).toHaveCount(2); // GitHub and LeetCode (the Graduates tab was dropped on 22 Dec 2026)
  await expect(
    page
      .getByRole("list", { name: "ranked students" })
      .locator("> li[data-id]"),
  ).toHaveCount(50);
  // level dividers sit inside the list, one per level present in the first 50
  await expect(
    page
      .getByRole("list", { name: "ranked students" })
      .locator("> li.px-band")
      .first(),
  ).toContainText("Top");
  // the top three stand on the ghat steps in the hero band
  await expect(page.locator(".px-figs li")).toHaveCount(3);
  // the side panels (on phones they follow the list)
  await expect(page.locator("#week-title")).toBeAttached();
  await expect(page.locator("#levels-title")).toBeAttached();
  expect(errors).toEqual([]);
});

test("styles are intact: responsive rows and no stray 'You' badges @smoke @phone", async ({
  page,
  isMobile,
}) => {
  // guards against a broken stylesheet (e.g. Tailwind scanning build output), which tests on behaviour alone miss
  await page.goto("./");
  const first = page
    .getByRole("list", { name: "ranked students" })
    .locator("> li[data-id]")
    .first();
  await expect(first.locator(".px-you")).toBeHidden();
  // the last-7-days strip shows on desktop and gives way to the "why" line on phones: only true when the
  // responsive CSS loaded
  await expect(first.locator(".px-wk7")).toBeVisible({ visible: !isMobile });
  await expect(first.locator(".px-why")).toBeVisible();
  const line = await first
    .locator(".px-row")
    .evaluate((el) => getComputedStyle(el).borderBottomColor);
  expect(line).toBe("rgb(231, 231, 235)");
});

test("layout holds from small phones to wide screens: no sideways scroll, square photos, whole podium names @phone", async ({
  page,
}) => {
  test.slow(); // five pages at eleven widths
  await page.goto("./");
  const profile = await page
    .locator(".px-row a.px-nm")
    .first()
    .getAttribute("href");
  for (const path of [
    "./",
    "./leetcode/",
    "./activity/",
    "./method/",
    profile,
  ]) {
    if (path !== "./") await page.goto(path ?? "./");
    for (const width of [
      320, 375, 390, 641, 768, 801, 901, 961, 1024, 1081, 1440,
    ]) {
      await page.setViewportSize({ width, height: 800 });
      const faults = await page.evaluate(() => {
        const out: string[] = [];
        const root = document.documentElement;
        if (root.scrollWidth > root.clientWidth) out.push("sideways scroll");
        for (const el of document.querySelectorAll(
          ".px-av, .px-pav, .px-face",
        )) {
          const { width: w, height: h } = el.getBoundingClientRect();
          if (Math.abs(w - h) > 0.5) out.push(`photo ${w}x${h}`);
        }
        for (const el of document.querySelectorAll(".px-figs .nm"))
          if (el.scrollWidth > el.clientWidth + 1)
            out.push(`cut name ${el.textContent}`);
        return out;
      });
      expect(faults, `${path} at ${width}px`).toEqual([]);
    }
  }
});

for (const [board, path] of [
  ["GitHub", "./"],
  ["LeetCode", "./leetcode/"],
] as const)
  test(`the cat on ${board} stays on its card when the card narrows, so the page never grows sideways`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 901, height: 800 });
    await page.goto(path);
    // the shipped HTML's toolbar has no switch: once it is there, the page's code has read the URL. The card beside
    // the board is redrawn around then, so a scroll that lands on the old one is tried again.
    await expect(page.locator(".tools > .px-tabs")).toBeVisible();
    await expect(async () => {
      await page.locator(".has-cat").scrollIntoViewIfNeeded(); // it is only there once it is near the screen
      await expect(page.locator(".px-cat-body")).toHaveCount(1, {
        timeout: 3_000,
      }); // one cat, on either board
    }).toPass();
    // the card narrows with no resize event, so nothing puts the cat back: it has to follow by itself
    const over = await page.evaluate(() => {
      const card = document.querySelector<HTMLElement>(".has-cat");
      const cat = document.querySelector(".px-cat-body");
      if (!card || !cat) return "no cat";
      card.style.width = "300px";
      return Math.max(
        0,
        cat.getBoundingClientRect().right - card.getBoundingClientRect().right,
      );
    });
    expect(over).toBe(0);
  });

test("the site makes no third-party requests (privacy: ADR 0005) @smoke", async ({
  page,
}) => {
  const foreign: string[] = [];
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (u.hostname !== "127.0.0.1" && !u.protocol.startsWith("data"))
      foreign.push(r.url());
  });
  for (const path of ["./", "leetcode/", "method/", "activity/"]) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
  }
  expect(foreign).toEqual([]);
});

test("level filter narrows the board and lives in the URL", async ({
  page,
}) => {
  await page.goto("./");
  await page.getByRole("button", { name: /^Filter/ }).click();
  await page.getByRole("checkbox", { name: "Strong" }).check();
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/level=strong/);
  const rows = page
    .getByRole("list", { name: "ranked students" })
    .locator("> li[data-id]");
  // the filter popover closes on Escape; the list updates through CSS
  await expect(page.locator("#board-filter")).toBeHidden();
  const visible = rows.filter({ visible: true });
  // not list-item, or Chrome is slow to hide the rows of a long board (.px-lb > li in pixel.css)
  await expect(visible.first()).toHaveCSS("display", "block");
  // only Strong people, and as many as the page says; no fixed number, since the board keeps growing
  await expect(
    page
      .getByRole("list", { name: "ranked students" })
      .locator('> li[data-id]:not([data-level="strong"])')
      .filter({ visible: true }),
  ).toHaveCount(0);
  await expect
    .poll(async () => {
      const said = (await page.locator("body").innerText()).match(
        /(\d+)\s+of\s+(\d+)\s+shown/,
      );
      const n = await visible.count();
      return n > 0 && Number(said?.[1]) === n && n < Number(said?.[2]);
    })
    .toBe(true);
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Remove filter Strong" }),
  ).toBeVisible();
});

test("find yourself: search opens with / and goes to a profile @phone", async ({
  page,
  isMobile,
}) => {
  await page.goto("./");
  const dialog = page.getByRole("dialog");
  // The shortcut and the button only work once the page has hydrated; on a loaded machine a
  // press can land before that, so retry until the palette is actually open.
  await expect(async () => {
    if (isMobile)
      await page.getByRole("button", { name: /Find a student/ }).click();
    else await page.keyboard.press("/");
    await expect(dialog).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 20_000 });
  // the list arrives with the search index, fetched on first open
  const first = dialog.getByRole("option").first();
  await expect(first).toBeVisible({ timeout: 15_000 });
  const name = (await first.locator(".nm").textContent())?.trim() ?? "";
  const input = dialog.getByRole("combobox");
  await input.fill(name);
  // Wait for the list to filter and select a match before Enter; under load the keypress
  // could otherwise land on the pre-filter selection or before cmdk re-renders.
  await expect(dialog.getByRole("option", { selected: true })).toContainText(
    name,
  );
  await input.press("Enter");
  await expect(page).toHaveURL(/\/u\/[a-z0-9-]+\/?$/, { timeout: 15_000 });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
});

test("search draws a few people at first, and everyone can still be reached @phone", async ({
  page,
  request,
  isMobile,
}) => {
  const all: { id: string }[] = await (
    await request.get("search-index.json")
  ).json();
  // a slow phone hands an observer several reports at once, the oldest first: that one must not be taken for the truth
  await page.addInitScript(() => {
    const Real = window.IntersectionObserver;
    window.IntersectionObserver = class extends Real {
      constructor(
        seen: IntersectionObserverCallback,
        options?: IntersectionObserverInit,
      ) {
        const old = { isIntersecting: false } as IntersectionObserverEntry;
        super(
          (now, me) => seen(options?.root ? [old, ...now] : now, me),
          options,
        );
      }
    };
  });
  await page.goto("./");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: /Find a student/ }).click();
  const options = page.getByRole("dialog").getByRole("option");
  const input = page.getByRole("dialog").getByRole("combobox");
  await expect(options.first()).toBeVisible();
  expect(await options.count()).toBeLessThan(all.length);
  await expect(options.first()).toHaveAttribute(
    "aria-setsize",
    String(all.length),
  );

  // down to the last person, as a finger or a wheel gets there
  const last = page.locator(`[data-value="all:${all.at(-1)!.id}"]`);
  await expect(async () => {
    await options.last().scrollIntoViewIfNeeded();
    await expect(last).toBeInViewport({ timeout: 100 });
  }).toPass();
  await expect(options).toHaveCount(all.length);

  // a key starts over from the top, and clearing it brings back the order by rank
  await input.press("a");
  await expect(options.first()).toHaveAttribute("aria-selected", "true");
  await expect(options.first()).toBeInViewport();
  await input.press("Backspace");
  const top = page.locator(`[data-value="all:${all[0].id}"]`);
  await expect(options.first()).toHaveAttribute(
    "data-value",
    `all:${all[0].id}`,
  );
  await expect(top).toBeInViewport();
  expect(
    (await new AxeBuilder({ page }).include(".px-pal").analyze()).violations,
  ).toEqual([]);

  if (isMobile) return;
  // the ends of the list, without drawing everyone between them
  await input.press("End");
  await expect(last).toHaveAttribute("aria-selected", "true");
  await expect(last).toBeInViewport();
  expect(await options.count()).toBeLessThan(all.length);
  await input.press("Home");
  await expect(top).toHaveAttribute("aria-selected", "true");
  await expect(top).toBeInViewport();
  // and back up from the end
  await input.press("End");
  await expect(async () => {
    await options.first().scrollIntoViewIfNeeded();
    await expect(top).toBeInViewport({ timeout: 100 });
  }).toPass();
  await input.press("ArrowUp");
  await expect(
    page.locator(`[data-value="all:${all.at(-2)!.id}"]`),
  ).toBeInViewport();
});

test("on a phone, search's code is already there when you tap @phone", async ({
  page,
  isMobile,
}) => {
  test.skip(
    !isMobile,
    "with a mouse it comes when the pointer reaches the button",
  );
  const scripts: string[] = [];
  page.on("request", (r) => {
    if (r.resourceType() === "script") scripts.push(r.url());
  });
  // fetched once the page is idle, at the latest 4 s after it loaded; the palette's own code has its field's name in it
  const code = page.waitForResponse(
    async (r) =>
      r.request().resourceType() === "script" &&
      (await r.text()).includes("student-search"),
    { timeout: 8_000 },
  );
  await page.goto("./");
  await code;
  await page.waitForLoadState("networkidle");
  const before = scripts.length;
  const dialog = page.getByRole("dialog");
  await page.getByRole("button", { name: /Find a student/ }).click();
  await expect(dialog).toBeVisible();
  expect(scripts.slice(before)).toEqual([]);
});

test("'This is me' (or the signed-in owner) pins the person on the board", async ({
  page,
  request,
}) => {
  // below the podium, and not claimed yet: who is where changes with the day the sample students are made
  const rows: { id: string; rank: number | null; claimed: boolean }[] = await (
    await request.get("rows/github")
  ).json();
  const who = rows.find((r) => (r.rank ?? 0) >= 6 && !r.claimed)!;
  await page.goto("./");
  const firstRow = page
    .getByRole("list", { name: "ranked students" })
    .locator(`> li[data-id="${who.id}"]`)
    .getByRole("link")
    .first();
  const name = (await firstRow.locator("b").first().textContent())
    ?.replace(/You$/, "")
    .trim();
  await firstRow.click();
  await expect(page).toHaveURL(/\/u\/[a-z0-9-]+\/?$/);
  const claim = page.getByRole("link", { name: "Claim profile", exact: true });
  const meButton = page.getByRole("button", { name: "This is me" });
  await expect(claim.or(meButton)).toBeVisible();
  if (await claim.isVisible()) {
    // claims switched on: "you" comes from the signed-in owner's cookie (docs/specs/claim-profile.md)
    const id = new URL(page.url()).pathname.split("/").filter(Boolean).pop()!;
    await expect(claim).toHaveAttribute("href", `/claim/${id}/`);
    await page.context().addCookies([
      {
        name: "bt_in",
        value: id,
        domain: new URL(page.url()).hostname,
        path: "/",
      },
    ]);
  } else {
    await meButton.click();
    await expect(
      page.getByRole("button", { name: "This is you" }),
    ).toHaveAttribute("aria-pressed", "true");
  }
  await page.goto("./");
  // the row marked as yours, and the toolbar chip that goes to it
  const mine = page.locator(`[data-board-list] > li[data-name="${name}"]`);
  await expect(mine.locator(".px-you")).toBeVisible();
  const chip = page.getByRole("button", { name: "go to your row" });
  await expect(chip).toContainText(`#${who.rank}`);
  await chip.click();
  await expect(mine.locator(".px-nm")).toBeFocused();
  await expect(mine).toBeInViewport();
});

test("the board says how far you rose since your last visit, and nothing when you fell @phone", async ({
  page,
  request,
}) => {
  const errors = errorsOf(page);
  const rows = await (await request.get("rows/github")).json();
  const me = rows.find((r: { rank: number | null }) => r.rank === 6);
  await page.goto("./");
  const from = (rank: number) =>
    page.evaluate(
      ([id, rank]) => {
        localStorage.setItem("standings:me", String(id));
        localStorage.setItem(
          "standings:rank:github",
          JSON.stringify({ id, rank, at: Date.now() - 86_400_000 }),
        );
      },
      [me.id, rank] as const,
    );
  const line = page.locator(".px-rise");
  await from(9);
  await page.reload();
  await expect(line).toHaveText(/^3places up since your last visit\./);
  await page.reload(); // the same visit
  await expect(line).toBeVisible();
  await from(2);
  await page.reload();
  await expect(page.locator(".px-youchip")).toContainText("#6");
  await expect(line).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("the 'You' chip: draws the rest of the board to reach a far row, and opens the profile when a filter hides it", async ({
  page,
}) => {
  await page.goto("./");
  const rows: { id: string; level: string; rank: number }[] = await (
    await page.request.get("./rows/github")
  ).json();
  const far = rows[59];
  await page.evaluate((id) => localStorage.setItem("standings:me", id), far.id);
  await page.reload();
  const row = page.locator(`[data-board-list] > li[data-id="${far.id}"]`);
  await expect(row).toHaveCount(0);
  await page
    .getByRole("button", { name: `You #${far.rank} go to your row` })
    .click();
  await expect(row).toBeInViewport();
  await expect(row.locator(".px-nm")).toBeFocused();

  const other = rows.find((r) => r.level !== far.level)!.level;
  await page.goto(`./?level=${other}`);
  await expect(
    page.getByRole("link", { name: "open your profile" }),
  ).toHaveAttribute("href", new RegExp(`/u/${far.id}/?$`));
});

test("a press on the filters draws no row again; Everyone draws only who it adds", async ({
  page,
}) => {
  await page.goto("./");
  await page.getByRole("button", { name: /^Show all/ }).click();
  const rows = page.locator("#board-more .px-row");
  await expect(rows.first()).toBeVisible();
  // React leaves new props on an element each time it draws it
  type Kept = Element & { was?: unknown };
  const drawn = (mark: boolean) =>
    rows.evaluateAll((all: Kept[], mark) => {
      const n = { again: 0, same: 0, added: 0 };
      for (const e of all) {
        const key = Object.keys(e).find((k) => k.startsWith("__reactProps$"));
        const props = (e as unknown as Record<string, unknown>)[key as string];
        if (!props) throw new Error("React keeps its props elsewhere now");
        if (mark) e.was = props;
        n[!e.was ? "added" : e.was === props ? "same" : "again"]++;
      }
      return n;
    }, mark);
  const { same } = await drawn(true);
  expect(same).toBeGreaterThan(20);

  const level = page.locator("#board-filter input[value=strong]");
  for (const on of [true, false]) {
    await level.evaluate((e: HTMLInputElement) => e.click());
    // the second drawing comes with the URL
    await expect(page).toHaveURL(on ? /level=strong/ : /^[^?]*$/);
    await expect(level).toBeChecked({ checked: on });
    expect(await drawn(false)).toEqual({ again: 0, same, added: 0 });
  }

  await page
    .getByRole("group", { name: "who to show" })
    .getByText("Everyone")
    .click();
  await expect(page).toHaveURL(/show=everyone/);
  await expect(page.locator("#board-more [data-resting]")).not.toHaveCount(0);
  const { added, ...old } = await drawn(false);
  expect(old).toEqual({ again: 0, same });
  expect(added).toBeGreaterThan(50);
});

test("Active is the default; Everyone adds the resting, without a rank, and lives in the URL @smoke @phone", async ({
  page,
}) => {
  test.slow(); // the accessibility scan reads every resting person's row, hundreds of them on the real board
  const all: { id: string; rank: number | null }[] = await (
    await page.request.get("./rows/github")
  ).json();
  const resting = all.filter((r) => r.rank == null);
  expect(resting.length).toBeGreaterThan(0);
  await page.goto("./");
  const rows = page.locator("[data-board-list] > li[data-id]:visible");
  await expect(rows).toHaveCount(50);
  await expect(page.locator("li[data-resting]")).toHaveCount(0);
  // every count of people on the page is of whoever the board is showing
  const counted = async (n: number) => {
    await expect(page.locator(".px-lede .px-num")).toHaveText(String(n));
    await expect(
      page.getByRole("navigation", { name: "Boards" }).locator("a.on small"),
    ).toHaveText(String(n));
    await expect(page.locator("#levels-title")).toHaveText(
      `Where the ${n} stand`,
    );
  };
  await counted(all.length - resting.length);
  await page
    .getByRole("group", { name: "who to show" })
    .getByText("Everyone")
    .click();
  await expect(page).toHaveURL(/show=everyone/);
  await expect(rows).toHaveCount(all.length);
  await counted(all.length);
  const rest = page.locator("li[data-resting]");
  await expect(rest).toHaveCount(resting.length);
  await expect(rest.first()).toContainText("Resting");
  const a11y = await new AxeBuilder({ page })
    .include("[data-board-list]:not(#board-list)")
    .analyze();
  expect(a11y.violations).toEqual([]);
  await page.getByText("Active", { exact: true }).click();
  await expect(rows).toHaveCount(50);
  await counted(all.length - resting.length);
  // a resting person's profile says so, and how they come back
  await page.goto(`./u/${resting[0].id}/`);
  await expect(page.locator(".px-stats")).toContainText("Resting");
});

test("a profile photo opens large, and closes with the button, Escape or a press outside", async ({
  page,
  request,
}) => {
  const all: { id: string; name: string; avatar: boolean }[] = await (
    await request.get("search-index.json")
  ).json();
  const who = all.find((p) => p.avatar);
  await page.goto(`u/${who?.id}/`);
  const face = page.locator("button.px-face");
  const dialog = page.getByRole("dialog", { name: who?.name });
  const photo = dialog.getByRole("img");
  for (const close of [
    () => dialog.getByRole("button", { name: "Close" }).click(),
    () => page.keyboard.press("Escape"),
    () => page.mouse.click(5, 5),
  ]) {
    await face.click();
    await expect(dialog).toBeVisible();
    await expect(photo).toHaveJSProperty("complete", true);
    expect(
      await photo.evaluate((i: HTMLImageElement) => i.naturalWidth),
    ).toBeGreaterThan(0);
    await close();
    await expect(dialog).toBeHidden();
    await expect(face).toBeFocused();
  }
});

test("a claimed person has the blue tick on the board and on their profile", async ({
  page,
}) => {
  const all: { id: string; rank: number | null; claimed: boolean }[] = await (
    await page.request.get("./rows/github")
  ).json();
  const who = all.find((r) => r.claimed && r.rank && r.rank <= 50);
  const tick = { name: /^Claimed/ };
  await page.goto("./");
  await expect(
    page
      .locator(`#board-list > li[data-id="${who!.id}"]`)
      .getByRole("img", tick),
  ).toBeVisible();
  await page.goto(`./u/${who!.id}/`);
  await expect(
    page.getByRole("heading", { level: 1 }).getByRole("img", tick),
  ).toBeVisible();
});

test("a profile opens simple, and 'All stats' adds the rest, sticks and can be linked @phone", async ({
  page,
}) => {
  await page.goto("./");
  const href = await page
    .locator("#board-list a[href*='/u/']")
    .first()
    .getAttribute("href");
  await page.goto(href!);
  const how = page.getByRole("group", { name: "how much to show" });
  const points = page.getByRole("heading", { name: "Where the points come" });
  await expect(page.getByRole("heading", { name: "Activity" })).toBeVisible();
  await expect(points).toBeHidden();
  await how.getByText("All stats").click();
  await expect(points).toBeVisible();
  await expect(page).toHaveURL(/view=all/);
  const a11y = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
    .analyze();
  expect(a11y.violations.map((v) => v.id)).toEqual([]);
  // the choice is remembered on the next visit
  await page.goto(href!);
  await expect(points).toBeVisible();
  // the page shows it an instant before the switch does, and a press on "Simple" in between can be lost
  await expect(how.getByLabel("All stats")).toBeChecked();
  await how.getByText("Simple").click();
  await expect(points).toBeHidden();
  await expect(page).not.toHaveURL(/view=/);
  // a link to all stats wins over that choice
  await page.goto(`${href}?view=all`);
  await expect(points).toBeVisible();
  // rank over time leads with today's rank, in words
  await expect(
    page.getByText(
      /^#\d+ now, ((up|down) \d+ places? since|the same as on) \d+ \w+\.$/,
    ),
  ).toBeVisible();
  // the choice is about profiles: the board keeps its own "show more"
  await page.getByRole("link", { name: "Builders of TIU" }).first().click();
  await expect(page.locator(".px-more button").first()).toBeVisible();
});

test("pages look the same with the CSS they carry as with the full stylesheets @phone", async ({
  browser,
  baseURL,
  viewport,
}) => {
  // scripts/sheets.ts drops the rules it thinks nothing uses: a wrong guess would show here
  const context = await browser.newContext({
    baseURL,
    viewport,
    javaScriptEnabled: false,
    reducedMotion: "reduce", // two looks at a moving drawing never match
  });
  const page = await context.newPage();
  const look = async (path: string, full: boolean) => {
    await page.route("**/*", async (route) => {
      if (route.request().resourceType() !== "document")
        return route.continue();
      const response = await route.fetch();
      const html = await response.text();
      await route.fulfill({
        response,
        // the full stylesheets are still named in the page, switched off
        body: full
          ? html
              .replace(
                /<style>[\s\S]*?<\/style>(?=<link rel="stylesheet")/g,
                "",
              )
              .replaceAll(' media="not all" disabled=""/>', "/>")
          : html,
      });
    });
    await page.goto(path);
    const files = await page.evaluate(
      () => [...document.styleSheets].filter((s) => s.href).length,
    );
    const all = await page.evaluate(() =>
      [...document.body.querySelectorAll("*")].map((e) => {
        const b = e.getBoundingClientRect();
        const s = getComputedStyle(e);
        return `${e.tagName}.${e.getAttribute("class")} ${[b.x, b.y, b.width, b.height].map(Math.round)} ${s.font} ${s.color} ${s.backgroundColor} ${s.display} ${s.visibility}`;
      }),
    );
    await page.unrouteAll();
    return { files, all };
  };
  await page.goto("./");
  const profile = await page
    .locator("#board-list a[href*='/u/']")
    .first()
    .getAttribute("href");
  for (const path of ["./", "./leetcode/", "./activity/", profile!]) {
    const own = await look(path, false);
    const full = await look(path, true);
    expect([own.files, full.files > 0]).toEqual([0, true]);
    expect(own.all.filter((x, i) => x !== full.all[i])).toEqual([]);
  }
  await context.close();
});

test("looping icons play on screen, one whole picture at a time, and stand still elsewhere", async ({
  page,
}) => {
  await page.goto("./activity/");
  const icons = page.locator("main .px-loop[data-anim='top']");
  const playing = page.locator("main .px-loop[data-on]");
  await expect(playing.first()).toBeAttached();
  // far down the page nothing has begun, and only the first picture is there
  const last = icons.last();
  await expect(last).not.toHaveAttribute("data-on");
  await expect(last.locator(".px-ff")).toHaveCSS("display", "none");
  await expect(last.locator("svg")).toHaveCSS("transform", "none");

  await last.scrollIntoViewIfNeeded();
  await expect(last).toHaveAttribute("data-on");
  const seen = await last.evaluate(
    (icon) =>
      new Promise<number[]>((done) => {
        const strip = icon.querySelector("svg") as SVGSVGElement;
        const seen: number[] = [];
        const until = performance.now() + 3500; // a little over one round
        const look = () => {
          const { m41 } = new DOMMatrix(getComputedStyle(strip).transform);
          const now = Math.abs(m41) / 18; // a picture and the gap after it
          if (now !== seen.at(-1)) seen.push(now);
          if (performance.now() < until) requestAnimationFrame(look);
          else done(seen);
        };
        look();
      }),
  );
  expect(seen.length).toBeGreaterThan(4);
  expect(seen.filter((n) => !Number.isInteger(n) || n < 0 || n > 10)).toEqual(
    [],
  );

  // it is still at once when motion is turned off, and goes on after
  const moving = () =>
    last.evaluate((i) => i.getAnimations({ subtree: true }).length);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(moving).toBe(0);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect.poll(moving).toBe(1);

  // and it stops once it is out of sight
  await page.evaluate(() => scrollTo(0, 0));
  await expect(last).not.toHaveAttribute("data-on");
  expect(await moving()).toBe(0);
});

// On a slow line the page gives up waiting for its script and lets every icon loop as plain CSS (step-loops.tsx).
test("looping icons far down the page stand still again when the script comes very late", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const later = window.setTimeout;
    window.setTimeout = ((fn: () => void, ms?: number, ...rest: []) =>
      later(fn, ms === 8000 ? 0 : ms, ...rest)) as typeof setTimeout;
  });
  let start = () => {};
  const late = new Promise<void>((r) => {
    start = r;
  });
  await page.route("**/_next/static/chunks/*.js", (route) =>
    late.then(() => route.continue()),
  );
  await page.goto("./activity/", { waitUntil: "commit" });
  const last = page.locator("main .px-loop[data-anim='top']").last();
  const loops = () =>
    last.evaluate((icon) => icon.getAnimations({ subtree: true }).length);
  await expect.poll(loops).toBeGreaterThan(0);
  start();
  await expect(page.locator(".px-loop[data-on]").first()).toBeAttached();
  await expect.poll(loops).toBe(0);
  await last.scrollIntoViewIfNeeded();
  await expect(last).toHaveAttribute("data-on");
  expect(await loops()).toBeGreaterThan(0);
});

// A running animation makes Chrome hold every touch until the next refresh, so none is left running (step-loops.tsx).
test("icons go by the page's clock, together down the page, and rest between pictures", async ({
  page,
}) => {
  await page.goto("./activity/");
  const icons = page.locator("main .px-loop[data-anim='top']");
  await expect(icons.first()).toHaveAttribute("data-on");
  await page.waitForTimeout(700); // the next ones begin at another moment
  await icons.nth(1).scrollIntoViewIfNeeded();
  await expect(icons.nth(1)).toHaveAttribute("data-on");
  await icons.first().evaluate((icon) => {
    // both on screen for the comparison, wherever the rows are
    const row = icon.closest("li") as HTMLElement;
    row.style.cssText = "position:fixed;top:80px;left:0;z-index:99";
  });
  await expect(icons.first()).toHaveAttribute("data-on");
  const states = await icons.evaluateAll((all) =>
    all
      .slice(0, 2)
      .flatMap((i) => i.getAnimations({ subtree: true }))
      .map((a) => a.playState),
  );
  expect(states).toEqual(["paused", "paused"]);
  const seen = await icons.evaluateAll(
    (all) =>
      new Promise<string[]>((done) => {
        const strips = all
          .slice(0, 2)
          .map((icon) => icon.querySelector("svg") as SVGSVGElement);
        const seen = new Set<string>();
        const until = performance.now() + 3500;
        const look = () => {
          seen.add(
            strips
              .map((s) => new DOMMatrix(getComputedStyle(s).transform).m41)
              .join(" "),
          );
          if (performance.now() < until) requestAnimationFrame(look);
          else done([...seen]);
        };
        look();
      }),
  );
  expect(seen.length).toBeGreaterThan(4);
  expect(seen.filter((s) => !/^(-?\d+) \1$/.test(s))).toEqual([]);
});

/** Every script waits until the function this gives is called: after the press. */
async function holdScripts(page: Page) {
  let start = () => {};
  const pressed = new Promise<void>((r) => {
    start = r;
  });
  await page.unrouteAll();
  await page.route("**/_next/static/chunks/*.js", (route) =>
    pressed.then(() => route.continue()),
  );
  return start;
}

test("a press before the page's scripts have started still counts @phone", async ({
  page,
}) => {
  let start = await holdScripts(page);
  await page.goto("./", { waitUntil: "commit" });
  const href = await page
    .locator("#board-list a[href*='/u/']")
    .first()
    .getAttribute("href");
  await page.getByRole("button", { name: "Find a student" }).first().click();
  await expect(page.getByRole("dialog")).toBeHidden();
  start();
  await expect(page.getByRole("dialog")).toBeVisible();

  start = await holdScripts(page);
  await page.goto(href!, { waitUntil: "commit" });
  const points = page.getByRole("heading", { name: "Where the points come" });
  await page
    .getByRole("group", { name: "how much to show" })
    .getByText("All stats")
    .click();
  await expect(points).toBeHidden();
  start();
  await expect(points).toBeVisible();
});

// once the page has started, another button stands in the place of the one that was pressed
test("a press before the scripts have started counts on a button that is drawn anew @phone", async ({
  page,
}) => {
  let start = await holdScripts(page);
  await page.goto("./", { waitUntil: "commit" });
  await page.getByRole("button", { name: /^Show all/ }).click();
  start();
  await expect(page.locator("#board-more .px-row").first()).toBeVisible();

  start = await holdScripts(page);
  await page.goto("./projects/", { waitUntil: "commit" });
  const kind = page
    .getByRole("group", { name: "Show projects for" })
    .getByRole("button")
    .nth(1);
  await kind.click();
  await expect(kind).toHaveAttribute("aria-pressed", "false");
  start();
  await expect(kind).toHaveAttribute("aria-pressed", "true");
  await expect(page).toHaveURL(/[?]for=/);
});

test("a press on Show all in the instant React starts still counts", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const marked = (e: object, mark: string) =>
      Object.keys(e).some((k) => k.startsWith(mark));
    const look = () => {
      // React has the page, and the button that stands there isn't one of its own yet
      if (!marked(document, "__reactContainer$")) return setTimeout(look);
      const button = [...document.querySelectorAll("button")].find((b) =>
        b.textContent?.startsWith("Show all"),
      );
      if (button && !marked(button, "__reactProps$")) {
        button.click();
        document.documentElement.dataset.pressed = "";
      }
    };
    look();
  });
  await page.goto("./");
  await expect(page.locator("html")).toHaveAttribute("data-pressed", "");
  await expect(page.locator("#board-more .px-row").first()).toBeVisible();
});

test("a press on Simple in the instant the profile's switch starts still counts", async ({
  page,
}) => {
  await page.goto("./");
  const href = await page
    .locator("#board-list a[href*='/u/']")
    .first()
    .getAttribute("href");
  await page.evaluate(() =>
    localStorage.setItem("standings:profile-view", "all"),
  );
  await page.addInitScript(() => {
    let set = 0;
    new MutationObserver(() => {
      // set before the first paint, then by the switch as it starts; the switch marks "All stats" only after that
      if (++set === 2)
        document
          .querySelector<HTMLElement>(".px-view input[value=simple]")
          ?.click();
    }).observe(document, {
      attributeFilter: ["data-view"],
      subtree: true,
    });
  });
  await page.goto(href!);
  const how = page.getByRole("group", { name: "how much to show" });
  const points = page.getByRole("heading", { name: "Where the points come" });
  await expect(how.getByLabel("Simple")).toBeChecked();
  await expect(points).toBeHidden();
  // and the arrow keys work it too
  await how.getByLabel("Simple").press("ArrowRight");
  await expect(points).toBeVisible();
});

test("methodology renders the published scoring rules", async ({ page }) => {
  await page.goto("method/");
  await expect(
    page.getByRole("heading", { name: "GitHub score (0–100 points)" }),
  ).toBeVisible();
  await expect(
    page.getByRole("table").filter({ hasText: "Outside contributions" }),
  ).toHaveCount(1);
});

test("a press while the page's scripts are starting counts once @phone", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "the menu is on phones");
  // the moment React takes the page over, before it has reached the button
  await page.addInitScript(() => {
    const wait = setInterval(() => {
      const menu = document.querySelector<HTMLElement>(".px-mm-btn");
      const taken = Object.keys(document).some((k) =>
        k.startsWith("__reactContainer$"),
      );
      if (!menu || !taken) return;
      clearInterval(wait);
      menu.click();
      document.documentElement.dataset.pressed = "";
    }, 1);
  });
  await page.goto("./");
  await expect(page.locator("html[data-pressed]")).toBeAttached();
  const menu = page.locator(".px-mm-btn");
  await expect(menu).toHaveAttribute("aria-expanded", "true");
  await page.waitForTimeout(500); // a second press would have come by now
  await expect(menu).toHaveAttribute("aria-expanded", "true");
});

test("the method's contents jump to each section and mark the one being read @phone", async ({
  page,
  isMobile,
}) => {
  await page.goto("method/");
  const contents = page.getByRole("navigation", { name: "On this page" });
  await expect(contents).toHaveCount(1); // the rail or the phone's row, never both
  const list = contents.locator("details");
  const names = await contents.locator("a").allTextContents();
  expect(names.length).toBeGreaterThan(5);
  for (const name of names) {
    if (isMobile) await contents.getByText("On this page").click();
    const link = contents.getByRole("link", { name, exact: true });
    await link.click();
    const id = new URL(page.url()).hash;
    await expect(page.locator(id)).toBeInViewport();
    if (isMobile) await expect(list).not.toHaveAttribute("open");
    else await expect(link).toHaveAttribute("aria-current", "location");
    if (isMobile) await page.evaluate(() => scrollTo(0, 0));
  }
});

test("activity feed: grouped by day, the side card links to it, chips filter by kind", async ({
  page,
}) => {
  const errors = errorsOf(page);
  await page.goto("./");
  await page
    .locator("section[aria-labelledby=feed-title]")
    .getByRole("link", { name: "All activity" })
    .click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "What TIU is building",
  );
  const rows = page.locator("#feed-list .px-fd-row");
  expect(await rows.count()).toBeGreaterThan(0);
  // every row names a person and links to their profile
  await expect(rows.first().locator("a.px-fd-who")).toHaveAttribute(
    "href",
    /\/u\//,
  );
  // pick the first kind chip: only that kind stays visible, all of it, and the URL says so
  const chip = page
    .locator(
      ".px-fd-chips button[data-k=pr], .px-fd-chips button[data-k=shipped]",
    )
    .first();
  await chip.click();
  await expect(page).toHaveURL(/kind=/);
  const kind = new URL(page.url()).searchParams.get("kind")!;
  const visible = page.locator("#feed-list .px-fd-row:visible");
  const feed: { kind: string }[] = await (
    await page.request.get("feed.json")
  ).json();
  const ofKind = feed.filter((e) => e.kind === kind).length;
  await expect(visible).toHaveCount(ofKind > 50 ? 40 : ofKind);
  for (const k of await visible.evaluateAll((els) =>
    els.map((e) => e.getAttribute("data-kind")),
  ))
    expect(k).toBe(kind);
  expect(errors).toEqual([]);
});

test("new since your last visit: counted in the header, marked on the feed, once @phone", async ({
  page,
  isMobile,
}) => {
  const errors = errorsOf(page);
  const count = page.locator('header a.l[href$="/activity/"] .px-news');
  // a first visit has nothing new, anywhere
  await page.goto("activity/");
  const rows = page.locator("#feed-list .px-fd-row:visible");
  const total = await rows.count();
  const keys: string[] = await (
    await page.request.get("feed-keys.json")
  ).json();
  const chip = page.locator(".px-fd-chips button[data-fresh]");
  await expect(page.locator(".px-fd-chips button").first()).toBeVisible();
  await expect(chip).toBeHidden();
  await expect(page.locator("#feed-list [data-new]")).toHaveCount(0);
  // last here yesterday, before the first and third events
  await page.evaluate((keys) => {
    const seen = keys.filter((_, i) => i !== 0 && i !== 2);
    localStorage.setItem(
      "standings:feed",
      JSON.stringify({ seen, fresh: [], at: Date.now() - 86_400_000 }),
    );
  }, keys);
  await page.goto("./");
  if (isMobile) {
    await page.getByRole("button", { name: "Menu, 2 new in Activity" }).click();
    await page
      .locator(".px-mm")
      .getByRole("link", { name: "Activity 2 new" })
      .click();
  } else {
    await expect(count).toHaveText("2 new");
    await page.locator('header a[href$="/activity/"]').first().click();
  }
  // arrived by a link: marked, counted the same, and the header is clear
  await expect(chip).toHaveText("New to you2");
  await expect(rows.nth(0).locator(".px-news")).toBeVisible();
  await expect(rows.nth(1).locator(".px-news")).toBeHidden();
  await expect(page.locator("header .px-news:visible")).toHaveCount(0);
  await chip.click();
  await expect(page.locator("#feed-list .px-fd-row:visible")).toHaveCount(2);
  // opening one and coming back keeps the choice
  await rows.nth(1).locator("a.px-fd-who").click();
  await expect(page).toHaveURL(/\/u\//);
  await page.goBack();
  await expect(chip).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#feed-list .px-fd-row:visible")).toHaveCount(2);
  await page.locator(".px-fd-chips button").first().click();
  await expect(page.locator("#feed-list .px-fd-row:visible")).toHaveCount(
    total,
  );
  // a reload is the same visit; the marks are there before the page's code runs
  await page.reload({ waitUntil: "commit" });
  await expect(chip).toHaveText("New to you2");
  await page.goto("./");
  await expect(page.locator("header .px-news")).toHaveCount(0);
  // someone with nothing new who opens that link gets the whole list
  await page.evaluate(() => localStorage.removeItem("standings:feed"));
  await page.goto("activity/?kind=new");
  await expect(page.locator(".px-fd-chips button").first()).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator("#feed-list .px-fd-row:visible")).toHaveCount(
    total,
  );
  expect(errors).toEqual([]);
});

test("the feed comes in steps: nothing twice, and Back returns to the same row @phone", async ({
  page,
}) => {
  const errors = errorsOf(page);
  const asked: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/feed.json")) asked.push(r.url());
  });
  await page.goto("activity/");
  const all: { id: string; date: string }[] = await (
    await page.request.get("feed.json")
  ).json();
  const rows = page.locator("#feed-list .px-fd-row:visible");
  await expect(rows).toHaveCount(40);
  const more = page.getByRole("button", { name: "Show 40 more" });
  await expect(more).toBeAttached();
  expect(asked).toEqual([]); // nobody has come near the end yet
  await more.scrollIntoViewIfNeeded();
  await expect.poll(() => asked.length).toBe(1);
  await more.click();
  await expect(rows).toHaveCount(80);
  await expect(page).toHaveURL(/steps=2/);
  await expect(
    page.getByText(`Showing 80 of ${all.length} updates`),
  ).toBeVisible();
  // the reader goes on from the first new row, and it is where the button was
  await expect(rows.nth(40).locator("a.px-fd-who")).toBeFocused();
  await expect(rows.nth(40)).toBeInViewport();
  const keys = await rows.evaluateAll((els) =>
    els.map((e) => e.getAttribute("data-key")),
  );
  expect(new Set(keys).size).toBe(80);
  // a day cut in two by the button says its date once
  const dates = await page
    .locator("#feed-list .px-fd-day:not([data-rest]) time")
    .evaluateAll((els) => els.map((e) => e.getAttribute("datetime")));
  expect(dates).toEqual([...new Set(all.slice(0, 80).map((e) => e.date))]);

  const row = rows.nth(66);
  await row.scrollIntoViewIfNeeded();
  const at = () =>
    row.evaluate((e) => Math.round(e.getBoundingClientRect().top));
  const was = await at();
  await row.locator("a.px-fd-who").click();
  await expect(page).toHaveURL(/\/u\//);
  await page.goBack();
  await expect(rows).toHaveCount(80);
  await expect.poll(async () => Math.abs((await at()) - was)).toBeLessThan(3);
  await page.reload();
  await expect(rows).toHaveCount(80);
  // a filter goes over the whole list, and starts at its beginning
  await page.locator(".px-fd-chips button[data-k=pr]").click();
  await expect(page).not.toHaveURL(/steps/);
  await expect(rows).toHaveCount(40);
  expect(errors).toEqual([]);
});

test("when the rest of the feed can't load it says so, and Try again works", async ({
  page,
}) => {
  let down = true;
  await page.route("**/feed.json", (r) => (down ? r.abort() : r.continue()));
  await page.goto("activity/?steps=2");
  const rows = page.locator("#feed-list .px-fd-row:visible");
  await expect(
    page.getByText("Couldn't load the rest of the feed."),
  ).toBeVisible();
  await expect(rows).toHaveCount(40); // what came with the page stays
  down = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(rows).toHaveCount(80);
});

test("the home card is the top of the activity page, claims included", async ({
  page,
}) => {
  const read = (sel: string) =>
    page.locator(sel).evaluateAll((els) =>
      els.map((e) => ({
        who: e.querySelector("a.px-fd-who")?.getAttribute("href") ?? "",
        kind: e.getAttribute("data-kind"),
      })),
    );
  await page.goto("activity/");
  const all = await read("#feed-list .px-fd-row");
  const seen = new Set<string>();
  const top = all
    .filter((e) => !seen.has(e.who) && seen.add(e.who))
    .slice(0, 6);
  await page.goto("./");
  expect(await read("section[aria-labelledby=feed-title] .px-fd-row")).toEqual(
    top,
  );
});

// An open tab and the live site (components/site/freshness.tsx). `away` leaves the tab and comes back to it.
const publish = (page: Page) =>
  page.route("**/version.json", (r) => r.fulfill({ json: { version: "new" } }));
const away = async (page: Page, ms: number) => {
  const show = (state: string) =>
    page.evaluate((s) => {
      Object.defineProperty(document, "visibilityState", {
        value: s,
        configurable: true,
      });
      Object.defineProperty(document, "hidden", {
        value: s === "hidden",
        configurable: true,
      });
      document.dispatchEvent(new Event("visibilitychange", { bubbles: true }));
    }, state);
  await show("hidden");
  await page.clock.fastForward(ms);
  await show("visible");
};
const leaveMark = (page: Page) =>
  page.evaluate(() => {
    (window as unknown as { kept?: boolean }).kept = true;
  });
const kept = (page: Page) =>
  page.evaluate(() => (window as unknown as { kept?: boolean }).kept === true);

/** The page asking for itself, not a link to it being made ready. */
const forItself = (r: Request, path: string) => {
  const h = r.headers();
  return (
    !!h.rsc && !h["next-router-prefetch"] && new URL(r.url()).pathname === path
  );
};
/** Makes a release live that differs in nothing but its version, and says when the board has caught up with it. `answer` has
 *  every ask of the board for itself; `give` answers it with the new page. */
const releaseOnBoard = async (
  page: Page,
  answer: (r: Route, give: () => Promise<void>) => unknown,
) => {
  const { version } = (await (
    await page.request.get("version.json")
  ).json()) as { version: string };
  const next = `${version.slice(0, -1)}Y`;
  let heard = false;
  let given = false;
  await page.route("**/version.json", (r) => {
    heard = true;
    return r.fulfill({ json: { version: next } });
  });
  await page.route(
    (u) => u.pathname === "/",
    async (r) => {
      if (!forItself(r.request(), "/")) return r.continue();
      await answer(r, async () => {
        const res = await r.fetch();
        const body = (await res.text()).replaceAll(version, next);
        given = true;
        await r.fulfill({ response: res, body });
      });
    },
  );
  let lists = 0; // fetched again once the page is the new one
  page.on("request", (r) => {
    if (given && r.url().endsWith("/feed-keys.json")) lists++;
  });
  // the tab listens once React is up, which can be after the load event
  await expect
    .poll(async () => {
      if (!heard) await away(page, 120_000);
      return heard;
    })
    .toBe(true);
  return () => lists > 0;
};

test("an open board downloads a release once, however long its answer takes", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("./");
  await leaveMark(page);
  let asked = 0;
  page.on("request", (r) => {
    if (forItself(r, "/")) asked++;
  });
  let arrive = () => {};
  const arrived = new Promise<void>((ok) => {
    arrive = ok;
  });
  const caughtUp = await releaseOnBoard(page, (_, give) => arrived.then(give));
  // Time for the tab to ask again, but not to give up on an answer (30 s). A request of our own comes back after any it made
  const wait = async () => {
    for (let i = 0; i < 3; i++) {
      await page.clock.fastForward(8_000);
      await page.evaluate(() => fetch("version.json").then((r) => r.text()));
    }
  };
  await expect
    .poll(async () => {
      await page.clock.fastForward(2_000);
      return asked;
    })
    .toBeGreaterThan(0);
  await wait();
  expect(asked).toBe(1); // still on its way
  expect(caughtUp()).toBe(false);
  arrive();
  await expect.poll(caughtUp).toBe(true);
  await wait();
  expect(asked).toBe(1);
  expect(await kept(page)).toBe(true);
});

// Next would load the whole page again, or take it away when the answer stops halfway (lib/page-data.ts)
for (const why of [
  "is refused",
  "fails",
  "stops halfway",
  "never comes",
] as const)
  test(`the board stays when its new data ${why}, and catches up later`, async ({
    page,
  }) => {
    const half = createServer((_, res) => {
      res.writeHead(200, { "content-type": "text/x-component" });
      res.write('0:{"half":', () => setTimeout(() => res.destroy(), 100));
    });
    await new Promise<void>((ok) => half.listen(0, "127.0.0.1", ok));
    const { port } = half.address() as AddressInfo;
    await page.clock.install();
    await page.goto("./");
    await leaveMark(page);
    let broken = 0;
    let works = false;
    const caughtUp = await releaseOnBoard(page, (r, give) => {
      if (works) return give();
      broken++;
      if (why === "is refused") return r.abort();
      if (why === "fails") return r.fulfill({ status: 500, body: "down" });
      if (why === "never comes") return;
      return r.continue({ url: `http://127.0.0.1:${port}/` });
    });
    const rows = page.locator("#board-list > li[data-id]");
    await expect
      .poll(async () => {
        await page.clock.fastForward(10_000);
        return broken;
      })
      .toBeGreaterThan(1);
    expect(await kept(page)).toBe(true);
    await expect(rows).toHaveCount(50);
    expect(caughtUp()).toBe(false);

    works = true;
    await expect
      .poll(async () => {
        await page.clock.fastForward(10_000);
        return caughtUp();
      })
      .toBe(true);
    expect(await kept(page)).toBe(true);
    await expect(rows).toHaveCount(50);
    half.close();
  });

// After a few misses the next try is 40 seconds away; nobody should have to wait for that
for (const why of ["the line is back", "someone looks again"] as const)
  test(`a board that kept missing its new data asks at once when ${why}`, async ({
    page,
  }) => {
    await page.clock.install();
    await page.goto("./");
    let works = false;
    let broken = 0;
    const caughtUp = await releaseOnBoard(page, (r, give) => {
      if (works) return give();
      broken++;
      return r.abort();
    });
    await expect
      .poll(async () => {
        await page.clock.fastForward(10_000);
        return broken;
      })
      .toBe(4);
    works = true;
    await page.clock.fastForward(3_000);
    await page.evaluate(() => fetch("version.json").then((r) => r.text()));
    expect(caughtUp()).toBe(false); // it was waiting
    if (why === "the line is back")
      await page.evaluate(() => window.dispatchEvent(new Event("online")));
    else await away(page, 0);
    await page.clock.fastForward(1_500);
    await expect.poll(caughtUp).toBe(true);
  });

// Someone picks a profile that is slow to come, and then a release comes in. Next keeps the refresh until the profile is there,
// and refreshes that one instead: nobody ever asks for what the board had ready (lib/page-data.ts)
test("a board left while its new data came leaves nothing behind", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("./");
  // the page writes down what happens to fetch: a second is soon over on a busy machine
  await page.evaluate(() => {
    const was = window.fetch;
    let now = was;
    const seen = { replaced: false, asItWas: () => now === was };
    Object.defineProperty(window, "fetch", {
      get: () => now,
      set: (f) => {
        seen.replaced ||= f !== was;
        now = f;
      },
    });
    Object.assign(window, { seen });
  });
  type Seen = { seen: { replaced: boolean; asItWas: () => boolean } };
  const replaced = () =>
    page.evaluate(() => (window as unknown as Seen).seen.replaced);
  const asItWas = () =>
    page.evaluate(() => (window as unknown as Seen).seen.asItWas());
  let show = () => {};
  const shown = new Promise<void>((ok) => {
    show = ok;
  });
  let leaving = false;
  await page.route("**/u/**", async (r) => {
    leaving = true;
    await shown;
    await r.continue();
  });
  await page.getByRole("button", { name: /Find a student/ }).click();
  await page.getByRole("dialog").getByRole("option").first().click();
  await expect.poll(() => leaving).toBe(true);
  await leaveMark(page);

  let given = false;
  await releaseOnBoard(page, async (_, give) => {
    await give();
    given = true;
  });
  await expect
    .poll(async () => {
      if (!given) await page.clock.fastForward(2_000);
      return given;
    })
    .toBe(true);
  await expect.poll(replaced).toBe(true); // ready for Next, which is busy
  await page.clock.fastForward(1_000);
  expect(await asItWas()).toBe(true);
  show();
  await page.waitForURL("**/u/**");
  await expect(page.locator("main h1")).toBeVisible();
  expect(await kept(page)).toBe(true); // Next went there, not the browser
  expect(await asItWas()).toBe(true);
});

test("a tab catches up with a new release without a reload, and gives up politely", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("students/");
  await leaveMark(page);
  let asked = 0;
  let open = 0;
  page.on("request", (r) => {
    if (!forItself(r, "/students/")) return;
    asked++;
    open++;
  });
  for (const over of ["requestfinished", "requestfailed"] as const)
    page.on(over as "requestfinished", (r) => {
      if (forItself(r, "/students/")) open--;
    });
  await away(page, 120_000); // nothing new: left alone
  await page.waitForTimeout(500);
  expect(asked).toBe(0);
  await publish(page);
  // on a busy machine its first look can still be on its way, and then it doesn't look again
  let heard = false;
  page.on("response", async (r) => {
    if (r.url().endsWith("/version.json"))
      heard ||= (await r.json().catch(() => ({}))).version === "new";
  });
  await expect
    .poll(async () => {
      if (!heard) await away(page, 120_000);
      return heard;
    })
    .toBe(true);
  await expect
    .poll(async () => {
      await page.clock.fastForward(2_000);
      return asked;
    })
    .toBeGreaterThan(0);
  // the test's site never really changes, so this page stays "old": it asks a few times, not for ever
  for (let i = 0; i < 12; i++) {
    await page.clock.fastForward(10_000);
    await page.waitForTimeout(50);
    // the clock would run past the 30 s an answer gets, and one given up is asked for again
    await expect.poll(() => open).toBe(0);
  }
  expect(asked).toBeLessThanOrEqual(4);
  expect(await kept(page)).toBe(true);
});

// Next answers a refresh that fails, or one from newer code, with a full load of the page
for (const why of ["the connection is gone", "new code is live"] as const)
  test(`a tab stays as it is when it can't catch up in place: ${why}`, async ({
    page,
  }) => {
    const newCode = why === "new code is live";
    await page.clock.install();
    await page.goto("students/");
    await leaveMark(page);
    let heard = false; // that there is a new release
    let back = false; // the connection, or a page of the same code
    let tried = 0;
    let refreshed = 0;
    await page.route("**/version.json", (r) => {
      if (heard && !back) {
        tried++;
        return newCode
          ? r.fulfill({ json: { version: "new", code: "newer" } })
          : r.abort();
      }
      heard = true;
      return r.fulfill({ json: { version: "new" } });
    });
    await page.route("**/students/?*", (r) => {
      if (r.request().headers()["next-router-prefetch"]) return r.continue();
      refreshed++;
      return back ? r.continue() : r.abort();
    });
    // the tab listens once React is up, which can be after the load event
    await expect
      .poll(async () => {
        await away(page, 120_000);
        return heard;
      })
      .toBe(true);
    for (let i = 0; i < 12; i++) {
      await page.clock.fastForward(6_000);
      await page.waitForTimeout(50);
    }
    expect(tried).toBeGreaterThan(0);
    expect(refreshed).toBe(0);
    expect(await kept(page)).toBe(true);

    if (newCode) {
      await page.unrouteAll();
      await page.locator('header a[href$="/activity/"]').first().click();
      await expect(page).toHaveURL(/\/activity\/$/);
      await expect.poll(() => kept(page).catch(() => true)).toBe(false);
    } else {
      back = true;
      await expect
        .poll(async () => {
          await page.clock.fastForward(6_000);
          return refreshed;
        })
        .toBeGreaterThan(0);
      expect(await kept(page)).toBe(true);
    }
  });

for (const [what, changes] of [
  ["profile", false],
  ["profile", true],
  ["list of hackathons", false],
  ["list of hackathons", true],
] as const)
  test(`an open ${what} is drawn again only when a release changes it (${changes ? "changed" : "the same"})`, async ({
    page,
    request,
  }) => {
    const { pages } = (await (await request.get("pages.json")).json()) as {
      pages: Record<string, string>;
    };
    const person = Object.keys(pages)[3]!;
    const [id, path] =
      what === "profile"
        ? [person, `/u/${person}/`]
        : ["/hackathons/", "/hackathons/"];
    const code = pages[id]!;
    await page.clock.install();
    await page.goto(path.slice(1));
    let asked = 0;
    let refreshed = 0;
    await publish(page);
    await page.route("**/pages.json", (r) => {
      asked++;
      return r.fulfill({
        json: {
          version: "new",
          pages: { ...pages, [id]: changes ? "0000000000" : code },
        },
      });
    });
    page.on("request", (r) => {
      if (forItself(r, path)) refreshed++;
    });
    await expect
      .poll(async () => {
        await away(page, 120_000);
        return asked;
      })
      .toBeGreaterThan(0);
    for (let i = 0; i < 6; i++) {
      await page.clock.fastForward(3_000);
      await page.waitForTimeout(80);
    }
    expect(asked).toBe(1); // once for a release
    if (changes) expect(refreshed).toBeGreaterThan(0);
    else expect(refreshed).toBe(0);
  });

test("a browser never shows its old copy of a page without asking", async ({
  request,
}) => {
  const rsc = { RSC: "1" };
  for (const [path, headers] of [
    ["./", {}],
    ["activity/", {}],
    ["activity/", rsc],
    ["feed.json", {}],
    ["rows/github/", {}],
    ["version.json", {}],
    ["pages.json", {}],
  ] as const) {
    const res = await request.get(path, { headers });
    expect(res.status()).toBe(200);
    expect(res.headers()["cache-control"], path).toBe(
      "public, max-age=0, must-revalidate",
    );
    // asked, and still right: nothing is sent
    const etag = res.headers().etag!;
    const again = await request.get(path, {
      headers: { ...headers, "if-none-match": etag },
    });
    expect(again.status(), path).toBe(304);
  }
});

test("a new publish never reloads under someone reading; their next link loads fresh", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("students/");
  await publish(page);
  await leaveMark(page);
  let asked = false;
  page.on("response", (r) => {
    asked ||= r.url().endsWith("/version.json");
  });
  // the 5-minute timer starts once React is up, which can be after the load event
  await expect
    .poll(async () => {
      await page.clock.fastForward(6 * 60_000);
      return asked;
    })
    .toBe(true);
  await page.waitForTimeout(500);
  expect(await kept(page)).toBe(true);
  await page.locator('header a[href$="/activity/"]').first().click();
  await expect(page).toHaveURL(/\/activity\/$/);
  await expect.poll(() => kept(page).catch(() => true)).toBe(false);
});

// components/site/in-place.tsx. The release that arrives is this one with first and second place swapped.
for (const motion of ["no-preference", "reduce"] as const)
  test(`a new release arrives in sight: rows slide and figures count, or not at all (${motion})`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: motion });
    await page.addInitScript(() => {
      const w = window as unknown as { slid: string[] };
      w.slid = [];
      const animate = Element.prototype.animate;
      Element.prototype.animate = function (frames, opts) {
        if (typeof opts === "object" && opts?.id === "in-place")
          w.slid.push((this as HTMLElement).dataset.id ?? "");
        return animate.call(this, frames, opts);
      };
    });
    const slid = () =>
      page.evaluate(() => (window as unknown as { slid: string[] }).slid);
    await page.clock.install();
    await page.goto("./?show=everyone");
    const rows = page.locator("#board-more > li[data-id]");
    const ids = () =>
      rows.evaluateAll((r) =>
        r.slice(0, 2).map((e) => (e as HTMLElement).dataset.id),
      );
    await expect(rows.first()).toBeVisible();
    await rows.first().scrollIntoViewIfNeeded();
    const [one, two] = await ids();
    expect(await slid()).toEqual([]); // drawing the list isn't news
    await leaveMark(page);

    const { version } = (await (
      await page.request.get("version.json")
    ).json()) as { version: string };
    const next = `${version.slice(0, -1)}Y`;
    await page.route("**/version.json", (r) =>
      r.fulfill({ json: { version: next } }),
    );
    await page.route(
      (u) => u.pathname === "/",
      async (r) => {
        if (!r.request().headers().rsc) return r.continue();
        const res = await r.fetch();
        const body = (await res.text()).replaceAll(version, next);
        await r.fulfill({ response: res, body });
      },
    );
    await page.route("**/rows/github", async (r) => {
      const res = await r.fetch();
      const all = (await res.json()) as {
        id: string;
        score: number;
        bq: number;
      }[];
      const up = all.find((p) => p.id === two)!;
      up.score = 100;
      up.bq = 10;
      await r.fulfill({ response: res, json: all });
    });
    await away(page, 120_000);
    await expect
      .poll(async () => {
        await page.clock.runFor(500);
        return ids();
      })
      .toEqual([two, one]);
    await page.clock.runFor(1_000);
    expect(await kept(page)).toBe(true);
    await expect(rows.first().locator(".px-bqv")).toHaveText("BQ 10.0");
    await expect(page.locator("[data-moving]")).toHaveCount(0);
    expect((await slid()).sort()).toEqual(
      motion === "reduce" ? [] : [one, two].sort(),
    );
  });

test("when the rest of the board can't load it says so, and Try again works", async ({
  page,
}) => {
  await page.route("**/rows/github", (r) => r.abort());
  await page.goto("./?show=everyone");
  const again = page.getByRole("button", { name: "Try again" });
  await expect(again).toBeVisible();
  await page.unroute("**/rows/github");
  await again.click();
  await expect(page.getByRole("list", { name: "all students" })).toBeVisible();
});

test("a pick made in one tab shows in the other", async ({ page, context }) => {
  await page.goto("./");
  const id = (await page
    .locator("[data-board-list] > li[data-id]")
    .nth(4)
    .getAttribute("data-id"))!;
  const second = await context.newPage();
  await second.goto("method/");
  await second.evaluate((v) => localStorage.setItem("standings:me", v), id);
  await expect(
    page.locator(`[data-board-list] > li[data-id="${id}"] .px-you`),
  ).toBeVisible();
});

test("phones and small tablets get a menu with every page; Escape closes it @phone", async ({
  page,
  isMobile,
}) => {
  await page.goto("./");
  const button = page.getByRole("button", { name: "Menu", exact: true });
  if (!isMobile) {
    const links = page.locator(".px-nav > a.l");
    for (const width of [1440, 961, 801]) {
      await page.setViewportSize({ width, height: 800 });
      await expect(button).toBeHidden();
      await expect(links.last()).toBeVisible();
    }
    // a small tablet: the menu, and none of the links beside it
    await page.setViewportSize({ width: 800, height: 900 });
    await expect(links.first()).toBeHidden();
  }
  // a tap before the page's code has loaded does nothing, so on a busy machine the first one may need repeating
  await expect(async () => {
    if (await button.isVisible()) await button.click();
    await expect(
      page.getByRole("button", { name: "Close menu" }),
    ).toHaveAttribute("aria-expanded", "true", { timeout: 1_000 });
  }).toPass();
  for (const name of [
    "GitHub",
    "LeetCode",
    "Activity",
    "Projects",
    "Hackathons",
    "How ranking works",
  ])
    await expect(
      page.locator(".px-mm").getByRole("link", { name, exact: true }),
    ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".px-mm")).toBeHidden();
  await button.click();
  await page.locator(".px-mm").getByRole("link", { name: "Activity" }).click();
  await expect(page).toHaveURL(/activity/);
  await expect(page.locator(".px-mm")).toBeHidden();
});

test("feed links say what they are and open elsewhere", async ({ page }) => {
  await page.goto("activity/");
  const first = page.locator("#feed-list .px-fd-ln").first();
  await expect(first).toHaveAttribute("target", "_blank");
  await expect(first).toHaveAttribute("rel", /noopener/);
  await expect(first.locator(".px-fd-mk")).toBeVisible();
});

test("the run: its words stay below the white mist, whichever stylesheet loads last", async ({
  page,
}) => {
  await page.goto("./");
  // the page grid's own padding, loaded after the run's styles
  await page.addStyleTag({ content: ".px-wrap { padding: 0 24px }" });
  for (const width of [320, 390, 640, 641, 1024, 1440, 2560]) {
    await page.setViewportSize({ width, height: 900 });
    const gap = await page.locator(".px-run").evaluate((run) => {
      const title = run.querySelector("h2") as HTMLElement;
      const mist = Number.parseFloat(
        getComputedStyle(run).getPropertyValue("--run-mist"),
      );
      return (
        title.getBoundingClientRect().top -
        run.getBoundingClientRect().top -
        mist
      );
    });
    expect(gap, `${width}px wide`).toBeGreaterThan(0);
  }
});

test("the run: Play starts it, Space stays in the game, Escape pauses, a crash offers another go", async ({
  page,
}) => {
  await page.goto("./");
  const run = page.locator(".px-run");
  await run.scrollIntoViewIfNeeded();
  await expect(run).toHaveAttribute("data-drawn", "");
  await run.getByRole("button", { name: "Play" }).click();
  await expect(run).toHaveAttribute("data-state", "play");
  const before = await page.evaluate(() => scrollY);
  await page.keyboard.press("Space");
  expect(await page.evaluate(() => scrollY)).toBe(before);
  await page.keyboard.press("Escape");
  await expect(run).toHaveAttribute("data-state", "pause");
  await run.getByRole("button", { name: "Keep running" }).click();
  // nobody jumps, so the first cups end it
  const again = run.getByRole("button", { name: "Run again" });
  await expect(again).toBeFocused({ timeout: 15_000 });
});

test("the students page links to every profile, and search lists only those with something on them", async ({
  page,
  request,
}) => {
  await page.goto("students/");
  const ids = await page
    .locator(".px-az-group li a")
    .evaluateAll((as) =>
      as.map((a) => a.getAttribute("href")?.match(/\/u\/([^/]+)/)?.[1] ?? ""),
    );
  const all = await (await request.get("search-index.json")).json();
  expect(ids.toSorted()).toEqual(all.map((p: { id: string }) => p.id).sort());
  const map = await (await request.get("sitemap.xml")).text();
  const listed = new Set(
    [...map.matchAll(/\/u\/([^/<]+)\//g)].map((m) => m[1] ?? ""),
  );
  expect(listed.size).toBeGreaterThan(0);
  for (const id of [
    ...ids.filter((i) => listed.has(i)).slice(0, 3),
    ...ids.filter((i) => !listed.has(i)).slice(0, 3),
  ]) {
    const html = await (await request.get(`u/${id}/`)).text();
    expect(/<meta name="robots" content="noindex/.test(html), id).toBe(
      !listed.has(id),
    );
  }
  await page
    .getByRole("navigation", { name: "Letters" })
    .getByRole("link")
    .last()
    .click();
  await expect(page.locator(".px-az-group").last()).toBeInViewport();
});

test("the source is one press away: the header, the board's card, and the menu on phones", async ({
  page,
}) => {
  const repo = "https://github.com/apneduniya/builders-of-tiu";
  const star = { name: /^Star this open source site on GitHub/ };
  await page.goto("./");
  const header = page.locator(".px-header").getByRole("link", star);
  await expect(header).toHaveAttribute("href", repo);
  await expect(header).toHaveText("1.2k");
  const card = page
    .locator(".px-rail")
    .getByRole("link", { name: /^Star on GitHub/ });
  await expect(card).toHaveAttribute("href", repo);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(header).toBeHidden();
  await expect(card).toBeVisible();
  await page.getByRole("button", { name: /^Menu/ }).click();
  await expect(
    page.locator(".px-mm").getByRole("link", { name: /^Star on GitHub/ }),
  ).toHaveAttribute("href", repo);
});

test("hackathons say when, where and how to apply, and leave out what the organiser didn't", async ({
  page,
}) => {
  await page.goto("hackathons/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const rows = page.locator(".px-hk");
  // open, closed, and with the least filled in
  await expect(rows).toHaveCount(4);
  for (const text of await rows.allTextContents())
    expect(text).not.toMatch(/null|undefined|NaN|Invalid/);
  await expect(rows.nth(0)).toContainText("Sample Building, Salt Lake");
  await expect(rows.nth(0)).toContainText("Apply by");
  await expect(rows.nth(0)).toContainText("near campus");
  await expect(rows.nth(0).locator("h3").getByRole("link")).toHaveAttribute(
    "href",
    /\/hackathons\/sample-hack\/?$/,
  );
  // each button names its hackathon, and its file is a calendar event under the hackathon's name
  const add = page.getByRole("link", {
    name: "Add to calendar: Sample Hack 1.0",
    exact: true,
  });
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    add.click(),
  ]);
  expect(file.suggestedFilename()).toBe("sample-hack.ics");
  const ics = await page.request.get((await add.getAttribute("href")) ?? "");
  expect(ics.headers()["content-type"]).toContain("text/calendar");
  expect(await ics.text()).toContain("SUMMARY:Sample Hack 1.0\r\n");
  await expect(rows.nth(1)).toContainText("Applications closed");
  await expect(rows.nth(2).locator(".px-hk-tags li")).toHaveCount(0);
  await expect(rows.nth(3)).toContainText("Dates not listed yet");
  await expect(rows.nth(3).getByText("Add to calendar")).toHaveCount(0);

  // its own page: where to apply, and what search engines read
  await rows.nth(0).locator("h3 a").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Sample Hack 1.0",
  );
  await expect(
    page.getByRole("link", { name: "Apply on Devfolio" }),
  ).toHaveAttribute("href", "https://sample-hack.devfolio.co/");
  const html = await (await page.request.get("hackathons/sample-hack/")).text();
  expect(html).toContain('"@type":"Event"');
  // one that is over keeps its page, out of search
  const past = await (await page.request.get("hackathons/over-hack/")).text();
  expect(past).toContain("It is over.");
  expect(past).toMatch(/name="robots" content="noindex/);
});

test("a profile offers its README badge until someone else has claimed it", async ({
  page,
  request,
  context,
}) => {
  const all: { id: string; claimed: boolean }[] = await (
    await request.get("search-index.json")
  ).json();
  const open = all.find((p) => !p.claimed)?.id;
  const claimed = all.find((p) => p.claimed)?.id;
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto(`u/${open}/`);
  const badge = page.locator(".px-bdg");
  const src = await badge.locator("img").getAttribute("src");
  const png = await (await request.get(src ?? "")).body();
  expect(png.subarray(1, 4).toString()).toBe("PNG");
  await badge.getByRole("button").click();
  await expect(badge.getByRole("button")).toHaveText("Copied");
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain(`/u/${open}/badge.png`);
  await page.goto(`u/${claimed}/`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator(".px-bdg")).toHaveCount(0);
});

test("RSS lists the feed, and each item opens the event's own page", async ({
  page,
  request,
}) => {
  await page.goto("activity/");
  const rss = page.getByRole("link", { name: "RSS", exact: true });
  await expect(rss).toBeVisible();
  await expect(rss).toHaveAttribute(
    "href",
    `${process.env.BASE_PATH ?? ""}/activity.xml`,
  );

  const res = await request.get("activity.xml");
  expect(res.ok()).toBe(true);
  const xml = await res.text();
  expect(xml).toContain("<rss");
  const link = xml.match(/<item>[\s\S]*?<link>([^<]+)<\/link>/)?.[1];
  expect(link).toBeTruthy();
  const path = new URL(link!).pathname.replace(/^\//, "");
  expect(path).toMatch(/^u\/[^/]+\/e\/[^/]+\/$/);
  const errors = errorsOf(page);
  await page.goto(path);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("button", { name: "Share" })).toBeVisible();
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    "content",
    /\/e\/[^/]+\/opengraph-image/,
  );
  const a11y = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
    .analyze();
  expect(
    a11y.violations
      .filter((v) => v.impact === "serious" || v.impact === "critical")
      .map((v) => v.id),
  ).toEqual([]);
  expect(errors).toEqual([]);
});

for (const path of [
  "./",
  "leetcode/",
  "method/",
  "activity/",
  "students/",
  "hackathons/",
  "hackathons/sample-hack/",
  "projects/",
  "coding-at-tiu/",
  "changelog/",
  "changelog/faster-on-phones/",
]) {
  test(`no serious accessibility violations on ${path}${path === "./" ? " @smoke @phone" : ""}`, async ({
    page,
  }) => {
    await page.goto(path);
    const res = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
      .analyze();
    const serious = res.violations.filter(
      (v) => v.impact === "serious" || v.impact === "critical",
    );
    expect(
      serious.map(
        (v) => `${v.id}: ${v.nodes.length} × ${v.nodes[0]?.target.join(" ")}`,
      ),
    ).toEqual([]);
  });
}

test("every kind of page has a share image of its own", async ({
  page,
  request,
}) => {
  await page.goto("./");
  const profile = await page
    .locator("[data-board-list] a[href*='/u/']")
    .first()
    .getAttribute("href");
  const id = profile?.match(/\/u\/([^/]+)/)?.[1];
  expect(id).toBeTruthy();
  const seen = new Set<string>();
  for (const path of [
    "",
    "leetcode/",
    "activity/",
    "method/",
    "students/",
    "hackathons/",
    "hackathons/sample-hack/",
    "projects/",
    "coding-at-tiu/",
    "changelog/",
    "changelog/faster-on-phones/",
    "me/",
    "claim/join/",
    "claim/result/",
    `claim/${id}/`,
    `u/${id}/`,
  ]) {
    const html = await (await request.get(path)).text();
    const url = html.match(/property="og:image" content="([^"]+)"/)?.[1];
    expect(url, path).toBeTruthy();
    const { pathname } = new URL(url!);
    expect(pathname).toBe(`/${path}opengraph-image`);
    const png = await (await request.get(pathname)).body();
    expect(png.subarray(1, 4).toString(), path).toBe("PNG");
    seen.add(png.toString("base64"));
  }
  expect(seen.size).toBe(16);
});

test("the river and the run share one hour, both ways", async ({ page }) => {
  type Shared = Window & { __skyHour?: number };
  const hour = () => page.evaluate(() => (window as Shared).__skyHour ?? -1);
  const html = await (await page.goto("./"))!.text();
  // a file of its own, which the page's scripts ask for by name
  const src = html.match(/\/river\/[0-9a-f]{12}\.js/)?.[0] ?? "";
  const engine = await page.request.get(src);
  expect(engine.status()).toBe(200);
  expect(engine.headers()["content-type"]).toContain("javascript");
  const hero = page.locator(".px-sky");
  const run = page.locator(".px-run");
  await expect(hero).toHaveAttribute("data-drawn", "");
  await expect.poll(hour).toBeGreaterThan(0);
  // midnight, as a run would leave it
  await page.evaluate(() => {
    (window as Shared).__skyHour = 0.7;
    window.dispatchEvent(new Event("sky-hour"));
  });
  await expect(hero).toHaveAttribute("data-dark", "1");
  await run.scrollIntoViewIfNeeded();
  await expect(run).toHaveAttribute("data-dark", "");
  // a run turns the day on from there, and the hero comes back in that light
  const before = await hour();
  await run.getByRole("button", { name: "Play" }).click();
  await expect.poll(hour).toBeGreaterThan(before + 0.005);
  const after = await hour();
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(hero).toHaveAttribute("data-dark", "1");
  expect(await hour()).toBeGreaterThanOrEqual(after);
  expect(await hour()).toBeLessThan(after + 0.1);
});

test("the cat wakes when poked, and finds its way back to bed after being dropped", async ({
  page,
}) => {
  const errors = errorsOf(page);
  await page.clock.install();
  await page.goto("./");
  const cat = page.getByRole("button", { name: "Wake the cat" });
  const asleep = cat.locator("canvas[hidden]");
  const says = page.locator(".px-cat-says[data-on]");
  await cat.scrollIntoViewIfNeeded();
  await expect(asleep).toBeAttached();
  await cat.press("Enter");
  await expect(says).toHaveText(/hello|up/i, { timeout: 20_000 }); // its yawn runs by frames, slow on a busy machine
  const at = await cat.boundingBox();
  if (!at) throw new Error("no cat");
  await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2);
  await page.mouse.down();
  await page.mouse.move(500, 200, { steps: 5 });
  await expect(cat).toHaveAttribute("data-held", "");
  await page.mouse.up();
  await expect(says).toHaveText("That hurt.", { timeout: 20_000 });
  await page.clock.runFor(30_000); // the walk home, without waiting for it
  await expect(asleep).toBeAttached();
  expect(errors).toEqual([]);
});

test("header controls are one size at every width, signed in or out", async ({
  page,
}) => {
  await page.goto("./");
  const id = (await page
    .locator("[data-board-list] a[href*='/u/']")
    .first()
    .getAttribute("href"))!
    .split("/")
    .filter(Boolean)
    .pop()!;
  for (const signedIn of [false, true]) {
    if (signedIn) {
      await page.context().addCookies([
        {
          name: "bt_in",
          value: id,
          domain: new URL(page.url()).hostname,
          path: "/",
        },
      ]);
      await page.reload();
      // sites built with claims off have no account button
      const me = page.locator(".px-hrail > .px-me");
      if (CLAIMS) await expect(me).toBeVisible();
    }
    for (const width of [320, 375, 641, 768, 801, 960, 961, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      const boxes = await page.evaluate(() =>
        [...document.querySelectorAll(".px-hrail > :is(a, button)")]
          .filter((el) => el.getClientRects().length)
          .map((el) => {
            const { width: w, height: h, top } = el.getBoundingClientRect();
            const s = getComputedStyle(el);
            return { w, h, top, edge: s.boxShadow, radius: s.borderRadius };
          }),
      );
      const at = `${signedIn ? "in" : "out"} at ${width}px`;
      expect(boxes.length, at).toBeGreaterThan(0);
      for (const b of boxes) {
        expect({ ...b, w: 0 }, at).toEqual({ ...boxes[0], w: 0 });
        expect(b.h, at).toBe(40);
        if (width <= 960) expect(b.w, at).toBe(40);
      }
      // over 960px the account control has the same place before and after connecting
      if (CLAIMS && width > 960)
        expect(
          boxes.map((b) => b.w),
          at,
        ).toEqual([40, 72, 156]);
    }
  }
});

test("signed in, one small answer says who you are and your place; a pick is never sent", async ({
  page,
  context,
}) => {
  await page.goto("./");
  test.skip(
    (await page.locator(".px-hrail > .px-connect").count()) === 0,
    "built with claims off",
  );
  const rows: { id: string; name: string; rank: number }[] = await (
    await page.request.get("./rows/github")
  ).json();
  const [near, far, other] = [rows[9]!, rows[59]!, rows[60]!];
  let asked: string[] = [];
  page.on("request", (r) => {
    const { pathname, search } = new URL(r.url());
    if (/^\/(rows|claim-index|api\/person)/.test(pathname))
      asked.push(pathname.replace(/\/$/, "") + search);
  });
  const signIn = (id: string) =>
    context.addCookies([
      { name: "bt_in", value: id, url: new URL(page.url()).origin },
    ]);
  const chip = page.locator(".px-youchip");
  const name = page.locator(".px-hrail .px-me .who b");
  // `next start` sends an address without its slash on to the one with it, so one ask can be two requests there
  const once = () => [...new Set(asked)];

  for (const who of [near, far]) {
    asked = [];
    await signIn(who.id);
    await page.goto("./");
    await expect(name).toHaveText(who.name);
    await expect(chip).toContainText(`#${who.rank}`);
    await page.waitForLoadState("networkidle");
    expect(once()).toEqual([`/api/person?id=${who.id}`]);
  }

  // another account in another tab: its name is never the one before it
  await page.route("**/api/person**", (r) => r.abort());
  await signIn(other.id);
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(page.locator(".px-hrail .px-me")).not.toContainText(far.name);
  await page.unroute("**/api/person**");

  // when that can't be had, everyone's rows still say where you are
  await page.route("**/api/person**", (r) => r.abort());
  await page.goto("./");
  await expect(chip).toContainText(`#${other.rank}`);
  await page.unroute("**/api/person**");

  // "This is me", without connecting: on the page nothing is asked, and further down only what everyone can ask for
  await context.clearCookies();
  for (const [who, asks] of [
    [near, []],
    [far, ["/rows/github"]],
  ] as const) {
    await page.evaluate((v) => localStorage.setItem("standings:me", v), who.id);
    asked = [];
    await page.goto("./");
    await expect(chip).toContainText(`#${who.rank}`);
    await page.waitForLoadState("networkidle");
    expect(once()).toEqual([...asks]);
  }
});

test("signed in, the header shows who you are and opens their profile, its settings and Log out @phone", async ({
  page,
}) => {
  test.skip(!CLAIMS, "built with claims off");
  await page.goto("./");
  const [first] = (await (
    await page.request.get("./search-index.json")
  ).json()) as { id: string; name: string; github: string }[];
  await page.context().addCookies([
    {
      name: "bt_in",
      value: first!.id,
      domain: new URL(page.url()).hostname,
      path: "/",
    },
  ]);
  await page.reload();
  const button = page.getByRole("button", {
    name: `${first!.name} @${first!.github} Account menu`,
  });
  const panel = page.locator(".px-acct");
  await expect(button).toHaveAttribute("aria-expanded", "false");
  await expect(panel).toBeHidden();

  await button.click();
  const manage = panel.getByRole("link", { name: "Manage profile" });
  const view = panel.getByRole("link", { name: "View profile" });
  await expect(view).toBeFocused();
  await expect(view).toHaveAttribute("href", new RegExp(`/u/${first!.id}/?$`));
  await expect(manage).toHaveAttribute("href", /\/me\/?$/);
  // under the button, on its right edge or the rail's, and inside the screen
  const [b, p] = [(await button.boundingBox())!, (await panel.boundingBox())!];
  const wide = page.viewportSize()!.width;
  expect(p.y).toBeGreaterThan(b.y + b.height);
  expect(p.x).toBeGreaterThanOrEqual(0);
  expect(p.x + p.width).toBeLessThanOrEqual(wide);
  if (wide > 960) expect(p.x + p.width).toBe(b.x + b.width);
  await expect(panel.getByText(first!.name)).toBeVisible();
  const { violations } = await new AxeBuilder({ page })
    .include(".px-header")
    .analyze();
  expect(violations.map((v) => v.id)).toEqual([]);

  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await expect(button).toBeFocused();
  await button.click();
  // a press elsewhere closes it (on a phone the panel covers most of the text, but not the page's left edge)
  await page
    .locator(".px-sky-text .px-kick")
    .click({ position: { x: 4, y: 8 } });
  await expect(panel).toBeHidden();

  // a log-out that didn't reach us says so, and leaves you signed in
  await page.route("**/api/auth/signout", (r) => r.abort());
  await button.click();
  await panel.getByRole("button", { name: "Log out" }).click();
  await expect(panel.getByRole("alert")).toContainText("still logged in");
  // one that did clears the cookie, and the button is Connect GitHub again
  await page.unroute("**/api/auth/signout");
  await page.route("**/api/auth/signout", async (r) => {
    await page.context().clearCookies();
    await r.fulfill({ json: { ok: true } });
  });
  await panel.getByRole("button", { name: "Log out" }).click();
  await expect(
    page.locator(wide > 640 ? ".px-hrail > .px-connect" : ".px-join a"),
  ).toBeVisible();
  await expect(button).toHaveCount(0);
});

test("on a phone the hero asks a visitor to connect, and nobody who already did @phone", async ({
  page,
}) => {
  test.skip(!CLAIMS, "built with claims off");
  const width = page.viewportSize()!.width;
  for (const [path, words] of [
    ["./?sky=day", "See your rank"],
    ["./?sky=night", "See your rank"],
    ["./leetcode/?sky=day", "Claim your place"],
  ] as const) {
    await page.goto(path);
    const hero = page.locator(".px-sky-text");
    const join = hero.getByRole("link", { name: words, exact: true });
    const updated = hero.locator(".px-kick");
    const icon = page.locator(".px-hrail > .px-connect");
    if (width > 640) {
      await expect(join).toBeHidden();
      await expect(updated).toBeVisible();
      await expect(icon).toBeVisible();
      continue;
    }
    await expect(updated).toBeHidden();
    // the same offer, without words: not twice on one screen
    await expect(icon).toBeHidden();
    await expect(join).toHaveAttribute("href", /\/api\/auth\/start/);
    for (const w of [320, 360, 390, 430, 640]) {
      await page.setViewportSize({ width: w, height: 800 });
      const b = (await join.boundingBox())!;
      expect(b.height, `at ${w}px`).toBeGreaterThanOrEqual(44);
      // clear of the tallest photo on the podium
      const top = await page
        .locator('.px-figs [data-place="1"]')
        .evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
      expect(b.y + b.height, `at ${w}px`).toBeLessThanOrEqual(top);
    }
    const { violations } = await new AxeBuilder({ page })
      .include(".px-join")
      .analyze();
    expect(violations.map((v) => v.id)).toEqual([]);
  }
  if (width > 640) return;
  // a page without the button keeps the header's icon
  await page.goto("./projects/");
  await expect(page.locator(".px-hrail > .px-connect")).toBeVisible();

  const all = (await (
    await page.request.get("./search-index.json")
  ).json()) as { id: string; gh: number | null }[];
  const id = all.find((p) => p.gh)!.id;
  const quiet = async () => {
    await expect(page.locator(".px-youchip")).toBeVisible();
    await expect(page.locator(".px-join")).toBeHidden();
    await expect(page.locator(".px-sky-text .px-kick")).toBeVisible();
  };
  // "This is me", without connecting
  await page.goto("./");
  await page.evaluate((me) => localStorage.setItem("standings:me", me), id);
  await page.reload();
  await quiet();
  await expect(page.locator(".px-hrail > .px-connect")).toBeVisible();
  // signed in
  await page.evaluate(() => localStorage.clear());
  await page.context().addCookies([
    {
      name: "bt_in",
      value: id,
      domain: new URL(page.url()).hostname,
      path: "/",
    },
  ]);
  await page.reload();
  await quiet();
});

test("the board's toolbar: one height, one text style, and your chip on the same line", async ({
  page,
}) => {
  test.skip(!CLAIMS, "built with claims off");
  await page.goto("./");
  const all = (await (
    await page.request.get("./search-index.json")
  ).json()) as { id: string; gh: number | null }[];
  const ranked = all.find((p) => p.gh)!;
  await page.context().addCookies([
    {
      name: "bt_in",
      value: ranked.id,
      domain: new URL(page.url()).hostname,
      path: "/",
    },
  ]);
  await page.reload();
  await expect(page.locator(".px-youchip")).toBeVisible();
  // the widest rank the real board has, whatever the fixture's size
  await page.locator(".px-youchip .rk").evaluate((el) => {
    el.textContent = "#188";
  });
  for (const width of [320, 360, 375, 390, 430, 640, 768, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    const got = await page.evaluate(() => {
      const box = (q: string) =>
        document.querySelector(q)!.getBoundingClientRect();
      const text = (q: string) => {
        const s = getComputedStyle(document.querySelector(q)!);
        return `${s.fontSize} ${s.fontWeight}`;
      };
      const parts = [".px-filter", ".tools .px-tabs", ".px-youchip"];
      return {
        heights: [".px-bhead nav", ...parts].map((q) => box(q).height),
        lines: new Set(parts.map((q) => Math.round(box(q).top))).size,
        same: text(".tools .px-tabs label") === text(".px-bhead nav a"),
        filter: box(".px-filter").width === 40,
        over: document.documentElement.scrollWidth - window.innerWidth,
      };
    });
    expect(got, `at ${width}px`).toEqual({
      heights: [40, 40, 40, 40], // 44 with the outline
      lines: 1,
      same: true,
      filter: width <= 640,
      over: 0,
    });
  }
});

test("header buttons stay readable at night", async ({ page }) => {
  type Shared = Window & { __skyHour?: number };
  await page.goto("./");
  await expect(page.locator(".px-sky")).toHaveAttribute("data-drawn", "");
  await page.evaluate(() => {
    (window as Shared).__skyHour = 0.7;
    window.dispatchEvent(new Event("sky-hour"));
  });
  await expect(page.locator(".px-sky")).toHaveAttribute("data-dark", "1");
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    // polled: the header's colours take a moment to change
    await expect
      .poll(
        () =>
          page.evaluate(() => {
            const sum = (c: string) =>
              (c.match(/[\d.]+/g) ?? [])
                .slice(0, 3)
                .reduce((n, v) => n + +v, 0);
            return [...document.querySelectorAll(".px-hrail > :is(a, button)")]
              .filter((el) => el.getClientRects().length)
              .filter((el) => {
                const ink = el.querySelector("svg, .lg") ?? el;
                const bg = sum(getComputedStyle(el).backgroundColor);
                return Math.abs(bg - sum(getComputedStyle(ink).color)) < 300;
              })
              .map((el) => el.getAttribute("aria-label") ?? el.className);
          }),
        { message: `at ${width}px` },
      )
      .toEqual([]);
  }
});

test("a pressed link is marked until its page is there, and not after Back @phone", async ({
  page,
}) => {
  await page.goto("./");
  // React has started (components/site/early-clicks.tsx)
  await page.waitForFunction(() => !("__early" in window));
  let open = () => {};
  const slow = new Promise<void>((go) => {
    open = go;
  });
  await page.route(/\/u\//, async (route) => {
    await slow;
    await route.continue();
  });
  const rows = page.locator("#board-list .px-nm");
  await rows.nth(4).click();
  await expect(rows.nth(4)).toHaveAttribute("data-opening", "");
  // someone else instead: one mark at a time
  await rows.nth(5).click();
  await expect(rows.nth(5)).toHaveAttribute("data-opening", "");
  await expect(page.locator("[data-opening]")).toHaveCount(1);
  const shade = await rows
    .nth(5)
    .evaluate((a) => getComputedStyle(a, "::after").backgroundColor);
  expect(shade).not.toBe("rgba(0, 0, 0, 0)");
  open();
  await expect(page).toHaveURL(/\/u\//);
  await page.goBack();
  await expect(rows.first()).toBeVisible();
  await expect(page.locator("[data-opening]")).toHaveCount(0);
});

test("the home page leads to a few projects, and to all of them", async ({
  page,
}) => {
  await page.goto("./");
  const row = page.getByRole("region", { name: "Projects", exact: true });
  await expect(row.getByRole("heading", { level: 3 })).toHaveCount(3);
  for (const a of await row.getByRole("heading").getByRole("link").all())
    await expect(a).toHaveAttribute("href", /\/u\/[^/]+\/p\/[^/]+\/$/);
  await row.getByRole("link", { name: "All projects" }).click();
  await expect(page).toHaveURL(/\/projects\/$/);
});

test("a project named in the feed leads to its own page", async ({ page }) => {
  // the first of them can be further down than the page's own HTML goes
  await page.goto("./projects/");
  await page.locator(".px-tile-pj .who a").first().click();
  const name = page.locator('a.px-fd-obj[href*="/p/"]').first();
  const href = await name.getAttribute("href");
  await name.click();
  await expect(page).toHaveURL(new RegExp(`${href}$`));
  await expect(page.locator(".px-pj-intro h1")).toBeVisible();
});
