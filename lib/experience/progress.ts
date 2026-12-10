import { supabase, supabaseConfigured } from "@/lib/supabase";

const KEY = "rafiq.student.key";
const NAME = "rafiq.student.name";
const CLAIMED = "rafiq.student.claimed";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string | null | undefined): boolean {
  return Boolean(value && UUID.test(value));
}

let signedInKey: string | null = null;

/** A signed-in learner uses their account id, so progress follows the account, not the device. */
export function setProgressIdentity(key: string | null) {
  signedInKey = key;
}

export function studentKey(): string {
  if (signedInKey) return signedInKey;
  if (typeof window === "undefined") return "";
  try {
    let key = window.localStorage.getItem(KEY);
    if (!key) {
      key = typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `guest-${Date.now()}-${Math.random().toString(16).slice(2)}`;
      window.localStorage.setItem(KEY, key);
    }
    return key;
  } catch {
    return "";
  }
}

let claimedFor: string | null = null;
let claiming: Promise<void> | null = null;

/**
 * Hands the device key to the learner's account once, so progress made before
 * the account existed is not lost when the key switches to the account id.
 * The server records the claim, so a repeat is a no-op; every read and save
 * waits for this so the first screen after sign-in already sees the old rows.
 */
function ensureClaimed(): Promise<void> {
  if (!supabaseConfigured || !signedInKey) return Promise.resolve();
  if (claimedFor === signedInKey) return Promise.resolve();
  if (claiming) return claiming;

  claiming = (async () => {
    if (typeof window === "undefined") return;
    const device = window.localStorage.getItem(KEY);
    if (!device || device === signedInKey || device.length < 8) return;

    const ticket = `${device}|${signedInKey}`;
    try {
      if (window.localStorage.getItem(CLAIMED) === ticket) {
        claimedFor = signedInKey;
        return;
      }
    } catch {
      /* storage unavailable: the server still refuses a second claim */
    }

    const { error } = await supabase.rpc("claim_progress", { p_device_key: device });
    if (error) return;

    claimedFor = signedInKey;
    try {
      window.localStorage.setItem(CLAIMED, ticket);
    } catch {
      /* storage unavailable */
    }
  })().finally(() => {
    claiming = null;
  });

  return claiming;
}

export function studentName(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(NAME);
  } catch {
    return null;
  }
}

export function rememberStudent(code: string, name?: string) {
  try {
    if (code) window.localStorage.setItem(KEY, code);
    if (name) window.localStorage.setItem(NAME, name);
  } catch {
    /* storage unavailable */
  }
}

export type SavedProgress = {
  lesson_id: string;
  score: number;
  max_score: number;
  passed: boolean;
  attempts: number;
  stage: string;
  updated_at: string;
};

export async function fetchProgress(): Promise<SavedProgress[]> {
  if (!supabaseConfigured) return [];
  await ensureClaimed();
  const key = studentKey();
  if (!key) return [];
  const { data, error } = await supabase.rpc("lesson_progress_for", { p_student_key: key });
  if (error || !data) return [];
  return data as SavedProgress[];
}

export async function saveProgress(input: {
  lessonId: string;
  score: number;
  maxScore: number;
  passed: boolean;
  stage: string;
  answers: unknown;
  studentName?: string | null;
}): Promise<{ ok: boolean; error?: string }> {
  if (!supabaseConfigured || !isUuid(input.lessonId)) return { ok: false, error: "offline" };
  await ensureClaimed();
  const key = studentKey();
  if (!key) return { ok: false, error: "no_key" };

  const { error } = await supabase.rpc("save_lesson_progress", {
    p_lesson_id: input.lessonId,
    p_student_key: key,
    p_score: Math.round(input.score),
    p_max_score: Math.round(input.maxScore),
    p_passed: input.passed,
    p_stage: input.stage,
    p_answers: input.answers,
    p_student_name: input.studentName ?? studentName(),
  });
  return error ? { ok: false, error: error.message } : { ok: true };
}
