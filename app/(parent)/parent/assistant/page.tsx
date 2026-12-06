"use client";

import { useRef, useState } from "react";
import { Icon } from "@/components/icon";
import { TopBar } from "@/components/top-bar";
import { Avatar, Screen } from "@/components/ui";

type Msg = { id: number; role: "user" | "bot"; text: string };

const replies: { match: string[]; text: string }[] = [
  {
    match: ["رياضيات", "ياسين", "مراجعة"],
    text: "لاحظت أن ياسين يتقن جمع الكسور (17/20) لكنه يتردّد في توحيد المقامات. أقترح تمريناً قصيراً من 10 دقائق اليوم، ومراجعة درس المقارنة قبل اختبار الخميس. هل أضيف تذكيراً في برنامجك؟",
  },
  {
    match: ["أسبوع", "لخّص", "ملخص"],
    text: "خلاصة أسبوع ياسين: 3.5 ساعات تعلّم (+18%)، حضور 96%، 3 دروس مكتملة من 4 اليوم. أقوى مادة: التربية الإسلامية 81%. تحتاج دعماً: الفرنسية والاجتماعيات. ملاحظة الأستاذ: مراجعة المقارنة قبل الخميس.",
  },
  {
    match: ["أستاذ", "رسالة", "كريم"],
    text: "جهّزت لك مسودة رسالة إلى الأستاذ كريم: «السلام عليكم أستاذ، شكراً على ملاحظاتكم بخصوص ياسين. هل يمكن تزويدي بتمارين إضافية على توحيد المقامات قبل اختبار الخميس؟» — أرسلها؟",
  },
];

const quick = ["لخّص لي أسبوع ياسين", "كيف أساعده في الرياضيات؟", "رسالة إلى الأستاذ كريم"];

export default function AssistantPage() {
  const [messages, setMessages] = useState<Msg[]>([
    {
      id: 1,
      role: "bot",
      text: "أهلاً سلمى، أنا رفيق — مساعدك التعليمي. أستطيع تلخيص تقدّم أبنائك، اقتراح خطط مراجعة، أو صياغة رسالة للأستاذ. بماذا أبدأ؟",
    },
  ]);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const seq = useRef(2);

  function send(text: string) {
    const t = text.trim();
    if (!t || typing) return;
    setMessages((m) => [...m, { id: seq.current++, role: "user", text: t }]);
    setInput("");
    setTyping(true);
    window.setTimeout(() => {
      const found = replies.find((r) => r.match.some((k) => t.includes(k)));
      setMessages((m) => [
        ...m,
        {
          id: seq.current++,
          role: "bot",
          text:
            found?.text ??
            "يمكنني مساعدتك في متابعة الدروس، فهم ملاحظات الأساتذة، أو بناء خطة مراجعة أسبوعية. اختر أحد الاقتراحات أدناه أو اكتب سؤالك.",
        },
      ]);
      setTyping(false);
    }, 700);
  }

  return (
    <Screen>
      <TopBar
        title="مساعد رفيق"
        sub="مدعوم بالذكاء الاصطناعي · نسخة تجريبية"
        back="/parent"
        action={<span className="chip bg-success-soft text-success">متصل</span>}
      />
      <main className="flex flex-1 flex-col">
        <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
          <div className="rounded-lg bg-amber-soft/60 px-3 py-2 text-[10.5px] leading-5 text-amber-ink">
            <Icon name="shield" size={12} className="inline-block align-middle" /> الإجابات إرشادية ولا تعوّض رأي الأستاذ أو المدرسة.
          </div>

          {messages.map((m) =>
            m.role === "bot" ? (
              <div key={m.id} className="flex items-start gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand text-[12px] font-bold text-white">
                  ر
                </span>
                <div className="max-w-[86%] rounded-xl rounded-tr-sm border border-surface-high bg-white px-3.5 py-2.5 text-[12.5px] leading-6 text-muted shadow-card">
                  {m.text}
                </div>
              </div>
            ) : (
              <div key={m.id} className="flex justify-start">
                <div className="max-w-[84%] rounded-xl rounded-tl-sm bg-brand px-3.5 py-2.5 text-[12.5px] leading-6 text-white">
                  {m.text}
                </div>
              </div>
            ),
          )}

          {typing ? (
            <div className="flex items-center gap-1.5 ps-11 text-[11px] text-outline">
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-outline [animation-delay:-0.2s]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-outline [animation-delay:-0.1s]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-outline" />
              رفيق يكتب…
            </div>
          ) : null}

          {messages.length <= 1 ? (
            <div className="flex flex-wrap gap-2 pt-1">
              {quick.map((q) => (
                <button key={q} type="button" onClick={() => send(q)} className="rounded-full border border-brand/25 bg-white px-3 py-2 text-[11px] font-bold text-brand">
                  {q}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className="sticky bottom-0 border-t border-surface-high bg-white px-4 py-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
            className="flex items-center gap-2"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="اسأل عن تقدّم أبنائك…"
              aria-label="رسالتك إلى رفيق"
              className="field flex-1 py-2.5"
            />
            <button type="submit" aria-label="إرسال" disabled={!input.trim() || typing} className="btn-primary h-11 w-11 shrink-0 p-0">
              <Icon name="send" size={18} className="-scale-x-100" />
            </button>
          </form>
          <div className="mt-2 flex items-center justify-between text-[9.5px] text-outline">
            <span className="flex items-center gap-1">
              <Avatar initial="ك" tone="amber" size="h-4 w-4 text-[8px]" />
              الأستاذ كريم متصل الآن
            </span>
            <button type="button" className="font-bold text-brand">
              عرض الرسائل
            </button>
          </div>
        </div>
      </main>
    </Screen>
  );
}
