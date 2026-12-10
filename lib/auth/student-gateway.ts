const GATEWAY_URL = process.env.NEXT_PUBLIC_SUPABASE_URL
  ? `${process.env.NEXT_PUBLIC_SUPABASE_URL.replace(/\/+$/, "")}/functions/v1/student-invite`
  : "";

const PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

export type GatewayResult = { ok: true; email?: string } | { ok: false; error: string };

async function call(body: Record<string, unknown>): Promise<GatewayResult> {
  if (!GATEWAY_URL || !PUBLISHABLE_KEY) return { ok: false, error: "not_configured" };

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

    const data = (await response.json().catch(() => null)) as
      | { ok?: boolean; error?: string; email?: string }
      | null;

    if (response.ok && data?.ok) return { ok: true, email: data.email };
    return { ok: false, error: data?.error ?? "unknown" };
  } catch {
    return { ok: false, error: "unknown" };
  }
}

export function redeemStudentInvite(code: string, alias: string, password: string) {
  return call({ action: "redeem", code, alias, password });
}

export function resetStudentPassword(code: string, password: string) {
  return call({ action: "reset", code, password });
}
