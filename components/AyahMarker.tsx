import { cn } from "@/lib/utils";

const ARABIC_INDIC = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];

export function toArabicIndic(n: number | string) {
  return String(n).replace(/\d/g, (d) => ARABIC_INDIC[Number(d)]);
}

/**
 * The ayah-end mark (U+06DD) with Arabic-Indic digits, rendered in the Quran
 * font so the digits sit inside the ornament. This glyph is the app's single
 * ornament: use it for verse ends, and echo it (not re-draw it) elsewhere.
 */
export default function AyahMarker({
  number,
  className,
  label,
}: {
  number: number;
  className?: string;
  /** Accessible label, e.g. "Verse 3". Defaults to the number. */
  label?: string;
}) {
  return (
    <span
      className={cn("ayah-marker select-none", className)}
      role="img"
      aria-label={label ?? String(number)}
    >
      {"۝" + toArabicIndic(number)}
    </span>
  );
}
