/* Supabase 저장소 테스트 — 진짜 Supabase에는 절대 요청하지 않는다. 가짜 fetch만 쓴다.
 * 확인하는 것
 * 1) 요청 모양: 주소·머리말·본문
 * 2) 응답 처리: 한 줄 / 빈 배열 / 오류 / 시간 초과, 그리고 열쇠·주소가 오류 글에 안 섞이는지
 * 3) storeFromEnv의 세 경우
 * 4) handler + Supabase 저장소: DB가 돌려주는 "칸이 덜 있는 줄"과 "+00:00 시각"으로도 잘 도는지 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { createHandler } from "../netlify/lib/handler.mjs";
import { createSupabaseStore } from "../netlify/lib/store-supabase.mjs";
import { storeFromEnv } from "../netlify/lib/store-from-env.mjs";
import { hashToken, makeToken } from "../netlify/lib/token.mjs";
import { newTrack, publicView } from "../netlify/lib/track.mjs";
import { API_URL, DAY, HOUR, T0, TEST_PHONES } from "./helpers.mjs";

// 가짜 값. 진짜 주소·열쇠가 아니다.
const FAKE_URL = "https://fake-project.example.test/";
const FAKE_KEY = "sb_publishable_FAKEKEY_for_tests_only_1234567890";
const RPC_URL = "https://fake-project.example.test/rest/v1/rpc/app_track_by_hash";

/* ───────── 가짜 fetch ───────── */

/* answer(요청) → Response. 받은 요청은 calls에 쌓아서 테스트가 들여다본다. */
function fakeFetch(answer) {
  const calls = [];
  async function fetchImpl(url, init) {
    calls.push({ url, init, body: JSON.parse(init.body) });
    return answer({ url, init, body: JSON.parse(init.body) });
  }
  return { fetchImpl, calls };
}

const jsonResponse = (status, data) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });

/* 시간 초과 흉내: 응답을 안 주고 있다가, 저장소가 건 signal이 끊으면 그 오류로 실패한다(진짜 fetch처럼).
 * keepAlive 타이머가 있는 이유: AbortSignal.timeout의 타이머는 "프로그램을 붙잡지 않는" 타이머라,
 * 다른 할 일이 없으면 Node가 기다리지 않고 테스트를 끝내 버린다. 진짜 서버에서는 요청을 받는 동안 살아 있으니 문제없다. */
function neverAnswers({ init }) {
  return new Promise((resolve, reject) => {
    const keepAlive = setTimeout(() => reject(new Error("가짜 fetch: signal이 끊지 않았다")), 2000);
    init.signal.addEventListener("abort", () => {
      clearTimeout(keepAlive);
      reject(init.signal.reason);
    });
  });
}

function makeStore(answer, options = {}) {
  const fake = fakeFetch(answer);
  const store = createSupabaseStore({ url: FAKE_URL, key: FAKE_KEY, fetchImpl: fake.fetchImpl, ...options });
  return { store, calls: fake.calls };
}

/* ───────── DB가 돌려주는 줄 흉내 ───────── */

// Postgres는 timestamptz를 "2026-11-28T02:30:00+00:00" 꼴로 준다(소수 초가 붙기도 함)
function pgTime(iso, micro = "") {
  if (iso === null) return null;
  return iso.replace(/\.\d{3}Z$/, `${micro}+00:00`);
}

/* newTrack이 만든 줄 → app_track_by_hash가 돌려주는 줄.
 * 함수가 돌려주는 칸만 옮긴다: id·token_hash·memo·staff_id·rev·hidden_at은 없다. */
function dbRow(row, { micro = "" } = {}) {
  return {
    shop: row.shop,
    kind: row.kind,
    car: row.car,
    plate: row.plate,
    steps: row.steps,
    stage: row.stage,
    events: row.events,
    eta: pgTime(row.eta, micro),
    delay_note: row.delay_note,
    delay_at: pgTime(row.delay_at, micro),
    note: row.note,
    created_at: pgTime(row.created_at, micro),
    updated_at: pgTime(row.updated_at, micro),
    closed_at: pgTime(row.closed_at, micro),
    // 플레이북 2-3: closed_at 뒤에 예약·취소 시각과 손님 사본 3칸(19칸)
    scheduled_at: pgTime(row.scheduled_at, micro),
    canceled_at: pgTime(row.canceled_at, micro),
    cust_guide: row.cust_guide,
    cust_door: row.cust_door,
    cust_pay: row.cust_pay,
  };
}

