import Qpage from "@/components/Qpage";
import React from "react";
import { setRequestLocale } from "next-intl/server";

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; qpage: string }>;
}) {
  const { locale, qpage } = await params;
  setRequestLocale(locale);

  return (
    <div className="text-ink flex justify-center">
      <Qpage surah={qpage} />
    </div>
  );
}
