// Evaluation set for the curriculum generator: drives the real handler with a
// stubbed OpenAI endpoint and checks the BYOK key priority, model forwarding,
// quota mapping and the mock dry run. Run with:
//   node --test supabase/functions/curriculum-generate/index.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";

// The audited benchmark source: every quote in the mock bundle must appear here.
const BENCH = `سورة الفاتحة
بسم الله الرحمن الرحيم
الحمد لله رب العالمين
الرحمن الرحيم
مالك يوم الدين
إياك نعبد وإياك نستعين
اهدنا الصراط المستقيم
صراط الذين أنعمت عليهم غير المغضوب عليهم ولا الضالين
عدد آياتها سبع آيات.`;

const PDF_BASE64 = Buffer.from("%PDF-1.4 fake").toString("base64");

let handler = null;
const env = {
  OPENAI_API_KEY: undefined,
  GEMINI_API_KEY: undefined,
  ANTHROPIC_API_KEY: undefined,
  GROQ_API_KEY: undefined,
  OPENROUTER_API_KEY: undefined,
  DEEPSEEK_API_KEY: undefined,
};
const calls = [];
let reply = null;

globalThis.Deno = {
  env: { get: (key) => env[key], set: () => {} },
  serve: (served) => {
    handler = served;
  },
};
globalThis.fetch = async (url, init) => {
  const body = JSON.parse(init.body);
  calls.push({ url: String(url), auth: init?.headers?.Authorization, headers: init?.headers ?? {}, body });
  return typeof reply === "function" ? reply(String(url), init, body) : reply();
};

await import("./index.ts");

const json = (status, payload) =>
  new Response(JSON.stringify(payload), { status, headers: { "content-type": "application/json" } });

async function call(body, headers = {}) {
  const res = await handler(
    new Request("http://local/curriculum-generate", {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: JSON.stringify(body),
    }),
  );
  const text = await res.text();
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = { raw: text };
  }
  return { status: res.status, body: parsed };
}

const last = () => calls[calls.length - 1];
const ok = () => json(200, { choices: [{ message: { content: "{}" } }] });
const pdf = () => ({
  fileName: "src.pdf",
  fileMime: "application/pdf",
  fileBase64: PDF_BASE64,
});

test("mock + sourceText returns a 100/100 benchmark bundle", async () => {
  const res = await call({ mock: true, lessonId: "e1", sourceText: BENCH });
  assert.equal(res.status, 200);
  assert.equal(res.body.mode, "mock");
  assert.equal(res.body.model, "gpt-4o-mini");
  assert.equal(res.body.audit.score, 100);
  assert.deepEqual(
    res.body.audit.checks.map((c) => `${c.id}:${c.pass}`),
    ["R1:true", "R2:true", "R3:true", "R4:true", "R5:true"],
  );
});

test("mock + file only needs no key", async () => {
  const res = await call({ mock: true, lessonId: "e2", ...pdf() });
  assert.equal(res.status, 200);
  assert.equal(res.body.mode, "mock");
  assert.equal(calls.length, 0, "mock must not call OpenAI");
});

test("no key anywhere returns 503 with the Arabic message", async () => {
  const res = await call({ lessonId: "e3", sourceText: BENCH });
  assert.equal(res.status, 503);
  assert.equal(res.body.error, "openai_key_missing");
  assert.match(res.body.message, /مفتاح OpenAI غير مهيأ/);
});

test("nothing to work from returns 400", async () => {
  const res = await call({ lessonId: "e4" });
  assert.equal(res.status, 400);
  assert.equal(res.body.error, "source_text_required");
});

test("key priority: body > header > env secret", async () => {
  reply = ok;
  env.OPENAI_API_KEY = "sk-env-secret";

  await call({ lessonId: "k1", sourceText: BENCH, apiKey: "sk-body" }, { "x-custom-api-key": "sk-header" });
  assert.equal(last().auth, "Bearer sk-body");

  await call({ lessonId: "k2", sourceText: BENCH }, { "x-custom-api-key": "sk-header" });
  assert.equal(last().auth, "Bearer sk-header");

  await call({ lessonId: "k3", sourceText: BENCH });
  assert.equal(last().auth, "Bearer sk-env-secret");

  env.OPENAI_API_KEY = undefined;
  await call({ lessonId: "k4", sourceText: BENCH, apiKey: "sk-body-only" });
  assert.equal(last().auth, "Bearer sk-body-only");
});

