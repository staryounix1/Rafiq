import { AuthForm } from "@/components/auth-form";
import { AuthShell } from "@/components/auth-shell";

export default function StudentInvitePage() {
  return (
    <AuthShell
      eyebrow="منصة التلميذ"
      title="ابدأ رحلتك مع رفيق"
      sub="أدخل رمز الدعوة الذي أعطاك إياه والدك أو أستاذك، ثم اختر شخصيتك المفضّلة."
      back="/"
      footer={<p className="text-[11px] leading-5">رفيق يحترم خصوصيتك: لا نطلب اسمك الحقيقي ولا نشارك تقدّمك مع أي طرف خارج مدرستك.</p>}
    >
      <AuthForm variant="student-invite" />
    </AuthShell>
  );
}
