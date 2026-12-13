"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Icon } from "./icon";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/auth/session";
import { aliasError, codeError, passwordError } from "@/lib/auth/student-email";

type Variant =
  | "parent-login"
  | "parent-signup"
  | "teacher-login"
  | "teacher-signup"
  | "student-login"
  | "student-invite";

const targets: Record<Variant, string> = {
  "parent-login": "/parent",
  "parent-signup": "/parent",
  "teacher-login": "/teacher",
  "teacher-signup": "/teacher",
  "student-login": "/student",
  "student-invite": "/student",
};

const roleOf = (variant: Variant) =>
  variant.startsWith("parent") ? "parent" : variant.startsWith("teacher") ? "teacher" : "student";

export function AuthForm({ variant }: { variant: Variant }) {
  if (variant === "student-login") return <StudentCodeForm />;
  return <EmailAuthForm variant={variant} />;
}

function StudentCodeForm() {
  const router = useRouter();
  const auth = useAuth();

  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fieldError, setFieldError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const issue = codeError(code);
    setFieldError(issue ?? "");
    if (issue) return;

    setBusy(true);
    try {
      const result = await auth.signInWithStudentCode(code);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      router.push(targets["student-login"]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div>
        <label htmlFor="code" className="label">
          رمز الدخول من ولي الأمر
        </label>
        <div className="relative">
          <Icon
            name="user-plus"
            size={17}
            className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-outline"
          />
          <input
            id="code"
            name="code"
            dir="ltr"
            autoComplete="one-time-code"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={12}
            value={code}
            onChange={(event) => setCode(event.target.value.toUpperCase())}
            placeholder="ABCD1234"
            aria-invalid={Boolean(fieldError)}
            className="field pr-10 text-center font-mono text-[17px] tracking-[0.3em]"
          />
        </div>
        {fieldError ? <p className="meta mt-1.5 text-danger-ink">{fieldError}</p> : null}
        <p className="meta mt-2 leading-5">
          الرمز كما يظهر عند ولي أمرك وحده. لا كلمة مرور ولا بريد.
        </p>
      </div>

      {error ? (
        <p
          role="alert"
          className="flex items-center gap-2 rounded-md bg-danger-soft px-3 py-2 text-[12px] font-bold text-danger-ink"
        >
          <Icon name="warning" size={15} />
          {error}
        </p>
      ) : null}

      <button type="submit" disabled={busy} className="btn-primary w-full">
        {busy ? (
          <span className="flex items-center gap-2">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/35 border-t-white" />
            لحظة…
          </span>
        ) : (
          <>
            دخول بالرمز
            <Icon name="arrow-left" size={17} />
          </>
        )}
      </button>

      <p className="meta text-center leading-5">
        لا تملك رمزاً؟ اطلبه من ولي أمرك، أو{" "}
        <Link href="/student/invite" className="font-bold text-brand">
          فعّل حسابك برمز دعوة
        </Link>
        .
      </p>
    </form>
  );
}

function EmailAuthForm({ variant }: { variant: Variant }) {
  const router = useRouter();
  const auth = useAuth();

  const isSignup = variant.endsWith("signup");
  const isStudent = variant.startsWith("student");
  const isInvite = variant === "student-invite";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [alias, setAlias] = useState("");
  const [code, setCode] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [sentTo, setSentTo] = useState("");
  const [resetOpen, setResetOpen] = useState(false);
  const [resetCode, setResetCode] = useState("");
  const [done, setDone] = useState("");

  function validate(): boolean {
    const next: Record<string, string> = {};
    if (isSignup && name.trim().length < 2) next.name = "اكتب اسمك الكامل.";
    if (!isStudent || (isStudent && !isInvite)) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim()) && !(isStudent && !isInvite)) {
        next.email = "اكتب بريداً صحيحاً.";
      }
    }
    if (isInvite) {
      const aliasIssue = aliasError(alias);
      if (aliasIssue) next.alias = aliasIssue;
      const codeIssue = codeError(code);
      if (codeIssue) next.code = codeIssue;
    } else if (isStudent) {
      const aliasIssue = aliasError(alias);
      if (aliasIssue) next.alias = aliasIssue;
    }
    if (resetOpen) {
      const resetIssue = passwordError(password);
      if (resetIssue) next.password = resetIssue;
      if (resetCode.length !== 10) next.resetCode = "رمز الاستعادة ١٠ أحرف.";
    } else {
      const passwordIssue = isSignup || isInvite ? passwordError(password) : password ? null : "اكتب كلمة المرور.";
      if (passwordIssue) next.password = passwordIssue;
    }
    setFieldErrors(next);
    return Object.keys(next).length === 0;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setDone("");
    if (!validate()) return;

    setBusy(true);
    try {
      if (resetOpen) {
        const result = await auth.resetStudentPassword(resetCode, password);
        if (!result.ok) {
          setError(result.message);
          return;
        }
        setDone("تم تحديث كلمة المرور. سجّل الدخول باسم الدخول الجديد.");
        setResetOpen(false);
        setPassword("");
        setResetCode("");
        return;
      }

      if (isInvite) {
        const result = await auth.redeemInvite(code, alias, password);
        if (!result.ok) {
          setError(result.message);
          return;
        }
        router.push(targets[variant]);
        return;
      }

      if (isStudent) {
        const result = await auth.signIn("student", alias, password);
        if (!result.ok) {
          setError(result.message);
          return;
        }
        router.push(targets[variant]);
        return;
      }

      if (isSignup) {
        const result = await auth.signUp(roleOf(variant) as "parent" | "teacher", name, email, password);
        if (!result.ok) {
          setError(result.message);
          return;
        }
        if (result.needsConfirmation) {
          setSentTo(email.trim().toLowerCase());
          return;
        }
        router.push(targets[variant]);
        return;
      }

      const result = await auth.signIn(roleOf(variant), email, password);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      router.push(targets[variant]);
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    setBusy(true);
    setError("");
    const result = await auth.resendConfirmation(sentTo);
    setBusy(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setDone("أرسلنا رابط التأكيد مرة أخرى.");
  }

  async function sendResetLink() {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      setFieldErrors({ email: "اكتب بريداً صحيحاً." });
      return;
    }
    setBusy(true);
    setError("");
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase());
    setBusy(false);
    if (resetError) {
      setError("تعذّر إرسال رابط الاستعادة الآن. أعد المحاولة.");
      return;
    }
    setDone("أرسلنا رابط استعادة كلمة المرور إلى بريدك.");
  }

  if (sentTo) {
    return (
      <div className="space-y-4">
        <div className="card text-center sm:p-6">
          <span className="icon-bubble mx-auto h-12 w-12 bg-brand-soft text-brand">
            <Icon name="mail" size={22} />
          </span>
          <h2 className="mt-3 font-display text-[17px] font-bold">تحقّق من بريدك</h2>
          <p className="mx-auto mt-2 max-w-[40ch] text-[12.5px] leading-6 text-muted">
            أرسلنا رابط تأكيد إلى <span dir="ltr" className="font-bold text-ink">{sentTo}</span>. افتح الرابط
            في نفس المتصفح، ثم ستنتقل إلى حسابك. إن لم تجده، تحقّق من مجلد الرسائل غير المرغوبة.
          </p>
        </div>
        {error ? (
          <p role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-[12px] font-bold text-danger-ink">
            {error}
          </p>
        ) : null}
        {done ? <p className="text-center text-[12px] font-bold text-success-ink">{done}</p> : null}
        <button type="button" onClick={() => void resend()} disabled={busy} className="btn-soft w-full">
          <Icon name="send" size={16} />
          {busy ? "جارٍ الإرسال…" : "أعد إرسال رابط التأكيد"}
        </button>
        <Link
          href={variant.startsWith("teacher") ? "/teacher/login" : "/parent/login"}
          className="btn-primary w-full"
        >
          ذهبت إلى بريدي، سجّل الدخول
          <Icon name="arrow-left" size={17} />
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      {isSignup ? (
        <div>
          <label htmlFor="name" className="label">
            الاسم الكامل
          </label>
          <div className="relative">
            <Icon
              name="user"
              size={17}
              className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-outline"
            />
            <input
              id="name"
              name="name"
              autoComplete="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="مثال: سلمى بنعلي"
              aria-invalid={Boolean(fieldErrors.name)}
              className="field pr-10"
            />
          </div>
          {fieldErrors.name ? <p className="meta mt-1.5 text-danger-ink">{fieldErrors.name}</p> : null}
        </div>
      ) : null}

      {!isStudent ? (
        <div>
          <label htmlFor="email" className="label">
            البريد الإلكتروني
          </label>
          <div className="relative">
            <Icon
              name="mail"
              size={17}
              className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-outline"
            />
            <input
              id="email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="username"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="name@example.com"
              aria-invalid={Boolean(fieldErrors.email)}
              className="field pr-10"
              dir="ltr"
            />
          </div>
          {fieldErrors.email ? <p className="meta mt-1.5 text-danger-ink">{fieldErrors.email}</p> : null}
        </div>
      ) : null}

      {isStudent ? (
        <div>
          <label htmlFor="alias" className="label">
            اسم الدخول
          </label>
          <div className="relative">
            <Icon
              name="user"
              size={17}
              className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-outline"
            />
            <input
              id="alias"
              name="alias"
              autoComplete="username"
              value={alias}
              onChange={(event) => setAlias(event.target.value)}
              placeholder="yassine2014"
              aria-invalid={Boolean(fieldErrors.alias)}
              className="field pr-10"
              dir="ltr"
            />
          </div>
          <p className="meta mt-1.5">حروف إنجليزية صغيرة وأرقام ونقطة، من ٣ إلى ٢٠ حرفاً.</p>
          {fieldErrors.alias ? <p className="meta mt-1.5 text-danger-ink">{fieldErrors.alias}</p> : null}
        </div>
      ) : null}

      {isInvite || resetOpen ? (
        <div>
          <label htmlFor="code" className="label">
            {resetOpen ? "رمز الاستعادة" : "رمز الدعوة"}
          </label>
          <input
            id="code"
            name="code"
            autoComplete="one-time-code"
            maxLength={12}
            value={resetOpen ? resetCode : code}
            onChange={(event) => {
              const clean = event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10);
              if (resetOpen) setResetCode(clean);
              else setCode(clean);
            }}
            placeholder={resetOpen ? "١٠ أحرف" : "٨ أحرف"}
            aria-invalid={Boolean(fieldErrors.code || fieldErrors.resetCode)}
            className="field text-center font-display text-[20px] tracking-[0.3em] placeholder:text-[13px] placeholder:tracking-normal"
            dir="ltr"
          />
          {fieldErrors.code || fieldErrors.resetCode ? (
            <p className="meta mt-1.5 text-danger-ink">{fieldErrors.code ?? fieldErrors.resetCode}</p>
          ) : null}
          {isInvite ? (
            <p className="meta mt-1.5">الرمز يسلّمه ولي الأمر من صفحة «أبنائي»، وصالح ٢٤ ساعة ولمرة واحدة.</p>
          ) : null}
        </div>
      ) : null}

      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <label htmlFor="password" className="text-[13px] font-bold text-muted">
            {resetOpen ? "كلمة المرور الجديدة" : "كلمة المرور"}
          </label>
          {!isSignup && !isInvite && !isStudent ? (
            <button
              type="button"
              onClick={() => void sendResetLink()}
              className="text-[11.5px] font-bold text-brand"
            >
              نسيت كلمة المرور؟
            </button>
          ) : isStudent ? (
            <button
              type="button"
              onClick={() => {
                setResetOpen((open) => !open);
                setError("");
                setDone("");
              }}
              className="text-[11.5px] font-bold text-brand"
            >
              {resetOpen ? "رجوع إلى الدخول" : "لديّ رمز استعادة"}
            </button>
          ) : (
            <span className="text-[11px] text-outline">8 أحرف على الأقل</span>
          )}
        </div>
        <div className="relative">
          <Icon
            name="lock"
            size={17}
            className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-outline"
          />
          <input
            id="password"
            name="password"
            type={show ? "text" : "password"}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete={isSignup || isInvite || resetOpen ? "new-password" : "current-password"}
            placeholder="••••••••"
            aria-invalid={Boolean(fieldErrors.password)}
            className="field pl-12 pr-10"
            dir="ltr"
          />
          <button
            type="button"
            onClick={() => setShow((value) => !value)}
            aria-label={show ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
            aria-pressed={show}
            className="absolute left-0.5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-outline transition hover:bg-surface-mid"
          >
            <Icon name={show ? "eye-off" : "eye"} size={18} />
          </button>
        </div>
        {fieldErrors.password ? (
          <p className="meta mt-1.5 text-danger-ink">{fieldErrors.password}</p>
        ) : null}
      </div>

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
        <p
          role="alert"
          className="flex items-center gap-2 rounded-md bg-danger-soft px-3 py-2 text-[12px] font-bold text-danger-ink"
        >
          <Icon name="warning" size={15} />
          {error}
        </p>
      ) : null}
      {done ? <p className="text-[12px] font-bold text-success-ink">{done}</p> : null}

      <button type="submit" disabled={busy} className="btn-primary w-full">
        {busy ? (
          <span className="flex items-center gap-2">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/35 border-t-white" />
            لحظة…
          </span>
        ) : (
          <>
            {resetOpen
              ? "تحديث كلمة المرور"
              : isInvite
                ? "الانضمام بحساب جديد"
                : isSignup
                  ? "إنشاء الحساب"
                  : "تسجيل الدخول"}
            <Icon name="arrow-left" size={17} />
          </>
        )}
      </button>

      {isSignup ? (
        <p className="rounded-lg bg-amber-soft/70 px-3 py-2.5 text-center text-[11.5px] leading-5 text-amber-ink">
          نرسل رابط تأكيد إلى بريدك قبل أول دخول. التلميذ لا يحتاج بريداً: يدخل برمز الدعوة.
        </p>
      ) : null}
    </form>
  );
}
