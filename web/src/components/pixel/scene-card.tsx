import { PixelScene } from "./scene";

/** A white card set on a pixel scene: sign-in, claim and result screens. */
export function SceneCard({
  children,
  scene = "hills",
  seed = 4,
}: {
  children: React.ReactNode;
  scene?: "hills" | "river";
  seed?: number;
}) {
  return (
    <section className="px-wrap">
      <div className="px-fposter">
        <PixelScene scene={scene} seed={seed} height={190} />
        <div className="px-fcard">{children}</div>
      </div>
    </section>
  );
}
