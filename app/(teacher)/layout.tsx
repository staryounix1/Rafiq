import { BottomNav } from "@/components/bottom-nav";
import { PlatformAccountGate } from "@/components/platform/account-gate";

export default function TeacherLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="app-shell flex min-h-dvh flex-col">
      <PlatformAccountGate role="teacher">{children}</PlatformAccountGate>
      <BottomNav role="teacher" />
    </div>
  );
}
