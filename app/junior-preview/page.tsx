"use client";

// Showcase for the «البراعم» theme: the junior home, the level header and the
// «دروسي» unit cards with representative data, so the design can be reviewed
// without a signed-in junior learner. The real screens read rafiq.student_catalog().

import { useState } from "react";
import { JuniorHome } from "@/components/platform/student-home-junior";
import { JuniorProfile } from "@/components/platform/student-profile-junior";
import { JuniorQuiz } from "@/components/experience/junior-quiz";
import { quizzes } from "@/lib/data";
import {
  JuniorHeader,
  JuniorPills,
  JuniorSubjectCard,
  type Catalog,
  type CatalogSubject,
} from "@/components/platform/student-catalog";

function lesson(
  id: string,
  title: string,
  stage: string,
  score: number | null,
  max: number | null,
) {
  return {
    id,
    slug: id,
    title,
    summary: null,
    duration: 45,
    stage,
    score,
    max_score: max,
  };
}

const islam: CatalogSubject = {
  id: "islam",
  name: "التربية الإسلامية",
  icon: "book-open",
  tone: "green",
  lessons: [
    lesson("fatiha", "سورة الفاتحة", "in_progress", 3, 5),
    lesson("nas", "سورة الناس", "pending", 0, null),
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
            lesson("fatiha", "سورة الفاتحة", "in_progress", 3, 5),
            lesson("nas", "سورة الناس", "pending", 0, null),
          ],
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
  lessons: [lesson("letters", "الحروف الهجائية", "completed", 5, 5)],
  unitGroups: [
    {
      title: "الوحدة 1",
      term: null,
      entries: [
        {
          entry: null,
          summary: null,
          lessons: [lesson("letters", "الحروف الهجائية", "completed", 5, 5)],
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
  lessons: [lesson("numbers", "الأعداد من 1 إلى 10", "in_progress", 2, 5)],
  unitGroups: [
    {
      title: "الوحدة 1",
      term: null,
      entries: [
        {
          entry: null,
          summary: null,
          lessons: [lesson("numbers", "الأعداد من 1 إلى 10", "in_progress", 2, 5)],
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
  lessons: [lesson("water", "الماء في حياتنا", "pending", 0, null)],
  unitGroups: [
    {
      title: "الوحدة 1",
      term: null,
      entries: [
        {
          entry: null,
          summary: null,
          lessons: [lesson("water", "الماء في حياتنا", "pending", 0, null)],
        },
      ],
    },
  ],
};

const catalog: Catalog = {
  level: { id: "lvl", name: "السنة الأولى ابتدائي", stage: "primary" },
  subjects: [islam, arabic, math, science],
};

export default function JuniorPreviewPage() {
  const [active, setActive] = useState<string | null>(null);
  const visible = active
    ? catalog.subjects.filter((subject) => subject.id === active)
    : catalog.subjects;

  return (
    <div className="bg-[#FFF7EE]">
      <p className="mx-auto max-w-[560px] px-4 pt-4 text-center text-[12px] font-bold text-ink/75">
        معاينة تصميم «نمط البراعم» · بيانات تجريبية · السنة الأولى ابتدائي
      </p>
      <JuniorHome catalog={catalog} loading={false} streak={6} points={1240} />
      <section className="mx-auto max-w-3xl px-4 pb-16">
        <JuniorHeader level={catalog.level} />
        <div className="-mt-10 px-0">
          <JuniorPills subjects={catalog.subjects} active={active} onPick={setActive} />
          <div className="mt-3 space-y-4">
            {visible.map((subject) => (
              <JuniorSubjectCard key={subject.id} subject={subject} />
            ))}
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-3xl px-4 pb-16">
        <p className="py-4 text-center text-[12px] font-bold text-ink/75">الملف الشخصي · نمط البراعم</p>
        <div className="overflow-hidden rounded-[28px] border border-[#F3E2CF]">
          <JuniorProfile
            catalog={catalog}
            name="أنوار العمراني"
            grade={catalog.level?.name ?? ""}
            streak={6}
            points={1240}
            parentName="سعاد بناني"
          />
        </div>
      </section>
      <section className="mx-auto max-w-3xl px-4 pb-16">
        <p className="py-4 text-center text-[12px] font-bold text-ink/75">الاختبار · نمط البراعم</p>
        <div className="overflow-hidden rounded-[28px] border border-[#F3E2CF]">
          <JuniorQuiz quiz={quizzes[Object.keys(quizzes)[0]]} back="/junior-preview" />
        </div>
      </section>
    </div>
  );
}
