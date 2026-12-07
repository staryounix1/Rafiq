import { quizzes } from "@/lib/data";
import QuizView from "./quiz-view";

export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(quizzes).map((id) => ({ id }));
}

export default function QuizPage() {
  return <QuizView />;
}
