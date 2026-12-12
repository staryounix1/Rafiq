"use client";

import { JuniorLessonPlayer } from "@/components/experience/junior-player";
import { demoQuran } from "@/lib/content/demo-lesson";

// Junior («البراعم») preview of the memorising session for سورة الفاتحة.
export default function StudentDemoLessonPage() {
  return (
    <JuniorLessonPlayer
      surah={demoQuran.surah}
      session={demoQuran.session}
      ayat={demoQuran.ayat}
      exitHref="/student/lessons"
    />
  );
}
