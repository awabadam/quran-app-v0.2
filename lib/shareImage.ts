/**
 * Shareable verse image, drawn on a canvas in the site's own language: the
 * reader's current theme colours and accent, the page fonts (Scheherazade New
 * for Arabic, Inter for UI), and the ayah-end marker (۝ + Arabic-Indic digits)
 * as the one ornament. Layout adapts to the verse: short verses are set large
 * on a square, long ones shrink and move to a 4:5 portrait.
 */
import { toArabicIndic } from "@/components/AyahMarker";

export interface VerseImageInput {
  /** Arabic verse text (Uthmani). A trailing number/marker is stripped. */
  arabic: string;
  /** Translation; may contain HTML (footnote <sup> are removed). */
  translation?: string;
  /** Verse key, e.g. "2:282". */
  reference: string;
  surahName: string;
  arabicName: string;
  /** Optional context, e.g. "Verse of the Day", shown on the reference line. */
  label?: string;
  /** Brand name for the footer (messages nav.appName). */
  appName: string;
  locale: string;
}

const W = 1080;
const SQUARE = 1080;
const PORTRAIT = 1350;
const MARGIN_X = 112;
const MARGIN_TOP = 120;
const FOOTER_BOTTOM = 84; // footer row's bottom edge from canvas bottom
const FOOTER_ROW = 44; // brand mark size
const FOOTER_RULE_GAP = 44; // rule → footer row
const CONTENT_FOOTER_GAP = 72; // content → rule
const CONTENT_W = W - MARGIN_X * 2;
const DOMAIN = "quran.awab.design";

const RTL_CHAR = /[֐-ࣿיִ-﷿ﹰ-﻿]/;
const STRONG_CHAR = /[A-Za-zÀ-ʯͰ-ԯ֐-ࣿיִ-﷿ﹰ-﻿]/;
/** Tokens made only of Quranic annotation / pause marks (never start a line with one). */
const MARK_ONLY = /^[ؐ-ًؚ-ٰٟۖ-ۭ]+$/;

// ─── Theme ───────────────────────────────────────────────────────────────

interface Palette {
  bg: string;
  ink: string;
  ink2: string;
  ink3: string;
  ink4: string;
  line: string;
  accent: string;
}

const FALLBACK: Record<string, Palette> = {
  dark: { bg: "#131316", ink: "#eff0f2", ink2: "#c3c5c9", ink3: "#9a9ca1", ink4: "#6c6e73", line: "#2f2f33", accent: "#3fcf9a" },
  sepia: { bg: "#f5efe2", ink: "#3a2c1f", ink2: "#594634", ink3: "#7a634d", ink4: "#a08b75", line: "#d8cdb9", accent: "#2f7a5a" },
  light: { bg: "#fbfbfc", ink: "#26272b", ink2: "#4a4b50", ink3: "#6b6c72", ink4: "#909197", line: "#dcdde0", accent: "#1f8a62" },
};

/** Read the theme's semantic colours, flattened to opaque sRGB over the page background. */
function readPalette(): Palette {
  const root = document.documentElement;
  const theme = root.dataset.theme && FALLBACK[root.dataset.theme] ? root.dataset.theme : "dark";
  const fb = FALLBACK[theme];

  // Resolve var() / color-mix() through a probe element so inline accent
  // overrides on <html> apply, then let the canvas normalise oklch → sRGB.
  const probe = document.createElement("span");
  probe.style.cssText = "position:absolute;visibility:hidden;pointer-events:none";
  root.appendChild(probe);
  const computed = (token: string) => {
    probe.style.color = "";
    probe.style.color = `var(${token})`;
    return getComputedStyle(probe).color;
  };

  const px = document.createElement("canvas");
  px.width = px.height = 1;
  const pctx = px.getContext("2d", { willReadFrequently: true })!;
  const SENTINEL = "#010203";
  const flatten = (value: string, under: string, fallback: string) => {
    pctx.fillStyle = SENTINEL;
    pctx.fillStyle = value;
    if (!value || pctx.fillStyle === SENTINEL) return fallback;
    pctx.clearRect(0, 0, 1, 1);
    pctx.fillStyle = under;
    pctx.fillRect(0, 0, 1, 1);
    pctx.fillStyle = value;
    pctx.fillRect(0, 0, 1, 1);
    const [r, g, b] = pctx.getImageData(0, 0, 1, 1).data;
    return `rgb(${r}, ${g}, ${b})`;
  };

  try {
    const bg = flatten(computed("--bg"), "#000", fb.bg);
    return {
      bg,
      ink: flatten(computed("--ink"), bg, fb.ink),
      ink2: flatten(computed("--ink-2"), bg, fb.ink2),
      ink3: flatten(computed("--ink-3"), bg, fb.ink3),
      ink4: flatten(computed("--ink-4"), bg, fb.ink4),
      line: flatten(computed("--line-strong"), bg, fb.line),
      accent: flatten(computed("--accent"), bg, fb.accent),
    };
  } finally {
    probe.remove();
  }
}

