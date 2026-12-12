"use client";

import { LessonExperience } from "@/components/experience/lesson-experience";
import { useContent } from "@/lib/content/provider";
import { demoLesson, demoQuestions } from "@/lib/content/demo-lesson";

export default function StudentDemoLessonPage() {
  const { lessonBySlug } = useContent();
  const seeded = lessonBySlug("rafiq-fatiha-n1-s1");
  return (
    <LessonExperience
      lessonId={seeded?.id ?? demoLesson.id}
      lesson={seeded ?? demoLesson}
      questions={demoQuestions}
      offline
      back="/student/lessons"
    />
  );
}
