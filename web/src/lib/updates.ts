// How the site writes a time, in India.
const MIN = 60_000;
const IST = 330 * MIN;

// Written out by hand: "en-IN" comes out as "5:15 pm" on Linux and "5:15 PM" on a Mac.
const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");

/** "5:15 pm", in India */
const clock = (t: number) => {
  const d = new Date(t + IST);
  const h = d.getUTCHours();
  return `${h % 12 || 12}:${String(d.getUTCMinutes()).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
};

/** "24 Dec, 12:24 pm" */
export const updatedLabel = (t: number) => {
  const d = new Date(t + IST);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}, ${clock(t)}`;
};
