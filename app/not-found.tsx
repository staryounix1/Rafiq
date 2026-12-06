import Link from "next/link";
import { Icon } from "@/components/icon";
import { Logo } from "@/components/logo";

export default function NotFound() {
  return (
    <div className="app-shell flex min-h-dvh flex-col items-center justify-center px-6 text-center">
      <Logo />
      <span className="mt-6 flex h-16 w-16 items-center justify-center rounded-full bg-brand-soft text-brand">
        <Icon name="search" size={28} />
      </span>
      <h1 className="mt-4 font-display text-[22px] font-semibold">الصفحة غير موجودة</h1>
      <p className="mt-2 text-[12.5px] leading-6 text-muted">
        قد يكون الرابط قديماً أو أن الدرس لم يُنشر بعد.
      </p>
      <Link href="/" className="btn-primary mt-5">
        العودة إلى البداية
      </Link>
    </div>
  );
}
