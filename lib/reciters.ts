export interface Reciter {
  id: number;
  name: string;
  arabicName: string;
  style?: string;
}

export const DEFAULT_RECITER_ID = 7;

export const RECITERS: Reciter[] = [
  {
    id: 7,
    name: "Mishary Rashid Alafasy",
    arabicName: "مشاري راشد العفاسي",
  },
  {
    id: 2,
    name: "AbdulBaset AbdulSamad",
    arabicName: "عبد الباسط عبد الصمد",
    style: "Murattal",
  },
  {
    id: 6,
    name: "Mahmoud Khalil Al-Husary",
    arabicName: "محمود خليل الحصري",
  },
  {
    id: 3,
    name: "Abdur-Rahman as-Sudais",
    arabicName: "عبد الرحمن السديس",
  },
  {
    id: 9,
    name: "Mohamed Siddiq al-Minshawi",
    arabicName: "محمد صديق المنشاوي",
    style: "Murattal",
  },
  {
    id: 4,
    name: "Abu Bakr al-Shatri",
    arabicName: "أبو بكر الشاطري",
  },
  {
    id: 10,
    name: "Sa'ud ash-Shuraym",
    arabicName: "سعود الشريم",
  },
];

export function getReciterById(id: number): Reciter {
  return RECITERS.find((r) => r.id === id) ?? RECITERS[0];
}
