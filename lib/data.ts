export type Tone = "brand" | "coral" | "amber" | "success";

export type Subject = {
  id: string;
  name: string;
  icon: string;
  tone: Tone;
  teacher: string;
  progress: number;
  lessons: number;
  mastered: number;
};

export const subjects: Subject[] = [
  { id: "math", name: "الرياضيات", icon: "calculator", tone: "brand", teacher: "أ. كريم المنصوري", progress: 72, lessons: 18, mastered: 9 },
  { id: "arabic", name: "اللغة العربية", icon: "book-text", tone: "coral", teacher: "أ. نادية العلوي", progress: 64, lessons: 21, mastered: 11 },
  { id: "french", name: "اللغة الفرنسية", icon: "languages", tone: "amber", teacher: "أ. سعيد الإدريسي", progress: 48, lessons: 16, mastered: 6 },
  { id: "science", name: "العلوم", icon: "flask", tone: "success", teacher: "أ. هدى بوعزة", progress: 58, lessons: 14, mastered: 7 },
  { id: "social", name: "الاجتماعيات", icon: "globe", tone: "brand", teacher: "أ. عمر الشرقاوي", progress: 36, lessons: 12, mastered: 4 },
  { id: "islamic", name: "التربية الإسلامية", icon: "moon", tone: "success", teacher: "أ. يوسف الحسني", progress: 81, lessons: 10, mastered: 8 },
];

export type Lesson = {
  id: string;
  subjectId: string;
  title: string;
  unit: string;
  duration: number;
  progress: number;
  objectives: string[];
  sections: { heading: string; body: string }[];
  keyPoints: string[];
};

