"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { supabase, supabaseConfigured } from "@/lib/supabase";
import { setProgressIdentity } from "@/lib/experience/progress";
import { aliasToEmail, normalizeAlias } from "./student-email";
import {
  loginWithStudentCode,
  redeemStudentInvite,
  resetStudentPassword as resetViaGateway,
} from "./student-gateway";

import type { AuthResult, PlatformAccount, PlatformRole } from "./types";

type AuthState = "loading" | "unconfigured" | "signed-out" | "signed-in";

type AuthContextValue = {
  state: AuthState;
  account: PlatformAccount | null;
  accountLoading: boolean;
  accountError: string | null;
  reloadAccount: () => Promise<void>;
  signIn: (role: PlatformRole, handle: string, password: string) => Promise<AuthResult>;
  signUp: (
    role: "parent" | "teacher",
    name: string,
    email: string,
    password: string
  ) => Promise<AuthResult>;
  redeemInvite: (code: string, alias: string, password: string) => Promise<AuthResult>;
  signInWithStudentCode: (code: string) => Promise<AuthResult>;
  resetStudentPassword: (code: string, password: string) => Promise<AuthResult>;
  resendConfirmation: (email: string) => Promise<AuthResult>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

const MESSAGES: Record<string, string> = {
  invalid_credentials: "البريد أو كلمة المرور غير صحيحة.",
  email_not_confirmed: "لم يُؤكَّد بريدك بعد. افتح رابط التأكيد في بريدك ثم عد وسجّل الدخول.",
  user_already_exists: "هذا البريد مسجّل مسبقاً. سجّل الدخول بدلاً من إنشاء حساب جديد.",
  weak_password: "كلمة المرور ٨ أحرف على الأقل.",
  over_email_send_rate_limit: "أرسلنا رسائل كثيرة الآن. انتظر دقيقة ثم أعد المحاولة.",
  email_address_invalid: "صيغة البريد غير صحيحة.",
  signup_disabled: "إنشاء الحسابات مغلق مؤقتاً. تواصل مع الدعم.",
  invite_not_found: "رمز الدعوة غير صحيح. تحقق منه مع ولي الأمر.",
  code_not_found: "رمز الدخول غير صحيح. تحقق منه مع ولي الأمر.",
  invite_used: "رمز الدعوة مستخدم مسبقاً.",
  invite_expired: "انتهت صلاحية رمز الدعوة. اطلب رمزاً جديداً من ولي الأمر.",
  invite_locked: "أوقفنا هذا الرمز مؤقتاً بعد محاولات خاطئة. اطلب رمزاً جديداً.",
  alias_taken: "اسم الدخول مستخدم. اختر اسماً آخر.",
  alias_reserved: "اسم الدخول محجوز. اختر اسماً آخر.",
  invalid_alias: "اسم الدخول غير صالح.",
  child_already_linked: "هذا الطفل مرتبط بحساب دخول بالفعل.",
  child_suspended: "حساب الطفل موقوف. تواصل مع الدعم.",
  invite_in_progress: "رمز الدعوة قيد الاستخدام الآن. أعد المحاولة بعد دقيقة.",
  account_mismatch: "تعذّر ربط الحساب بهذا الطفل. تواصل مع الدعم.",
  account_missing: "لم يكتمل إنشاء الحساب. أعد المحاولة.",
  reset_in_progress: "رمز الاستعادة قيد الاستخدام الآن. أعد المحاولة بعد دقيقة.",
  rate_limited: "محاولات كثيرة من هذا الجهاز. انتظر عشر دقائق ثم أعد المحاولة.",
  not_configured: "خدمة الحسابات غير مهيأة. تواصل مع الدعم.",
  email_linked_legacy: "هذا البريد مرتبط بسجل سابق. تواصل مع الدعم لربطه بحسابك.",
  not_a_parent: "هذا الحساب ليس حساب ولي أمر.",
  children_limit_reached: "وصلت إلى الحد الأقصى لعدد الأبناء في حسابك.",
  not_your_child: "هذا الطفل ليس ضمن أبنائك.",
  child_has_no_login: "لم يُنشأ دخول لهذا الطفل بعد.",
  invalid_child_name: "اسم الطفل قصير جداً.",
  reset_not_found: "رمز الاستعادة غير صحيح.",
  reset_used: "رمز الاستعادة مستخدم مسبقاً.",
  reset_expired: "انتهت صلاحية رمز الاستعادة. اطلب رمزاً جديداً.",
  reset_locked: "أوقفنا رمز الاستعادة بعد محاولات كثيرة.",
  invite_account_missing: "لم تُطبَّق ترحيلات الحسابات على قاعدة البيانات بعد. تواصل مع الدعم.",
  unknown: "تعذّر إتمام العملية. تحقق من الاتصال وأعد المحاولة.",
};

function matchMessage(raw: string | undefined): { code?: string; message: string } {
  const text = (raw ?? "").toLowerCase();
  if (text.includes("invalid login credentials")) {
    return { code: "invalid_credentials", message: MESSAGES.invalid_credentials };
  }
  if (text.includes("email not confirmed")) {
    return { code: "email_not_confirmed", message: MESSAGES.email_not_confirmed };
  }
  if (text.includes("already registered") || text.includes("already been registered")) {
    return { code: "user_already_exists", message: MESSAGES.user_already_exists };
  }
  if (text.includes("password should be at least") || text.includes("weak_password")) {
    return { code: "weak_password", message: MESSAGES.weak_password };
  }
  if (text.includes("rate limit") || text.includes("too many")) {
    return { code: "over_email_send_rate_limit", message: MESSAGES.over_email_send_rate_limit };
  }
  if (text.includes("unable to validate email") || text.includes("invalid email")) {
    return { code: "email_address_invalid", message: MESSAGES.email_address_invalid };
  }
  if (text.includes("database error saving new user")) {
    return { code: "email_linked_legacy", message: MESSAGES.email_linked_legacy };
  }
  const known = Object.keys(MESSAGES).find((key) => text.includes(key));
  if (known) return { code: known, message: MESSAGES[known] };
  if (
    text.includes("could not find the function") ||
    text.includes("does not exist") ||
    text.includes("schema cache")
  ) {
    return { code: "invite_account_missing", message: MESSAGES.invite_account_missing };
  }
  return { message: MESSAGES.unknown };
}

function gatewayMessage(code: string | undefined): { code?: string; message: string } {
  if (code && MESSAGES[code]) return { code, message: MESSAGES[code] };
  return { message: MESSAGES.unknown };
}

function toAccount(row: Record<string, unknown>): PlatformAccount {
  return {
    role: row.role as PlatformRole,
    id: String(row.id),
    name: String(row.name ?? ""),
    status: (row.status as PlatformAccount["status"]) ?? "active",
    email: (row.email as string | null) ?? null,
    alias: (row.alias as string | null) ?? null,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>(supabaseConfigured ? "loading" : "unconfigured");
  const [account, setAccount] = useState<PlatformAccount | null>(null);
  const [accountLoading, setAccountLoading] = useState(false);
  const [accountError, setAccountError] = useState<string | null>(null);
  const signedIn = useRef(false);

  const reloadAccount = useCallback(async () => {
    if (!supabaseConfigured) return;
    setAccountLoading(true);
    setAccountError(null);
    const { data, error } = await supabase.rpc("my_account");
    if (error) {
      setAccount(null);
      setAccountError(matchMessage(error.message).message);
    } else {
      const rows = (Array.isArray(data) ? data : data ? [data] : []) as Record<string, unknown>[];
      setAccount(rows.length ? toAccount(rows[0]) : null);
    }
    setAccountLoading(false);
  }, []);

  useEffect(() => {
    if (!supabaseConfigured) return;

    let alive = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!alive) return;
      signedIn.current = Boolean(data.session);
      setState(data.session ? "signed-in" : "signed-out");
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      const next = Boolean(session);
      signedIn.current = next;
      setState(next ? "signed-in" : "signed-out");
    });

    return () => {
      alive = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (state === "signed-in") {
      void reloadAccount();
    } else if (state === "signed-out") {
      setAccount(null);
      setAccountError(null);
    }
  }, [state, reloadAccount]);

  useEffect(() => {
    setProgressIdentity(account?.role === "student" ? account.id : null);
  }, [account]);

  const signIn = useCallback(
    async (role: PlatformRole, handle: string, password: string): Promise<AuthResult> => {
      if (!supabaseConfigured) {
        return { ok: false, message: "قاعدة البيانات غير مهيأة في هذا الإصدار." };
      }
      const email = role === "student" ? aliasToEmail(handle) : handle.trim().toLowerCase();
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) return { ok: false, ...matchMessage(error.message) };
      return { ok: true };
    },
    []
  );

  const signUp = useCallback(
    async (
      role: "parent" | "teacher",
      name: string,
      email: string,
      password: string
    ): Promise<AuthResult> => {
      if (!supabaseConfigured) {
        return { ok: false, message: "قاعدة البيانات غير مهيأة في هذا الإصدار." };
      }
      const origin = typeof window === "undefined" ? "" : window.location.origin;
      const { data, error } = await supabase.auth.signUp({
        email: email.trim().toLowerCase(),
        password,
        options: {
          data: { rafiq_role: role, full_name: name.trim() },
          emailRedirectTo: origin ? `${origin}/${role}` : undefined,
        },
      });
      if (error) return { ok: false, ...matchMessage(error.message) };
      return { ok: true, needsConfirmation: !data.session };
    },
    []
  );

  const redeemInvite = useCallback(
    async (code: string, alias: string, password: string): Promise<AuthResult> => {
      if (!supabaseConfigured) {
        return { ok: false, message: "قاعدة البيانات غير مهيأة في هذا الإصدار." };
      }
      const cleanAlias = normalizeAlias(alias);
      const result = await redeemStudentInvite(
        code.replace(/[^A-Za-z0-9]/g, "").toUpperCase(),
        cleanAlias,
        password
      );
      if (!result.ok) return { ok: false, ...gatewayMessage(result.error) };

      const email = result.email ?? aliasToEmail(cleanAlias);
      const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
      if (signInError) {
        return {
          ok: false,
          ...matchMessage(signInError.message),
        };
      }
      return { ok: true };
    },
    []
  );

  const signInWithStudentCode = useCallback(async (code: string): Promise<AuthResult> => {
    if (!supabaseConfigured) {
      return { ok: false, message: "قاعدة البيانات غير مهيأة في هذا الإصدار." };
    }
    const clean = code.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
    const result = await loginWithStudentCode(clean);
    if (!result.ok) return { ok: false, ...gatewayMessage(result.error) };

    const { error } = await supabase.auth.verifyOtp({
      token_hash: result.tokenHash,
      type: "magiclink",
    });
    if (error) return { ok: false, ...matchMessage(error.message) };
    return { ok: true };
  }, []);

  const resetStudentPassword = useCallback(
    async (code: string, password: string): Promise<AuthResult> => {
      if (!supabaseConfigured) {
        return { ok: false, message: "قاعدة البيانات غير مهيأة في هذا الإصدار." };
      }
      const result = await resetViaGateway(code.replace(/[^A-Za-z0-9]/g, "").toUpperCase(), password);
      if (!result.ok) return { ok: false, ...gatewayMessage(result.error) };
      return { ok: true };
    },
    []
  );

  const resendConfirmation = useCallback(async (email: string): Promise<AuthResult> => {
    if (!supabaseConfigured) {
      return { ok: false, message: "قاعدة البيانات غير مهيأة في هذا الإصدار." };
    }
    const { error } = await supabase.auth.resend({ type: "signup", email: email.trim().toLowerCase() });
    if (error) return { ok: false, ...matchMessage(error.message) };
    return { ok: true };
  }, []);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setAccount(null);
    setAccountError(null);
    setProgressIdentity(null);
    setState("signed-out");
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      state,
      account,
      accountLoading,
      accountError,
      reloadAccount,
      signIn,
      signUp,
      redeemInvite,
      signInWithStudentCode,
      resetStudentPassword,
      resendConfirmation,
      signOut,
    }),
    [
      state,
      account,
      accountLoading,
      accountError,
      reloadAccount,
      signIn,
      signUp,
      redeemInvite,
      signInWithStudentCode,
      resetStudentPassword,
      resendConfirmation,
      signOut,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return context;
}
