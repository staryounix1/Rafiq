// Rafiq · student account gateway (Supabase Edge Function).
//
// Deploy to the staging project only, until the web build and a matching APK exist:
//   npx supabase functions deploy student-invite --no-verify-jwt --project-ref <staging-ref>
//
// --no-verify-jwt is required: the app ships the publishable key (sb_publishable_…), which is
// not a JWT, and a student has no session before this call. The request is authorised by the
// single-use code plus the per-caller budget; no caller identity or user id is trusted.
// SUPABASE_SERVICE_ROLE_KEY is injected by the platform and never leaves this function.

import { createClient } from "npm:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

const EXTRA_ORIGINS = (Deno.env.get("RAFIQ_ALLOWED_ORIGINS") ?? "")
  .split(",")
  .map((value) => value.trim())
  .filter(Boolean);

const ALLOWED_ORIGINS = new Set([
  "http://localhost:3000",
  "http://127.0.0.1:3000",
  "http://localhost",
  "https://localhost",
  "capacitor://localhost",
  ...EXTRA_ORIGINS,
]);

const ADMIN_TIMEOUT_MS = 15_000;
const ALIAS_PATTERN = /^[a-z0-9][a-z0-9._]{2,19}$/;
const CODE_PATTERN = /^[A-Z0-9]{6,12}$/;

const STATUS: Record<string, number> = {
  bad_request: 400,
  invalid_alias: 400,
  alias_reserved: 400,
  weak_password: 400,
  method_not_allowed: 405,
  invite_not_found: 404,
  reset_not_found: 404,
  code_not_found: 404,
  invite_used: 409,
  invite_in_progress: 409,
  invite_expired: 410,
  child_already_linked: 409,
  child_suspended: 403,
  alias_taken: 409,
  account_mismatch: 409,
  reset_used: 409,
  reset_expired: 410,
  reset_in_progress: 409,
  rate_limited: 429,
  invite_locked: 429,
  reset_locked: 429,
  server_error: 500,
};

type Admin = ReturnType<typeof createClient>;
type Claim = Record<string, unknown> | null;

type Payload = {
  action?: unknown;
  code?: unknown;
  alias?: unknown;
  password?: unknown;
};

function responseHeaders(origin: string | null): HeadersInit {
  return {
    "Access-Control-Allow-Origin": origin && ALLOWED_ORIGINS.has(origin) ? origin : "null",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
    Vary: "Origin",
  };
}

function fail(code: string, headers: HeadersInit) {
  return new Response(JSON.stringify({ ok: false, error: code }), {
    status: STATUS[code] ?? 400,
    headers,
  });
}

function done(body: Record<string, unknown>, headers: HeadersInit) {
  return new Response(JSON.stringify({ ok: true, ...body }), { status: 200, headers });
}

function log(requestId: string, action: string, outcome: string, detail?: string) {
  console.log(JSON.stringify({ event: "student_invite", requestId, action, outcome, detail }));
}

async function withTimeout<T>(work: PromiseLike<T>, ms: number): Promise<T> {
  let timer: number | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("timeout")), ms);
  });
  try {
    return await Promise.race([Promise.resolve(work), timeout]);
  } finally {
    clearTimeout(timer);
  }
}

async function rpc(admin: Admin, name: string, params: Record<string, unknown>): Promise<Claim> {
  const { data, error } = await admin.schema("rafiq").rpc(name, params);
  if (error) throw new Error(`${name}: ${error.message}`);
  return (data ?? null) as Claim;
}

// A student enters with the standing code the parent holds: no password, no
// alias. The code is the secret, so the budget above is the only brute-force
// guard. The account is provisioned on first use, and the session is minted as a
// one-time magic-link token the app exchanges with verifyOtp either way.
async function loginByCode(admin: Admin, code: string, requestId: string, headers: HeadersInit) {
  const claim = await rpc(admin, "student_code_claim", { p_code: code }).catch(() => null);
  if (!claim?.ok) {
    const name = String(claim?.error ?? "server_error");
    log(requestId, "login", name);
    return fail(name, headers);
  }

  const studentId = String(claim.student_id);
  const fullName = String(claim.full_name ?? "");
  let userId = claim.auth_user_id ? String(claim.auth_user_id) : null;
  let email = claim.email ? String(claim.email) : "";
  let createdHere = false;
  let bound = Boolean(claim.auth_user_id);

  try {
    if (!userId) {
      userId = claim.existing_user_id ? String(claim.existing_user_id) : null;

      if (!userId) {
        const created = await withTimeout(
          admin.auth.admin.createUser({
            email,
            password: crypto.randomUUID() + crypto.randomUUID(),
            email_confirm: true,
            user_metadata: { rafiq_role: "student", full_name: fullName },
          }),
          ADMIN_TIMEOUT_MS,
        );
        if (created.error || !created.data?.user) {
          log(requestId, "login", "create_failed", created.error?.message ?? "no_user");
          return fail("server_error", headers);
        }
        userId = created.data.user.id;
        createdHere = true;
      }

      const committed = await rpc(admin, "student_code_commit", {
        p_student_id: studentId,
        p_auth_user_id: userId,
      });
      if (!committed?.ok) {
        if (createdHere) await admin.auth.admin.deleteUser(userId).catch(() => null);
        const name = String(committed?.error ?? "server_error");
        log(requestId, "login", name);
        return fail(name, headers);
      }
      bound = true;
    } else {
      const user = await withTimeout(admin.auth.admin.getUserById(userId), ADMIN_TIMEOUT_MS);
      email = user.data?.user?.email ?? email;
    }

    if (!email) {
      log(requestId, "login", "account_missing");
      return fail("server_error", headers);
    }

    const link = await withTimeout(
      admin.auth.admin.generateLink({ type: "magiclink", email }),
      ADMIN_TIMEOUT_MS,
    );
    const tokenHash = link.data?.properties?.hashed_token;
    if (link.error || !tokenHash) {
      log(requestId, "login", "link_failed", link.error?.message ?? "no_token");
      return fail("server_error", headers);
    }

    log(requestId, "login", "ok");
    return done({ token_hash: tokenHash, email, full_name: fullName }, headers);
  } catch (error) {
    if (createdHere && !bound && userId) await admin.auth.admin.deleteUser(userId).catch(() => null);
    log(requestId, "login", "failed", (error as Error).message);
    return fail("server_error", headers);
  }
}

