import { everyone } from "@/lib/data";
import { drawnFrom, LISTS } from "@/lib/release";
import type { BoardId } from "@/lib/types";

// /data/<board>.json-style static files: the full row list, resting people last, fetched only when
// someone filters or asks for every row.
export const dynamic = "force-static";
export const dynamicParams = false;
export function generateStaticParams() {
  return [{ board: "github" }, { board: "leetcode" }];
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ board: string }> },
) {
  return Response.json(await everyone((await params).board as BoardId));
}
