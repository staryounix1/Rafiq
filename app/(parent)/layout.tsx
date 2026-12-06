import { BottomNav } from "@/components/bottom-nav";

export default function ParentLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="app-shell flex min-h-dvh flex-col">
      {children}
      <BottomNav role="parent" />
    </div>
  );
}
