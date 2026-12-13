// Showcase for the «إنجازاتي» screen: the medals, the weekly chart and the
// student nav with fixture data, so the design can be reviewed without a
// signed-in student. The real screen is app/(student)/student/achievements and
// reads the session from PlatformAccountGate.

import AchievementsPage from "@/app/(student)/student/achievements/page";
import { BottomNav } from "@/components/bottom-nav";

export default function AchievementsPreview() {
  return (
    <div className="app-shell flex min-h-dvh flex-col">
      <p className="bg-[#FDF3D8] px-4 py-1 text-center text-[10px] font-bold text-[#7A5B48]">
        معاينة تصميم · بيانات تجريبية
      </p>
      <AchievementsPage />
      <BottomNav role="student" />
    </div>
  );
}