Deno.serve(async (request) => {
  const requestId = crypto.randomUUID();
  const headers = responseHeaders(request.headers.get("origin"));

  if (request.method === "OPTIONS") return new Response("ok", { headers });
  if (request.method !== "POST") return fail("method_not_allowed", headers);
  if (!SUPABASE_URL || !SERVICE_KEY) {
    log(requestId, "none", "misconfigured");
    return fail("server_error", headers);
  }

  let payload: Payload;
  try {
    payload = await request.json();
  } catch {
    return fail("bad_request", headers);
  }

  const action = payload.action === "reset"
    ? "reset"
    : payload.action === "redeem"
    ? "redeem"
    : payload.action === "login"
    ? "login"
    : null;
  if (!action) return fail("bad_request", headers);

  const code = String(payload.code ?? "").trim().toUpperCase();
  const password = String(payload.password ?? "");
  const alias = String(payload.alias ?? "").trim().toLowerCase();

  if (action !== "login" && (password.length < 8 || password.length > 72)) {
    return fail("weak_password", headers);
  }
  if (!CODE_PATTERN.test(code)) {
    return fail(
      action === "reset" ? "reset_not_found" : action === "login" ? "code_not_found" : "invite_not_found",
      headers,
    );
  }
  if (action === "redeem" && !ALIAS_PATTERN.test(alias)) return fail("invalid_alias", headers);

  const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const caller = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  try {
    const allowed = await rpc(admin, "rate_limit_hit", {
      p_bucket: `${action}:${caller}`,
      p_limit: action === "reset" ? 6 : 10,
      p_window: "10 minutes",
    });
    if (allowed !== true) {
      log(requestId, action, "rate_limited");
      return fail("rate_limited", headers);
    }
  } catch (error) {
    log(requestId, action, "rate_limit_failed", (error as Error).message);
    return fail("server_error", headers);
  }

  if (action === "login") {
    return await loginByCode(admin, code, requestId, headers);
  }

  if (action === "reset") {
    const claim = await rpc(admin, "student_reset_claim", { p_code: code }).catch(() => null);
    if (!claim?.ok) {
      const name = String(claim?.error ?? "server_error");
      log(requestId, action, name);
      return fail(name, headers);
    }

    const token = String(claim.claim);
    try {
      const updated = await withTimeout(
        admin.auth.admin.updateUserById(String(claim.auth_user_id), { password }),
        ADMIN_TIMEOUT_MS,
      );
      if (updated.error) {
        await rpc(admin, "student_reset_release", { p_claim: token }).catch(() => null);
        log(requestId, action, "update_failed", updated.error.message);
        return fail("server_error", headers);
      }

      await rpc(admin, "student_reset_commit", { p_claim: token });
      log(requestId, action, "ok");
      return done({}, headers);
    } catch (error) {
      await rpc(admin, "student_reset_release", { p_claim: token }).catch(() => null);
      log(requestId, action, "failed", (error as Error).message);
      return fail("server_error", headers);
    }
  }

  const claim = await rpc(admin, "student_invite_claim", { p_code: code, p_alias: alias }).catch(() => null);
  if (!claim?.ok) {
    const name = String(claim?.error ?? "server_error");
    log(requestId, action, name);
    return fail(name, headers);
  }

  const token = String(claim.claim);
  let createdId: string | null = null;

  try {
    const created = await withTimeout(
      admin.auth.admin.createUser({
        email: String(claim.email),
        password,
        email_confirm: true,
        user_metadata: { rafiq_role: "student", alias: String(claim.alias) },
      }),
      ADMIN_TIMEOUT_MS,
    );

    if (created.error || !created.data?.user) {
      await rpc(admin, "student_invite_release", { p_claim: token }).catch(() => null);
      log(requestId, action, "create_failed", created.error?.message ?? "no_user");
      return fail("alias_taken", headers);
    }

    createdId = created.data.user.id;
    const committed = await rpc(admin, "student_invite_commit", {
      p_claim: token,
      p_auth_user_id: createdId,
    });

    if (!committed?.ok) {
      // Compensate: the account exists but the child could not take it. Never keep both.
      await admin.auth.admin.deleteUser(createdId).catch(() => null);
      await rpc(admin, "student_invite_release", { p_claim: token }).catch(() => null);
      const name = String(committed?.error ?? "server_error");
      log(requestId, action, name);
      return fail(name, headers);
    }

    log(requestId, action, "ok");
    return done({ email: String(claim.email), alias: String(claim.alias) }, headers);
  } catch (error) {
    if (createdId) await admin.auth.admin.deleteUser(createdId).catch(() => null);
    await rpc(admin, "student_invite_release", { p_claim: token }).catch(() => null);
    log(requestId, action, "failed", (error as Error).message);
    return fail("server_error", headers);
  }
});
