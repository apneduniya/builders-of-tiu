# 0001: Static site built from a daily snapshot, no database in v1
- Status: accepted
- Date: 17 Dec 2026

## Context
v1 is read-only. Data changes once a day, there are a few hundred people, and there are no accounts. The house default is Next.js plus Postgres.

## Options considered
| Option | Pros | Cons |
|---|---|---|
| Next.js + Postgres on the VPS | House default; ready for claims and accounts later | A running server and database for a read-only list; more attack surface; 8 GB box already shared |
| Pipeline writes a JSON snapshot → Next.js static export on Cloudflare Pages | Free, fast everywhere, nothing to attack at runtime; the pipeline runs where the API tokens live | Needs a rebuild per refresh; no live features |
| Pipeline + SQLite on the VPS, small API | Queryable history | Still a server to run |

## Decision
The pipeline (Bun + TypeScript) runs daily on the VPS. It keeps a private cache and evidence in `data/private` and writes a public snapshot (`data/public/snapshot.json`), containing only fields the site may show. A Next.js static export builds from that snapshot and deploys to Cloudflare Pages.

## Consequences
- Good: no runtime database. The public snapshot is the only thing that leaves the server, so a privacy review covers one file.
- Bad: claims, corrections and opt-outs wait for the next daily build.
- Follow-up: when claiming profiles arrives (later), write a new ADR for Postgres and auth.

## Links
- Next.js static export: https://nextjs.org/docs/app/guides/static-exports
- Cloudflare Pages: https://developers.cloudflare.com/pages/
