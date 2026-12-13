"use client";

// Design review for the «المستكشف» theme (grades 4–6): home, «دروسي» roadmap,
// the document station, the challenge and the profile, all with labelled
// fixture data so each screen opens on its own URL:
// /explorer-preview?screen=home | lessons | station | quiz | profile
// The real screens read rafiq.student_catalog() and the learner's own points.

import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ExplorerLessonPlayer } from "@/components/experience/explorer-lesson-player";
import { ExplorerQuiz } from "@/components/experience/explorer-quiz";
import { ExplorerHome } from "@/components/platform/student-home-explorer";
import { ExplorerProfile } from "@/components/platform/student-profile-explorer";
import {
  ExplorerHeader,
  ExplorerPills,
  ExplorerSubjectCard,
  type Catalog,
  type CatalogSubject,
} from "@/components/platform/student-catalog";
import { cn } from "@/components/ui";
import { demoLesson } from "@/lib/content/demo-lesson";
import { quizzes } from "@/lib/data";

function lesson(
  id: string,
  title: string,
  stage: string,
  score: number | null,
  max: number | null,
  duration = 45,
) {
  return { id, slug: id, title, summary: null, duration, stage, score, max_score: max };
}

const islam: CatalogSubject = {
  id: "islam",
  name: "التربية الإسلامية",
  icon: "book-open",
  tone: "green",
  lessons: [
    lesson("demo", "سورة الفاتحة", "in_progress", 3, 5),
    lesson("islam-2", "أركان الإسلام", "pending", 0, null),
    lesson("islam-3", "آداب المسجد", "pending", 0, null),
  ],
  unitGroups: [
    {
      title: "الوحدة 1",
      term: null,
      entries: [
        {
          entry: "التزكية",
          summary: "القرآن الكريم",
          lessons: [
            lesson("demo", "سورة الفاتحة", "in_progress", 3, 5),
            lesson("islam-2", "أركان الإسلام", "pending", 0, null),
          ],
        },
        {
          entry: "الاقتداء",
          summary: "السيرة النبوية",
          lessons: [lesson("islam-3", "آداب المسجد", "pending", 0, null)],
        },
      ],
    },
  ],
};

const arabic: CatalogSubject = {
  id: "arabic",
  name: "اللغة العربية",
  icon: null,
  tone: "rose",
  lessons: [
    lesson("ar-1", "قراءة نص: وطني", "completed", 5, 5, 40),
    lesson("ar-2", "الجملة الفعلية", "in_progress", 2, 5, 45),
    lesson("ar-3", "الإملاء: التاء المفتوحة", "pending", 0, null, 30),
  ],
  unitGroups: [
    {
      title: "الوحدة 2",
      term: "الدورة الأولى",
      entries: [
        {
          entry: null,
          summary: null,
          lessons: [
            lesson("ar-1", "قراءة نص: وطني", "completed", 5, 5, 40),
            lesson("ar-2", "الجملة الفعلية", "in_progress", 2, 5, 45),
            lesson("ar-3", "الإملاء: التاء المفتوحة", "pending", 0, null, 30),
          ],
        },
      ],
    },
  ],
};

const math: CatalogSubject = {
  id: "math",
  name: "الرياضيات",
  icon: null,
  tone: "sky",
  lessons: [
    lesson("math-1", "الأعداد الكبيرة", "completed", 5, 5, 40),
    lesson("math-2", "جمع الأعداد العشرية", "in_progress", 1, 5, 45),
  ],
  unitGroups: [
    {
      title: "الوحدة 1",
      term: null,
      entries: [
        {
          entry: null,
          summary: null,
          lessons: [
            lesson("math-1", "الأعداد الكبيرة", "completed", 5, 5, 40),
            lesson("math-2", "جمع الأعداد العشرية", "in_progress", 1, 5, 45),
          ],
        },
      ],
    },
  ],
};

const science: CatalogSubject = {
  id: "science",
  name: "النشاط العلمي",
  icon: null,
  tone: "amber",
  lessons: [lesson("sci-1", "التغذية عند الإنسان", "pending", 0, null, 45)],
  unitGroups: [
    {
      title: "الوحدة 1",
      term: null,
      entries: [
        {
          entry: null,
          summary: null,
          lessons: [lesson("sci-1", "التغذية عند الإنسان", "pending", 0, null, 45)],
        },
      ],
    },
  ],
};

