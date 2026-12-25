import { People, riverPng, Scene, shareImage, Words } from "@/features/og/card";
import { feedDays, feedItems } from "@/lib/feed";

export const alt =
  "What TIU is building: merged pull requests, new projects and launches";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-static";

// The feed as a picture: the last three people in it, side by side on the ghat, because it is not a ranking.
export default async function Image() {
  const items = await feedItems();
  // the last three people to do something, newest first
  const who = [
    ...new Map(items.toReversed().map((e) => [e.person, e] as const)).values(),
  ].sort((a, b) => items.indexOf(a) - items.indexOf(b));
  return shareImage(
    <Scene bg={await riverPng("ghat")}>
      <Words
        title="What TIU is building"
        titleSize={96}
        lines={[
          "Merged PRs, new projects and launches",
          `from ${who.length} ${who.length === 1 ? "student" : "students"} in the last ${await feedDays()} days.`,
        ]}
      />
      {
        await People({
          who: who.map((e) => ({
            id: e.person,
            name: e.name,
            avatar: e.avatar,
          })),
          on: "ghat",
        })
      }
    </Scene>,
  );
}
