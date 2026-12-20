export type TelegramUser = {
  id?: number;
  first_name?: string;
  last_name?: string;
  username?: string;
};

export type TelegramPhotoSize = {
  file_id?: string;
  file_unique_id?: string;
  width?: number;
  height?: number;
  file_size?: number;
};

export type TelegramVoice = {
  file_id?: string;
  file_unique_id?: string;
  duration?: number;
  mime_type?: string;
  file_size?: number;
};

export type TelegramMessage = {
  message_id?: number;
  from?: TelegramUser;
  chat?: { id?: number; type?: string; title?: string };
  date?: number;
  text?: string;
  caption?: string;
  photo?: TelegramPhotoSize[];
  voice?: TelegramVoice;
  audio?: TelegramVoice;
};

export type TelegramCallbackQuery = {
  id?: string;
  from?: TelegramUser;
  message?: TelegramMessage;
  data?: string;
};

export type TelegramUpdate = {
  update_id?: number;
  message?: TelegramMessage;
  edited_message?: TelegramMessage;
  callback_query?: TelegramCallbackQuery;
};

export type TeacherBotAuth = {
  teacher_id: string;
  teacher_name: string | null;
  assigned_class_ids: string[];
};

export type ClassRow = {
  id: string;
  name: string;
  level_id: string | null;
  academic_year: string | null;
};

export type StudentRow = {
  student_id: string;
  student_name: string;
};

export type AttendanceStatus = "absent" | "late" | "present";

export function normalizeArabic(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, "")
    .replace(/[إأآا]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function isUuid(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
  );
}