const social: CatalogSubject = {
  id: "social",
  name: "الاجتماعيات",
  icon: null,
  tone: "violet",
  lessons: [
    lesson("soc-1", "تاريخ المغرب: العهد الأمازيغي والفينيقي", "completed", 5, 5, 50),
    lesson("soc-2", "معالم الحضارة المغربية", "in_progress", 2, 5, 45),
    lesson("soc-3", "جغرافية المغرب: التضاريس والمناخ", "pending", 0, null, 45),
  ],
  unitGroups: [
    {
      title: "حضارات المغرب القديم",
      term: "التاريخ",
      entries: [
        {
          entry: null,
          summary: null,
          lessons: [
            lesson("soc-1", "تاريخ المغرب: العهد الأمازيغي والفينيقي", "completed", 5, 5, 50),
            lesson("soc-2", "معالم الحضارة المغربية", "in_progress", 2, 5, 45),
            lesson("soc-3", "جغرافية المغرب: التضاريس والمناخ", "pending", 0, null, 45),
          ],
        },
      ],
    },
  ],
};

const french: CatalogSubject = {
  id: "french",
  name: "اللغة الفرنسية",
  icon: null,
  tone: "slate",
  lessons: [lesson("fr-1", "Les salutations", "pending", 0, null, 30)],
  unitGroups: [
    {
      title: "Unité 1",
      term: null,
      entries: [
        {
          entry: null,
          summary: null,
          lessons: [lesson("fr-1", "Les salutations", "pending", 0, null, 30)],
        },
      ],
    },
  ],
};

const catalog: Catalog = {
  level: { id: "lvl-5", name: "السنة الخامسة ابتدائي", stage: "primary" },
  subjects: [islam, arabic, math, science, social, french],
};

const SCREENS = [
  { id: "home", label: "الرئيسية" },
  { id: "lessons", label: "الدروس" },
  { id: "station", label: "المحطة" },
  { id: "quiz", label: "التحدي" },
  { id: "profile", label: "حسابي" },
] as const;

type ScreenId = (typeof SCREENS)[number]["id"];

export default function ExplorerPreviewPage() {
  return (
    <Suspense fallback={<div className="theme-explorer min-h-dvh" />}>
      <ExplorerPreview />
    </Suspense>
  );
}

function ExplorerPreview() {
  const params = useSearchParams();
  const raw = params.get("screen");
  const screen: ScreenId = SCREENS.some((item) => item.id === raw) ? (raw as ScreenId) : "home";
  const [active, setActive] = useState<string | null>(null);
  const visible = active ? catalog.subjects.filter((subject) => subject.id === active) : catalog.subjects;

  return (
    <div className="theme-explorer min-h-dvh pb-16">
      <nav className="sticky top-0 z-30 border-b border-[color:var(--ex-line)] bg-[rgba(6,39,48,0.92)] px-3 py-2 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[560px] items-center gap-1.5">
          {SCREENS.map((item) => (
            <Link
              key={item.id}
              href={`/explorer-preview?screen=${item.id}`}
              scroll={false}
              aria-current={screen === item.id ? "page" : undefined}
              className={cn(
                "flex min-h-[38px] flex-1 items-center justify-center rounded-full px-2 text-[11.5px] font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ex-gold-bright)]",
                screen === item.id
                  ? "ex-gold"
                  : "bg-white/[0.06] text-[color:var(--ex-muted)] ring-1 ring-white/10 hover:text-white",
              )}
            >
              {item.label}
            </Link>
          ))}
        </div>
        <p className="mx-auto mt-1.5 max-w-[560px] text-center text-[9.5px] font-bold text-[color:var(--ex-outline)]">
          معاينة تصميم «نمط المستكشف» · بيانات تجريبية · السنة الخامسة ابتدائي
        </p>
      </nav>

      {screen === "home" ? (
        <ExplorerHome catalog={catalog} loading={false} streak={6} points={1240} />
      ) : null}

      {screen === "lessons" ? (
        <div>
          <ExplorerHeader level={catalog.level} subjects={catalog.subjects} />
          <div className="relative z-10 -mt-12 px-4 sm:px-6">
            <ExplorerPills subjects={catalog.subjects} active={active} onPick={setActive} />
            <div className="mt-3 space-y-3">
              {visible.map((subject) => (
                <ExplorerSubjectCard key={subject.id} subject={subject} />
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {screen === "station" ? (
        <ExplorerLessonPlayer
          lesson={demoLesson}
          breadcrumb={["التربية الإسلامية", "الوحدة 1", "مدخل التزكية"]}
          back="/explorer-preview?screen=lessons"
          quizHref="/explorer-preview?screen=quiz"
        />
      ) : null}

      {screen === "quiz" ? (
        <ExplorerQuiz quiz={quizzes["fractions-add"]} back="/explorer-preview?screen=lessons" />
      ) : null}

      {screen === "profile" ? (
        <ExplorerProfile
          catalog={catalog}
          name="أنوار بن باني"
          initial="أ"
          grade="السنة الخامسة ابتدائي"
          school="مدرسة الأندلس"
          parentName="سعاد بن باني"
          streak={6}
          points={1240}
          attendance={96}
        />
      ) : null}
    </div>
  );
}
