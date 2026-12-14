"use client";

import { Icon } from "@/components/icon";
import {
  STAGE_TOOLS,
  clampMinutes,
  emptySession,
  emptyStage,
  totalMinutes,
  type LessonPlan,
  type SessionRow,
  type StageRow,
} from "@/lib/admin/lesson-plan";
import { GhostButton, IconAction, StudioInput, StudioSelect } from "@/components/admin/lesson-studio-fields";

export type QuestionRow = {
  id: string;
  prompt: string;
  type: string;
  points: number;
  difficulty?: string;
};

export type PanelsProps = {
  tab: string;
  objectives: string[];
  onObjectives: (next: string[]) => void;
  plan: LessonPlan;
  onPlan: (next: LessonPlan) => void;
  sessionId: string | null;
  onSelectSession: (id: string) => void;
  openSessions: string[];
  onToggleSession: (id: string) => void;
  lessonId: string | null;
  status: string;
  questions: QuestionRow[];
  questionsState: "idle" | "loading" | "ready" | "error";
};

const PANEL_ID = "studio-panel";

function Panel({ tab, children }: { tab: string; children: React.ReactNode }) {
  return (
    <div
      role="tabpanel"
      id={`${PANEL_ID}-${tab}`}
      aria-labelledby={`studio-tab-${tab}`}
      tabIndex={0}
      className="studio-enter focus-visible:outline-none"
    >
      {children}
    </div>
  );
}

function SectionNote({ icon, children }: { icon: string; children: React.ReactNode }) {
  return (
    <p className="flex items-start gap-2 rounded-xl border border-white/[0.08] bg-white/[0.02] px-3 py-2 text-[11px] leading-5 text-slate-400">
      <Icon name={icon} size={13} className="mt-1 shrink-0 text-emerald-400/80" />
      <span>{children}</span>
    </p>
  );
}

const questionTypeLabel: Record<string, string> = {
  mcq: "اختيار من متعدد",
  short: "سؤال قصير",
  long: "سؤال مطوّل",
  problem: "مسألة",
};

