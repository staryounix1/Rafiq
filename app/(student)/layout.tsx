import { BottomNav } from "@/components/bottom-nav";
import { PlatformAccountGate } from "@/components/platform/account-gate";

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="app-shell flex min-h-dvh flex-col">
      <PlatformAccountGate role="student">{children}</PlatformAccountGate>
      <BottomNav role="student" />
    </div>
  );
}
