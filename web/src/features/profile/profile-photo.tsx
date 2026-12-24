"use client";

import { type ReactNode, useId, useRef } from "react";
import { PixelSprite } from "@/components/pixel/sprite";
import { asset } from "@/lib/base";
import "./profile-photo.css";

/**
 * The photo on a profile, which opens larger when pressed (Adarsh, 24 Dec 2026). The browser's own <dialog> keeps the
 * focus, closes on Escape and gives the focus back. The large file loads only once someone reaches for it, over the
 * small one that is already here.
 */
export function ProfilePhoto({
  id,
  name,
  children,
}: {
  id: string;
  name: string;
  /** the photo as it stands on the page */
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const large = useRef<HTMLImageElement>(null);
  const title = useId();
  const small = asset(`/avatars/${id}-256.webp`);
  const load = () => {
    if (large.current) large.current.loading = "eager";
  };
  return (
    <>
      <button
        type="button"
        className="px-face px-face-btn"
        aria-label={`See ${name}’s photo larger`}
        aria-haspopup="dialog"
        onPointerEnter={load}
        onFocus={load}
        onClick={() => {
          load();
          dialog.current?.showModal();
        }}
      >
        {children}
      </button>
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: a press outside is an extra; Escape and the button close it too */}
      <dialog
        ref={dialog}
        className="px-photo"
        aria-labelledby={title}
        onClick={(e) => {
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
      >
        <div className="px-photo-in">
          {/* biome-ignore lint/performance/noImgElement: static export, images are pre-sized WebP */}
          <img
            ref={large}
            src={asset(`/avatars/${id}-512.webp`)}
            alt={`${name}’s profile`}
            width={440}
            height={440}
            loading="lazy"
            decoding="async"
            style={{ backgroundImage: `url("${small}")` }}
            onError={(e) => {
              // mirrored before the large size existed
              if (!e.currentTarget.src.endsWith(small))
                e.currentTarget.src = small;
            }}
          />
          <div className="px-photo-foot">
            <h2 id={title}>{name}</h2>
            <button
              type="button"
              aria-label="Close"
              onClick={() => dialog.current?.close()}
            >
              <PixelSprite name="close" size={18} />
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
