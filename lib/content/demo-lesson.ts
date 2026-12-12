import analysis from "@/lessons/rafiq-fatiha-n1-s1/analysis.json";
import assessment from "@/lessons/rafiq-fatiha-n1-s1/assessment.json";
import content from "@/lessons/rafiq-fatiha-n1-s1/content.json";
import objectives from "@/lessons/rafiq-fatiha-n1-s1/objectives.json";
import type { LessonBlock, LessonRecord, Question } from "@/lib/content/types";

export const DEMO_LESSON_ID = "rafiq-fatiha-n1-s1";

// The lesson package is a pedagogical analysis, not a row: title, duration and
// objectives are read from its curriculum map and element list, and the
// student-facing blocks come from the explanation and activity texts.
function studentBlocks(): LessonBlock[] {
  const explanation: LessonBlock[] = content.explanation.flatMap((part) => [
    { type: "heading", text: part.title },
    { type: "text", text: part.script_ar },
  ]);
  const activities: LessonBlock[] = content.activities.flatMap((activity) => [
    { type: "heading", text: `${activity.title} · ${activity.type} · ${activity.minutes} دقيقة` },
    { type: "list", items: [...activity.steps] },
  ]);
  return [...explanation, ...activities];
}

function buildQuestions(): Question[] {
  return assessment.items.map((item, index) => ({
    id: item.id,
    lesson_id: DEMO_LESSON_ID,
    type: "short",
    prompt: item.prompt,
    options: [],
    answer: item.answer_key,
    explanation: item.feedback,
    hint: null,
    points: item.points,
    difficulty: item.difficulty as Question["difficulty"],
    sort: index,
  }));
}

const titleElement = analysis.elements.find((element) => element.label.startsWith("عنوان الدرس"));

export const demoLesson: LessonRecord = {
  id: DEMO_LESSON_ID,
  unit_id: "rafiq-fatiha-n1-u1",
  slug: "rafiq-fatiha-n1-s1",
  title: titleElement?.quote ?? "سورة الفاتحة",
  summary:
    `المدخل: ${analysis.curriculum_map.entry.value ?? "التزكية (القرآن الكريم)"} · ` +
    `${analysis.curriculum_map.unit} · ${analysis.curriculum_map.level}. الأسبوع والسنة الدراسية غير محددين في وثيقة الدرس.`,
  duration: analysis.parameters.session_minutes.value,
  status: "published",
  content: studentBlocks(),
  objectives: objectives.objectives.map((objective) => objective.statement),
  skills: objectives.objectives.map((objective) => objective.domain),
  sort: 1,
  published_version: 1,
  published_at: null,
  updated_at: new Date().toISOString(),
};

export const demoQuestions: Question[] = buildQuestions();

// Junior player: the surah as seven āyāt, with the basmala counted as the
// first, the way the lesson sheet numbers them.
export const demoQuran = {
  surah: demoLesson.title,
  session: "الحصة 2: التحفيظ التفاعلي",
  ayat: [
    "بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ",
    "الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ",
    "الرَّحْمَنِ الرَّحِيمِ",
    "مَالِكِ يَوْمِ الدِّينِ",
    "إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ",
    "اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ",
    "صِرَاطَ الَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا الضَّالِّينَ",
  ],
};
