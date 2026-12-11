import { LessonExperience } from "@/components/experience/lesson-experience";
import { demoLesson, demoQuestions } from "@/lib/content/demo-lesson";

export default function StudentDemoLessonPage() {
  return (
    <LessonExperience
      lessonId={demoLesson.id}
      lesson={demoLesson}
      questions={demoQuestions}
      offline
      back="/student/lessons"
    />
  );
}
