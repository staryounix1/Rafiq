import { BottomNav } from "@/components/bottom-nav";

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="app-shell flex min-h-dvh flex-col">
      {children}
      <BottomNav role="student" />
    </div>
  );
}
