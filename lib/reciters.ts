export interface Reciter {
  /** quran.com `chapter_reciters` id, used with /chapter_recitations/{id}/{chapter}. */
  id: number;
  name: string;
  arabicName: string;
  /** Recitation style as reported by quran.com (Murattal, Mujawwad, Muallim, Kids repeat). */
  style?: string;
  arabicStyle?: string;
  /** chapter_recitations?segments=true returns per-word timing (verified on chapters 1 and 2). */
  hasWordTiming: boolean;
}

export const DEFAULT_RECITER_ID = 7;

export const RECITERS: Reciter[] = [
  {
    id: 7,
    name: "Mishary Rashid Alafasy",
    arabicName: "مشاري راشد العفاسي",
    style: "Murattal",
    arabicStyle: "مرتل",
    hasWordTiming: true,
  },
  {
    id: 2,
    name: "AbdulBaset AbdulSamad",
    arabicName: "عبد الباسط عبد الصمد",
    style: "Murattal",
    arabicStyle: "مرتل",
    hasWordTiming: true,
  },
  {
    id: 1,
    name: "AbdulBaset AbdulSamad",
    arabicName: "عبد الباسط عبد الصمد",
    style: "Mujawwad",
    arabicStyle: "مجوّد",
    hasWordTiming: true,
  },
  {
    id: 6,
    name: "Mahmoud Khalil Al-Husary",
    arabicName: "محمود خليل الحصري",
    style: "Murattal",
    arabicStyle: "مرتل",
    hasWordTiming: true,
  },
  {
    id: 12,
    name: "Mahmoud Khalil Al-Husary",
    arabicName: "محمود خليل الحصري",
    style: "Muallim",
    arabicStyle: "معلّم",
    hasWordTiming: true,
  },
  {
    id: 3,
    name: "Abdur-Rahman as-Sudais",
    arabicName: "عبد الرحمن السديس",
    style: "Murattal",
    arabicStyle: "مرتل",
    hasWordTiming: true,
  },
  {
    id: 9,
    name: "Mohamed Siddiq al-Minshawi",
    arabicName: "محمد صديق المنشاوي",
    style: "Murattal",
    arabicStyle: "مرتل",
    hasWordTiming: true,
  },
  {
    id: 168,
    name: "Mohamed Siddiq al-Minshawi",
    arabicName: "محمد صديق المنشاوي",
    style: "Kids repeat",
    arabicStyle: "ترديد الأطفال",
    hasWordTiming: true,
  },
  {
    id: 4,
    name: "Abu Bakr al-Shatri",
    arabicName: "أبو بكر الشاطري",
    style: "Murattal",
    arabicStyle: "مرتل",
    hasWordTiming: true,
  },
  {
    id: 10,
    name: "Sa'ud ash-Shuraym",
    arabicName: "سعود الشريم",
    style: "Murattal",
    arabicStyle: "مرتل",
    hasWordTiming: true,
  },
  {
    id: 97,
    name: "Yasser ad-Dussary",
    arabicName: "ياسر الدوسري",
    style: "Murattal",
    arabicStyle: "مرتل",
    hasWordTiming: true,
  },
  {
    id: 5,
    name: "Hani ar-Rifai",
    arabicName: "هاني الرفاعي",
    style: "Murattal",
    arabicStyle: "مرتل",
    hasWordTiming: true,
  },
  {
    id: 161,
    name: "Khalifah Al Tunaiji",
    arabicName: "خليفة الطنيجي",
    style: "Murattal",
    arabicStyle: "مرتل",
    hasWordTiming: true,
  },
  {
    // A separate Murattal recording by Alafasy (quran.com "Streaming"); style carries the distinction.
    id: 173,
    name: "Mishary Rashid Alafasy",
    arabicName: "مشاري راشد العفاسي",
    style: "Streaming",
    arabicStyle: "بث",
    hasWordTiming: true,
  },
];

/** Label used where two recordings share a reciter name: the style is appended unless it is the plain Murattal. */
export function reciterLabel(reciter: Reciter, arabic: boolean): string {
  const name = arabic ? reciter.arabicName : reciter.name;
  if (!reciter.style || reciter.style === "Murattal") return name;
  const style = arabic ? reciter.arabicStyle ?? reciter.style : reciter.style;
  return `${name} (${style})`;
}