export const lessons: Lesson[] = [
  {
    id: "fractions-add",
    subjectId: "math",
    title: "الكسور: الجمع والطرح",
    unit: "الوحدة 3 • الأعداد والعمليات",
    duration: 25,
    progress: 60,
    objectives: [
      "جمع كسرين لهما نفس المقام",
      "طرح كسرين لهما نفس المقام",
      "تبسيط الناتج إلى أبسط صورة",
    ],
    sections: [
      {
        heading: "الفكرة الأساسية",
        body: "عند جمع كسرين لهما نفس المقام، نجمع البسطين ونحتفظ بالمقام نفسه. فالمقام يعبّر عن حجم القطع، والبسط يعبّر عن عددها.",
      },
      {
        heading: "مثال محلول",
        body: "٣/٨ + ٢/٨ = ٥/٨. أخذنا ٣ قطع من ثمانية وأضفنا إليها قطعتين من نفس الحجم، فصار لدينا ٥ قطع من ثمانية.",
      },
      {
        heading: "انتبه",
        body: "لا نجمع المقامات. ٣/٨ + ٢/٨ ليست ٥/١٦. جرّب رسم دائرة مقسمة إلى ثمانية أجزاء لتتأكد بنفسك.",
      },
    ],
    keyPoints: [
      "نفس المقام ← نجمع البسط فقط",
      "مقامات مختلفة ← نوحّدها أولاً",
      "نبسّط الناتج دائماً",
    ],
  },
  {
    id: "fractions-compare",
    subjectId: "math",
    title: "مقارنة الكسور",
    unit: "الوحدة 3 • الأعداد والعمليات",
    duration: 20,
    progress: 0,
    objectives: ["مقارنة كسرين لهما نفس البسط", "مقارنة كسرين لهما نفس المقام"],
    sections: [
      { heading: "الفكرة الأساسية", body: "الكسر الأكبر هو الذي يمثّل جزءاً أكبر من نفس الوحدة. استعن بالرسم أو بخط الأعداد." },
      { heading: "قاعدة سريعة", body: "عند تساوي البسط: المقام الأصغر يعطي كسراً أكبر. عند تساوي المقام: البسط الأكبر هو الأكبر." },
    ],
    keyPoints: ["ارسم قبل أن تحكم", "المقام الأصغر ≠ الكسر الأصغر"],
  },
  {
    id: "geometry-areas",
    subjectId: "math",
    title: "الهندسة: المساحات",
    unit: "الوحدة 4 • الهندسة",
    duration: 30,
    progress: 100,
    objectives: ["حساب مساحة المستطيل", "حساب مساحة المثلث"],
    sections: [
      { heading: "المستطيل", body: "المساحة = الطول × العرض. مستطيل طوله ٦ سم وعرضه ٤ سم مساحته ٢٤ سم²." },
      { heading: "المثلث", body: "المساحة = (القاعدة × الارتفاع) ÷ ٢. تخيّل أن المثلث نصف مستطيل يشترك معه في القاعدة والارتفاع." },
    ],
    keyPoints: ["الوحدة سم²", "ارسم الشكل واكتب المعطيات"],
  },
  {
    id: "reading-story",
    subjectId: "arabic",
    title: "قراءة: حكاية الجبل الأخضر",
    unit: "الوحدة 2 • القراءة والتحليل",
    duration: 22,
    progress: 35,
    objectives: ["استخراج الفكرة العامة", "شرح معاني المفردات الجديدة"],
    sections: [
      { heading: "مقتطف", body: "في قرية صغيرة عند سفح الجبل، كان الأطفال يصعدون كل صباح ليجمعوا الحطب، ويحملون معهم حكاياتهم الصغيرة." },
      { heading: "المفردات", body: "سفح: أسفل الجبل. الحطب: ما يُجمع من أغصان للوقود." },
    ],
    keyPoints: ["اقرأ النص مرتين", "ضع خطاً تحت الجمل المفتاحية"],
  },
  {
    id: "science-plants",
    subjectId: "science",
    title: "النباتات: النمو والتغذية",
    unit: "الوحدة 1 • الكائنات الحية",
    duration: 18,
    progress: 100,
    objectives: ["شرح حاجة النبات للضوء والماء", "وصف مراحل النمو"],
    sections: [
      { heading: "التركيب الضوئي", body: "تصنع النبتة غذاءها من الماء وثاني أكسيد الكربون بمساعدة ضوء الشمس والكلوروفيل." },
      { heading: "التجربة", body: "نضع نبتتين في مكان مضيء وآخر معتم لخمسة أيام، ثم نقارن اللون والنمو." },
    ],
    keyPoints: ["الضوء + الماء + الهواء", "الأوراق مصنع الغذاء"],
  },
];

export type Quiz = {
  lessonId: string;
  title: string;
  questions: { question: string; options: string[]; answer: number; hint: string }[];
};

export const quizzes: Record<string, Quiz> = {
  "fractions-add": {
    lessonId: "fractions-add",
    title: "اختبار سريع: جمع الكسور",
    questions: [
      {
        question: "ما ناتج ٢/٧ + ٣/٧؟",
        options: ["٥/٧", "٥/١٤", "٦/٧", "١"],
        answer: 0,
        hint: "نجمع البسطين ونحتفظ بالمقام.",
      },
      {
        question: "ما ناتج ٤/٩ − ١/٩؟",
        options: ["٣/٠", "٣/٩", "٥/٩", "٤/٨"],
        answer: 1,
        hint: "اطرح البسطين، المقام ثابت.",
      },
      {
        question: "أيّ كسر يساوي ٦/٨ في أبسط صورة؟",
        options: ["٣/٤", "٢/٣", "١/٢", "٤/٥"],
        answer: 0,
        hint: "اقسم البسط والمقام على نفس العدد.",
      },
      {
        question: "لجمع ١/٣ + ١/٦، ماذا نفعل أولاً؟",
        options: ["نجمع المقامين", "نوحّد المقامات إلى ٦", "نطرح البسطين", "نضرب الكسرين"],
        answer: 1,
        hint: "المقام المشترك الأصغر بين ٣ و٦ هو ٦.",
      },
    ],
  },
};