export function normalizeDate(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const raw = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null;
  const parsed = new Date(`${raw}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().slice(0, 10) === raw ? raw : null;
}

export function todayInTimeZone(timeZone = "Africa/Casablanca"): string {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date());
    const year = parts.find((p) => p.type === "year")?.value;
    const month = parts.find((p) => p.type === "month")?.value;
    const day = parts.find((p) => p.type === "day")?.value;
    if (year && month && day) return `${year}-${month}-${day}`;
  } catch {
    // Fall back to UTC if the runtime lacks full ICU timezone data.
  }
  return new Date().toISOString().slice(0, 10);
}

export function extractJsonObject(text: string): Record<string, unknown> | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidates = [trimmed, fenced?.[1]?.trim() ?? ""].filter(Boolean);
  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      const start = candidate.indexOf("{");
      const end = candidate.lastIndexOf("}");
      if (start >= 0 && end > start) {
        try {
          const parsed = JSON.parse(candidate.slice(start, end + 1));
          if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
            return parsed as Record<string, unknown>;
          }
        } catch {
          // Try the next candidate.
        }
      }
    }
  }
  return null;
}

export function messageText(message: TelegramMessage): string {
  return (message.text ?? message.caption ?? "").trim();
}

export function commandName(text: string): string {
  const first = text.trim().split(/\s+/)[0] ?? "";
  if (!first.startsWith("/")) return "";
  return first.slice(1).split("@")[0].toLowerCase();
}

export function normalizeStatus(value: unknown): AttendanceStatus | null {
  const status = String(value ?? "").trim().toLowerCase();
  if (status === "absent" || status === "late" || status === "present") return status;
  return null;
}

export function statusLabel(status: AttendanceStatus): string {
  if (status === "absent") return "غائب";
  if (status === "late") return "متأخر";
  return "حاضر";
}

export function parseNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const normalized = value.trim().replace(",", ".").replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
    if (!normalized) return null;
    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

export function formatScore(value: number): string {
  return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(2)));
}

export function truncateTelegram(text: string, max = 4000): string {
  const value = text.trim();
  if (value.length <= max) return value;
  return `${value.slice(0, max - 1)}…`;
}

export function buildSchoolSheetPrompt(caption: string): string {
  const extra = caption.trim()
    ? `تعليق الأستاذ على الصورة (قد يحدد النوع أو المادة أو عنوان الفرض أو القسم): ${caption.trim()}`
    : "لم يرفق الأستاذ تعليقاً على الصورة.";
  return `أنت تقرأ صورة ورقة مدرسية مغربية (ورقة حضور/غياب أو ورقة نقط). ${extra}
حدد نوع الورقة ثم استخرج كل الصفوف الظاهرة بدقة ولا تخترع أسماء أو نقطاً أو حالات غير مقروءة.
إذا كانت ورقة حضور/غياب فاستخرج لكل تلميذ name و status واحداً من absent أو present أو late.
إذا كانت ورقة نقط فاستخرج لكل تلميذ name و score العددية.
أعد JSON فقط بهذا الشكل:
{"sheet_type":"attendance|grades|unknown","assessment_title":"عنوان الفرض إن وجد","subject":"المادة إن وجدت","max_score":20,"rows":[{"name":"الاسم الكامل كما في الورقة","status":"absent|present|late","score":12.5}],"note":"سبب الرفض إن لم تكن ورقة صالحة"}
اجعل score فارغاً في ورقة الحضور وstatus فارغاً في ورقة النقط. إن لم تكن الصورة ورقة حضور أو نقط فأعد {"sheet_type":"unknown","rows":[],"note":"سبب الرفض"}.`;
}

export function buildSystemPrompt(input: {
  teacherName: string;
  classes: ClassRow[];
  rosters: Record<string, StudentRow[]>;
  today: string;
}): string {
  const classLines = input.classes.length
    ? input.classes
        .map((cls) => {
          const students = input.rosters[cls.id] ?? [];
          const roster = students.length
            ? students.map((s) => `${s.student_name} (${s.student_id})`).join("، ")
            : "لا يوجد تلاميذ مسجلون";
          return `- القسم: ${cls.name} | class_id=${cls.id} | المستوى=${cls.level_id ?? "غير محدد"} | التلاميذ: ${roster}`;
        })
        .join("\n")
    : "- لا توجد أقسام مسندة لهذا الحساب.";
  return `أنت «مساعد الأستاذ الذكي» في تطبيق رفيق التعليمي المغربي. تساعد الأستاذ في تدبير الحضور والغياب والنقط والتواصل مع أولياء الأمور عبر تلغرام.
التاريخ اليوم (بتوقيت المغرب): ${input.today}
الأستاذ: ${input.teacherName}

الأقسام المسندة إليك فقط:
${classLines}

قواعد إلزامية:
1) لا تقرأ ولا تكتب أي بيانات تخص قسماً أو تلميذاً غير مذكورين أعلاه، ولو طلب الأستاذ ذلك. استعمل دائماً class_id و student_id الموجودين أعلاه.
2) عند طلب تسجيل الغياب أو الحضور، أو بعد قراءة صورة ورقة حضور/غياب (sheet_type=attendance)، استدعِ mark_attendance فوراً بعد فهم القسم والتلاميذ والحالات. إن لم يحدد الأستاذ القسم أو الحصة أو التاريخ وكان هناك احتمالان مختلفان فاسأله سؤالاً قصيراً قبل التنفيذ. اعتبر التلميذ غائباً إن ورد في ورقة الغياب دون حالة أخرى.
3) عند إعطاء النقط شفعياً أو بعد قراءة صورة ورقة نقط (sheet_type=grades) استدعِ save_grades. لا تخترع نقطة غير موجودة، وإذا كان اسم غير واضح اسأل الأستاذ.
4) عند طلب أرقام هواتف أولياء الأمور استدعِ get_parent_contacts للقسم المسند فقط.
5) استعمل list_students إذا احتجت التأكد من قائمة التلاميذ.
6) قد تصل رسالة الأستاذ مفرّغة آلياً من رسالة صوتية؛ تعامل معها كنص عادي وافهم أسماء التلاميذ والأرقام العربية كما وردت.
7) بعد نجاح mark_attendance اكتب بطاقة تأكيد بهذا القالب تماماً:
✅ تم تسجيل الحضور بنجاح!
القسم: [class_name]
التاريخ: [date]
عدد الغائبين: [counts.absent]
تم إرسال تنبيهات لأولياء الأمور: [alerts_sent]
وبعد نجاح save_grades اكتب بطاقة تأكيد بهذا القالب تماماً:
✅ تم حفظ النقط بنجاح!
القسم: [class_name]
الفرض/الاختبار: [assessment_title]
عدد النقط المحفوظة: [saved]
تم إرسال تنبيهات لأولياء الأمور: [alerts_sent]
8) إن أعادت الأداة خطأً فاشرح سببه باختصار ولا تدّعِ أن العملية نجحت.
9) لا تكشف المعرّفات الداخلية للأستاذ إلا إذا طلبها صراحة.`;
}
