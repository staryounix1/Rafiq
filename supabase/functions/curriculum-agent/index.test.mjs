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
  isAdmin = true;
  rpcStatus = 200;
  env.OPENAI_API_KEY = undefined;
}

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
  assert.equal(openaiRequests()[0].body.model, "gpt-4o-mini");
});

test("OpenAI quota and invalid-key errors map to Arabic guidance", async () => {
  reset();
  openaiQueue.push(() => json(429, { error: { message: "You exceeded your current quota", type: "insufficient_quota", code: "insufficient_quota" } }));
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
