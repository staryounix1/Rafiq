import { BottomNav } from "@/components/bottom-nav";
import { PlatformAccountGate } from "@/components/platform/account-gate";

export default function ParentLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="app-shell parent-warm flex h-dvh flex-col overflow-hidden">
      <div className="min-h-0 flex-1 overflow-y-auto">
        <PlatformAccountGate role="parent">{children}</PlatformAccountGate>
      </div>
      <BottomNav role="parent" variant="warm" />
    </div>
  );
}
