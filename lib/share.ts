/**
 * Share helpers built on the Web Share API (the system share sheet: WhatsApp,
 * Messages, Mail, Telegram…). Where it isn't available, text is copied to the
 * clipboard and images are downloaded. Each returns what actually happened so
 * the caller can tell the user.
 */

export type ShareOutcome = "shared" | "copied" | "downloaded" | "cancelled";

function isAbort(err: unknown) {
  return (err as Error)?.name === "AbortError";
}

export async function shareText(text: string, title?: string): Promise<ShareOutcome> {
  if (typeof navigator !== "undefined" && navigator.share) {
    try {
      await navigator.share({ title, text });
      return "shared";
    } catch (err) {
      if (isAbort(err)) return "cancelled";
      // Fall through to copy (e.g. share blocked by permissions policy)
    }
  }
  await navigator.clipboard.writeText(text);
  return "copied";
}

export async function shareImage(
  makeImage: () => Promise<Blob>,
  filename: string,
  text?: string
): Promise<ShareOutcome> {
  const blob = await makeImage();
  const file = new File([blob], filename, { type: blob.type || "image/png" });

  if (typeof navigator !== "undefined" && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text });
      return "shared";
    } catch (err) {
      if (isAbort(err)) return "cancelled";
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return "downloaded";
}