test("model: any valid model id from the available list is forwarded, missing or malformed falls back to gpt-4o-mini", async () => {
  reply = ok;
  await call({ lessonId: "m1", sourceText: BENCH, apiKey: "sk-x", model: "gpt-4o" });
  assert.equal(last().body.model, "gpt-4o");

  await call({ lessonId: "m2", sourceText: BENCH, apiKey: "sk-x" });
  assert.equal(last().body.model, "gpt-4o-mini");

  await call({ lessonId: "m3", sourceText: BENCH, apiKey: "sk-x", model: "gpt-3.5-turbo" });
  assert.equal(last().body.model, "gpt-3.5-turbo");

  await call({ lessonId: "m4", sourceText: BENCH, apiKey: "sk-x", model: "bad model!" });
  assert.equal(last().body.model, "gpt-4o-mini");
});

test("mock wins over a configured key, so the dry run survives an exhausted key", async () => {
  const before = calls.length;
  const res = await call({ mock: true, lessonId: "m4", sourceText: BENCH, apiKey: "sk-exhausted" });
  assert.equal(res.status, 200);
  assert.equal(res.body.mode, "mock");
  assert.equal(calls.length, before, "mock must not call OpenAI");
});

test("429 is reported as a quota error with the Arabic instruction", async () => {
  reply = () => json(429, { error: { message: "You have no credits remaining." } });
  const res = await call({ lessonId: "q1", sourceText: BENCH, apiKey: "sk-quota" });
  assert.equal(res.body.error, "openai_quota_exhausted");
  assert.match(res.body.message, /انتهت صلاحية أو رصيد هذا المفتاح \(429 Quota Exhausted\)/);
  assert.match(res.body.detail, /no credits/);
});

test("401 is reported as an invalid key with the Arabic instruction", async () => {
  reply = () => json(401, { error: { message: "Incorrect API key provided." } });
  const res = await call({ lessonId: "q2", sourceText: BENCH, apiKey: "sk-bad" });
  assert.equal(res.body.error, "openai_error");
  assert.match(res.body.message, /المفتاح المدخل غير صالح/);
});

test("an unmapped provider status falls through to the raw detail", async () => {
  reply = () => json(503, { error: { message: "The model is overloaded." } });
  const res = await call({ lessonId: "q3", sourceText: BENCH, apiKey: "sk-busy" });
  assert.equal(res.body.error, "openai_error");
  assert.equal(res.body.message, "فشل نداء OpenAI.");
  assert.match(res.body.detail, /overloaded/);
});

test("PDF extraction uses the supplied key and model, then feeds generation", async () => {
  reply = () => json(200, { output_text: "نص مستخرج" });
  const before = calls.length;
  await call({ lessonId: "p1", ...pdf(), apiKey: "sk-pdf", model: "gpt-4o" });
  assert.equal(calls.length - before, 2, "extraction then generation");
  const extractCall = calls[before];
  assert.match(extractCall.url, /\/v1\/responses$/);
  assert.equal(extractCall.auth, "Bearer sk-pdf");
  assert.equal(extractCall.body.model, "gpt-4o");
  assert.ok(
    last().body.messages.some((m) => String(m.content).includes("نص مستخرج")),
    "extracted text reaches the generation prompt",
  );
});

// --- Multi-provider support -------------------------------------------------
test("unknown provider is rejected with 400", async () => {
  const res = await call({ lessonId: "u1", sourceText: BENCH, provider: "nope", apiKey: "k" });
  assert.equal(res.status, 400);
  assert.equal(res.body.error, "unknown_provider");
});

test("Gemini generation uses its native URL, header and JSON mode", async () => {
  reply = () => json(200, { candidates: [{ content: { parts: [{ text: '{"wrapped":true}' }] } }] });
  const res = await call({ lessonId: "g1", sourceText: BENCH, provider: "gemini", apiKey: "AIza-test" });
  assert.equal(res.status, 200);
  assert.equal(res.body.mode, "gemini");
  assert.equal(res.body.model, "gemini-2.0-flash");
  assert.equal(last().url, "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=AIza-test");
  assert.equal(last().headers["x-goog-api-key"], "AIza-test");
  assert.equal(last().body.generationConfig.responseMimeType, "application/json");
});

