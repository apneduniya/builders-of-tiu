import {
  Folder2,
  Github,
  Globe,
  Linkedin,
  TickCircle,
  Trophy,
} from "reicon-react";
import { LeetCodeIcon } from "./brand-icons";

// Icons repeated on every row are defined once here and referenced with <use>, so a 50-row board doesn't
// carry 150 copies of the same outlines (about 2.8 KB per row before).
export function IconSprite() {
  return (
    <svg
      aria-hidden="true"
      width="0"
      height="0"
      className="absolute"
      focusable="false"
    >
      <defs>
        <symbol id="i-github" viewBox="0 0 24 24">
          <Github size={24} />
        </symbol>
        <symbol id="i-linkedin" viewBox="0 0 24 24">
          <Linkedin size={24} />
        </symbol>
        <symbol id="i-globe" viewBox="0 0 24 24">
          <Globe size={24} />
        </symbol>
        <symbol id="i-leetcode" viewBox="0 0 24 24">
          <LeetCodeIcon size={24} />
        </symbol>
        {/* tier emblems: one hexagon (the podium medal's shape) that fills up level by level; Top is gold */}
        <linearGradient id="lv-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f6dc8a" />
          <stop offset=".55" stopColor="#d9a93a" />
          <stop offset="1" stopColor="#a9761b" />
        </linearGradient>
        <symbol id="i-lv-1" viewBox="0 0 16 16">
          <path
            d="M8 1.2 14 4.6v6.8L8 14.8 2 11.4V4.6z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
        </symbol>
        <symbol id="i-lv-2" viewBox="0 0 16 16">
          <path
            d="M8 1.2 14 4.6v6.8L8 14.8 2 11.4V4.6z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <circle cx="8" cy="8" r="1.6" fill="currentColor" />
        </symbol>
        <symbol id="i-lv-3" viewBox="0 0 16 16">
          <path
            d="M8 1.2 14 4.6v6.8L8 14.8 2 11.4V4.6z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M8 4.9 10.7 6.45v3.1L8 11.1 5.3 9.55v-3.1z"
            fill="currentColor"
          />
        </symbol>
        <symbol id="i-lv-4" viewBox="0 0 16 16">
          <path
            d="M8 1.2 14 4.6v6.8L8 14.8 2 11.4V4.6z"
            fill="currentColor"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
        </symbol>
        <symbol id="i-lv-5" viewBox="0 0 16 16">
          <path
            d="M8 1.2 14 4.6v6.8L8 14.8 2 11.4V4.6z"
            fill="url(#lv-gold)"
            stroke="#a9761b"
            strokeWidth="1"
            strokeLinejoin="round"
          />
          <path
            d="M8 5.1 8.82 7.27 11.14 7.38 9.33 8.83 9.94 11.07 8 9.8 6.06 11.07 6.67 8.83 4.86 7.38 7.18 7.27z"
            fill="#fff8e1"
          />
        </symbol>
        {/* stat icons on rows */}
        <symbol id="i-projects" viewBox="0 0 24 24">
          <Folder2 size={24} />
        </symbol>
        <symbol
          id="i-pr"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="6" cy="5.5" r="2.25" />
          <circle cx="6" cy="18.5" r="2.25" />
          <circle cx="18" cy="18.5" r="2.25" />
          <path d="M6 7.75v8.5M18 16.25V9.5a3 3 0 0 0-3-3h-4.5M12.5 4l-2 2.5 2 2.5" />
        </symbol>
        <symbol id="i-solved" viewBox="0 0 24 24">
          <TickCircle size={24} />
        </symbol>
        <symbol id="i-rating" viewBox="0 0 24 24">
          <Trophy size={24} />
        </symbol>
      </defs>
    </svg>
  );
}

export function SpriteIcon({
  name,
  size = 16,
  className,
}: {
  name:
    | "github"
    | "linkedin"
    | "leetcode"
    | "globe"
    | "projects"
    | "pr"
    | "solved"
    | "rating"
    | `lv-${1 | 2 | 3 | 4 | 5}`;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      <use href={`#i-${name}`} />
    </svg>
  );
}
