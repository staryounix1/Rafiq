import { AuthForm } from "@/components/auth-form";
import { AuthShell } from "@/components/auth-shell";
import Link from "next/link";

export default function ParentLoginPage() {
  return (
    <AuthShell
      eyebrow="منصة الوالدين"
      title="مرحباً بعودتك"
      sub="سجّل الدخول لمتابعة تقدّم أبنائك، والاطلاع على تقارير الأسبوع وملاحظات الأساتذة."
      footer={
        <>
          ليس لديك حساب؟{" "}
          <Link href="/parent/signup" className="font-bold text-brand hover:underline">
            أنشئ حساب الأسرة
          </Link>
        </>
      }
    >
      <AuthForm variant="parent-login" />
    </AuthShell>
  );
}