// ─── Fonts ───────────────────────────────────────────────────────────────

interface Fonts {
  arabic: string;
  ui: string;
}

function readFonts(): Fonts {
  const style = getComputedStyle(document.documentElement);
  const ar = style.getPropertyValue("--font-Scheherazade_New").trim();
  const ui = style.getPropertyValue("--font-inter").trim();
  return {
    arabic: `${ar ? `${ar}, ` : ""}"Scheherazade New", "Traditional Arabic", serif`,
    ui: `${ui ? `${ui}, ` : ""}Inter, system-ui, -apple-system, "Segoe UI", sans-serif`,
  };
}

/** Load every face we draw with, for the actual characters (so unicode-range subsets load too). */
async function loadFonts(fonts: Fonts, arabicText: string, uiText: string) {
  if (typeof document === "undefined" || !document.fonts) return;
  const digits = "۝٠١٢٣٤٥٦٧٨٩";
  try {
    await Promise.all([
      document.fonts.load(`400 48px ${fonts.arabic}`, arabicText + digits),
      document.fonts.load(`400 28px ${fonts.ui}`, uiText),
      document.fonts.load(`500 24px ${fonts.ui}`, uiText),
      document.fonts.load(`700 22px ${fonts.ui}`, "Q"),
    ]);
    await document.fonts.ready;
  } catch {
    // Draw with whatever is available rather than fail the share.
  }
}

// ─── Text helpers ────────────────────────────────────────────────────────

function isRtl(text: string) {
  const m = text.match(STRONG_CHAR);
  return !!m && RTL_CHAR.test(m[0]);
}

function hasArabicScript(text: string) {
  return RTL_CHAR.test(text);
}