export type Child = {
  id: string;
  name: string;
  age: number;
  grade: string;
  school: string;
  initial: string;
  points: number;
  streak: number;
  attendance: number;
  lessonsDone: number;
  lessonsTotal: number;
  connected: boolean;
  weekMinutes: number[];
  subjectCards: { id: string; name: string; progress: number; mark: number }[];
};

export const children: Child[] = [
  {
    id: "yassine",
    name: "ياسين بنعلي",
    age: 8,
    grade: "الثالث ابتدائي",
    school: "مدرسة الأمل الخاصة",
    initial: "ي",
    points: 1240,
    streak: 6,
    attendance: 96,
    lessonsDone: 3,
    lessonsTotal: 4,
    connected: true,
    weekMinutes: [22, 35, 28, 40, 18, 45, 30],
    subjectCards: [
      { id: "math", name: "الرياضيات", progress: 72, mark: 17 },
      { id: "arabic", name: "اللغة العربية", progress: 64, mark: 15 },
      { id: "french", name: "اللغة الفرنسية", progress: 48, mark: 12 },
      { id: "science", name: "العلوم", progress: 58, mark: 16 },
    ],
  },
  {
    id: "maryam",
    name: "مريم بنعلي",
    age: 12,
    grade: "الأولى إعدادي",
    school: "ثانوية النهضة",
    initial: "م",
    points: 2310,
    streak: 12,
    attendance: 92,
    lessonsDone: 2,
    lessonsTotal: 5,
    connected: false,
    weekMinutes: [40, 25, 50, 35, 55, 30, 42],
    subjectCards: [
      { id: "math", name: "الرياضيات", progress: 55, mark: 14 },
      { id: "arabic", name: "اللغة العربية", progress: 78, mark: 18 },
      { id: "french", name: "اللغة الفرنسية", progress: 61, mark: 13 },
      { id: "social", name: "الاجتماعيات", progress: 36, mark: 11 },
    ],
  },
];

export const parent = {
  name: "سلمى بنعلي",
  role: "والدة",
  email: "salma@rafiq.ma",
  phone: "0661 22 44 88",
};

export const teacher = {
  name: "كريم المنصوري",
  subject: "أستاذ الرياضيات",
  school: "مدرسة الأمل الخاصة",
  initial: "ك",
  classes: 3,
  students: 74,
};

export type SchoolClass = {
  id: string;
  name: string;
  stage: string;
  students: number;
  average: number;
  attendance: number;
  next: string;
  tone: Tone;
  room: string;
};

export const classes: SchoolClass[] = [
  { id: "c3a", name: "الثالث ابتدائي أ", stage: "ابتدائي", students: 24, average: 15.8, attendance: 94, next: "اليوم 10:30", tone: "brand", room: "القاعة 12" },
  { id: "c4b", name: "الرابع ابتدائي ب", stage: "ابتدائي", students: 22, average: 14.2, attendance: 91, next: "غداً 08:30", tone: "coral", room: "القاعة 8" },
  { id: "c1c", name: "الأولى إعدادي ج", stage: "إعدادي", students: 28, average: 13.4, attendance: 88, next: "اليوم 14:00", tone: "amber", room: "القاعة 3" },
];

export type StudentRow = {
  id: string;
  name: string;
  classId: string;
  initial: string;
  mark: number;
  status: "excellent" | "steady" | "support";
  lastActive: string;
};

export const students: StudentRow[] = [
  { id: "s1", name: "ياسين بنعلي", classId: "c3a", initial: "ي", mark: 17, status: "excellent", lastActive: "قبل 5 د" },
  { id: "s2", name: "ليلى أمزيل", classId: "c3a", initial: "ل", mark: 16, status: "excellent", lastActive: "قبل 12 د" },
  { id: "s3", name: "آدم الفاسي", classId: "c3a", initial: "آ", mark: 12, status: "steady", lastActive: "اليوم" },
  { id: "s4", name: "سارة بناني", classId: "c3a", initial: "س", mark: 9, status: "support", lastActive: "أمس" },
  { id: "s5", name: "نوح العمراني", classId: "c3a", initial: "ن", mark: 14, status: "steady", lastActive: "قبل 2 س" },
  { id: "s6", name: "مريم بنعلي", classId: "c1c", initial: "م", mark: 15, status: "steady", lastActive: "اليوم" },
  { id: "s7", name: "يوسف حمدي", classId: "c4b", initial: "ي", mark: 18, status: "excellent", lastActive: "قبل 30 د" },
  { id: "s8", name: "هدى السعيدي", classId: "c4b", initial: "ه", mark: 8, status: "support", lastActive: "قبل يومين" },
];

