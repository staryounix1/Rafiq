import { AuthForm } from "@/components/auth-form";
import { AuthShell } from "@/components/auth-shell";
import Link from "next/link";

export default function TeacherLoginPage() {
  return (
    <AuthShell
      eyebrow="منصة الأستاذ"
      title="إلى فصلك الدراسي"
      sub="دخول الأساتذة لمتابعة الأقسام، تسجيل الحضور، وتقييم التلاميذ اليومي."
      footer={
        <>
          أستاذ جديد؟{" "}
          <Link href="/teacher/signup" className="font-bold text-brand hover:underline">
            طلب حساب مهني
          </Link>
        </>
      }
    >
      <AuthForm variant="teacher-login" />
    </AuthShell>
  );
}
