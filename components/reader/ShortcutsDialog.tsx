"use client";
import { useTranslations } from "next-intl";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";

const GROUPS: { title: string; rows: { keys: string[]; label: string }[] }[] = [
  {
    title: "reading",
    rows: [
      { keys: ["←", "→"], label: "turnPage" },
      { keys: ["1", "2", "3"], label: "modes" },
      { keys: ["−", "="], label: "textSize" },
      { keys: ["T"], label: "tajweed" },
    ],
  },
  {
    title: "layout",
    rows: [
      { keys: ["["], label: "index" },
      { keys: ["]"], label: "translation" },
      { keys: ["F"], label: "focus" },
      { keys: ["Esc"], label: "exitFocus" },
    ],
  },
  {
    title: "general",
    rows: [
      { keys: ["Space"], label: "playPause" },
      { keys: ["Ctrl", "K"], label: "search" },
      { keys: ["?"], label: "shortcuts" },
    ],
  },
];

/** "?" — every keyboard shortcut the reader understands, in one place. */
export function ShortcutsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const t = useTranslations("shortcuts");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md p-5 border-0">
        <DialogTitle className="text-sm font-medium font-english text-ink">{t("title")}</DialogTitle>
        <DialogDescription className="sr-only">{t("description")}</DialogDescription>
        <div className="mt-4 grid gap-5">
          {GROUPS.map((group) => (
            <section key={group.title}>
              <h3 className="text-[11px] text-ink-3 font-english mb-1.5">{t(group.title)}</h3>
              <dl className="grid gap-0.5">
                {group.rows.map((row) => (
                  <div key={row.label} className="flex items-center justify-between gap-4 min-h-8">
                    <dt className="text-[13px] text-ink-2 font-english">{t(row.label)}</dt>
                    <dd className="flex items-center gap-1" dir="ltr">
                      {row.keys.map((k) => (
                        <kbd
                          key={k}
                          className="min-w-6 h-6 px-1.5 inline-flex items-center justify-center rounded-md bg-ink/[0.06] text-[11px] text-ink-2 font-english"
                        >
                          {k}
                        </kbd>
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
