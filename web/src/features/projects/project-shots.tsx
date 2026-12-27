"use client";

import { useState } from "react";

/** A project's pictures: one large, and the others under it to put in its place. */
export function ProjectShots({ shots, alt }: { shots: string[]; alt: string }) {
  const [at, setAt] = useState(0);
  return (
    <div className="px-shots">
      {/* biome-ignore lint/performance/noImgElement: images are pre-sized */}
      <img
        className="px-pj-shot"
        src={shots[at] ?? shots[0]}
        alt={alt}
        width={800}
        height={500}
        fetchPriority="high"
      />
      {shots.length > 1 && (
        <ul aria-label="Pictures">
          {shots.map((s, i) => (
            <li key={s}>
              <button
                type="button"
                aria-pressed={i === at}
                aria-label={`Picture ${i + 1} of ${shots.length}`}
                onClick={() => setAt(i)}
              >
                {/* biome-ignore lint/performance/noImgElement: images are pre-sized */}
                <img src={s} alt="" width={800} height={500} loading="lazy" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
