import Link from "next/link";
import { Icon } from "@/components/icon";
import { TopBar } from "@/components/top-bar";
import { Avatar, Progress, Screen, toneStyles } from "@/components/ui";
import { children, subjects } from "@/lib/data";

export default function ParentSubjectsPage() {
  return (
    <Screen>
      <TopBar title="المواد الدراسية" sub="الثالث ابتدائي · ياسين" back="/parent" />
      <main className="flex-1 px-5 pb-8 pt-4">
        <div className="flex items-center gap-2">
          {children.map((c, i) => (
            <span
              key={c.id}
              className={`flex items-center gap-2 rounded-full px-3 py-2 text-[12px] font-bold ${
                i === 0 ? "bg-brand text-white" : "border border-surface-high bg-white text-muted"
              }`}
            >
              <span className="h-2 w-2 rounded-full bg-current opacity-60" />
              {c.name.split(" ")[0]}
            </span>
          ))}
          <Link href="/parent/children" className="ms-auto text-[11px] font-bold text-brand">
            تبديل
          </Link>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3">
          {subjects.map((s) => {
            const lessonsDone = Math.round((s.progress / 100) * s.lessons);
            return (
              <Link key={s.id} href={`/parent/subjects/${s.id}`} className="pressable card p-3.5">
                <div className={`icon-bubble h-10 w-10 ${toneStyles[s.tone].soft} ${toneStyles[s.tone].text}`}>
                  <Icon name={s.icon} size={19} />
                </div>
                <p className="mt-2.5 font-display text-[14px] font-semibold leading-tight">{s.name}</p>
                <p className="mt-1 truncate text-[10px] text-outline">{s.teacher}</p>
                <div className="mt-3 flex items-center gap-1.5">
                  <Progress value={s.progress} tone={s.tone} height="h-1.5" />
                  <span className="shrink-0 text-[10px] font-bold text-muted">{s.progress}%</span>
                </div>
                <p className="mt-2 text-[10px] text-outline">
                  {lessonsDone} من {s.lessons} درساً
                </p>
              </Link>
            );
          })}
        </div>

        <div className="mt-4 rounded-xl border border-surface-high bg-white p-4">
          <div className="flex items-center gap-3">
            <Avatar initial="ك" tone="amber" size="h-10 w-10 text-[14px]" />
            <div className="flex-1">
              <p className="text-[12.5px] font-bold">أستاذ الرياضيات</p>
              <p className="text-[11px] text-muted">كريم المنصوري · الأقسام الثلاثة</p>
            </div>
            <Link href="/parent/assistant" className="btn-soft btn-sm">
              رسالة
            </Link>
          </div>
        </div>
      </main>
    </Screen>
  );
}
