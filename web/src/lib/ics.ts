import type { Hackathon } from "@pipeline/hackathons";

/** RFC 5545 UTC timestamp, e.g. 20270110T033000Z. */
const stamp = (iso: string) =>
  new Date(iso)
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z");

/** Escape text values in VCALENDAR properties (RFC 5545 section 3.3.11). */
const text = (value: string) =>
  value
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");

const encoder = new TextEncoder();

/** Fold a content line to the 75-octet limit, continuing with a leading space. */
function fold(line: string): string {
  const parts: string[] = [];
  let part = "";
  let bytes = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    const limit = parts.length === 0 ? 75 : 74;
    if (bytes + size > limit) {
      parts.push(part);
      part = char;
      bytes = size;
    } else {
      part += char;
      bytes += size;
    }
  }
  parts.push(part);
  return parts.join("\r\n ");
}

/** A downloadable calendar invite for one upcoming hackathon. Times are UTC instants, so India's offset is preserved. */
export function icsFor(event: Hackathon, checkedAt?: string | null): string {
  const place = event.venue ? `${event.venue}, ${event.city}` : event.city;
  const url = `https://${event.slug}.devfolio.co/`;
  return (
    [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Builders of TIU//Hackathons//EN",
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH",
      "BEGIN:VEVENT",
      `UID:${event.slug}@buildersof.tech`,
      `DTSTAMP:${stamp(checkedAt ?? event.starts)}`,
      `DTSTART:${stamp(event.starts)}`,
      `DTEND:${stamp(event.ends)}`,
      `SUMMARY:${text(event.name)}`,
      `LOCATION:${text(place)}`,
      `DESCRIPTION:${text(`Hackathon page: ${url}`)}`,
      `URL:${url}`,
      "END:VEVENT",
      "END:VCALENDAR",
    ]
      .map(fold)
      .join("\r\n") + "\r\n"
  );
}
