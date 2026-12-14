"use client";

import { Icon } from "@/components/icon";
import type { LessonPlan } from "@/lib/admin/lesson-plan";

type Props = {
  title: string;
  summary: string;
  unitPath: string;
  subjectName: string;
  levelName: string;
  objectives: string[];
  plan: LessonPlan;
  activeSessionId: string | null;
  onSelectSession: (id: string) => void;
};

/**
 * The student side of the lesson, rendered from the very state the form holds:
 * every keystroke in the middle column lands here. Nothing is fetched and nothing
 * is invented — an empty field shows its empty state.
 */
export function LessonLivePreview({
  title,
  summary,
  unitPath,
  subjectName,
  levelName,
  objectives,
  plan,
  activeSessionId,
  onSelectSession,
}: Props) {
  const sessions = plan.sessions;
  const active = sessions.find((session) => session.id === activeSessionId) ?? sessions[0] ?? null;
  const activeIndex = active ? sessions.findIndex((session) => session.id === active.id) : -1;
  const steps = active?.stages ?? [];
  const cleanObjectives = objectives.map((item) => item.trim()).filter(Boolean);

  return (
    <div className="phone-frame p-2">
      <div className="relative overflow-hidden rounded-[2rem] bg-[#0a1420]">
        <div className="flex items-center justify-between px-5 pt-2.5 text-[10px] font-semibold text-white/90">
          <span className="tabular-nums">9:41</span>
          <span className="flex items-center gap-1" aria-hidden>
            <span className="flex items-end gap-[2px]">
              <span className="h-1 w-[2px] rounded-sm bg-white/70" />
              <span className="h-1.5 w-[2px] rounded-sm bg-white/70" />
              <span className="h-2 w-[2px] rounded-sm bg-white/70" />
              <span className="h-2.5 w-[2px] rounded-sm bg-white/40" />
            </span>
            <span className="h-2 w-3.5 rounded-[3px] border border-white/60" />
          </span>
        </div>

        <div className="relative mt-1 px-4">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-teal-400 to-emerald-600 text-[#04121a] shadow-lg shadow-emerald-500/25">
                <Icon name="book" size={18} strokeWidth={2.2} />
              </span>
              <span className="leading-tight">
                <span className="block text-[13px] font-extrabold tracking-tight text-white">رفيق</span>
                <span className="block text-[8px] font-medium tracking-[0.18em] text-emerald-300/80">RAFIQ</span>
              </span>
            </div>
            <div className="flex items-center gap-2 pt-1 text-white/70" aria-hidden>
              <span className="flex flex-col gap-[3px]">
                <span className="h-[2px] w-4 rounded-full bg-current" />
                <span className="h-[2px] w-4 rounded-full bg-current" />
                <span className="h-[2px] w-2.5 rounded-full bg-current" />
              </span>
              <span className="relative">
                <Icon name="bell" size={14} />
                <span className="absolute -end-0.5 -top-0.5 h-1.5 w-1.5 rounded-full bg-rose-500" />
              </span>
            </div>
          </div>
        </div>

        <div className="relative mt-3 h-[104px] w-full overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/generated/junior-mushaf.jpg"
            alt=""
            className="h-full w-full object-cover"
            loading="lazy"
            decoding="async"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0a1420] via-transparent to-transparent" />
          <div className="absolute end-3 top-2 flex items-center gap-1 rounded-lg bg-black/35 px-1.5 py-1 text-[9px] font-semibold text-white/90 backdrop-blur">
            <Icon name="book" size={10} /> {subjectName || "المادة"}
          </div>
        </div>

        <div className="studio-scroll relative -mt-3 max-h-[430px] overflow-y-auto rounded-t-[1.6rem] bg-white px-4 pb-4 pt-4 text-[#0f172a]">
          <h3 className="text-[17px] font-extrabold leading-snug tracking-tight">
            {title.trim() || "عنوان الدرس يظهر هنا"}
          </h3>
          <p className="mt-1 text-[10.5px] leading-4 text-slate-500">
            {unitPath || "اختر الوحدة من الإطار المنهجي"}
            {levelName ? ` · ${levelName}` : ""}
          </p>
          {summary.trim() ? (
            <p className="mt-1.5 text-[10.5px] leading-[1.6] text-slate-600">{summary}</p>
          ) : null}

          <div className="mt-3 flex items-center gap-2">
            <div className="flex flex-1 items-center gap-1">
              {sessions.length === 0 ? (
                <span className="h-1.5 w-full rounded-full bg-slate-200" />
              ) : (
                sessions.map((session, index) => (
                  <span
                    key={session.id}
                    className={`h-1.5 flex-1 rounded-full ${
                      index < activeIndex
                        ? "bg-emerald-500"
                        : index === activeIndex
                          ? "bg-emerald-400"
                          : "bg-slate-200"
                    }`}
                  />
                ))
              )}
            </div>
            <span className="text-[9.5px] font-semibold tabular-nums text-slate-500">
              {sessions.length === 0 ? "0 / 0" : `${Math.max(activeIndex + 1, 1)} / ${sessions.length}`}
            </span>
          </div>

          <button
            type="button"
            onClick={() => (sessions.length ? onSelectSession(sessions[0].id) : undefined)}
            className="mt-3 flex w-full items-center justify-between gap-2 rounded-xl bg-[#eef2f6] px-3 py-2.5 text-start"
          >
            <span className="flex items-center gap-2 text-[11px] font-semibold text-[#0f172a]">
              <Icon name="headphones" size={14} className="text-slate-600" />
              استمع إلى الدرس
            </span>
            <Icon name="play" size={13} className="text-slate-500" />
          </button>

          {sessions.length > 1 ? (
            <div className="studio-scroll mt-3 flex gap-1.5 overflow-x-auto pb-1">
              {sessions.map((session, index) => (
                <button
                  key={session.id}
                  type="button"
                  onClick={() => onSelectSession(session.id)}
                  className={`shrink-0 rounded-full px-2.5 py-1 text-[9.5px] font-semibold transition ${
                    session.id === active?.id ? "bg-emerald-500 text-white" : "bg-slate-100 text-slate-600"
                  }`}
                >
                  الحصة {index + 1}
                </button>
              ))}
            </div>
          ) : null}

          {cleanObjectives.length > 0 ? (
            <div className="mt-3">
              <p className="text-[9.5px] font-bold text-emerald-700">أهداف الحصة</p>
              <ul className="mt-1 space-y-1">
                {cleanObjectives.slice(0, 3).map((objective, index) => (
                  <li key={`${objective}-${index}`} className="flex gap-1.5 text-[10px] leading-4 text-slate-600">
                    <Icon name="check" size={10} className="mt-1 shrink-0 text-emerald-600" />
                    <span className="line-clamp-2">{objective}</span>
                  </li>
                ))}
                {cleanObjectives.length > 3 ? (
                  <li className="text-[9.5px] text-slate-400">+{cleanObjectives.length - 3} أهداف أخرى</li>
                ) : null}
              </ul>
            </div>
          ) : null}

          <div className="mt-3 space-y-2">
            {steps.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 px-3 py-4 text-center text-[10px] text-slate-500">
                {sessions.length === 0 ? "أضف حصة لتبدأ خطوات التلميذ" : "أضف مرحلة داخل الحصة لتظهر هنا"}
              </p>
            ) : (
              steps.map((stage, index) => (
                <div key={stage.id} className="rounded-xl border border-slate-100 bg-slate-50/70 px-2.5 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-[10.5px] font-bold text-[#0f172a]">
                      <span className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-[8.5px] font-bold text-white">
                        {index + 1}
                      </span>
                      {stage.title.trim() || "مرحلة بلا عنوان"}
                    </span>
                    <span className="text-[8.5px] tabular-nums text-slate-400">{stage.minutes} د</span>
                  </div>
                  <div className="mt-1.5 space-y-1">
                    <p className="flex gap-1 text-[9px] leading-3.5 text-slate-600">
                      <span className="shrink-0 rounded bg-emerald-100 px-1 font-semibold text-emerald-700">الأستاذ</span>
                      <span className="line-clamp-1">{stage.teacher.trim() || "—"}</span>
                    </p>
                    <p className="flex gap-1 text-[9px] leading-3.5 text-slate-600">
                      <span className="shrink-0 rounded bg-sky-100 px-1 font-semibold text-sky-700">المتعلم</span>
                      <span className="line-clamp-1">{stage.learner.trim() || "—"}</span>
                    </p>
                  </div>
                  {stage.tool ? (
                    <p className="mt-1 flex items-center gap-1 text-[8.5px] text-slate-400">
                      <Icon name="layers" size={9} /> {stage.tool}
                    </p>
                  ) : null}
                </div>
              ))
            )}
          </div>

          <div className="mt-3 flex items-end justify-between gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/generated/junior-boy.jpg"
              alt=""
              className="h-14 w-14 rounded-full object-cover ring-2 ring-white"
              loading="lazy"
              decoding="async"
            />
            <div className="flex-1 rounded-2xl bg-[#eef6ff] px-2.5 py-2 text-[10px] font-semibold text-[#0f172a]">
              أحسنت! <span aria-hidden>⭐</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
