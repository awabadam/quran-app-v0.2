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
    <div className="text-white flex justify-center items-center">
      <Qpage surah={qpage} />
    </div>
  );
}
