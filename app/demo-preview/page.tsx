import { LessonExperience } from "@/components/experience/lesson-experience";
import { demoLesson, demoQuestions } from "@/lib/content/demo-lesson";

export default function DemoPreviewPage() {
  return (
    <LessonExperience
      lessonId={demoLesson.id}
      lesson={demoLesson}
      questions={demoQuestions}
      offline
      back="/"
    />
  );
}