function cleanTranslation(html: string) {
  return html
    .replace(/<sup[^>]*>[\s\S]*?<\/sup>/gi, "")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

/** Arabic words, with standalone pause marks glued to the word before them. */
function arabicUnits(text: string): string[] {
  const units: string[] = [];
  for (const tok of text.split(/\s+/).filter(Boolean)) {
    if (MARK_ONLY.test(tok) && units.length) units[units.length - 1] += ` ${tok}`;
    else units.push(tok);
  }
  return units;
}

function greedyWrap(ctx: CanvasRenderingContext2D, units: string[], maxWidth: number) {
  const lines: string[] = [];
  let current = "";
  for (const u of units) {
    const test = current ? `${current} ${u}` : u;
    if (current && ctx.measureText(test).width > maxWidth) {
      lines.push(current);
      current = u;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/** Like CSS text-wrap: balance: the narrowest width that keeps the greedy line count. */
function balancedWrap(ctx: CanvasRenderingContext2D, units: string[], maxWidth: number) {
  const base = greedyWrap(ctx, units, maxWidth);
  if (base.length < 2) return base;
  let lo = maxWidth * 0.5;
  let hi = maxWidth;
  for (let i = 0; i < 12; i++) {
    const mid = (lo + hi) / 2;
    if (greedyWrap(ctx, units, mid).length <= base.length) hi = mid;
    else lo = mid;
  }
  return greedyWrap(ctx, units, hi);
}

/** Wrap and clamp to maxLines, ending the last kept line with an ellipsis. */
function clampWrap(ctx: CanvasRenderingContext2D, units: string[], maxWidth: number, maxLines: number) {
  const all = greedyWrap(ctx, units, maxWidth);
  if (all.length <= maxLines) return { lines: balancedWrap(ctx, units, maxWidth), total: all.length };
  const lines = all.slice(0, maxLines);
  let last = lines[maxLines - 1];
  while (last && ctx.measureText(`${last}…`).width > maxWidth) {
    last = last.replace(/\s*\S+$/, "");
  }
  lines[maxLines - 1] = `${last.replace(/[\s,;:.،؛]+$/, "")}…`;
  return { lines, total: all.length };
}

// ─── Layout ──────────────────────────────────────────────────────────────

interface Segment {
  text: string;
  font: string;
  color: keyof Palette;
}

interface Layout {
  H: number;
  arSize: number;
  arLines: string[];
  arLH: number;
  trSize: number;
  trLines: string[];
  trLH: number;
  refRows: Segment[][];
  refLH: number;
  top: number;
}

const GAP_AR_RULE = 44;
const GAP_RULE_TR = 40;
const GAP_TO_REF = 56;

export async function renderVerseImage(input: VerseImageInput): Promise<Blob> {
  const fonts = readFonts();
  const palette = readPalette();
  const rtlLocale = input.locale === "ar";

  const arabic = input.arabic.replace(/[\s۝٠-٩۰-۹]+$/, "").trim();
  const translation = input.translation ? cleanTranslation(input.translation) : "";
  const verseNo = Number(input.reference.split(":")[1]) || 0;
  const marker = `۝${toArabicIndic(verseNo)}`;

  const uiText = [translation, input.surahName, input.reference, input.label ?? "", input.appName, DOMAIN, "·…"].join(" ");
  await loadFonts(fonts, `${arabic} ${input.arabicName} ${hasArabicScript(uiText) ? uiText : ""}`, uiText);

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;

  const uiFont = (weight: number, size: number, sample: string) =>
    hasArabicScript(sample)
      ? `${weight >= 600 ? 700 : 400} ${Math.round(size * 1.3)}px ${fonts.arabic}`
      : `${weight} ${size}px ${fonts.ui}`;

  // Arabic units, with the marker glued to the last word so it never sits alone.
  const units = arabicUnits(arabic);
  if (units.length) units[units.length - 1] += ` ${marker}`;
  else units.push(marker);

  const trRtl = isRtl(translation);
  const trUnits = translation.split(" ").filter(Boolean);

  // Reference line: Arabic surah name · English name · verse key · label
  const sep: Segment = { text: "  ·  ", font: uiFont(400, 24, "·"), color: "ink4" };
  const refMain: Segment[] = [{ text: input.arabicName, font: `400 34px ${fonts.arabic}`, color: "ink2" }];
  if (input.surahName && input.surahName !== input.arabicName) {
    refMain.push(sep, { text: input.surahName, font: uiFont(500, 24, input.surahName), color: "ink3" });
  }
  refMain.push(sep, { text: input.reference, font: uiFont(500, 24, input.reference), color: "ink3" });
  const labelSegs: Segment[] = input.label
    ? [{ text: input.label, font: uiFont(400, 24, input.label), color: "ink3" }]
    : [];
  const rowWidth = (row: Segment[]) =>
    row.reduce((w, s) => {
      ctx.font = s.font;
      return w + ctx.measureText(s.text).width;
    }, 0);
  const oneRow = [...refMain, ...(labelSegs.length ? [sep, ...labelSegs] : [])];
  const refRows = rowWidth(oneRow) <= CONTENT_W ? [oneRow] : labelSegs.length ? [refMain, labelSegs] : [refMain];
  const refLH = 52;

  const contentBottom = (H: number) =>
    H - FOOTER_BOTTOM - FOOTER_ROW - FOOTER_RULE_GAP - CONTENT_FOOTER_GAP;

  const tryLayout = (H: number, arSize: number, trMax: number, trMin = 2): Layout | null => {
    ctx.font = `400 ${arSize}px ${fonts.arabic}`;
    const arLines = balancedWrap(ctx, units, CONTENT_W);
    const arLH = Math.round(arSize * 1.95);
    const avail = contentBottom(H) - MARGIN_TOP;
    const refH = refRows.length * refLH;
    let used = arLines.length * arLH + GAP_TO_REF + refH;
    if (used > avail) return null;

    const trSize = arSize >= 60 ? 34 : arSize >= 46 ? 31 : 28;
    const trLH = Math.round(trSize * (trRtl ? 1.9 : 1.5));
    let trLines: string[] = [];
    if (trUnits.length) {
      ctx.font = uiFont(400, trSize, translation);
      const room = Math.floor((avail - used - GAP_AR_RULE - GAP_RULE_TR) / trLH);
      const full = greedyWrap(ctx, trUnits, CONTENT_W).length;
      const keep = Math.min(full, trMax, room);
      if (keep < Math.min(full, trMin)) return null;
      trLines = clampWrap(ctx, trUnits, CONTENT_W, keep).lines;
      used += GAP_AR_RULE + GAP_RULE_TR + trLines.length * trLH;
    }
    const top = MARGIN_TOP + Math.max(0, (avail - used) / 2);
    return { H, arSize, arLines, arLH, trSize, trLines, trLH, refRows, refLH, top };
  };

  const search = (H: number, from: number, to: number, trMax: number, trMin = trMax) => {
    for (let s = from; s >= to; s -= 2) {
      const l = tryLayout(H, s, trMax, trMin);
      if (l) return l;
    }
    return null;
  };

  // Square while the verse and (most of) its translation fit generously;
  // portrait for longer ones, first keeping up to 9 translation lines, then
  // letting the translation give way. If even that can't hold the Arabic,
  // grow the canvas: the Arabic is never cut.
  let layout =
    search(SQUARE, 78, 46, 9) ??
    search(PORTRAIT, 72, 36, 9) ??
    search(PORTRAIT, 72, 32, 9, 3);
  if (!layout) {
    let H = PORTRAIT;
    while (!layout && H < 4000) {
      H += 90;
      layout = tryLayout(H, 32, 4);
    }
    layout = layout ?? tryLayout(4000, 32, 0)!;
  }

  // ─── Draw ───
  const { H } = layout;
  canvas.width = W;
  canvas.height = H;
  const cx = W / 2;

  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = "middle";

  // Arabic, centred; the last line ends with the marker in the accent.
  let y = layout.top;
  ctx.font = `400 ${layout.arSize}px ${fonts.arabic}`;
  ctx.direction = "rtl";
  layout.arLines.forEach((line, i) => {
    const mid = y + layout.arLH / 2;
    const isLast = i === layout.arLines.length - 1;
    const width = ctx.measureText(line).width;
    const right = cx + width / 2;
    if (isLast && line.endsWith(marker)) {
      const body = line.slice(0, -marker.length).trimEnd();
      ctx.fillStyle = palette.ink;
      ctx.textAlign = "right";
      ctx.fillText(body, right, mid);
      ctx.fillStyle = palette.accent;
      ctx.textAlign = "left";
      ctx.fillText(marker, right - width, mid);
    } else {
      ctx.fillStyle = palette.ink;
      ctx.textAlign = "right";
      ctx.fillText(line, right, mid);
    }
    y += layout.arLH;
  });

  // A short accent rule, then the translation in ink-2.
  if (layout.trLines.length) {
    y += GAP_AR_RULE;
    ctx.fillStyle = palette.accent;
    ctx.fillRect(cx - 20, Math.round(y) - 1, 40, 2);
    y += GAP_RULE_TR;
    ctx.font = uiFont(400, layout.trSize, translation);
    ctx.direction = trRtl ? "rtl" : "ltr";
    ctx.textAlign = "center";
    ctx.fillStyle = palette.ink2;
    for (const line of layout.trLines) {
      ctx.fillText(line, cx, y + layout.trLH / 2);
      y += layout.trLH;
    }
  }

  // Reference line(s), in reading order for the locale.
  y += GAP_TO_REF;
  for (const row of layout.refRows) {
    const ordered = rtlLocale ? [...row].reverse() : row;
    let x = cx - rowWidth(ordered) / 2;
    const mid = y + layout.refLH / 2;
    for (const seg of ordered) {
      ctx.font = seg.font;
      ctx.fillStyle = palette[seg.color];
      ctx.direction = isRtl(seg.text) ? "rtl" : "ltr";
      ctx.textAlign = "left";
      ctx.fillText(seg.text, x, mid);
      x += ctx.measureText(seg.text).width;
    }
    y += layout.refLH;
  }

  // Footer: hairline, then the brand mark (start) and domain (end).
  const ruleY = H - FOOTER_BOTTOM - FOOTER_ROW - FOOTER_RULE_GAP;
  ctx.fillStyle = palette.line;
  ctx.fillRect(MARGIN_X, ruleY, CONTENT_W, 1.5);

  const rowMid = H - FOOTER_BOTTOM - FOOTER_ROW / 2;
  const startX = rtlLocale ? W - MARGIN_X - FOOTER_ROW : MARGIN_X;
  ctx.strokeStyle = palette.line;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(startX + 1, rowMid - FOOTER_ROW / 2 + 1, FOOTER_ROW - 2, FOOTER_ROW - 2, 10);
  ctx.stroke();
  ctx.font = `700 21px ${fonts.ui}`;
  ctx.fillStyle = palette.ink2;
  ctx.textAlign = "center";
  ctx.direction = "ltr";
  ctx.fillText("Q", startX + FOOTER_ROW / 2, rowMid + 1);

  ctx.font = uiFont(500, 24, input.appName);
  ctx.fillStyle = palette.ink3;
  ctx.direction = isRtl(input.appName) ? "rtl" : "ltr";
  ctx.textAlign = rtlLocale ? "right" : "left";
  ctx.fillText(input.appName, rtlLocale ? startX - 16 : startX + FOOTER_ROW + 16, rowMid);

  ctx.font = `400 22px ${fonts.ui}`;
  ctx.fillStyle = palette.ink4;
  ctx.direction = "ltr";
  ctx.textAlign = rtlLocale ? "left" : "right";
  ctx.fillText(DOMAIN, rtlLocale ? MARGIN_X : W - MARGIN_X, rowMid);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Failed to generate image"))),
      "image/png"
    );
  });
}
