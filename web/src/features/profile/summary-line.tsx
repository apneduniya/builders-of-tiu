import { PartIcon } from "@/components/pixel/part-icon";
import { PixelSprite } from "@/components/pixel/sprite";
import { asset } from "@/lib/base";
import type { Bit } from "@/lib/summary";

/** Someone in one sentence, each thing it names with its own picture before it. The pictures repeat the words, so they say nothing aloud. */
export function SummaryLine({ bits }: { bits: Bit[] }) {
  return (
    <p className="px-sum">
      {bits.map((b, i) =>
        typeof b === "string" ? (
          b
        ) : (
          // biome-ignore lint/suspicious/noArrayIndexKey: a sentence, never reordered
          <b key={i}>
            <Picture of={b} />
            {b.text}
          </b>
        ),
      )}
    </p>
  );
}

function Picture({ of: b }: { of: Exclude<Bit, string> }) {
  if ("part" in b) return <PartIcon part={b.part} size={24} />;
  if ("mark" in b) return <PixelSprite name={b.mark} size={24} />;
  return (
    // biome-ignore lint/performance/noImgElement: a small static SVG
    <img src={asset(`/stack/${b.stack}.svg`)} alt="" width={20} height={20} />
  );
}
