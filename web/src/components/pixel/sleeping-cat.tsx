import "./sleeping-cat.css";

/** A pixel cat asleep, drifting z's above it (after dusk.bot's free plan). It sits on whatever its parent's top edge is:
 * the parent sets `position: relative` and where along that edge the cat lies (sleeping-cat.css). */
export function SleepingCat({ className }: { className?: string }) {
  return (
    <figure
      className={className ? `px-cat ${className}` : "px-cat"}
      aria-hidden="true"
    >
      <span className="px-zz">z</span>
      <span className="px-zz">z</span>
      <span className="px-zz">z</span>
      {/* biome-ignore lint/performance/noImgElement: a tiny static pixel sprite, no resizing needed */}
      <img
        src="/art/cat.webp"
        alt=""
        width={600}
        height={324}
        loading="lazy"
        draggable={false}
      />
    </figure>
  );
}
