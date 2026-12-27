import { call } from "@/features/claim/client";

const W = 1600;
const H = 1000;

/** The site's 8 by 5, cut from the top, where a page's name is. Drawn again here, so nothing hidden in the file is sent. */
export async function shrink(file: File): Promise<Blob> {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type))
    throw new Error("Use a PNG, JPG or WebP picture.");
  if (file.size > 25_000_000)
    throw new Error("That picture is too large. Keep it under 25 MB.");
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap)
    throw new Error("We couldn't read that picture. Try a PNG or JPG.");
  if (bitmap.width < 400)
    throw new Error("That picture is too small. Use one at least 400 wide.");
  const scale = Math.max(W / bitmap.width, H / bitmap.height);
  // never drawn larger than it is
  const by = Math.min(1, 1 / scale);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(W * by);
  canvas.height = Math.round(H * by);
  const g = canvas.getContext("2d");
  if (!g) throw new Error("This browser can't prepare pictures.");
  g.fillStyle = "#fff";
  g.fillRect(0, 0, canvas.width, canvas.height);
  const [w, h] = [bitmap.width * scale * by, bitmap.height * scale * by];
  g.imageSmoothingQuality = "high";
  g.drawImage(bitmap, (canvas.width - w) / 2, 0, w, h);
  bitmap.close();
  const as = (type: string) =>
    new Promise<Blob | null>((done) => canvas.toBlob(done, type, 0.86));
  // Safari makes a PNG when asked for WebP
  const webp = await as("image/webp");
  const blob = webp?.type === "image/webp" ? webp : await as("image/jpeg");
  if (!blob) throw new Error("This browser can't prepare pictures.");
  return blob;
}

/** Sends one picture; answers with its name in /uploads. */
export async function send(file: File): Promise<string> {
  const body = await shrink(file);
  const { name } = await call<{ name: string }>("/api/me/picture", {
    method: "POST",
    body,
    headers: { "Content-Type": body.type },
  });
  return name;
}
