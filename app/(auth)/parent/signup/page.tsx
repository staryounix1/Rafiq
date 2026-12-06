import { AuthForm } from "@/components/auth-form";
import { AuthShell } from "@/components/auth-shell";
import Link from "next/link";

export default function ParentSignupPage() {
  return (
    <AuthShell
      eyebrow="منصة الوالدين"
      title="أنشئ حساب الأسرة"
      sub="حساب واحد لكل الأبناء. ستتمكّن بعد ذلك من ربط حساب كل طفل برمز من مدرسته."
      back="/parent/login"
      footer={
        <>
          لديك حساب بالفعل؟{" "}
          <Link href="/parent/login" className="font-bold text-brand hover:underline">
            تسجيل الدخول
          </Link>
        </>
      }
    >
      <AuthForm variant="parent-signup" />
    </AuthShell>
  );
}
