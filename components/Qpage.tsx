import React from "react";
import { notFound } from "next/navigation";

interface QpageProps {
  surah: string;
}

export default async function Qpage({ surah }: QpageProps) {
  const surahNum = Number(surah);
  if (!Number.isInteger(surahNum) || surahNum < 1 || surahNum > 114) {
    notFound();
  }

  let surahData: any = null;
  let surahMeta: any = null;

  try {
    const [versesRes, metaRes] = await Promise.all([
      fetch(
        `https://api.quran.com/api/v4/quran/verses/uthmani?chapter_number=${surahNum}`,
        { next: { revalidate: 604800 } }
      ),
      fetch(
        `https://api.quran.com/api/v4/chapters/${surahNum}?language=ar`,
        { next: { revalidate: 604800 } }
      ),
    ]);

    if (versesRes.ok) surahData = await versesRes.json();
    if (metaRes.ok) surahMeta = await metaRes.json();
  } catch {
    return null;
  }

  if (!surahMeta?.chapter || !surahData?.verses) return null;

  return (
    <main className="w-full px-4 md:px-6 pt-24 pb-8 text-white">
      <div className="max-w-3xl">
        <h1 dir="rtl" className="font-Scheherazade_New text-[2rem] leading-none mb-8">
          سورة {surahMeta.chapter.name_arabic}
        </h1>
        <p dir="rtl" className="font-Scheherazade_New text-[1.75rem] leading-[2.75] text-right">
          {surahData.verses.map((verse: any, index: number) => (
            <React.Fragment key={verse.verse_key ?? index}>
              {verse.text_uthmani}{" "}
              <span className="inline-flex items-center justify-center align-middle mx-[0.32em] h-[1.72em] min-w-[1.72em] px-[0.16em] rounded-full border-[1.5px] border-white/40 bg-white/[0.06] text-[0.56em] font-medium font-english tabular-nums leading-none text-white/80">
                {index + 1}
              </span>{" "}
            </React.Fragment>
          ))}
        </p>
      </div>
    </main>
  );
}