export function LessonEditorPanels(props: PanelsProps) {
  const { tab, plan, onPlan } = props;

  function patchSession(id: string, patch: Partial<SessionRow>) {
    onPlan({ sessions: plan.sessions.map((session) => (session.id === id ? { ...session, ...patch } : session)) });
  }

  function patchStage(sessionId: string, stageId: string, patch: Partial<StageRow>) {
    onPlan({
      sessions: plan.sessions.map((session) =>
        session.id === sessionId
          ? {
              ...session,
              stages: session.stages.map((stage) => (stage.id === stageId ? { ...stage, ...patch } : stage)),
            }
          : session,
      ),
    });
  }

  function addStage(sessionId: string) {
    onPlan({
      sessions: plan.sessions.map((session) =>
        session.id === sessionId ? { ...session, stages: [...session.stages, emptyStage()] } : session,
      ),
    });
  }

  function removeStage(sessionId: string, stageId: string) {
    onPlan({
      sessions: plan.sessions.map((session) =>
        session.id === sessionId
          ? { ...session, stages: session.stages.filter((stage) => stage.id !== stageId) }
          : session,
      ),
    });
  }

  function addSession() {
    const session = emptySession(plan.sessions.length + 1);
    onPlan({ sessions: [...plan.sessions, session] });
    props.onSelectSession(session.id);
  }

  function removeSession(id: string) {
    onPlan({ sessions: plan.sessions.filter((session) => session.id !== id) });
  }

  if (tab === "objectives") {
    return (
      <Panel tab={tab}>
        <div className="space-y-3">
          <SectionNote icon="target">
            كل هدف يبدأ بفعل سلوكي قابل للقياس («أن يتعرف»، «يستنتج»، «يوظف»)، ويظهر للتلميذ داخل بطاقة الدرس.
          </SectionNote>

          <div className="flex items-center justify-between">
            <p className="text-[11.5px] font-medium text-slate-400">
              الأهداف التعلمية
              <span className="ms-2 rounded-full border border-white/10 px-2 py-0.5 text-[10.5px] tabular-nums text-slate-300">
                {props.objectives.filter((item) => item.trim()).length}
              </span>
            </p>
            <GhostButton icon="plus" onClick={() => props.onObjectives([...props.objectives, ""])} className="!min-h-[38px] px-3">
              هدف جديد
            </GhostButton>
          </div>

          {props.objectives.length === 0 ? (
            <button
              type="button"
              onClick={() => props.onObjectives([""])}
              className="studio-dashed flex w-full flex-col items-center gap-1.5 px-4 py-7 text-center"
            >
              <Icon name="target" size={20} />
              <span className="text-[12px] font-semibold">لا أهداف بعد</span>
              <span className="text-[10.5px] text-emerald-200/60">اكتب أول هدف بصيغة «أن يتعرف المتعلم…»</span>
            </button>
          ) : (
            <ul className="space-y-2">
              {props.objectives.map((objective, index) => (
                <li key={`objective-${index}`} className="studio-row flex items-center gap-2 p-2">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-500/[0.12] text-[11px] font-bold tabular-nums text-emerald-300">
                    {index + 1}
                  </span>
                  <StudioInput
                    label={`الهدف ${index + 1}`}
                    value={objective}
                    placeholder="مثال: أن يستنتج المتعلم الحكم الشرعي من الآية"
                    onChange={(value) => {
                      const next = [...props.objectives];
                      next[index] = value;
                      props.onObjectives(next);
                    }}
                  />
                  <IconAction
                    icon="x"
                    label={`حذف الهدف ${index + 1}`}
                    tone="danger"
                    onClick={() => props.onObjectives(props.objectives.filter((_, i) => i !== index))}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      </Panel>
    );
  }

  if (tab === "sessions") {
    return (
      <Panel tab={tab}>
        <div className="space-y-3">
          <SectionNote icon="layers">
            قسّم الدرس إلى حصص متتابعة، وكل حصة إلى مراحل: التهيئة، البناء، التقويم — مع دور الأستاذ ودور المتعلم في كل مرحلة.
          </SectionNote>

          <div className="flex items-center justify-between">
            <p className="text-[11.5px] font-medium text-slate-400">
              عدد الحصص
              <span className="ms-2 rounded-full border border-white/10 px-2 py-0.5 text-[10.5px] tabular-nums text-slate-300">
                {plan.sessions.length}
              </span>
              <span className="ms-2 text-[10.5px] tabular-nums text-slate-500">
                إجمالي {totalMinutes(plan)} دقيقة
              </span>
            </p>
          </div>

          {plan.sessions.map((session, index) => {
            const open = props.openSessions.includes(session.id) || plan.sessions.length === 1;
            const bodyId = `session-body-${session.id}`;
            return (
              <article key={session.id} className="studio-row overflow-hidden">
                <div className="flex items-center gap-2 p-2">
                  <button
                    type="button"
                    aria-expanded={open}
                    aria-controls={bodyId}
                    aria-label={`${open ? "إغلاق" : "فتح"} ${session.title || `الحصة ${index + 1}`}`}
                    onClick={() => props.onToggleSession(session.id)}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                  >
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500 text-[11px] font-bold text-[#04121a]">
                      {index + 1}
                    </span>
                  </button>
                  <StudioInput
                    label={`عنوان الحصة ${index + 1}`}
                    value={session.title}
                    placeholder={`الحصة ${index + 1}: عنوان الحصة`}
                    onChange={(value) => patchSession(session.id, { title: value })}
                  />
                  <div className="hidden w-[92px] shrink-0 sm:block">
                    <StudioInput
                      label={`مدة الحصة ${index + 1}`}
                      type="number"
                      value={session.minutes}
                      onBlur={() => patchSession(session.id, { minutes: clampMinutes(session.minutes, 45) })}
                      onChange={(value) => patchSession(session.id, { minutes: clampMinutes(value, session.minutes) })}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => props.onToggleSession(session.id)}
                    aria-hidden
                    tabIndex={-1}
                    className="flex h-11 w-8 items-center justify-center text-slate-500"
                  >
                    <Icon
                      name="chevron-down"
                      size={15}
                      className={`transition-transform ${open ? "rotate-180" : ""}`}
                    />
                  </button>
                  <IconAction
                    icon="trash"
                    tone="danger"
                    label={`حذف الحصة ${index + 1}`}
                    onClick={() => removeSession(session.id)}
                  />
                </div>

                {open ? (
                  <div id={bodyId} className="studio-enter space-y-2 border-t border-white/[0.08] p-2.5">
                    {session.stages.length === 0 ? (
                      <p className="rounded-xl border border-dashed border-white/[0.12] px-3 py-4 text-center text-[10.5px] text-slate-500">
                        لا مراحل في هذه الحصة — أضف التهيئة أولًا.
                      </p>
                    ) : (
                      session.stages.map((stage, stageIndex) => (
                        <div key={stage.id} className="rounded-xl border border-white/[0.08] bg-[#0b1017]/70 p-2.5">
                          <div className="mb-2 flex items-center gap-2">
                            <span className="text-[10.5px] font-semibold text-slate-400">
                              المرحلة {stageIndex + 1}
                            </span>
                            <div className="flex-1">
                              <StudioInput
                                label={`عنوان المرحلة ${stageIndex + 1}`}
                                value={stage.title}
                                placeholder="التهيئة · الاستماع · التحفيظ · التقويم"
                                onChange={(value) => patchStage(session.id, stage.id, { title: value })}
                              />
                            </div>
                            <div className="w-[84px] shrink-0">
                              <StudioInput
                                label={`دقائق المرحلة ${stageIndex + 1}`}
                                type="number"
                                value={stage.minutes}
                                onBlur={() =>
                                  patchStage(session.id, stage.id, { minutes: clampMinutes(stage.minutes, 5) })
                                }
                                onChange={(value) =>
                                  patchStage(session.id, stage.id, { minutes: clampMinutes(value, stage.minutes) })
                                }
                              />
                            </div>
                            <IconAction
                              icon="x"
                              tone="danger"
                              label={`حذف المرحلة ${stageIndex + 1}`}
                              onClick={() => removeStage(session.id, stage.id)}
                            />
                          </div>

                          <div className="grid gap-2 sm:grid-cols-2">
                            <div>
                              <p className="mb-1 flex items-center gap-1 text-[10.5px] font-medium text-emerald-300/80">
                                <Icon name="cap" size={11} /> دور الأستاذ
                              </p>
                              <StudioInput
                                label={`دور الأستاذ في المرحلة ${stageIndex + 1}`}
                                value={stage.teacher}
                                placeholder="يقرأ قراءة نموذجية ويصحح"
                                onChange={(value) => patchStage(session.id, stage.id, { teacher: value })}
                              />
                            </div>
                            <div>
                              <p className="mb-1 flex items-center gap-1 text-[10.5px] font-medium text-sky-300/80">
                                <Icon name="user" size={11} /> دور المتعلم
                              </p>
                              <StudioInput
                                label={`دور المتعلم في المرحلة ${stageIndex + 1}`}
                                value={stage.learner}
                                placeholder="يستمع ويتتبع في المصحف"
                                onChange={(value) => patchStage(session.id, stage.id, { learner: value })}
                              />
                            </div>
                          </div>

                          <div className="mt-2 grid gap-2 sm:grid-cols-2">
                            <StudioSelect
                              label={`وسيلة المرحلة ${stageIndex + 1}`}
                              value={stage.tool}
                              placeholder="اختر الوسيلة"
                              options={STAGE_TOOLS.map((tool) => ({ value: tool, label: tool }))}
                              onChange={(value) => patchStage(session.id, stage.id, { tool: value })}
                            />
                            <StudioInput
                              label={`وسيط المرحلة ${stageIndex + 1}`}
                              value={stage.media}
                              placeholder="رابط أو وصف الوسيط (اختياري)"
                              onChange={(value) => patchStage(session.id, stage.id, { media: value })}
                            />
                          </div>
                        </div>
                      ))
                    )}

                    <button
                      type="button"
                      onClick={() => addStage(session.id)}
                      className="studio-dashed flex w-full items-center justify-center gap-1.5 px-3 py-2.5 text-[11.5px] font-semibold"
                    >
                      <Icon name="plus" size={14} /> إضافة مرحلة
                    </button>
                  </div>
                ) : null}
              </article>
            );
          })}

          <button
            type="button"
            onClick={addSession}
            className="studio-dashed flex w-full items-center justify-center gap-2 px-4 py-3.5 text-[12.5px] font-semibold"
          >
            <Icon name="plus" size={16} /> إضافة حصة جديدة
          </button>
        </div>
      </Panel>
    );
  }

  if (tab === "activities") {
    const rows = plan.sessions.flatMap((session) =>
      session.stages.map((stage) => ({ session, stage })),
    );

    return (
      <Panel tab={tab}>
        <div className="space-y-3">
          <SectionNote icon="layers">
            الأنشطة والوسائط مشتقة من مراحل الحصص: عدّل وسيلة كل مرحلة ووسيطها هنا، فيتغيّر ما يراه التلميذ مباشرة.
          </SectionNote>

          {rows.length === 0 ? (
            <p className="rounded-xl border border-dashed border-white/[0.12] px-3 py-6 text-center text-[11px] text-slate-500">
              لا أنشطة بعد — أضف حصة ومرحلة أولًا.
            </p>
          ) : (
            plan.sessions
              .filter((session) => session.stages.length > 0)
              .map((session, sessionIndex) => (
                <section key={session.id} className="space-y-2">
                  <button
                    type="button"
                    onClick={() => props.onSelectSession(session.id)}
                    className="flex items-center gap-2 text-[11.5px] font-semibold text-slate-300 hover:text-white"
                  >
                    <span className="flex h-5 w-5 items-center justify-center rounded-md bg-emerald-500/[0.15] text-[10px] tabular-nums text-emerald-300">
                      {sessionIndex + 1}
                    </span>
                    {session.title || `الحصة ${sessionIndex + 1}`}
                    <Icon name="chevron-left" size={12} className="text-slate-500" />
                  </button>

                  {session.stages.map((stage) => (
                    <div key={stage.id} className="studio-row grid gap-2 p-2.5 sm:grid-cols-[1fr_150px_1fr]">
                      <StudioInput
                        label="النشاط"
                        value={stage.title}
                        placeholder="نشاط المرحلة"
                        onChange={(value) => patchStage(session.id, stage.id, { title: value })}
                      />
                      <StudioSelect
                        label="الوسيلة"
                        value={stage.tool}
                        placeholder="الوسيلة"
                        options={STAGE_TOOLS.map((tool) => ({ value: tool, label: tool }))}
                        onChange={(value) => patchStage(session.id, stage.id, { tool: value })}
                      />
                      <StudioInput
                        label="الوسيط / الرابط"
                        value={stage.media}
                        placeholder="رابط أو وصف"
                        onChange={(value) => patchStage(session.id, stage.id, { media: value })}
                      />
                    </div>
                  ))}
                </section>
              ))
          )}
        </div>
      </Panel>
    );
  }

  const publishSteps = [
    { key: "draft", label: "مسودة", icon: "pencil" },
    { key: "in_review", label: "مراجعة", icon: "eye" },
    { key: "approved", label: "اعتماد", icon: "shield" },
    { key: "published", label: "نشر", icon: "send" },
  ];
  const order = publishSteps.map((step) => step.key);
  const currentIndex = Math.max(order.indexOf(props.status), 0);

  return (
    <Panel tab={tab}>
      <div className="space-y-3">
        <div className="studio-row p-3">
          <p className="text-[11.5px] font-semibold text-slate-300">مسار النشر</p>
          <ol className="mt-2.5 flex items-center gap-1.5">
            {publishSteps.map((step, index) => (
              <li key={step.key} className="flex flex-1 items-center gap-1.5">
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-lg border ${
                    index <= currentIndex
                      ? "border-emerald-400/40 bg-emerald-500/[0.15] text-emerald-300"
                      : "border-white/10 text-slate-500"
                  }`}
                >
                  <Icon name={step.icon} size={13} />
                </span>
                <span
                  className={`text-[10.5px] ${index <= currentIndex ? "text-slate-200" : "text-slate-500"}`}
                >
                  {step.label}
                </span>
                {index < publishSteps.length - 1 ? (
                  <span className={`h-px flex-1 ${index < currentIndex ? "bg-emerald-400/40" : "bg-white/10"}`} />
                ) : null}
              </li>
            ))}
          </ol>
        </div>

        <div className="flex items-center justify-between">
          <p className="text-[11.5px] font-medium text-slate-400">
            بنك الأسئلة
            <span className="ms-2 rounded-full border border-white/10 px-2 py-0.5 text-[10.5px] tabular-nums text-slate-300">
              {props.questions.length}
            </span>
          </p>
          {props.lessonId ? (
            <a
              href={`/admin/lessons/edit?id=${props.lessonId}#questions`}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/10 px-3 text-[11.5px] text-slate-300 transition hover:border-white/25 hover:text-white"
            >
              <Icon name="pencil" size={13} /> تحرير الأسئلة
            </a>
          ) : null}
        </div>

        {props.questionsState === "loading" ? (
          <div className="space-y-1.5" aria-hidden>
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-12 animate-pulse rounded-xl bg-white/5" />
            ))}
          </div>
        ) : props.questions.length === 0 ? (
          <p className="rounded-xl border border-dashed border-white/[0.12] px-3 py-6 text-center text-[11px] leading-5 text-slate-500">
            {props.lessonId
              ? "لا أسئلة على هذا الدرس بعد — أضفها من المحرر الكامل."
              : "احفظ الدرس أولًا، ثم أضف أسئلته من المحرر الكامل."}
          </p>
        ) : (
          <ul className="space-y-1.5">
            {props.questions.map((question, index) => (
              <li key={question.id} className="studio-row flex items-center gap-2 p-2.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-white/5 text-[10px] tabular-nums text-slate-400">
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12px] text-slate-200">{question.prompt}</p>
                  <p className="text-[10px] text-slate-500">
                    {questionTypeLabel[question.type] ?? question.type} · {question.points} نقطة
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Panel>
  );
}