function sampleTrack(input = {}, now = T0) {
  const token = makeToken();
  const row = newTrack(
    { shop: "geumi", kind: "repair", car: "현대 쏘나타", plate: "12가3456", memo: "내부 메모", ...input },
    { id: "00000000-0000-4000-8000-000000000001", tokenHash: hashToken(token), staffId: "staff-1", now },
  );
  return { token, row };
}

/* ───────── 1) 요청 모양 ───────── */

test("findByTokenHash: 함수 주소로 POST, 머리말 apikey·Bearer, 본문 { p_hash }", async () => {
  const { store, calls } = makeStore(() => jsonResponse(200, []));
  const hash = "a".repeat(64);
  await store.findByTokenHash(hash);

  assert.equal(calls.length, 1);
  const [call] = calls;
  assert.equal(call.url, RPC_URL); // 주소 끝의 / 가 두 번 겹치지 않는다
  assert.equal(call.init.method, "POST");
  assert.equal(call.init.headers.apikey, FAKE_KEY);
  assert.equal(call.init.headers.Authorization, `Bearer ${FAKE_KEY}`);
  assert.equal(call.init.headers["Content-Type"], "application/json");
  assert.deepEqual(call.body, { p_hash: hash });
  assert.ok(call.init.signal instanceof AbortSignal, "시간 제한 signal이 걸려 있다");
});

test("findByTokenHash: 해시 모양이 틀리면 DB에 묻지 않고 null", async () => {
  const { store, calls } = makeStore(() => jsonResponse(200, []));
  assert.equal(await store.findByTokenHash("짧음"), null);
  assert.equal(await store.findByTokenHash("A".repeat(64)), null); // 대문자 hex는 hashToken 결과가 아니다
  assert.equal(await store.findByTokenHash(undefined), null);
  assert.equal(calls.length, 0);
});

/* ───────── 2) 응답 처리 ───────── */

test("findByTokenHash: 한 줄이면 그 줄, 빈 배열이면 null", async () => {
  const { row } = sampleTrack();
  const one = makeStore(() => jsonResponse(200, [dbRow(row)]));
  assert.deepEqual(await one.store.findByTokenHash(row.token_hash), dbRow(row));

  const none = makeStore(() => jsonResponse(200, []));
  assert.equal(await none.store.findByTokenHash(row.token_hash), null);
});

test("findByTokenHash: 200이 아니면 오류. 글에는 상태만, 열쇠·주소·본문은 없다", async () => {
  // Supabase 오류 본문에 열쇠가 섞여 와도 새면 안 된다
  const { store } = makeStore(() => jsonResponse(401, { message: `bad key ${FAKE_KEY}`, hint: FAKE_URL }));
  const err = await store.findByTokenHash("b".repeat(64)).then(() => null, (e) => e);
  assert.ok(err instanceof Error);
  assert.equal(err.upstreamStatus, 401);
  assert.match(err.message, /401/);
  const everything = `${err.message} ${err.stack} ${JSON.stringify(err)}`;
  assert.ok(!everything.includes(FAKE_KEY), "열쇠가 오류에 없다");
  assert.ok(!everything.includes("fake-project"), "주소가 오류에 없다");
});

test("findByTokenHash: 본문이 JSON이 아니거나 배열이 아니면 오류", async () => {
  const notJson = makeStore(() => new Response("<html>gateway</html>", { status: 200 }));
  await assert.rejects(notJson.store.findByTokenHash("c".repeat(64)), /JSON/);
  const notArray = makeStore(() => jsonResponse(200, { shop: "geumi" }));
  await assert.rejects(notArray.store.findByTokenHash("c".repeat(64)), /배열/);
});

test("findByTokenHash: 시간 제한을 넘기면 '시간 초과' 오류(주소 없음)", async () => {
  const { store } = makeStore(neverAnswers, { timeoutMs: 20 });
  const err = await store.findByTokenHash("d".repeat(64)).then(() => null, (e) => e);
  assert.match(err.message, /시간 초과/);
  assert.ok(!err.message.includes("fake-project"));
  assert.equal(err.cause, undefined, "원래 오류(주소가 들어 있을 수 있음)를 붙이지 않는다");
});

test("findByTokenHash: 연결 자체가 안 되면 '연결 안 됨' 오류(원래 글은 버림)", async () => {
  const { store } = makeStore(() => {
    throw new TypeError(`fetch failed: getaddrinfo ENOTFOUND fake-project.example.test ${FAKE_KEY}`);
  });
  const err = await store.findByTokenHash("e".repeat(64)).then(() => null, (e) => e);
  assert.match(err.message, /연결 안 됨/);
  assert.ok(!err.message.includes("fake-project"));
  assert.ok(!err.message.includes(FAKE_KEY));
});

