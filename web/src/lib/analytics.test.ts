import { expect, test } from "bun:test";
import { cleanEvent, cleanUrl, onLiveSite } from "./analytics";

test("counts on the published address only", () => {
  expect(onLiveSite("https://tiu.example", "https://tiu.example/")).toBe(true);
  expect(onLiveSite("http://127.0.0.1:4318", "https://tiu.example")).toBe(
    false,
  );
  expect(onLiveSite("http://127.0.0.1:4318", "")).toBe(false);
});

test("addresses keep where a visit came from and drop the rest", () => {
  expect(
    cleanUrl(
      "https://x.example/claim/result/?r=ok&as=someone&utm_source=whatsapp#a",
    ),
  ).toBe("https://x.example/claim/result/?r=ok&utm_source=whatsapp");
  expect(cleanUrl("$direct")).toBe("$direct");
});

test("every address in an event is cleaned, wherever it is", () => {
  const u = "https://x.example/?utm_source=t&secret=1";
  const at = new Date(0);
  const out = cleanEvent({
    timestamp: at,
    properties: {
      $session_entry_url: u,
      $heatmap_data: { [u]: [{ x: 1 }] },
      $snapshot_data: [{ href: u }],
      list: [u, 3, null],
    },
    $set_once: { $initial_current_url: u, n: undefined },
  });
  const clean = "https://x.example/?utm_source=t";
  expect(out.timestamp).toBe(at);
  expect(out.properties.$session_entry_url).toBe(clean);
  expect(Object.keys(out.properties.$heatmap_data)).toEqual([clean]);
  expect(out.properties.list).toEqual([clean, 3, null]);
  expect(out.$set_once.$initial_current_url).toBe(clean);
  expect(out.properties.$snapshot_data[0]!.href).toBe(u);
});

test("an error keeps what went wrong, without queries or emails", () => {
  const { $exception_list: list } = cleanEvent({
    $exception_list: [
      {
        type: "TypeError",
        value:
          'Failed to fetch https://x.example/api/?code=1, got "a.b@mail.example"',
        stacktrace: { frames: [{ filename: "https://x.example/a.js?v=2" }] },
      },
      { type: "Error" },
    ],
  });
  expect(list).toEqual([
    {
      type: "TypeError",
      value: 'Failed to fetch https://x.example/api/ got "[email]"',
      stacktrace: { frames: [{ filename: "https://x.example/a.js" }] },
    },
    { type: "Error" },
  ] as typeof list);
});
