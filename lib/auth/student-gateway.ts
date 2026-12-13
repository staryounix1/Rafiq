const GATEWAY_URL = process.env.NEXT_PUBLIC_SUPABASE_URL
  ? `${process.env.NEXT_PUBLIC_SUPABASE_URL.replace(/\/+$/, "")}/functions/v1/student-invite`
  : "";

const PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

export type GatewayResult = { ok: true; email?: string } | { ok: false; error: string };

export type CodeLoginResult =
  | { ok: true; tokenHash: string; email: string; fullName: string }
  | { ok: false; error: string };

type Payload = {
  ok?: boolean;
  error?: string;
  email?: string;
  token_hash?: string;
  full_name?: string;
};

async function post(body: Record<string, unknown>): Promise<Payload | null> {
  if (!GATEWAY_URL || !PUBLISHABLE_KEY) return null;

  try {
    const response = await fetch(GATEWAY_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: PUBLISHABLE_KEY,
        Authorization: `Bearer ${PUBLISHABLE_KEY}`,
      },
      body: JSON.stringify(body),
    });

    const data = (await response.json().catch(() => null)) as Payload | null;
    if (response.ok && data?.ok) return data;
    return { ok: false, error: data?.error ?? "unknown" };
  } catch {
    return { ok: false, error: "unknown" };
  }
}

async function call(body: Record<string, unknown>): Promise<GatewayResult> {
  const data = await post(body);
  if (!data) return { ok: false, error: "not_configured" };
  if (data.ok) return { ok: true, email: data.email };
  return { ok: false, error: data.error ?? "unknown" };
}

// The student's whole credential is the standing code the parent holds: the
// gateway answers with a one-time token the app trades for a session.
export async function loginWithStudentCode(code: string): Promise<CodeLoginResult> {
  const data = await post({ action: "login", code });
  if (!data) return { ok: false, error: "not_configured" };
  if (data.ok && data.token_hash && data.email) {
    return {
      ok: true,
      tokenHash: data.token_hash,
      email: data.email,
      fullName: data.full_name ?? "",
    };
  }
  return { ok: false, error: data.error ?? "unknown" };
}

export function redeemStudentInvite(code: string, alias: string, password: string) {
  return call({ action: "redeem", code, alias, password });
}

export function resetStudentPassword(code: string, password: string) {
  return call({ action: "reset", code, password });
}