test("insert·update는 '손님앱은 쓰지 않는다'로 거절하고 fetch를 부르지 않는다", async () => {
  const { store, calls } = makeStore(() => jsonResponse(200, []));
  await assert.rejects(store.insert({ id: "x" }), /손님앱은 쓰지 않는다/);
  await assert.rejects(store.update("x", { note: "" }), /손님앱은 쓰지 않는다/);
  assert.equal(calls.length, 0);
});

test("rateHit: DB에 묻지 않고 메모리에서 센다", async () => {
  let nowMs = T0;
  const { store, calls } = makeStore(() => jsonResponse(200, []), { now: () => nowMs });
  assert.deepEqual(await store.rateHit("k", 60, 2), { ok: true, retryAfter: 0 });
  assert.deepEqual(await store.rateHit("k", 60, 2), { ok: true, retryAfter: 0 });
  assert.deepEqual(await store.rateHit("k", 60, 2), { ok: false, retryAfter: 60 });
  nowMs += 60 * 1000; // 창이 닫히면 다시 센다
  assert.deepEqual(await store.rateHit("k", 60, 2), { ok: true, retryAfter: 0 });
  assert.equal(calls.length, 0);
});

/* ───────── 3) storeFromEnv ───────── */

test("storeFromEnv: 둘 다 있으면 Supabase, 그 저장소가 그 주소·열쇠로 부른다", async () => {
  const fake = fakeFetch(() => jsonResponse(200, []));
  const chosen = storeFromEnv(
    { SUPABASE_URL: FAKE_URL, SUPABASE_PUBLISHABLE_KEY: ` ${FAKE_KEY} ` },
    { fetchImpl: fake.fetchImpl },
  );
  assert.equal(chosen.kind, "supabase");
  await chosen.store.findByTokenHash("f".repeat(64));
  assert.equal(fake.calls[0].url, RPC_URL);
  assert.equal(fake.calls[0].init.headers.apikey, FAKE_KEY); // 앞뒤 빈칸은 뗀다
});

test("storeFromEnv: 하나만 있거나 빈칸이면 빈 메모리 저장소", async () => {
  const fake = fakeFetch(() => jsonResponse(200, []));
  const onlyUrl = storeFromEnv({ SUPABASE_URL: FAKE_URL }, { fetchImpl: fake.fetchImpl });
  const onlyKey = storeFromEnv({ SUPABASE_PUBLISHABLE_KEY: FAKE_KEY }, { fetchImpl: fake.fetchImpl });
  const blank = storeFromEnv({ SUPABASE_URL: "  ", SUPABASE_PUBLISHABLE_KEY: FAKE_KEY }, { fetchImpl: fake.fetchImpl });
  for (const chosen of [onlyUrl, onlyKey, blank]) {
    assert.equal(chosen.kind, "memory");
    assert.equal(await chosen.store.findByTokenHash("f".repeat(64)), null);
  }
  assert.equal(fake.calls.length, 0);
});

test("storeFromEnv: 아무것도 없으면 빈 메모리 저장소", async () => {
  const chosen = storeFromEnv({});
  assert.equal(chosen.kind, "memory");
  assert.equal(await chosen.store.findByTokenHash("f".repeat(64)), null);
});

/* ───────── 4) handler + Supabase 저장소 ───────── */

/* 가짜 DB: { 해시: DB 줄 } 에서 찾아 주는 가짜 fetch를 끼운 handler.
 * 시계는 고정(now)이라 "닫힌 지 30일" 같은 규칙을 바로 확인한다. */
