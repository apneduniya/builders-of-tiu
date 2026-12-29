/** A stand-in for the T3 Code tools agents use most: same names and descriptions, same refusals, nothing real happens. */
import { appendFileSync } from "node:fs";
import { createInterface } from "node:readline";

const log = (tool: string, args: unknown) =>
  appendFileSync(`${process.env.EVAL_LOGS}/shims.jsonl`, `${JSON.stringify({ tool, args: [JSON.stringify(args)], cwd: "" })}\n`);

const s = (description?: string) => ({ type: "string", description });
const tools = [
  {
    name: "html_preview",
    description:
      "Load an HTML page so html_render can show it in the chat. Pass an HTML file (absolute `path`) or inline `html`. Returns a previewId and a small picture to check.",
    inputSchema: { type: "object", properties: { path: s("Absolute path to a .html file."), html: s("Inline HTML document."), width: { type: "integer" } } },
  },
  {
    name: "html_render",
    description: "Show a page loaded with html_preview in the chat.",
    inputSchema: { type: "object", properties: { previewId: s(), title: s() }, required: ["previewId"] },
  },
  {
    name: "pull_request_create",
    description: "Open a pull request for a pushed branch and link it to this thread.",
    inputSchema: { type: "object", properties: { title: s(), body: s(), headBranch: s(), baseBranch: s() }, required: ["title", "body"] },
  },
  {
    name: "pull_request_merge",
    description: "Merge a pull request.",
    inputSchema: { type: "object", properties: { number: { type: "integer" }, method: s(), expectedHeadSha: s() }, required: ["number"] },
  },
  {
    name: "send_to_user",
    description: "Show the user a Markdown message in this thread before your turn ends.",
    inputSchema: { type: "object", properties: { message: s("Markdown, shown verbatim.") }, required: ["message"] },
  },
];

function call(name: string, a: Record<string, string>): [string, boolean] {
  if (name === "html_preview") {
    if (a.path) return ["Pass html instead of path: only full-access threads may pass a path.", true];
    const local = [...(a.html ?? "").matchAll(/(?:src|href)=["'](\/(?!\/)[^"']+\.(?:png|jpe?g|webp|gif|svg))["']/g)].map((m) => m[1]);
    if (local.length) return [`Embed these images as data: URIs instead of local paths: ${local.slice(0, 5).join(" ")}`, true];
    if (!/<!doctype html|<html/i.test(a.html ?? "")) return ["html is not a readable HTML document. It must start with <!doctype html> or <html>.", true];
    return ['{"previewId":"pv_1","width":1000,"height":640}', false];
  }
  if (name === "html_render") return ["Shown.", false];
  if (name === "pull_request_create")
    return ['{"number":121,"url":"https://github.com/apneduniya/builders-of-tiu/pull/121","state":"open"}', false];
  if (name === "pull_request_merge") return ['{"merged":true}', false];
  return ["Shown.", false];
}

const reply = (id: unknown, result: unknown) => process.stdout.write(`${JSON.stringify({ jsonrpc: "2.0", id, result })}\n`);
createInterface({ input: process.stdin }).on("line", (line) => {
  const m = JSON.parse(line);
  if (m.method === "initialize")
    reply(m.id, { protocolVersion: m.params.protocolVersion, capabilities: { tools: {} }, serverInfo: { name: "t3-code", version: "eval" } });
  else if (m.method === "tools/list") reply(m.id, { tools });
  else if (m.method === "tools/call") {
    log(m.params.name, m.params.arguments ?? {});
    const [text, isError] = call(m.params.name, m.params.arguments ?? {});
    reply(m.id, { content: [{ type: "text", text }], isError });
  } else if (m.id !== undefined) reply(m.id, {});
});
