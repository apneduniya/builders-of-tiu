/** A plain card for sign-in, claim and result screens. The drawn scene lives only on the home podium. */
export function SceneCard({
  children,
}: {
  children: React.ReactNode;
  scene?: "hills" | "river";
  seed?: number;
}) {
  return (
    <section className="px-wrap">
      <div className="px-fposter">
        <div className="px-fcard px-plates">{children}</div>
      </div>
    </section>
  );
}
