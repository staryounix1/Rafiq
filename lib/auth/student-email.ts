export const STUDENT_EMAIL_DOMAIN = "students.rafiq.app";

const ALIAS_PATTERN = /^[a-z0-9][a-z0-9._]{2,19}$/;

const RESERVED = new Set([
  "admin", "administrator", "root", "support", "help", "info", "contact",
  "security", "rafiq", "parent", "teacher", "student", "api", "www", "mail",
  "no-reply", "noreply",
]);

export function normalizeAlias(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, "");
}

export function aliasToEmail(alias: string): string {
  return `${normalizeAlias(alias)}@${STUDENT_EMAIL_DOMAIN}`;
}

export function isStudentEmail(email: string | null | undefined): boolean {
  return Boolean(email && email.toLowerCase().endsWith(`@${STUDENT_EMAIL_DOMAIN}`));
}

export function aliasError(raw: string): string | null {
  const alias = normalizeAlias(raw);
  if (!alias) return "اكتب اسم الدخول.";
  if (alias.length < 3) return "اسم الدخول ٣ أحرف على الأقل.";
  if (alias.length > 20) return "اسم الدخول ٢٠ حرفاً كحد أقصى.";
  if (!ALIAS_PATTERN.test(alias)) {
    return "استخدم حروفاً إنجليزية صغيرة وأرقاماً ونقطة، ويبدأ بحرف أو رقم.";
  }
  if (RESERVED.has(alias)) return "اسم الدخول محجوز، اختر غيره.";
  return null;
}

export function passwordError(password: string): string | null {
  if (!password) return "اكتب كلمة المرور.";
  if (password.length < 8) return "كلمة المرور ٨ أحرف على الأقل.";
  return null;
}

export function codeError(code: string): string | null {
  const clean = code.replace(/[^A-Za-z0-9]/g, "");
  if (!clean) return "اكتب الرمز.";
  if (clean.length < 4 || clean.length > 12) return "الرمز بين ٤ و١٢ خانة.";
  return null;
}
