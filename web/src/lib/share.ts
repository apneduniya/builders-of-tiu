/**
 * The phone's or the browser's own share sheet, else the link on the clipboard. A sheet that was closed is an answer too:
 * nothing is copied over what they had there.
 */
export async function shareLink(it: {
  title: string;
  text: string;
  url: string;
}): Promise<"shared" | "closed" | "copied" | "failed"> {
  if (navigator.share)
    try {
      await navigator.share(it);
      return "shared";
    } catch (e) {
      if ((e as Error).name === "AbortError") return "closed";
      // it couldn't be opened at all
    }
  try {
    await navigator.clipboard.writeText(it.url);
    return "copied";
  } catch {
    return "failed";
  }
}
