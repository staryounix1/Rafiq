import type { Metadata } from "next";
import { AiStudio } from "@/components/admin/ai-studio";

export const metadata: Metadata = { title: "استوديو المقررات الذكي — رفيق" };

export default function Page() {
  return <AiStudio />;
}
