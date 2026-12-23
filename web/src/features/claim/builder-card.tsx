"use client";

import { useEffect, useRef } from "react";
import { PartIcon } from "@/components/pixel/part-icon";
import { drawPlinths } from "@/components/pixel/podium-art";
import { PALETTES } from "@/components/pixel/sky-palette";
import { Avatar } from "@/components/site/avatar";
import { ClaimedTick } from "./claimed-tick";

/** scene cells: the welcome's plinth, with a cell for the coping on the left and shadow on the right */
const W = 40;
const H = 21;
/** without a number there is nothing to cut, so only the ledge of it */
const LOW = 8;

/** The podium's own brick (podium-art.ts), by day, with their number on its gold plaque. */
function Plinth({ mark }: { mark: string }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const h = mark ? H : LOW;
  useEffect(() => {
    const ctx = cv.current?.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    ctx.clearRect(0, 0, W + 6, h);
    const get = (x: number, y: number) =>
      [...ctx.getImageData(x, y, 1, 1).data] as [
        number,
        number,
        number,
        number,
      ];
    drawPlinths(
      {
        set(x, y, c) {
          ctx.fillStyle = c;
          ctx.fillRect(x, y, 1, 1);
        },
        get,
        dim(x, y, k) {
          if (!get(x, y)[3]) return;
          ctx.fillStyle = `rgb(0 0 0 / ${1 - k})`;
          ctx.fillRect(x, y, 1, 1);
        },
      },
      [{ x: 3, y: 0, w: W, h, place: 1, mark }],
      PALETTES.day,
      "day",
    );
  }, [mark, h]);
  return <canvas ref={cv} width={W + 6} height={h} aria-hidden />;
}

/** Who this page belongs to: them on the podium they were given when they claimed (features/welcome), number and all. */
export function BuilderCard({
  id,
  name,
  avatar,
  number,
  claimed,
}: {
  id: string;
  name: string;
  avatar: boolean;
  number: number | null;
  claimed: string;
}) {
  return (
    <section className="px-bcard" aria-label="Your builder card">
      <div className="scene">
        <Avatar
          id={id}
          name={name}
          has={avatar}
          size={112}
          className="px-pav"
          fluid
          priority
        />
        <Plinth mark={number ? String(number) : ""} />
      </div>
      <div className="who">
        <p className="nm">
          {name}
          {"\u00a0"}
          <ClaimedTick size={16} />
        </p>
        <p className="tags">
          {number && <span className="px-pill gold">Builder no. {number}</span>}
          <span className="px-pill">
            <PartIcon part="consistency" size={12} />
            Claimed {claimed}
          </span>
        </p>
      </div>
    </section>
  );
}
