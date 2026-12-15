import type { Metadata } from "next";
import { AiStudio } from "@/components/admin/ai-studio";

export const metadata: Metadata = { title: "معاينة استوديو المقررات — رفيق" };

export default function Page() {
  return (
    <main dir="rtl">
      <AiStudio preview />
    </main>
  );
}
