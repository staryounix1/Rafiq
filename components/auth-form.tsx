"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Icon } from "./icon";
import { rememberPlatformLogin } from "./platform/account-gate";

type Variant = "parent-login" | "parent-signup" | "teacher-login" | "teacher-signup" | "student-invite";

const targets: Record<Variant, string> = {
  "parent-login": "/parent",
  "parent-signup": "/parent",
  "teacher-login": "/teacher",
  "teacher-signup": "/teacher",
  "student-invite": "/student",
};

export function AuthForm({ variant }: { variant: Variant }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [code, setCode] = useState("");
  const [remember, setRemember] = useState(true);

  const isSignup = variant.endsWith("signup");
  const isStudent = variant === "student-invite";

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    if (isStudent && code.replace(/\D/g, "").length !== 6) {
      setError("أدخل رمزاً من 6 أرقام يظهر في بطاقة الدعوة.");
      return;
    }
    const data = new FormData(e.currentTarget);
    if (isStudent) {
      rememberPlatformLogin("student", code.replace(/\D/g, ""));
    } else if (variant.startsWith("parent")) {
      rememberPlatformLogin("parent", String(data.get("email") ?? ""));
    } else {
      rememberPlatformLogin("teacher", String(data.get("email") ?? ""));
    }
    setLoading(true);
    window.setTimeout(() => router.push(targets[variant]), 650);
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      {variant === "parent-signup" || variant === "teacher-signup" ? (
        <div>
          <label htmlFor="name" className="label">
            الاسم الكامل
          </label>
          <div className="relative">
            <Icon name="user" size={17} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-outline" />
            <input id="name" name="name" required autoComplete="name" placeholder="مثال: سلمى بنعلي" className="field pr-10" />
          </div>
        </div>
      ) : null}

      {isStudent ? (
        <>
          <div className="rounded-xl border border-line bg-white p-4">
            <div className="flex items-start gap-3">
              <span className="icon-bubble h-10 w-10 bg-brand-soft text-brand">
                <Icon name="qr" size={20} />
              </span>
              <div className="flex-1">
                <p className="font-display text-[14px] font-semibold">مسح رمز الدعوة</p>
                <p className="mt-0.5 text-[12px] leading-5 text-muted">
                  يظهر الرمز في حساب والدك أو في بطاقة الأستاذ.
                </p>
              </div>
              <button
                type="button"
                className="btn-soft btn-sm"
                onClick={() => {
                  setCode("482913");
                  setError("");
                }}
              >
                <Icon name="scan" size={15} />
                مسح
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="code" className="label">
              رمز الدعوة
            </label>
            <input
              id="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={7}
              value={code}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, "").slice(0, 6);
                setCode(digits.replace(/(\d{3})(\d+)/, "$1 $2"));
              }}
              placeholder="000 000"
              className="field text-center font-display text-[22px] tracking-[0.35em] placeholder:tracking-[0.3em] placeholder:text-surface-high"
            />
            <p className="meta mt-1.5">للتجربة: اضغط «مسح» أو أدخل الرمز 482913</p>
          </div>
        </>
      ) : (
        <div>
          <label htmlFor="email" className="label">
            البريد الإلكتروني أو الهاتف
          </label>
          <div className="relative">
            <Icon name="mail" size={17} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-outline" />
            <input
              id="email"
              name="email"
              type={variant.startsWith("parent") ? "text" : "email"}
              required
              autoComplete="username"
              defaultValue={variant.startsWith("parent") ? "salma@rafiq.ma" : "karim@rafiq.ma"}
              placeholder="name@example.com"
              className="field pr-10"
              dir="ltr"
            />
          </div>
        </div>
      )}

      {!isStudent ? (
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label htmlFor="password" className="text-[13px] font-bold text-muted">
              كلمة المرور
            </label>
            {!isSignup ? (
              <Link href="/parent/login" className="text-[11.5px] font-bold text-brand">
                نسيت كلمة المرور؟
              </Link>
            ) : (
              <span className="text-[11px] text-outline">8 أحرف على الأقل</span>
            )}
          </div>
          <div className="relative">
            <Icon name="lock" size={17} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-outline" />
            <input
              id="password"
              name="password"
              type={show ? "text" : "password"}
              required
              minLength={4}
              autoComplete={isSignup ? "new-password" : "current-password"}
              defaultValue={isSignup ? "" : "rafiq2026"}
              placeholder="••••••••"
              className="field pl-11 pr-10"
              dir="ltr"
            />
            <button
              type="button"
              onClick={() => setShow((s) => !s)}
              aria-label={show ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
              className="absolute left-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-outline hover:bg-surface-mid"
            >
              <Icon name={show ? "eye-off" : "eye"} size={17} />
            </button>
          </div>
        </div>
      ) : null}

      {variant === "teacher-signup" ? (
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="school" className="label">
              المؤسسة
            </label>
            <input id="school" required placeholder="مدرسة الأمل" className="field" />
          </div>
          <div>
            <label htmlFor="subject" className="label">
              المادة
            </label>
            <select id="subject" className="field appearance-none">
              <option>الرياضيات</option>
              <option>اللغة العربية</option>
              <option>العلوم</option>
              <option>الفرنسية</option>
            </select>
          </div>
        </div>
      ) : null}

      {variant === "parent-login" ? (
        <label className="flex items-center gap-2 text-[12.5px] font-medium text-muted">
          <input
            type="checkbox"
            checked={remember}
            onChange={(e) => setRemember(e.target.checked)}
            className="h-4 w-4 rounded border-line text-brand accent-[#004352]"
          />
          تذكّرني على هذا الجهاز
        </label>
      ) : null}

      {isSignup ? (
        <label className="flex items-start gap-2 text-[11.5px] leading-5 text-muted">
          <input type="checkbox" required className="mt-0.5 h-4 w-4 rounded border-line accent-[#004352]" />
          <span>
            أوافق على <span className="font-bold text-brand">شروط الاستخدام</span> و
            <span className="font-bold text-brand">سياسة خصوصية الأطفال</span>.
          </span>
        </label>
      ) : null}

      {error ? (
        <p role="alert" className="flex items-center gap-2 rounded-md bg-danger-soft px-3 py-2 text-[12px] font-bold text-danger-ink">
          <Icon name="warning" size={15} />
          {error}
        </p>
      ) : null}

      <button type="submit" disabled={loading} className="btn-primary w-full">
        {loading ? (
          <span className="flex items-center gap-2">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/35 border-t-white" />
            جارٍ الدخول…
          </span>
        ) : (
          <>
            {isStudent ? "الانضمام إلى القسم" : isSignup ? "إنشاء الحساب" : "تسجيل الدخول"}
            <Icon name="arrow-left" size={17} />
          </>
        )}
      </button>

      {!isSignup && !isStudent ? (
        <div className="flex items-center gap-3 py-1">
          <span className="h-px flex-1 bg-surface-high" />
          <span className="text-[11px] font-bold text-outline">أو</span>
          <span className="h-px flex-1 bg-surface-high" />
        </div>
      ) : null}

      {variant === "parent-login" ? (
        <p className="rounded-lg bg-amber-soft/70 px-3 py-2.5 text-center text-[11.5px] leading-5 text-amber-ink">
          هذا عرض تجريبي: البيانات مُعبّأة مسبقاً، اضغط «تسجيل الدخول» للمتابعة.
        </p>
      ) : null}
    </form>
  );
}
