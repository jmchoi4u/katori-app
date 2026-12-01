/* 엣지 함수 몸통(netlify/lib/edge-entry.mjs) 시험 — Node에서 돌 수 있는 것만.
 * 환경 변수 넘기기, 끄기 스위치, IP 전달, 서버 함수로 넘기기, 응답이 서버 함수와 같은지.
 * (진짜 엣지 런타임(Deno)에서 node:crypto 등이 도는지는 여기서 알 수 없다 — 배포해서 확인할 일.) */

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { EDGE_ENV_NAMES, EDGE_MAX_BODY, RUNTIME_HEADER, makeEdgeHandler, readEnv } from "../netlify/lib/edge-entry.mjs";
import { createMemoryStore } from "../netlify/lib/store-memory.mjs";
import { hashToken, makeToken } from "../netlify/lib/token.mjs";
import { newTrack } from "../netlify/lib/track.mjs";
import { T0 } from "./helpers.mjs";

const URL_ = "https://app.example.test/api/app";

function post(body, headers = {}) {
  return new Request(URL_, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

// 가짜 Netlify context: next()가 불리면 기록하고 "서버 함수가 답함"을 돌려준다.
function fakeContext(ip = "198.51.100.7") {
  const calls = [];
  return {
    calls,
    ip,
    next: async (request) => {
      calls.push({ request, body: request ? await request.text() : undefined });
      return new Response("from-function", { status: 200 });
    },
  };
}

// 진짜 handler + 메모리 저장소로 엣지를 만든다. 저장소가 몇 번 만들어졌는지도 센다.
function realEdge(env = {}, { store = createMemoryStore({ now: () => T0 }) } = {}) {
  const made = [];
  const handle = makeEdgeHandler({
    getEnv: () => env,
    createStore: (seenEnv) => { made.push(seenEnv); return store; },
    now: () => T0,
  });
  return { handle, made, store };
}

/* ── 환경 변수 ── */

test("readEnv: 서버 함수가 읽는 이름 전부 + APP_EDGE_OFF만, 없는 값은 뺀다", () => {
  const values = { SUPABASE_URL: "https://db.example.test", APP_SHOP_PHONE_GEUMI: "031-000-0000", APP_EDGE_OFF: "1", OTHER_SECRET: "x" };
  const asked = [];
  const env = readEnv((name) => { asked.push(name); return values[name]; });
  assert.deepEqual(asked, EDGE_ENV_NAMES);
  assert.deepEqual(env, { SUPABASE_URL: "https://db.example.test", APP_SHOP_PHONE_GEUMI: "031-000-0000", APP_EDGE_OFF: "1" });
});

test("서버 함수(app.mjs)·저장소 고르기가 읽는 환경 변수는 전부 EDGE_ENV_NAMES에 있다", async () => {
  const files = ["netlify/lib/handler.mjs", "netlify/lib/store-from-env.mjs"];
  for (const file of files) {
    const text = await readFile(new URL(`../${file}`, import.meta.url), "utf8");
    const used = [...text.matchAll(/env(?:\.|, ")([A-Z][A-Z0-9_]+)/g)].map((m) => m[1]);
    assert.ok(used.length > 0, file);
    for (const name of used) assert.ok(EDGE_ENV_NAMES.includes(name), `${file}: ${name}`);
  }
});

test("환경 변수의 전화번호·출처가 handler 설정으로 넘어간다", async () => {
  const env = { APP_SHOP_PHONE_MOKGAM: "031-000-0000", APP_ALLOWED_ORIGINS: "capacitor://localhost" };
  const { handle, made } = realEdge(env);
  const res = await handle(post({ op: "track_get", token: "sample" }, { origin: "capacitor://localhost" }), fakeContext());
  assert.equal(res.status, 200);
  assert.equal((await res.json()).track.shop.phone, "031-000-0000");
  assert.deepEqual(made, [env]); // 저장소 고르기에도 같은 env
});

test("환경 변수가 같으면 handler(=횟수 제한 메모리)를 한 번만 만든다, 바뀌면 새로", async () => {
  let env = { APP_SHOP_PHONE_GEUMI: "031-000-0000" };
  const made = [];
  const handle = makeEdgeHandler({ getEnv: () => env, createStore: (e) => { made.push(e); return createMemoryStore(); }, now: () => T0 });
  await handle(post({ op: "track_get", token: "sample" }), fakeContext());
  await handle(post({ op: "track_get", token: "sample" }), fakeContext());
  assert.equal(made.length, 1);
  env = { ...env, APP_ALLOWED_ORIGINS: "capacitor://localhost" };
  await handle(post({ op: "track_get", token: "sample" }), fakeContext());
  assert.equal(made.length, 2);
});

/* ── 끄기 스위치·넘기기 ── */

test("APP_EDGE_OFF=1 이면 본문을 읽지 않고 그대로 서버 함수로", async () => {
  const { handle, made } = realEdge({ APP_EDGE_OFF: "1" });
  const ctx = fakeContext();
  const req = post({ op: "track_get", token: "sample" });
  const res = await handle(req, ctx);
  assert.equal(await res.text(), "from-function");
  assert.equal(ctx.calls.length, 1);
  assert.equal(ctx.calls[0].request, undefined); // 원래 요청이 그대로 간다
  assert.equal(req.bodyUsed, false);
  assert.equal(made.length, 0);
});

test("APP_EDGE_OFF가 1이 아니면(0·빈칸) 엣지가 답한다", async () => {
  for (const value of ["0", "", "yes"]) {
    const { handle } = realEdge({ APP_EDGE_OFF: value });
    const ctx = fakeContext();
    const res = await handle(post({ op: "track_get", token: "sample" }), ctx);
    assert.equal(ctx.calls.length, 0, value);
    assert.equal(res.headers.get(RUNTIME_HEADER), "edge");
  }
});

test("POST가 아니면 손대지 않고 서버 함수로", async () => {
  const { handle } = realEdge();
  const ctx = fakeContext();
  await handle(new Request(URL_, { method: "GET" }), ctx);
  assert.equal(ctx.calls.length, 1);
  assert.equal(ctx.calls[0].request, undefined);
});

test("content-length가 8KB를 넘는다고 밝히면 읽지 않고 서버 함수로(거기서 413)", async () => {
  const { handle } = realEdge();
  const ctx = fakeContext();
  const raw = JSON.stringify({ op: "track_get", token: "sample", pad: "a".repeat(EDGE_MAX_BODY) });
  const req = post(raw, { "content-length": String(raw.length) });
  await handle(req, ctx);
  assert.equal(req.bodyUsed, false);
  assert.equal(ctx.calls[0].request, undefined);
});

test("handler가 500을 답하면 읽어 둔 같은 본문으로 서버 함수에 넘긴다", async () => {
  const broken = { ...createMemoryStore(), findByTokenHash: async () => { throw new Error("db down"); } };
  const { handle } = realEdge({}, { store: broken });
  const ctx = fakeContext();
  const raw = JSON.stringify({ op: "track_get", token: makeToken() });
  const original = console.error;
  console.error = () => {}; // handler가 남기는 오류 기록은 이 시험에서 조용히
  try {
    const res = await handle(post(raw), ctx);
    assert.equal(await res.text(), "from-function");
  } finally {
    console.error = original;
  }
  assert.equal(ctx.calls.length, 1);
  assert.equal(ctx.calls[0].body, raw);
  assert.equal(ctx.calls[0].request.method, "POST");
  assert.equal(ctx.calls[0].request.headers.get("content-type"), "application/json");
});

test("저장소 만들기가 예외를 던져도 서버 함수로 넘긴다", async () => {
  const handle = makeEdgeHandler({ getEnv: () => ({}), createStore: () => { throw new Error("boom"); } });
  const ctx = fakeContext();
  const raw = JSON.stringify({ op: "track_get", token: "sample" });
  const res = await handle(post(raw), ctx);
  assert.equal(await res.text(), "from-function");
  assert.equal(ctx.calls[0].body, raw);
});

test("4xx는 엣지가 그대로 답한다(서버 함수까지 가지 않는다)", async () => {
  const { handle } = realEdge();
  const ctx = fakeContext();
  const res = await handle(post({ op: "track_get", token: makeToken() }), ctx);
  assert.equal(res.status, 404);
  assert.deepEqual(await res.json(), { error: "not_found" });
  assert.equal(ctx.calls.length, 0);
  assert.equal(res.headers.get(RUNTIME_HEADER), "edge");
});

/* ── IP ── */

test("손님 IP(context.ip)로 분당 횟수를 센다 — IP마다 따로", async () => {
  const { handle } = realEdge();
  const ask = (ip) => handle(post({ op: "track_get", token: "sample" }), fakeContext(ip));
  for (let i = 0; i < 60; i += 1) assert.equal((await ask("198.51.100.7")).status, 200);
  assert.equal((await ask("198.51.100.7")).status, 429);
  assert.equal((await ask("198.51.100.8")).status, 200); // 다른 손님은 영향 없음
});

/* ── 서버 함수와 같은 답 ── */

test("엣지와 서버 함수(app.mjs)가 같은 요청에 같은 상태·본문·머리말로 답한다", async () => {
  delete process.env.SUPABASE_URL;
  delete process.env.SUPABASE_PUBLISHABLE_KEY;
  process.env.APP_SHOP_PHONE_MOKGAM = "031-000-0000";
  const { default: appFunction } = await import("../netlify/functions/app.mjs");
  const edge = makeEdgeHandler({ getEnv: () => readEnv((name) => process.env[name]) });

  const bodies = [
    { op: "track_get", token: "sample" },
    { op: "track_get", token: makeToken() }, // 404
    { op: "track_get", token: "short" }, // 400
    { op: "nope" }, // 400
    "{not json", // 400
  ];
  for (const body of bodies) {
    const fromFunction = await appFunction(post(body), { ip: "203.0.113.1" });
    const fromEdge = await edge(post(body), { ...fakeContext("203.0.113.2"), next: () => assert.fail("next를 부르면 안 됨") });
    const label = JSON.stringify(body);
    assert.equal(fromEdge.status, fromFunction.status, label);
    assert.equal(await fromEdge.text(), await fromFunction.text(), label);
    const headers = (res) => Object.fromEntries([...res.headers].filter(([name]) => name !== RUNTIME_HEADER));
    assert.deepEqual(headers(fromEdge), headers(fromFunction), label);
    assert.equal(fromEdge.headers.get("cache-control"), "no-store", label);
  }
});

test("진짜 진행 건도 엣지가 handler 그대로 답한다(손님에게 안 나가는 칸 없음)", async () => {
  const store = createMemoryStore({ now: () => T0 });
  const token = makeToken();
  const row = newTrack(
    { shop: "geumi", kind: "repair", car: "현대 쏘나타", plate: "12가3456", memo: "내부 메모" },
    { id: "id-edge", tokenHash: hashToken(token), staffId: "staff-1", now: T0 },
  );
  await store.insert(row);
  const { handle } = realEdge({}, { store });
  const res = await handle(post({ op: "track_get", token }), fakeContext());
  assert.equal(res.status, 200);
  const text = await res.text();
  assert.equal(JSON.parse(text).track.plateTail, "3456");
  assert.ok(!text.includes("내부 메모"));
  assert.ok(!text.includes("12가3456"));
});

/* ── 껍데기 파일 ── */

test("엣지 껍데기: /api/app POST만, 오류면 서버 함수로(bypass), Netlify.env로 읽어 넘김", async () => {
  const text = await readFile(new URL("../netlify/edge-functions/app-edge.js", import.meta.url), "utf8");
  const js = text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, ""); // 주석은 빼고 본다
  assert.match(js, /path:\s*"\/api\/app"/);
  assert.match(js, /method:\s*"POST"/);
  assert.match(js, /onError:\s*"bypass"/);
  assert.match(js, /Netlify\.env\.get/);
  assert.doesNotMatch(js, /process\.env/);
  assert.match(js, /from "\.\.\/lib\/edge-entry\.mjs"/);
});

test("오시는 길 환경 변수(APP_SHOP_MAP_*)도 엣지가 읽어 handler로 넘긴다", async () => {
  assert.ok(EDGE_ENV_NAMES.includes("APP_SHOP_MAP_GEUMI"));
  assert.ok(EDGE_ENV_NAMES.includes("APP_SHOP_MAP_MOKGAM"));
  const { handle } = realEdge({ APP_SHOP_MAP_MOKGAM: "https://map.example.test/mokgam" });
  const res = await handle(post({ op: "track_get", token: "sample" }), fakeContext());
  assert.equal((await res.json()).track.shop.mapUrl, "https://map.example.test/mokgam");
});

test("가게 주소·리뷰 주소 환경 변수(APP_SHOP_ADDR_*·APP_SHOP_REVIEW_*)도 엣지가 읽어 handler로 넘긴다", async () => {
  for (const name of ["APP_SHOP_ADDR_GEUMI", "APP_SHOP_ADDR_MOKGAM", "APP_SHOP_REVIEW_GEUMI", "APP_SHOP_REVIEW_MOKGAM"]) {
    assert.ok(EDGE_ENV_NAMES.includes(name), name);
  }
  const { handle } = realEdge({ APP_SHOP_ADDR_MOKGAM: "경기 시흥시 예시로 1", APP_SHOP_REVIEW_MOKGAM: "https://review.example.test/m" });
  const res = await handle(post({ op: "track_get", token: "sample" }), fakeContext());
  const { shop } = (await res.json()).track;
  assert.equal(shop.address, "경기 시흥시 예시로 1");
  assert.equal(shop.reviewUrl, "https://review.example.test/m");
});
