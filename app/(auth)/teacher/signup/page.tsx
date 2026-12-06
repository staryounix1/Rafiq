import { AuthForm } from "@/components/auth-form";
import { AuthShell } from "@/components/auth-shell";
import Link from "next/link";

export default function TeacherSignupPage() {
  return (
    <AuthShell
      eyebrow="منصة الأستاذ"
      title="انضمّ إلى رفيق"
      sub="حساب مهني مجاني للأساتذة، يُفعّل بعد التحقق من المؤسسة التعليمية."
      back="/teacher/login"
      footer={
        <>
          لديك حساب؟{" "}
          <Link href="/teacher/login" className="font-bold text-brand hover:underline">
            تسجيل الدخول
          </Link>
        </>
      }
    >
      <AuthForm variant="teacher-signup" />
    </AuthShell>
  );
}
