import { river } from "@/components/pixel/river-bundle";

// The hero scene's engine as a file of its own (components/pixel/river-bundle.ts), named by its contents so browsers can
// keep it for good.
export const dynamic = "force-static";
export const dynamicParams = false;
export function generateStaticParams() {
  return [{ file: river().file }];
}

export function GET() {
  return new Response(river().engine, {
    headers: { "content-type": "text/javascript; charset=utf-8" },
  });
}