export const schedule = [
  { day: "الإثنين", sessions: [
    { time: "08:30", title: "الكسور والعمليات", classId: "c3a", room: "القاعة 12" },
    { time: "10:30", title: "الأعداد العشرية", classId: "c4b", room: "القاعة 8" },
    { time: "14:00", title: "المعادلات", classId: "c1c", room: "القاعة 3" },
  ]},
  { day: "الثلاثاء", sessions: [
    { time: "09:00", title: "الهندسة: المساحات", classId: "c4b", room: "القاعة 8" },
    { time: "11:00", title: "الكسور: مراجعة", classId: "c3a", room: "القاعة 12" },
  ]},
  { day: "الأربعاء", sessions: [
    { time: "08:30", title: "الاحتمالات", classId: "c1c", room: "القاعة 3" },
    { time: "13:00", title: "الأنشطة العملية", classId: "c3a", room: "المختبر" },
  ]},
];

export const notifications = [
  { id: "n1", title: "أتمّ ياسين درس الكسور بنسبة 60%", body: "واصل التعلّم ليُكمل الاختبار القصير.", time: "قبل 20 دقيقة", tone: "brand" as Tone, unread: true },
  { id: "n2", title: "ملاحظة من الأستاذ كريم", body: "أداء ياسين ممتاز في جمع الكسور، أنصح بمراجعة المقارنة.", time: "قبل ساعتين", tone: "amber" as Tone, unread: true },
  { id: "n3", title: "شهادة جديدة: سلسلة 6 أيام", body: "حصل ياسين على شارة المثابر الذهبية.", time: "أمس", tone: "success" as Tone, unread: false },
  { id: "n4", title: "اجتماع الآباء والأمهات", body: "الخميس 18:00 بقاعة الأنشطة. حضوركم مهم.", time: "قبل يومين", tone: "coral" as Tone, unread: false },
];

export const achievements = [
  { id: "a1", title: "المثابر الذهبي", desc: "6 أيام متتالية من التعلّم", icon: "flame", tone: "amber" as Tone, unlocked: true, date: "اليوم" },
  { id: "a2", title: "بطل الكسور", desc: "إتمام 5 دروس في الرياضيات", icon: "calculator", tone: "brand" as Tone, unlocked: true, date: "قبل 3 أيام" },
  { id: "a3", title: "قارئ نهم", desc: "قراءة 10 قصص كاملة", icon: "book", tone: "coral" as Tone, unlocked: true, date: "قبل أسبوع" },
  { id: "a4", title: "عالم صغير", desc: "إتمام وحدة الكائنات الحية", icon: "flask", tone: "success" as Tone, unlocked: false, date: "قريباً" },
  { id: "a5", title: "سلسلة 30 يوماً", desc: "المداومة شهراً كاملاً", icon: "star", tone: "amber" as Tone, unlocked: false, date: "قريباً" },
];

export const quickLinks = [
  { label: "دروس اليوم", desc: "3 من 4 مكتملة", href: "/parent/lessons", icon: "play", tone: "brand" as Tone },
  { label: "التقارير", desc: "تقرير الأسبوع جاهز", href: "/parent/reports", icon: "chart", tone: "coral" as Tone },
  { label: "التواصل", desc: "رسالة إلى الأستاذ", href: "/parent/assistant", icon: "message", tone: "amber" as Tone },
  { label: "الإعدادات", desc: "الحساب والأمان", href: "/parent/settings", icon: "settings", tone: "success" as Tone },
];