test("Anthropic generation uses its native messages API and JSON instruction", async () => {
  reply = () => json(200, { content: [{ type: "text", text: "{}" }] });
  const res = await call({ lessonId: "a1", sourceText: BENCH, provider: "anthropic", apiKey: "sk-ant-test", model: "claude-sonnet-4-5" });
  assert.equal(res.status, 200);
  assert.equal(res.body.mode, "anthropic");
  assert.equal(res.body.model, "claude-sonnet-4-5");
  assert.equal(last().url, "https://api.anthropic.com/v1/messages");
  assert.equal(last().headers["x-api-key"], "sk-ant-test");
  assert.equal(last().headers["anthropic-version"], "2023-06-01");
  assert.match(last().body.system, /JSON/);
});

for (const [id, base, model] of [
  ["groq", "https://api.groq.com/openai/v1/chat/completions", "llama-3.3-70b-versatile"],
  ["openrouter", "https://openrouter.ai/api/v1/chat/completions", "openai/gpt-4o-mini"],
  ["deepseek", "https://api.deepseek.com/v1/chat/completions", "deepseek-chat"],
]) {
  test(`${id}: OpenAI-compatible generation uses json_object and the provider key`, async () => {
    reply = ok;
    const res = await call({ lessonId: `${id}-1`, sourceText: BENCH, provider: id, apiKey: `key-${id}` });
    assert.equal(res.status, 200);
    assert.equal(res.body.mode, id);
    assert.equal(res.body.model, model);
    assert.equal(last().url, base);
    assert.equal(last().auth, `Bearer key-${id}`);
    assert.equal(last().body.model, model);
    assert.equal(last().body.response_format.type, "json_object");
  });
}

test("provider env key and precedence work for non-OpenAI providers", async () => {
  reply = ok;
  env.GEMINI_API_KEY = "gemini-env";
  await call({ lessonId: "env1", sourceText: BENCH, provider: "gemini" });
  assert.equal(last().headers["x-goog-api-key"], "gemini-env");
  await call({ lessonId: "env2", sourceText: BENCH, provider: "gemini", apiKey: "gemini-body" }, { "x-custom-api-key": "gemini-header" });
  assert.equal(last().headers["x-goog-api-key"], "gemini-body");
  env.GEMINI_API_KEY = undefined;
});

test("missing key for a non-OpenAI provider returns its own error code and label", async () => {
  const res = await call({ lessonId: "gm1", sourceText: BENCH, provider: "gemini" });
  assert.equal(res.status, 503);
  assert.equal(res.body.error, "gemini_key_missing");
  assert.match(res.body.message, /مفتاح Gemini غير مهيأ/);
});

test("quota error for a non-OpenAI provider names the provider", async () => {
  reply = () => json(429, { error: { message: "Quota exceeded", status: "RESOURCE_EXHAUSTED" } });
  const res = await call({ lessonId: "gq1", sourceText: BENCH, provider: "gemini", apiKey: "AIza-q" });
  assert.equal(res.status, 429);
  assert.equal(res.body.error, "gemini_quota_exhausted");
  assert.match(res.body.message, /Gemini/);
  assert.match(res.body.message, /مفتاحاً آخر|اختر مزوّداً آخر/);
});

test("PDF upload on a provider without file support is rejected before any call", async () => {
  const before = calls.length;
  const res = await call({ lessonId: "nf1", provider: "groq", apiKey: "gsk-x", ...pdf() });
  assert.equal(res.status, 422);
  assert.equal(res.body.error, "source_extract_unsupported");
  assert.match(res.body.message, /Groq/);
  assert.equal(calls.length, before);
});

test("Gemini extracts an uploaded PDF inline then generates", async () => {
  let n = 0;
  reply = () => {
    n++;
    return n === 1
      ? json(200, { candidates: [{ content: { parts: [{ text: "نص مستخرج من PDF" }] } }] })
      : json(200, { candidates: [{ content: { parts: [{ text: "{}" }] } }] });
  };
  const before = calls.length;
  const res = await call({ lessonId: "gp1", provider: "gemini", apiKey: "AIza-p", ...pdf() });
  assert.equal(res.status, 200);
  assert.equal(calls.length - before, 2);
  const extractCall = calls[before];
  const inline = extractCall.body.contents[0].parts.find((p) => p.inline_data);
  assert.ok(inline, "PDF sent inline to Gemini");
  assert.equal(inline.inline_data.mime_type, "application/pdf");
  assert.match(String(last().body.contents.at(-1).parts.at(-1).text), /نص مستخرج من PDF/);
});
