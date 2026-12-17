import type { Metadata } from "next";
import { AiCenter } from "@/components/admin/ai-center";

export const metadata: Metadata = { title: "معاينة مركز الذكاء الاصطناعي — رفيق" };

export default function Page() {
  return <AiCenter preview />;
}