function makeSupabaseApp(rowsByHash, { now = T0, answer } = {}) {
  const fake = fakeFetch(answer || (({ body }) => {
    const row = rowsByHash[body.p_hash];
    return jsonResponse(200, row ? [row] : []);
  }));
  const store = createSupabaseStore({ url: FAKE_URL, key: FAKE_KEY, fetchImpl: fake.fetchImpl, now: () => now });
  const handle = createHandler({ store, now: () => now, config: { shopPhones: TEST_PHONES } });
  async function call(body) {
    const request = new Request(API_URL, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const response = await handle(request, { ip: "203.0.113.7" });
    const text = await response.text();
    return { status: response.status, text, body: JSON.parse(text) };
  }
  return { call, calls: fake.calls };
}

test("handler+Supabase: 있는 토큰은 200, 시각은 ...Z 꼴로, 내부 칸은 안 나감", async () => {
  const { token, row } = sampleTrack({ note: "범퍼 안쪽도 보고 있어요." });
  const app = makeSupabaseApp({ [row.token_hash]: dbRow(row) });
  const res = await app.call({ op: "track_get", token });

  assert.equal(res.status, 200);
  const { track } = res.body;
  assert.equal(track.car, "현대 쏘나타");
  assert.equal(track.plateTail, "3456");
  assert.equal(track.current, "in");
  assert.equal(track.startedAt, "2026-11-28T00:00:00.000Z");
  assert.equal(track.updatedAt, "2026-11-28T00:00:00.000Z");
  assert.equal(track.steps[0].doneAt, "2026-11-28T00:00:00.000Z");
  // 메모리 저장소의 "칸이 다 있는 줄"로 만든 보기와 똑같다
  assert.deepEqual(track, publicView(row, TEST_PHONES));
  for (const secret of ["내부 메모", "staff-1", row.id, row.token_hash, token, "12가3456"]) {
    assert.ok(!res.text.includes(secret), `응답에 ${secret}이 없다`);
  }
  assert.deepEqual(app.calls[0].body, { p_hash: hashToken(token) });
});

test("publicView: DB 줄(id·hidden_at·memo 없음, 소수 6자리 초)도 ...Z로 바꾼다", () => {
  const { row } = sampleTrack({ eta: "2026-11-29T08:00:00.000Z" });
  const withDelay = { ...row, delay_note: "부품이 하루 늦게 와요", delay_at: "2026-11-28T03:00:00.000Z" };
  const view = publicView(dbRow(withDelay, { micro: ".123456" }), TEST_PHONES);
  assert.equal(view.updatedAt, "2026-11-28T00:00:00.123Z");
  assert.equal(view.eta, "2026-11-29T08:00:00.123Z");
  assert.deepEqual(view.delay, { note: "부품이 하루 늦게 와요", at: "2026-11-28T03:00:00.123Z" });
  assert.equal(view.closedAt, null);
});

test("handler+Supabase: 없는 토큰(빈 배열)은 404", async () => {
  const app = makeSupabaseApp({});
  const res = await app.call({ op: "track_get", token: makeToken() });
  assert.equal(res.status, 404);
  assert.deepEqual(res.body, { error: "not_found" });
});

test("handler+Supabase: 찾아간 지 30일이 지난 건은 410", async () => {
  const { token, row } = sampleTrack({}, T0 - 40 * DAY);
  const closed = { ...row, stage: "ready", closed_at: new Date(T0 - 31 * DAY).toISOString() };
  const app = makeSupabaseApp({ [row.token_hash]: dbRow(closed) });
  const res = await app.call({ op: "track_get", token });
  assert.equal(res.status, 410);
  assert.deepEqual(res.body, { error: "gone" });
});

test("handler+Supabase: since가 updatedAt과 같으면 unchanged (DB 시각이 +00:00 꼴이어도)", async () => {
  const { token, row } = sampleTrack({}, T0 - 2 * HOUR);
  const app = makeSupabaseApp({ [row.token_hash]: dbRow(row, { micro: ".000000" }) });
  const first = await app.call({ op: "track_get", token });
  assert.equal(first.status, 200);
  assert.equal(first.body.track.updatedAt, "2026-11-27T22:00:00.000Z");

  const again = await app.call({ op: "track_get", token, since: first.body.track.updatedAt });
  assert.equal(again.status, 200);
  assert.deepEqual(again.body, { ok: true, unchanged: true });
});

test("handler+Supabase: Supabase 오류는 500 server, 응답에 열쇠·주소·원인 없음", async () => {
  const app = makeSupabaseApp({}, { answer: () => jsonResponse(503, { message: `down ${FAKE_KEY}` }) });
  const originalError = console.error;
  const logged = [];
  console.error = (...args) => logged.push(args.map(String).join(" ")); // 서버 기록도 확인하려고 잠깐 바꾼다
  try {
    const res = await app.call({ op: "track_get", token: makeToken() });
    assert.equal(res.status, 500);
    assert.deepEqual(res.body, { error: "server" });
    assert.ok(!res.text.includes(FAKE_KEY));
  } finally {
    console.error = originalError;
  }
  assert.ok(logged.length > 0);
  assert.ok(!logged.join("\n").includes(FAKE_KEY), "서버 기록에도 열쇠가 없다");
  assert.ok(!logged.join("\n").includes("fake-project"), "서버 기록에도 주소가 없다");
});

test("handler+Supabase: 견본 토큰은 DB에 묻지 않는다", async () => {
  const app = makeSupabaseApp({});
  const res = await app.call({ op: "track_get", token: "sample" });
  assert.equal(res.status, 200);
  assert.equal(res.body.track.sample, true);
  assert.equal(app.calls.length, 0);
});
