// Evaluation set for the curriculum agent edge function: drives the real
// handler with stubbed Supabase and OpenAI endpoints. Run with:
//   node --test supabase/functions/curriculum-agent/index.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";

let handler = null;
const env = {
  SUPABASE_URL: "https://db.local",
  SUPABASE_ANON_KEY: "anon-key",
  OPENAI_API_KEY: undefined,
  GEMINI_API_KEY: undefined,
  ANTHROPIC_API_KEY: undefined,
  GROQ_API_KEY: undefined,
  OPENROUTER_API_KEY: undefined,
  DEEPSEEK_API_KEY: undefined,
};

globalThis.Deno = {
  env: { get: (key) => env[key], set: () => {} },
  serve: (served) => {
    handler = served;
  },
};

// --- Stubbed network -------------------------------------------------------
let isAdmin = true;
let rpcStatus = 200;
const requests = [];
const openaiQueue = [];
const providerQueue = [];
const modelsQueue = [];

const cycles = [{ id: "c1", name: "ابتدائي" }];
const levels = [{ id: "l1", name: "السادس ابتدائي", cycle_id: "c1" }];
const subjects = [{ id: "s1", name: "التربية الإسلامية", level_id: "l1" }];
const units = [{ id: "u1", title: "سورة الفاتحة", subject_id: "s1", entry: null }];
const lessons = [
  { id: "ls1", title: "حفظ الفاتحة", unit_id: "u1", status: "ai_draft", sort: 1, duration: 30, updated_at: "2026-12-01T00:00:00Z" },
  { id: "ls2", title: "معاني الفاتحة", unit_id: "u1", status: "draft", sort: 2, duration: 25, updated_at: "2026-12-02T00:00:00Z" },
];

const json = (status, payload) =>
  new Response(JSON.stringify(payload), { status, headers: { "content-type": "application/json" } });

globalThis.fetch = async (url, init = {}) => {
  const href = String(url);
  const method = (init.method ?? "GET").toUpperCase();
  let body = null;
  if (init.body) {
    try {
      body = JSON.parse(init.body);
    } catch {
      body = init.body;
    }
  }
  requests.push({ url: href, method, body, headers: init.headers ?? {} });

  if (href.startsWith("https://db.local/rest/v1/rpc/is_super_admin")) {
    if (rpcStatus !== 200) return json(rpcStatus, { message: "bad jwt" });
    return json(200, isAdmin);
  }
  if (href.startsWith("https://db.local/rest/v1/rpc/publish_lesson")) {
    return json(200, 2);
  }
  if (href.startsWith("https://db.local/rest/v1/")) {
    const path = href.split("/rest/v1/")[1].split("?")[0];
    if (method === "GET") {
      if (path === "cycles") return json(200, cycles);
      if (path === "levels") return json(200, levels);
      if (path === "subjects") return json(200, subjects);
      if (path === "units") return json(200, units);
      if (path === "lessons") return json(200, lessons);
      return json(200, []);
    }
    if (method === "POST" && path === "units") {
      return json(201, [{ id: "u-new", ...body }]);
    }
    if (method === "POST" && path === "lessons") {
      return json(201, [{ id: "ls-new", ...body }]);
    }
    if (method === "POST" && path === "questions") {
      return json(201, body);
    }
    if (method === "PATCH" || method === "DELETE") {
      return json(200, [{ id: "ok" }]);
    }
  }
  if (href === "https://api.openai.com/v1/chat/completions") {
    const next = openaiQueue.shift();
    if (!next) return json(500, { error: { message: "no scripted OpenAI reply" } });
    return next();
  }
  if (href === "https://api.openai.com/v1/responses") {
    return json(200, { output_text: "نص مستخرج" });
  }
  if (href === "https://api.openai.com/v1/models") {
    const next = modelsQueue.shift();
    if (!next) {
      return json(200, {
        data: [
          { id: "gpt-4o-mini" },
          { id: "gpt-4o" },
          { id: "text-embedding-3-small" },
          { id: "whisper-1" },
          { id: "gpt-5-mini" },
        ],
      });
    }
    return next();
  }
  if (
    href.startsWith("https://generativelanguage.googleapis.com/") ||
    href.startsWith("https://manual.example.test/") ||
    href.startsWith("https://api.anthropic.com/") ||
    href.startsWith("https://api.groq.com/") ||
    href.startsWith("https://openrouter.ai/") ||
    href.startsWith("https://api.deepseek.com/")
  ) {
    const next = providerQueue.shift();
    if (!next) return json(500, { error: { message: "no scripted provider reply" } });
    return next();
  }
  throw new Error(`unexpected fetch: ${method} ${href}`);
};

