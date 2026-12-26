import type { Hackathon } from "./hackathons";

const utc = (iso: string) =>
  new Date(iso)
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z");
const escapeText = (s: string) =>
  s.replace(/[\\;,]/g, "\\$&").replace(/\r\n?|\n/g, "\\n");

// RFC 5545 counts UTF-8 bytes, including the continuation space.
function fold(line: string) {
  const encoder = new TextEncoder();
  let result = "";
  let bytes = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    if (bytes + size > 75) {
      result += "\r\n ";
      bytes = 1;
    }
    result += char;
    bytes += size;
  }
  return result;
}

export function calendar(e: Hackathon, generatedAt: string) {
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Builders of TIU//Hackathons//EN",
    "BEGIN:VEVENT",
    `UID:${e.slug}@buildersof.tech`,
    `DTSTAMP:${utc(generatedAt)}`,
    `DTSTART:${utc(e.starts)}`,
    `DTEND:${utc(e.ends)}`,
    `SUMMARY:${escapeText(e.name)}`,
    `LOCATION:${escapeText(e.venue ? `${e.venue}, ${e.city}` : e.city)}`,
    `URL:https://${e.slug}.devfolio.co/`,
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ]
    .map(fold)
    .join("\r\n");
}
