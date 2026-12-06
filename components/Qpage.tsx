import React from "react";
import { notFound } from "next/navigation";
import AyahMarker from "./AyahMarker";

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
    <main className="w-full px-5 md:px-6 pt-24 pb-16 text-ink">
      <div className="max-w-3xl mx-auto">
        <h1
          lang="ar"
          dir="rtl"
          className="font-Scheherazade_New text-[2.25rem] sm:text-[2.75rem] leading-[1.35] text-center text-balance mb-8"
        >
          سورة {surahMeta.chapter.name_arabic}
        </h1>
        <p
          lang="ar"
          dir="rtl"
          className="font-Scheherazade_New text-[1.75rem] text-start leading-[2.1] md:text-justify md:[text-align-last:start] md:leading-[2.4]"
        >
          {surahData.verses.map((verse: any, index: number) => (
            <React.Fragment key={verse.verse_key ?? index}>
              {verse.text_uthmani}{" "}
              <AyahMarker number={index + 1} className="mx-[0.12em] text-[0.9em]" />{" "}
            </React.Fragment>
          ))}
        </p>
      </div>
    </main>
  );
}
