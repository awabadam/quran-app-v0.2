import Link from "next/link";

const ChaptersList: any = await fetch(
  `https://api.quran.com/api/v4/chapters?language=en`,
  { cache: "force-cache", next: { revalidate: false } }
).then((res) => res.json());

export default function Sidebar() {
  return (
    <aside className="fixed top-20 end-0 w-72 h-[92vh] bg-bg overflow-y-scroll border-s border-line text-ink-3 text-xl hidden md:block">
      <div>
        <div className="sticky top-0 py-4 pe-14 text-ink-3 bg-surface border-b border-line rounded-t text-end">
          <Link href={"/"} scroll={false}>
            السورة
          </Link>
        </div>
        <div className="text-end mt-2">
          <div className=" flex flex-col ">
            {ChaptersList.chapters?.map((chapter: any) => (
              <Link
                key={chapter.id}
                href={`/${chapter.id}`}
                className="w-full cursor-pointer flex flex-col justify-center items-center"
                scroll={false}
              >
                <div className="flex ms-4 justify-between rounded-lg w-full pe-16 ps-4 transition-colors duration-150 py-2.5 hover:bg-ink/5 text-ink-3 hover:text-ink-2">
                  <div className="text-ink-3 ms-2 tabular-nums">{chapter.id}</div>
                  <div lang="ar" dir="rtl">سورة {chapter.name_arabic}</div>
                </div>
                <hr className="my-2 ms-4 w-full border-line" />
              </Link>
            ))}
          </div>
        </div>
      </div>
    </aside>
  );
}
