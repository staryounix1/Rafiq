"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/icon";
import { SignOutButton } from "@/components/platform/sign-out-button";
import { lessonProgress, type Catalog } from "@/components/platform/student-catalog";

const outfits = [
  { id: "green", src: "/generated/avatar-boy.jpg", label: "سويت شيرت أخضر" },
  { id: "blue", src: "/generated/boy-blue.jpg", label: "سويت شيرت أزرق" },
  { id: "yellow", src: "/generated/boy-yellow.jpg", label: "سويت شيرت أصفر" },
];

const OUTFIT_KEY = "rafiq.junior.outfit";
const SOUNDS_KEY = "rafiq.junior.sounds";

function remainingLine(count: number) {
  if (count <= 0) return "الصندوق السحري جاهز للفتح!";
  if (count === 1) return "تبقّى درس واحد";
  if (count === 2) return "تبقّى درسان";
  if (count <= 10) return `تبقّى ${count} دروس`;
  return `تبقّى ${count} درسًا`;
}

// «البراعم» profile: preschool to third primary year, following the approved
// mockup — avatar and wardrobe on the sunset header, then the treasure chest,
// the quiet-hours and encouragement cards, and the parents' space.
export function JuniorProfile({
  catalog,
  name,
  grade,
  streak,
  points,
  parentName,
}: {
  catalog: Catalog | null;
  name: string;
  grade: string;
  streak: number;
  points: number;
  parentName: string;
}) {
  const firstName = name.split(" ")[0];
  const router = useRouter();
  const [outfit, setOutfit] = useState(outfits[0]);
  const [sounds, setSounds] = useState(true);
  const [sleep, setSleep] = useState("20:00");
  const holdTimer = useRef<number | null>(null);

  useEffect(() => {
    const savedOutfit = window.localStorage.getItem(OUTFIT_KEY);
    const found = outfits.find((item) => item.id === savedOutfit);
    if (found) setOutfit(found);
    const savedSounds = window.localStorage.getItem(SOUNDS_KEY);
    if (savedSounds) setSounds(savedSounds === "on");
  }, []);

  useEffect(
    () => () => {
      if (holdTimer.current) window.clearTimeout(holdTimer.current);
    },
    [],
  );

  const subjects = catalog?.subjects ?? [];
  const total = subjects.reduce((sum, subject) => sum + subject.lessons.length, 0);
  const done = subjects.reduce(
    (sum, subject) => sum + subject.lessons.filter((lesson) => lessonProgress(lesson) === 100).length,
    0,
  );
  const remaining = catalog ? Math.max(0, total - done) : null;

  function cycleOutfit() {
    const index = outfits.findIndex((item) => item.id === outfit.id);
    const next = outfits[(index + 1) % outfits.length];
    setOutfit(next);
    window.localStorage.setItem(OUTFIT_KEY, next.id);
  }

  function toggleSounds() {
    const next = !sounds;
    setSounds(next);
    window.localStorage.setItem(SOUNDS_KEY, next ? "on" : "off");
  }

  function startHold() {
    if (holdTimer.current) window.clearTimeout(holdTimer.current);
    holdTimer.current = window.setTimeout(() => {
      holdTimer.current = null;
      router.push("/parent");
    }, 800);
  }

  function endHold() {
    if (holdTimer.current) {
      window.clearTimeout(holdTimer.current);
      holdTimer.current = null;
    }
  }

  return (
    <div className="min-h-dvh bg-[#FFF7EE] pb-28">
      <section className="relative h-[236px] overflow-hidden rounded-b-[34px] bg-[linear-gradient(225deg,#ED6337_0%,#F2875F_55%,#F9B79B_100%)]">
        <svg
          aria-hidden
          viewBox="0 0 390 120"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[120px] w-full"
        >
          <path d="M0 12C120-4 250 40 390 72v48H0z" fill="#FFF7EE" />
        </svg>

        <div className="relative flex h-full items-start justify-between gap-3 px-5 pt-6">
          <div className="min-w-0 flex-1 text-right">
            <h1 className="font-display text-[24px] font-bold leading-tight text-[#3A2A1F]">
              <span aria-hidden className="me-1">
                ⭐
              </span>
              {name}
            </h1>
            <p className="mt-1.5 inline-flex h-[30px] max-w-full items-center gap-1.5 rounded-full bg-white px-3 text-[11.5px] font-bold text-[#3A2A1F] shadow-sm">
              <span className="truncate">{grade}</span>
              <Icon name="school" size={14} className="shrink-0 text-[#A9502A]" />
            </p>
            <div>
              <button
                type="button"
                onClick={cycleOutfit}
                aria-label={`تغيير ملابس ${firstName}`}
                className="mt-2 flex h-[38px] max-w-[214px] items-center justify-center gap-2 rounded-full bg-[#1F7A4A] px-4 text-[12.5px] font-bold text-white shadow-[0_12px_22px_-14px_rgba(46,139,87,0.95)]"
              >
                <span>تغيير ملابس {firstName}</span>
                <Icon name="sparkles" size={15} />
              </button>
            </div>
          </div>

          <div className="relative shrink-0">
            <img
              src={outfit.src}
              alt={`صورة ${firstName}`}
              className="h-[104px] w-[104px] rounded-full border-4 border-white object-cover shadow-[0_18px_32px_-20px_rgba(90,40,10,0.85)]"
            />
            <span className="absolute -right-1 bottom-0 flex h-9 w-9 items-center justify-center rounded-full bg-[#FFC53D] text-white ring-[3px] ring-white">
              <Icon name="star" size={17} className="fill-current" />
            </span>
          </div>
        </div>
      </section>

      <main className="relative z-10 -mt-10 px-5">
        <section className="rounded-[26px] bg-white py-4 shadow-[0_24px_50px_-40px_rgba(120,60,20,0.9)]">
          <div className="flex">
            <div className="flex flex-1 flex-col items-center">
              <span className="flex items-center gap-1.5">
                <Icon name="star" size={24} className="fill-current text-[#F2B01E]" />
                <bdi className="font-display text-[24px] font-bold text-[#3A2A1F]">
                  {points.toLocaleString("en-US")}
                </bdi>
              </span>
              <span className="mt-1 text-[11px] font-bold text-[#6B5641]">النجوم الذهبية ⭐</span>
            </div>
            <div className="flex flex-1 flex-col items-center border-r border-[#F0E3D2]">
              <span className="flex items-center gap-1.5">
                <Icon name="flame" size={24} className="fill-current text-[#F37B52]" />
                <bdi className="font-display text-[24px] font-bold text-[#3A2A1F]">{streak}</bdi>
              </span>
              <span className="mt-1 text-[11px] font-bold text-[#6B5641]">أيام مستمرة 🔥</span>
            </div>
          </div>
        </section>

        <Link
          href="/student/lessons"
          className="mt-3 flex flex-row-reverse items-stretch gap-2 rounded-[24px] bg-white p-2.5"
        >
          <img
            src="/generated/treasure-chest.jpg"
            alt=""
            className="h-[92px] w-[92px] shrink-0 rounded-[18px] object-cover"
          />
          <span className="flex flex-1 items-center justify-center rounded-[18px] bg-[#FFF4E4] px-2 py-2 text-center">
            {remaining === null ? (
              <span className="text-[13.5px] font-bold leading-6 text-[#3A2A1F]">جارٍ تحميل تقدّمك…</span>
            ) : remaining === 0 ? (
              <span className="text-[13.5px] font-bold leading-6 text-[#3A2A1F]">{remainingLine(remaining)}</span>
            ) : (
              <span>
                <span className="block text-[13.5px] font-bold leading-6 text-[#3A2A1F]">
                  {remainingLine(remaining)}
                </span>
                <span className="block text-[13.5px] font-bold leading-6 text-[#3A2A1F]">
                  <span aria-hidden>🔒 </span>لفتح الصندوق السحري!
                </span>
              </span>
            )}
          </span>
        </Link>

        <div className="mt-3 grid grid-cols-2 gap-3">
          <div className="rounded-[22px] border border-[#F3E2CF] bg-white px-3 py-2.5">
            <div className="flex items-center gap-1.5">
              <Icon name="moon" size={18} className="shrink-0 text-[#F2A93B]" />
              <span className="text-[11.5px] font-bold leading-4 text-[#3A2A1F]">وقت الراحة والنوم</span>
              <Icon name="chevron-left" size={14} className="ms-auto shrink-0 text-[#B9A38D]" />
            </div>
            <label className="relative mt-2 flex h-8 items-center justify-center rounded-[14px] bg-[#DFF0DF] px-2">
              <span className="text-[12px] font-bold text-[#14603A]">{sleep}</span>
              <span className="sr-only">وقت الراحة والنوم</span>
              <input
                type="time"
                value={sleep}
                suppressHydrationWarning
                onChange={(event) => {
                  if (event.target.value) setSleep(event.target.value);
                }}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
            </label>
          </div>

          <div className="rounded-[22px] border border-[#F3E2CF] bg-white px-3 py-2.5">
            <div className="flex items-start gap-1.5">
              <Icon name="headphones" size={18} className="shrink-0 text-[#1F7A4A]" />
              <span className="text-[11.5px] font-bold leading-4 text-[#3A2A1F]">أصوات وتشجيعات رفيق</span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={sounds}
              aria-label="أصوات وتشجيعات رفيق"
              onClick={toggleSounds}
              className={`mt-2 flex h-6 w-11 items-center rounded-full px-0.5 transition-colors ${
                sounds ? "justify-start bg-[#1F7A4A]" : "justify-end bg-[#E3D8CB]"
              }`}
            >
              <span className="h-5 w-5 rounded-full bg-white shadow-sm" />
            </button>
          </div>
        </div>

        <section className="relative mt-3 overflow-hidden rounded-[26px] bg-[linear-gradient(160deg,#E1F4E2_0%,#CDEBCF_60%,#BFE4C4_100%)] p-4">
          <h2 className="text-center text-[15px] font-bold text-[#1F7A4A]">فضاء الأمهات والآباء</h2>
          <div className="mt-2 flex items-start gap-3">
            <span
              className="flex h-[58px] w-[58px] shrink-0 items-center justify-center rounded-[20px] bg-white/75 text-[#D8A93B] shadow-[0_10px_20px_-14px_rgba(120,86,20,0.9)]"
              aria-hidden
            >
              <Icon name="lock" size={34} className="fill-current" />
            </span>
            <div className="min-w-0 flex-1 text-center">
              <p className="text-[11.5px] font-bold leading-5 text-[#2F6042]">
                تقارير الحفظ، تقدّم الدراسة، وإعدادات الحساب
              </p>
              <p className="mt-1 text-[10.5px] font-bold text-[#3E6B4E]">{parentName}</p>
            </div>
            <img
              src="/generated/family-smile.jpg"
              alt=""
              className="h-[80px] w-[80px] shrink-0 rounded-[18px] object-cover"
            />
          </div>
          <button
            type="button"
            onPointerDown={startHold}
            onPointerUp={endHold}
            onPointerLeave={endHold}
            onPointerCancel={endHold}
            onContextMenu={(event) => event.preventDefault()}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                router.push("/parent");
              }
            }}
            className="mt-3 flex h-11 w-full touch-none select-none items-center justify-center gap-2 rounded-full bg-[#1F7A4A] text-[13.5px] font-bold text-white shadow-[0_14px_26px_-16px_rgba(46,139,87,0.95)]"
          >
            <Icon name="lock" size={16} />
            اضغط مطولًا للدخول
          </button>
        </section>

        <Link
          href="/student/achievements"
          className="mt-3 flex min-h-[52px] items-center justify-between rounded-[20px] border border-[#F3E2CF] bg-white px-4"
        >
          <span className="flex items-center gap-2 text-[13px] font-bold text-[#3A2A1F]">
            <Icon name="award" size={18} className="text-[#D98A2B]" />
            أوسمتي وإنجازاتي
          </span>
          <Icon name="chevron-left" size={15} className="text-[#8A7460]" />
        </Link>

        <SignOutButton
          redirectTo="/student/login"
          className="mt-4 flex min-h-[50px] w-full items-center justify-center gap-2 rounded-full border border-[#F3D5CE] bg-white text-[13px] font-bold text-[#C4453B]"
        />
        <p className="mt-3 text-center text-[10px] text-[#7A6553]">رفيق · نمط البراعم</p>
      </main>
    </div>
  );
}