await import("./index.ts");

async function call(body, headers = { Authorization: "Bearer admin-jwt" }) {
  const res = await handler(
    new Request("http://local/curriculum-agent", {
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

const toolCall = (name, args = {}, id = "call_1") => () =>
  json(200, {
    choices: [{ message: { role: "assistant", content: null, tool_calls: [{ id, type: "function", function: { name, arguments: JSON.stringify(args) } }] } }],
  });
const final = (content) => () => json(200, { choices: [{ message: { role: "assistant", content } }] });

const dbRequests = () => requests.filter((r) => r.url.startsWith("https://db.local/"));
const openaiRequests = () => requests.filter((r) => r.url.startsWith("https://api.openai.com/"));

function reset() {
  requests.length = 0;
  openaiQueue.length = 0;
  providerQueue.length = 0;
  modelsQueue.length = 0;
  isAdmin = true;
  rpcStatus = 200;
  env.OPENAI_API_KEY = undefined;
  env.GEMINI_API_KEY = undefined;
  env.ANTHROPIC_API_KEY = undefined;
  env.GROQ_API_KEY = undefined;
  env.OPENROUTER_API_KEY = undefined;
  env.DEEPSEEK_API_KEY = undefined;
}

const providerRequests = () =>
  requests.filter(
    (r) =>
      r.url.startsWith("https://generativelanguage.googleapis.com/") ||
      r.url.startsWith("https://manual.example.test/") ||
      r.url.startsWith("https://api.anthropic.com/") ||
      r.url.startsWith("https://api.groq.com/") ||
      r.url.startsWith("https://openrouter.ai/") ||
      r.url.startsWith("https://api.deepseek.com/"),
  );

test("missing message and missing auth are rejected", async () => {
  reset();
  assert.equal((await call({})).status, 400);
  const res = await call({ message: "مرحبا" }, {});
  assert.equal(res.status, 401);
  assert.equal(res.body.error, "unauthorized");
});

test("non-admin callers get 403", async () => {
  reset();
  isAdmin = false;
  const res = await call({ message: "اعرض الدروس", mock: true });
  assert.equal(res.status, 403);
  assert.equal(res.body.error, "admin_required");
});

test("invalid session on admin check returns 401", async () => {
  reset();
  rpcStatus = 401;
  const res = await call({ message: "اعرض الدروس", mock: true });
  assert.equal(res.status, 401);
});

test("mock answers without OpenAI or DB writes", async () => {
  reset();
  const res = await call({ message: "أنشئ وحدة جديدة", mock: true, context: { subject: "التربية الإسلامية" } });
  assert.equal(res.status, 200);
  assert.equal(res.body.mode, "mock");
  assert.match(res.body.reply, /وضع التجربة/);
  assert.deepEqual(res.body.actions, []);
  assert.equal(openaiRequests().length, 0);
  assert.equal(dbRequests().filter((r) => r.method !== "POST" || !r.url.includes("is_super_admin")).length, 0);
});

test("missing key returns 503 with Arabic guidance", async () => {
  reset();
  const res = await call({ message: "اعرض الدروس" });
  assert.equal(res.status, 503);
  assert.equal(res.body.error, "openai_key_missing");
  assert.match(res.body.message, /مفتاح OpenAI/);
});

test("key priority: body > header > env secret, and model is forwarded", async () => {
  reset();
  openaiQueue.push(final("تم"), final("تم"), final("تم"), final("تم"));
  env.OPENAI_API_KEY = "sk-env";

  await call({ message: "أ", apiKey: "sk-body", model: "gpt-4o" }, { Authorization: "Bearer admin-jwt", "x-custom-api-key": "sk-header" });
  assert.equal(openaiRequests()[0].headers.Authorization, "Bearer sk-body");
  assert.equal(openaiRequests()[0].body.model, "gpt-4o");

  requests.length = 0;
  await call({ message: "ب" }, { Authorization: "Bearer admin-jwt", "x-custom-api-key": "sk-header" });
  assert.equal(openaiRequests()[0].headers.Authorization, "Bearer sk-header");
  assert.equal(openaiRequests()[0].body.model, "gpt-4o-mini");

  requests.length = 0;
  await call({ message: "ج", model: "unknown-model" });
  assert.equal(openaiRequests()[0].headers.Authorization, "Bearer sk-env");
  assert.equal(openaiRequests()[0].body.model, "unknown-model");

  requests.length = 0;
  await call({ message: "د", model: "bad model!" });
  assert.equal(openaiRequests()[0].body.model, "gpt-4o-mini");
});

test("OpenAI quota and invalid-key errors map to Arabic guidance", async () => {
  reset();
  const quotaReply = () => json(429, { error: { message: "You exceeded your current quota", type: "insufficient_quota", code: "insufficient_quota" } });
  openaiQueue.push(quotaReply, quotaReply);
  const quota = await call({ message: "اعرض", apiKey: "sk-x" });
  assert.equal(quota.status, 429);
  assert.equal(quota.body.error, "openai_quota");
  assert.match(quota.body.message, /حصته|مفتاحاً آخر/);

  openaiQueue.push(() => json(401, { error: { message: "Incorrect API key provided", type: "invalid_request_error", code: "invalid_api_key" } }));
  const badKey = await call({ message: "اعرض", apiKey: "sk-x" });
  assert.equal(badKey.status, 401);
  assert.equal(badKey.body.error, "openai_error");
  assert.match(badKey.body.message, /غير صالح/);
});

test("list_curriculum returns the tree as an action", async () => {
  reset();
  openaiQueue.push(toolCall("list_curriculum", { subject: "التربية الإسلامية" }), final("هذه شجرة المنهج."));
  const res = await call({ message: "اعرض المنهج", apiKey: "sk-x" });
  assert.equal(res.status, 200);
  assert.equal(res.body.reply, "هذه شجرة المنهج.");
  assert.equal(res.body.actions.length, 1);
  assert.equal(res.body.actions[0].tool, "list_curriculum");
  assert.equal(res.body.actions[0].ok, true);
  assert.match(res.body.actions[0].summary, /وحدة/);
  const toolMessage = openaiRequests()[1].body.messages.at(-1);
  assert.equal(toolMessage.role, "tool");
  const payload = JSON.parse(toolMessage.content);
  assert.ok(payload.units.some((u) => u.id === "u1"));
});

test("create_unit inserts into the resolved subject", async () => {
  reset();
  openaiQueue.push(
    toolCall("create_unit", { subject: "التربية الإسلامية", level: "السادس ابتدائي", title: "وحدة العقيدة", summary: "توحيد", entry: "التوحيد" }),
    final("أنشأت الوحدة."),
  );
  const res = await call({ message: "أنشئ وحدة العقيدة", apiKey: "sk-x" });
  assert.equal(res.status, 200);
  assert.equal(res.body.actions[0].tool, "create_unit");
  assert.equal(res.body.actions[0].ok, true);
  const insert = dbRequests().find((r) => r.method === "POST" && r.url.includes("/rest/v1/units"));
  assert.equal(insert.body.subject_id, "s1");
  assert.equal(insert.body.title, "وحدة العقيدة");
  assert.equal(insert.headers.Authorization, "Bearer admin-jwt");
  assert.equal(insert.headers["Content-Profile"], "rafiq");
});

test("create_lesson inserts the lesson and its questions", async () => {
  reset();
  openaiQueue.push(
    toolCall("create_lesson", {
      title: "درس الصلاة",
      unit: "سورة الفاتحة",
      duration: 25,
      objectives: ["يتعرف على الصلاة"],
      content: [{ type: "heading", text: "الصلاة" }, "الصلاة عمود الإسلام"],
      questions: [{ prompt: "كم عدد الصلوات؟", options: ["3", "5"], answer: 1, difficulty: "easy" }],
    }),
    final("أنشأت الدرس."),
  );
  const res = await call({ message: "أنشئ درس الصلاة", apiKey: "sk-x" });
  assert.equal(res.status, 200);
  assert.equal(res.body.actions[0].ok, true);
  assert.match(res.body.actions[0].detail, /1 سؤال/);
  const lessonInsert = dbRequests().find((r) => r.method === "POST" && r.url.includes("/rest/v1/lessons"));
  assert.equal(lessonInsert.body.unit_id, "u1");
  assert.equal(lessonInsert.body.status, "ai_draft");
  assert.equal(lessonInsert.body.content.length, 2);
  assert.equal(lessonInsert.body.content[1].type, "text");
  const qInsert = dbRequests().find((r) => r.method === "POST" && r.url.includes("/rest/v1/questions"));
  assert.equal(qInsert.body[0].lesson_id, "ls-new");
  assert.equal(qInsert.body[0].answer, 1);
});

test("arrange_lessons reorders and moves lessons into the target unit", async () => {
  reset();
  openaiQueue.push(toolCall("arrange_lessons", { unit: "سورة الفاتحة", order: ["ls2", "ls1"] }), final("رتّبت."));
  const res = await call({ message: "رتّب الدروس", apiKey: "sk-x" });
  assert.equal(res.status, 200);
  assert.equal(res.body.actions[0].ok, true);
  const patches = dbRequests().filter((r) => r.method === "PATCH" && r.url.includes("/rest/v1/lessons"));
  assert.equal(patches.length, 2);
  assert.match(patches[0].url, /id=eq\.ls2/);
  assert.equal(patches[0].body.sort, 1);
  assert.equal(patches[0].body.unit_id, "u1");
  assert.equal(patches[1].body.sort, 2);
});

test("publish_lesson approves first, then calls publish_lesson RPC", async () => {
  reset();
  openaiQueue.push(toolCall("publish_lesson", { lesson_title: "حفظ الفاتحة" }), final("نُشر."));
  const res = await call({ message: "انشر درس حفظ الفاتحة", apiKey: "sk-x" });
  assert.equal(res.status, 200);
  assert.equal(res.body.actions[0].ok, true);
  assert.match(res.body.actions[0].detail, /2/);
  const ordered = dbRequests()
    .filter((r) => r.method === "PATCH" || r.url.includes("/rpc/publish_lesson"))
    .map((r) => (r.method === "PATCH" ? `patch:${r.body.status}` : "rpc"));
  assert.deepEqual(ordered, ["patch:approved", "rpc"]);
  const rpc = dbRequests().find((r) => r.url.includes("/rpc/publish_lesson"));
  assert.equal(rpc.body.p_lesson_id, "ls1");
});

test("hide_lesson and delete_lesson (explicit request) hit the right rows", async () => {
  reset();
  openaiQueue.push(
    toolCall("hide_lesson", { lesson_id: "ls1" }),
    toolCall("delete_lesson", { lesson_id: "ls2" }, "call_2"),
    final("تم."),
  );
  const res = await call({ message: "أخفِ حفظ الفاتحة واحذف معاني الفاتحة", apiKey: "sk-x" });
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.actions.map((a) => a.ok), [true, true]);
  const patch = dbRequests().find((r) => r.method === "PATCH");
  assert.equal(patch.body.status, "hidden");
  assert.match(patch.url, /id=eq\.ls1/);
  const del = dbRequests().find((r) => r.method === "DELETE");
  assert.match(del.url, /id=eq\.ls2/);
});

test("text attachment is decoded and included in the prompt without extraction call", async () => {
  reset();
  openaiQueue.push(final("فهمت الملف."));
  const text = "سورة الفاتحة سبع آيات";
  const res = await call({
    message: "لخّص الملف",
    apiKey: "sk-x",
    fileName: "source.txt",
    fileMime: "text/plain",
    fileBase64: Buffer.from(text).toString("base64"),
  });
  assert.equal(res.status, 200);
  const userMessage = openaiRequests()[0].body.messages.at(-1).content;
  assert.match(userMessage, /سورة الفاتحة سبع آيات/);
  assert.equal(openaiRequests().filter((r) => r.url.endsWith("/responses")).length, 0);
});

test("missing subject or ambiguous lesson returns an unsuccessful action", async () => {
  reset();
  openaiQueue.push(
    toolCall("create_unit", { subject: "غير موجودة", title: "وحدة" }),
    toolCall("publish_lesson", { lesson_title: "غير موجود" }, "call_2"),
    final("تعذّر."),
  );
  const res = await call({ message: "أنشئ", apiKey: "sk-x" });
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.actions.map((a) => a.ok), [false, false]);
  assert.equal(dbRequests().filter((r) => r.method === "POST" && r.url.includes("/units")).length, 0);
});

// --- Multi-provider support -------------------------------------------------
const openAiCompatText = (text) => () => json(200, { choices: [{ message: { role: "assistant", content: text } }] });
const openAiCompatTool = (name, args = {}) => () =>
  json(200, {
    choices: [{ message: { role: "assistant", content: null, tool_calls: [{ id: "call_1", type: "function", function: { name, arguments: JSON.stringify(args) } }] } }],
  });

const PROVIDER_CASES = [
  {
    id: "openai",
    label: "OpenAI",
    model: "gpt-4o-mini",
    url: "https://api.openai.com/v1/chat/completions",
    header: "Authorization",
    headerValue: (key) => `Bearer ${key}`,
    text: openAiCompatText,
    tool: openAiCompatTool,
    enqueue: (...items) => openaiQueue.push(...items),
  },
  {
    id: "gemini",
    label: "Gemini",
    model: "gemini-2.0-flash",
    url: "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent",
    header: "x-goog-api-key",
    headerValue: (key) => key,
    text: (text) => () => json(200, { candidates: [{ content: { parts: [{ text }] } }] }),
    tool: (name, args = {}) => () => json(200, { candidates: [{ content: { parts: [{ functionCall: { name, args } }] } }] }),
    enqueue: (...items) => providerQueue.push(...items),
  },
  {
    id: "anthropic",
    label: "Anthropic Claude",
    model: "claude-haiku-4-5",
    url: "https://api.anthropic.com/v1/messages",
    header: "x-api-key",
    headerValue: (key) => key,
    text: (text) => () => json(200, { content: [{ type: "text", text }] }),
    tool: (name, args = {}) => () => json(200, { content: [{ type: "tool_use", id: "toolu_1", name, input: args }] }),
    enqueue: (...items) => providerQueue.push(...items),
  },
  {
    id: "groq",
    label: "Groq",
    model: "llama-3.3-70b-versatile",
    url: "https://api.groq.com/openai/v1/chat/completions",
    header: "Authorization",
    headerValue: (key) => `Bearer ${key}`,
    text: openAiCompatText,
    tool: openAiCompatTool,
    enqueue: (...items) => providerQueue.push(...items),
  },
  {
    id: "openrouter",
    label: "OpenRouter",
    model: "openai/gpt-4o-mini",
    url: "https://openrouter.ai/api/v1/chat/completions",
    header: "Authorization",
    headerValue: (key) => `Bearer ${key}`,
    text: openAiCompatText,
    tool: openAiCompatTool,
    enqueue: (...items) => providerQueue.push(...items),
  },
  {
    id: "deepseek",
    label: "DeepSeek",
    model: "deepseek-chat",
    url: "https://api.deepseek.com/v1/chat/completions",
    header: "Authorization",
    headerValue: (key) => `Bearer ${key}`,
    text: openAiCompatText,
    tool: openAiCompatTool,
    enqueue: (...items) => providerQueue.push(...items),
  },
];

for (const c of PROVIDER_CASES) {
  const ownRequests = () =>
    requests.filter((r) =>
      (c.id === "openai" ? r.url.startsWith("https://api.openai.com/") : providerRequests().includes(r)) &&
      !r.url.startsWith("https://api.openai.com/v1/responses") &&
      !(c.id !== "openai" && r.url.startsWith("https://api.openai.com/")),
    );

  test(`${c.id}: plain text reply with default model and key header`, async () => {
    reset();
    c.enqueue(c.text("مرحباً من " + c.label));
    const res = await call({ message: "مرحبا", provider: c.id, apiKey: "key-" + c.id });
    assert.equal(res.status, 200);
    assert.equal(res.body.mode, c.id);
    assert.equal(res.body.model, c.model);
    assert.equal(res.body.reply, "مرحباً من " + c.label);
    const sent = ownRequests();
    assert.equal(sent.length, 1);
    assert.equal(sent[0].url, c.id === "gemini" ? `${c.url}?key=key-gemini` : c.url);
    assert.equal(sent[0].headers[c.header], c.headerValue("key-" + c.id));
  });

  test(`${c.id}: tool call round-trip returns an action`, async () => {
    reset();
    c.enqueue(c.tool("list_curriculum", { subject: "التربية الإسلامية" }), c.text("هذه الشجرة."));
    const res = await call({ message: "اعرض المنهج", provider: c.id, apiKey: "key-" + c.id });
    assert.equal(res.status, 200);
    assert.equal(res.body.reply, "هذه الشجرة.");
    assert.equal(res.body.actions.length, 1);
    assert.equal(res.body.actions[0].tool, "list_curriculum");
    assert.equal(res.body.actions[0].ok, true);
  });

  test(`${c.id}: 429 quota error names the provider and suggests switching`, async () => {
    reset();
    const quota = () => json(429, { error: { message: "You exceeded your current quota", type: "insufficient_quota" } });
    c.enqueue(quota, quota);
    const res = await call({ message: "اعرض", provider: c.id, apiKey: "key-" + c.id });
    assert.equal(res.status, 429);
    assert.equal(res.body.error, `${c.id}_quota`);
    assert.match(res.body.message, new RegExp(c.label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    assert.match(res.body.message, /مفتاحاً آخر|اختر مزوّداً آخر/);
  });

  test(`${c.id}: missing key returns 503 naming the provider`, async () => {
    reset();
    const res = await call({ message: "اعرض", provider: c.id });
    assert.equal(res.status, 503);
    assert.equal(res.body.error, `${c.id}_key_missing`);
    assert.match(res.body.message, new RegExp(`مفتاح ${c.label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`));
  });
}

test("unknown provider is rejected with 400", async () => {
  reset();
  const res = await call({ message: "اعرض", provider: "nope", apiKey: "k" });
  assert.equal(res.status, 400);
  assert.equal(res.body.error, "unknown_provider");
});

test("mock mode works with a non-OpenAI provider and calls no endpoint", async () => {
  reset();
  const res = await call({ message: "أنشئ وحدة", provider: "gemini", mock: true });
  assert.equal(res.status, 200);
  assert.equal(res.body.mode, "mock");
  assert.equal(res.body.model, "gemini-2.0-flash");
  assert.match(res.body.reply, /بدون مزوّد/);
  assert.equal(providerRequests().length, 0);
  assert.equal(openaiRequests().length, 0);
});

test("provider env key is used when the request sends no key", async () => {
  reset();
  env.GEMINI_API_KEY = "gemini-env-key";
  providerQueue.push(PROVIDER_CASES.find((c) => c.id === "gemini").text("تم"));
  const res = await call({ message: "مرحبا", provider: "gemini" });
  assert.equal(res.status, 200);
  assert.equal(providerRequests()[0].headers["x-goog-api-key"], "gemini-env-key");
});

test("Gemini extracts an uploaded PDF inline before answering", async () => {
  reset();
  providerQueue.push(
    () => json(200, { candidates: [{ content: { parts: [{ text: "نص مستخرج من PDF" }] } }] }),
    () => json(200, { candidates: [{ content: { parts: [{ text: "فهمت الملف." }] } }] }),
  );
  const res = await call({
    message: "لخص الملف",
    provider: "gemini",
    apiKey: "g-key",
    fileName: "src.pdf",
    fileMime: "application/pdf",
    fileBase64: Buffer.from("%PDF-1.4 fake").toString("base64"),
  });
  assert.equal(res.status, 200);
  const sent = providerRequests();
  assert.equal(sent.length, 2);
  const inlinePart = sent[0].body.contents[0].parts.find((p) => p.inline_data);
  assert.equal(inlinePart.inline_data.mime_type, "application/pdf");
  assert.match(sent[1].body.contents.at(-1).parts.at(-1).text, /نص مستخرج من PDF/);
});

test("PDF upload is rejected clearly on a provider without file support", async () => {
  reset();
  const res = await call({
    message: "لخص الملف",
    provider: "anthropic",
    apiKey: "a-key",
    fileName: "src.pdf",
    fileMime: "application/pdf",
    fileBase64: Buffer.from("%PDF-1.4 fake").toString("base64"),
  });
  assert.equal(res.status, 422);
  assert.equal(res.body.error, "source_extract_unsupported");
  assert.match(res.body.message, /Anthropic Claude/);
  assert.match(res.body.message, /OpenAI أو Gemini/);
  assert.equal(providerRequests().length, 0);
});

test("a provider that does not support tools is rejected with Arabic guidance", async () => {
  const { assertToolsSupported, PROVIDERS } = await import("../_shared/ai-providers.ts");
  const noTools = { ...PROVIDERS.groq, supportsTools: false };
  assert.throws(() => assertToolsSupported(noTools), /لا يدعم استدعاء الأدوات/);
});
test("check_key lists the provider's chat models and puts supported ones first", async () => {
  reset();
  const res = await call({ action: "check_key", provider: "openai", apiKey: "sk-test" });
  assert.equal(res.status, 200);
  assert.equal(res.body.ok, true);
  assert.deepEqual(res.body.models, ["gpt-4o-mini", "gpt-4o", "gpt-5-mini"]);
  const req = openaiRequests().find((r) => r.url.endsWith("/models"));
  assert.equal(req.method, "GET");
  assert.equal(req.headers.Authorization, "Bearer sk-test");
});

test("check_key rejects a key the provider refuses with an Arabic message", async () => {
  reset();
  modelsQueue.push(() => json(401, { error: { message: "Incorrect API key provided" } }));
  const res = await call({ action: "check_key", provider: "openai", apiKey: "sk-bad" });
  assert.equal(res.status, 401);
  assert.equal(res.body.ok, false);
  assert.match(res.body.message, /OpenAI/);
});

test("check_key works without a body key when the env secret is set", async () => {
  reset();
  env.GEMINI_API_KEY = "gm-env";
  providerQueue.push(() =>
    json(200, {
      models: [
        { name: "models/gemini-2.0-flash", supportedGenerationMethods: ["generateContent"] },
        { name: "models/text-embedding-004", supportedGenerationMethods: ["embedContent"] },
      ],
    }),
  );
  const res = await call({ action: "check_key", provider: "gemini" });
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.models, ["gemini-2.0-flash"]);
  const req = providerRequests()[0];
  assert.match(req.url, /\/models\?pageSize=200$/);
  assert.equal(req.headers["x-goog-api-key"], "gm-env");
});

test("check_key with no key anywhere answers 503 key_missing", async () => {
  reset();
  const res = await call({ action: "check_key", provider: "openai" });
  assert.equal(res.status, 503);
  assert.equal(res.body.error, "openai_key_missing");
});

test("check_key on openrouter validates the key via /key before listing", async () => {
  reset();
  providerQueue.push(() => json(200, { data: { label: "my key" } }));
  providerQueue.push(() => json(200, { data: [{ id: "openai/gpt-4o-mini" }, { id: "anthropic/claude-3.5-sonnet" }] }));
  const res = await call({ action: "check_key", provider: "openrouter", apiKey: "or-test" });
  assert.equal(res.status, 200);
  assert.equal(providerRequests()[0].url, "https://openrouter.ai/api/v1/key");
  assert.equal(providerRequests()[1].url, "https://openrouter.ai/api/v1/models");
  assert.equal(res.body.models.length, 2);
});

test("Gemini chat normalizes a models/ model prefix and builds the generateContent URL with key", async () => {
  reset();
  providerQueue.push(() =>
    json(200, { candidates: [{ content: { parts: [{ text: "مرحبا" }] } }] }),
  );
  const res = await call({
    message: "مرحبا",
    provider: "gemini",
    apiKey: "key-gemini",
    model: " models/gemini-2.0-flash ",
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.model, "gemini-2.0-flash");
  const sent = providerRequests().find((r) => r.url.includes(":generateContent"));
  assert.equal(
    sent.url,
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=key-gemini",
  );
  assert.equal(sent.headers["x-goog-api-key"], "key-gemini");
});

test("manual Gemini provider check_key and chat use its base URL, format, key, and normalized model", async () => {
  reset();
  const customProvider = {
    id: "manual_gemini_proxy",
    name: "Gemini Proxy",
    baseUrl: "https://manual.example.test/v1beta/models/",
    format: "gemini",
    enabled: true,
  };
  providerQueue.push(() =>
    json(200, {
      models: [
        { name: "models/gemini-2.0-flash", supportedGenerationMethods: ["generateContent"] },
        { name: "models/text-embedding-004", supportedGenerationMethods: ["embedContent"] },
      ],
    }),
  );
  const check = await call({
    action: "check_key",
    provider: "manual_gemini_proxy",
    apiKey: "manual-key",
    customProvider,
  });
  assert.equal(check.status, 200);
  assert.deepEqual(check.body.models, ["gemini-2.0-flash"]);
  assert.equal(
    providerRequests()[0].url,
    "https://manual.example.test/v1beta/models?pageSize=200",
  );
  assert.equal(providerRequests()[0].headers["x-goog-api-key"], "manual-key");

  providerQueue.push(() =>
    json(200, { candidates: [{ content: { parts: [{ text: "رد يدوي" }] } }] }),
  );
  const chat = await call({
    message: "مرحبا",
    provider: "manual_gemini_proxy",
    apiKey: "manual-key",
    model: "models/gemini-2.0-flash",
    customProvider,
  });
  assert.equal(chat.status, 200);
  assert.equal(chat.body.mode, "manual_gemini_proxy");
  assert.equal(chat.body.model, "gemini-2.0-flash");
  const sent = providerRequests().find((r) => r.url.includes(":generateContent"));
  assert.equal(
    sent.url,
    "https://manual.example.test/v1beta/models/gemini-2.0-flash:generateContent?key=manual-key",
  );
});

test("manual OpenAI-compatible provider chat posts to its base URL /chat/completions", async () => {
  reset();
  const customProvider = {
    id: "manual_openai_proxy",
    name: "OpenAI Proxy",
    baseUrl: "https://manual.example.test/v1/",
    format: "openai",
    enabled: true,
  };
  providerQueue.push(() =>
    json(200, { choices: [{ message: { role: "assistant", content: "رد متوافق" } }] }),
  );
  const res = await call({
    message: "مرحبا",
    provider: "manual_openai_proxy",
    apiKey: "proxy-key",
    model: "my-model",
    customProvider,
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.reply, "رد متوافق");
  const sent = providerRequests().find((r) => r.url.endsWith("/chat/completions"));
  assert.equal(sent.url, "https://manual.example.test/v1/chat/completions");
  assert.equal(sent.headers.Authorization, "Bearer proxy-key");
});

test("manual provider validation rejects insecure base URLs and disabled entries", async () => {
  reset();
  const insecure = await call({
    message: "مرحبا",
    provider: "manual_bad",
    apiKey: "k",
    customProvider: {
      id: "manual_bad",
      name: "Bad",
      baseUrl: "http://manual.example.test/v1",
      format: "openai",
      enabled: true,
    },
  });
  assert.equal(insecure.status, 400);
  assert.equal(insecure.body.error, "invalid_base_url");

  const disabled = await call({
    message: "مرحبا",
    provider: "manual_off",
    apiKey: "k",
    customProvider: {
      id: "manual_off",
      name: "Off",
      baseUrl: "https://manual.example.test/v1",
      format: "gemini",
      enabled: false,
    },
  });
  assert.equal(disabled.status, 400);
  assert.equal(disabled.body.error, "provider_disabled");
  assert.equal(providerRequests().length, 0);
});

test("provider HTTP errors return status, model, and detail for the chat UI", async () => {
  reset();
  providerQueue.push(() =>
    json(404, { error: { message: "models/gemini-2.0-flash is not found for API version v1beta" } }),
  );
  const res = await call({
    message: "مرحبا",
    provider: "gemini",
    apiKey: "key-gemini",
    model: "models/gemini-2.0-flash",
  });
  assert.equal(res.status, 404);
  assert.equal(res.body.ok, false);
  assert.equal(res.body.status, 404);
  assert.equal(res.body.model, "gemini-2.0-flash");
  assert.match(res.body.detail, /HTTP 404/);
  assert.match(res.body.detail, /gemini-2\.0-flash/);
  assert.match(res.body.detail, /is not found/);
});
