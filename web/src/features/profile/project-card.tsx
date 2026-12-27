import type { Project } from "@pipeline/projects";
import { stackOf } from "@pipeline/stack";
import { PixelMark } from "@/components/pixel/mark";
import { PixelSprite } from "@/components/pixel/sprite";
import { asset } from "@/lib/base";
import { nf } from "@/lib/format";
import type { Repo } from "@/lib/types";
import { OwnerOnly } from "./owner-only";
import { ProjectCover } from "./project-cover";

/** The logos in public/stack, with the names people know them by. */
const STACK: Record<string, string> = {
  angular: "Angular",
  astro: "Astro",
  bash: "Shell",
  c: "C",
  cplusplus: "C++",
  csharp: "C#",
  css3: "CSS",
  dart: "Dart",
  django: "Django",
  electron: "Electron",
  expo: "Expo",
  express: "Express",
  fastapi: "FastAPI",
  firebase: "Firebase",
  flask: "Flask",
  flutter: "Flutter",
  go: "Go",
  html5: "HTML",
  java: "Java",
  javascript: "JavaScript",
  jupyter: "Jupyter",
  kotlin: "Kotlin",
  laravel: "Laravel",
  lua: "Lua",
  mongodb: "MongoDB",
  nestjs: "NestJS",
  nextjs: "Next.js",
  nodejs: "Node.js",
  nuxtjs: "Nuxt",
  opencv: "OpenCV",
  php: "PHP",
  postgresql: "PostgreSQL",
  python: "Python",
  pytorch: "PyTorch",
  r: "R",
  react: "React",
  redis: "Redis",
  ruby: "Ruby",
  rust: "Rust",
  sass: "Sass",
  scikitlearn: "scikit-learn",
  solidity: "Solidity",
  spring: "Spring",
  streamlit: "Streamlit",
  supabase: "Supabase",
  svelte: "Svelte",
  swift: "Swift",
  tensorflow: "TensorFlow",
  threejs: "Three.js",
  typescript: "TypeScript",
  vuejs: "Vue",
};

const out = {
  target: "_blank",
  rel: "noopener noreferrer nofollow",
} as const;

const liveLabel = (url: string) =>
  /^https:\/\/discord\.com\/.*oauth2/.test(url)
    ? "Add to Discord"
    : "Live site";

/** Projects with a picture first: they say the most. Otherwise the order they came in. */
export function byPicture(repos: Repo[], projects: Record<string, Project>) {
  const has = (r: Repo) => Number(Boolean(projects[r.name]?.shot));
  return [...repos].sort((a, b) => has(b) - has(a));
}

/** One project in the gallery: what it looks like, what it is, and where to open it. Only the buttons (and a video's picture) are links. */
export function ProjectCard({
  id,
  owner,
  repo: r,
  project: p,
}: {
  /** whose profile this is on */
  id: string;
  owner: string;
  repo: Repo;
  /** its picture, stack and links (pipeline/src/projects.ts); one we haven't looked at shows its language and GitHub */
  project: Project | null;
}) {
  const stack = p?.stack.length ? p.stack : stackOf({}, [], r.lang);
  const picture = p?.shot && (
    // biome-ignore lint/performance/noImgElement: static export, images are pre-sized WebP
    <img
      src={asset(`/projects/${p.shot}`)}
      alt={
        p.shotOf === "site"
          ? `The live site of ${r.name}`
          : p.shotOf === "video"
            ? ""
            : `${r.name}, from its README`
      }
      width={800}
      height={500}
      loading="lazy"
      decoding="async"
    />
  );
  return (
    <li className="px-proj">
      {!picture ? (
        <ProjectCover name={r.name} stack={stack} />
      ) : p.shotOf === "video" && p.demo ? (
        <a
          className="shot"
          href={p.demo}
          {...out}
          aria-label={`Watch the demo of ${r.name}`}
        >
          {picture}
          <span className="play">
            <PixelSprite name="play" size={24} />
          </span>
        </a>
      ) : (
        <div className="shot">{picture}</div>
      )}
      <div className="about">
        <div className="head">
          <h3>{r.name}</h3>
          {r.stars > 0 && (
            <span className="stars">
              <PixelSprite name="star" size={12} />
              {nf.format(r.stars)}
              <span className="px-sr">{r.stars === 1 ? "star" : "stars"}</span>
            </span>
          )}
        </div>
        {r.description && <p>{r.description}</p>}
        <ul className="stack" aria-label="Built with">
          {stack.length
            ? stack.map((k) => (
                <li key={k}>
                  {/* biome-ignore lint/performance/noImgElement: a small static SVG */}
                  <img
                    src={asset(`/stack/${k}.svg`)}
                    alt=""
                    width={16}
                    height={16}
                  />
                  {STACK[k] ?? k}
                </li>
              ))
            : r.lang && <li>{r.lang}</li>}
        </ul>
        {!r.counts && (
          <OwnerOnly id={id}>
            <p className="px-mine">{r.note}</p>
          </OwnerOnly>
        )}
      </div>
      <div className="open">
        {p?.live && (
          <a className="px-chip on" href={p.live} {...out}>
            {liveLabel(p.live)}
            {/* "Add to Discord" already says where it goes */}
            {liveLabel(p.live) === "Live site" && (
              <PixelSprite name="external" size={12} />
            )}
            <span className="px-sr">of {r.name}</span>
          </a>
        )}
        {p?.demo && (
          <a className="px-chip" href={p.demo} {...out}>
            <PixelSprite name="play" size={12} />
            Demo
            <span className="px-sr">of {r.name}</span>
          </a>
        )}
        <a
          className="px-chip"
          href={`https://github.com/${owner}/${r.name}`}
          {...out}
        >
          <PixelMark name="github" size={18} />
          {/* beside two other buttons the mark says it alone, so the three stay on one line */}
          <span className={p?.live && p.demo ? "px-sr" : undefined}>
            GitHub
          </span>
          <span className="px-sr">repository of {r.name}</span>
        </a>
      </div>
    </li>
  );
}
