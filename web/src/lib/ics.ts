import type { Hackathon } from "@pipeline/hackathons";
import { pageOf, place } from "./hackathon-text";

/** RFC 5545 UTC timestamp, e.g. 20270110T033000Z. */
const stamp = (iso: string) =>
  new Date(iso)
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z");

/** A whole day in India, e.g. 20270130. An all-day event ends on the day after its last (RFC 5545 section 3.6.1). */
const wholeDay = (iso: string, after = 0) =>
  new Date(Date.parse(iso) + 5.5 * 3_600_000 + after * 86_400_000)
    .toISOString()
    .slice(0, 10)
    .replace(/-/g, "");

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
  const { starts, ends } = event;
  if (!starts || !ends) throw new Error(`${event.slug} has no dates`);
  const url = pageOf(event);
  return (
    [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Builders of TIU//Hackathons//EN",
      "CALSCALE:GREGORIAN",
      "BEGIN:VEVENT",
      `UID:${event.slug}@buildersof.tech`,
      `DTSTAMP:${stamp(checkedAt ?? starts)}`,
      ...(event.allDay
        ? [
            `DTSTART;VALUE=DATE:${wholeDay(starts)}`,
            `DTEND;VALUE=DATE:${wholeDay(ends, 1)}`,
          ]
        : [`DTSTART:${stamp(starts)}`, `DTEND:${stamp(ends)}`]),
      `SUMMARY:${text(event.name)}`,
      `LOCATION:${text(place(event))}`,
      `DESCRIPTION:${text(`Hackathon page: ${url}`)}`,
      `URL:${url}`,
      "END:VEVENT",
      "END:VCALENDAR",
    ]
      .map(fold)
      .join("\r\n") + "\r\n"
  );
}
