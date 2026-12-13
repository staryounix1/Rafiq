import { AuthForm } from "@/components/auth-form";
import { AuthShell } from "@/components/auth-shell";
import Link from "next/link";

export default function StudentLoginPage() {
  return (
    <AuthShell
      eyebrow="منصة التلميذ"
      title="مرحباً بعودتك"
      sub="اكتب رمز الدخول الذي يعطيك إياه ولي أمرك. لا كلمة مرور ولا بريد."
      footer={
        <>
          أول مرة؟{" "}
          <Link href="/student/invite" className="font-bold text-brand hover:underline">
            انضمّ برمز الدعوة
          </Link>
        </>
      }
    >
      <AuthForm variant="student-login" />
    </AuthShell>
  );
}
