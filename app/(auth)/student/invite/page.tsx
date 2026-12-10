import { AuthForm } from "@/components/auth-form";
import { AuthShell } from "@/components/auth-shell";
import Link from "next/link";

export default function StudentInvitePage() {
  return (
    <AuthShell
      eyebrow="منصة التلميذ"
      title="ابدأ رحلتك مع رفيق"
      sub="أدخل رمز الدعوة (٨ أحرف) من حساب والدك، ثم اختر اسم الدخول وكلمة المرور."
      back="/student/login"
      footer={
        <p className="text-[11px] leading-5">
          لديك حساب؟{" "}
          <Link href="/student/login" className="font-bold text-brand hover:underline">
            تسجيل الدخول
          </Link>
        </p>
      }
    >
      <AuthForm variant="student-invite" />
    </AuthShell>
  );
}
