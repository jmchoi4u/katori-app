/* handler 테스트 — docs/API.md 1·2절의 약속을 하나씩 확인한다. */

import { test } from "node:test";
import assert from "node:assert/strict";
import { OPS, configFromEnv, createHandler } from "../netlify/lib/handler.mjs";
import { createMemoryStore } from "../netlify/lib/store-memory.mjs";
import { makeToken } from "../netlify/lib/token.mjs";
import { CLOSED_VISIBLE_MS, nextStage, pickUp } from "../netlify/lib/track.mjs";
import { API_URL, DAY, HOUR, SEC, T0, TEST_PHONES, makeApp } from "./helpers.mjs";

// 건을 준비 끝까지 넘긴 뒤 찾아감으로 닫는다
async function closeTrack(app, row) {
  let current = row;
  while (current.stage !== "ready") current = await app.store.update(current.id, nextStage(current, app.clock.now));
  return app.store.update(current.id, pickUp(current, app.clock.now));
}

/* ───────── 쓰는 op가 없다 ───────── */

test("운영 handler가 아는 op는 track_get 하나뿐", () => {
  assert.deepEqual(Object.keys(OPS), ["track_get"]);
});

test("쓰는 op·모르는 op·op 없음은 400 bad_request", async () => {
  const app = makeApp();
  const { row } = await app.addTrack();
  const tries = [
    { op: "create", shop: "geumi", kind: "wash" },
    { op: "next", id: row.id },
    { op: "back", id: row.id },
    { op: "pickup", id: row.id },
    { op: "track_update", id: row.id },
    { op: "list" },
    { op: "toString" },
    { op: "__proto__" },
    { op: 1 },
    {},
  ];
  for (const body of tries) {
    const res = await app.call(body);
    assert.equal(res.status, 400, JSON.stringify(body));
    assert.deepEqual(res.body, { error: "bad_request" });
  }
  // 저장소의 줄은 그대로
  const after = await app.store.findByTokenHash(row.token_hash);
  assert.equal(after.stage, "in");
});

/* ───────── track_get ───────── */

test("진짜 토큰 → 200과 진행상황", async () => {
  const app = makeApp();
  const { token, row } = await app.addTrack({ note: "범퍼도 같이 봐요" });
  await app.store.update(row.id, nextStage(row, app.clock.now + HOUR));
  const res = await app.call({ op: "track_get", token });
  assert.equal(res.status, 200);
  assert.equal(res.body.ok, true);
  assert.equal(res.body.track.current, "check");
  assert.equal(res.body.track.note, "범퍼도 같이 봐요");
  assert.equal(res.body.track.shop.phone, "031-000-0000");
});

test("견본 토큰은 저장소 없이 200, sample: true", async () => {
  const app = makeApp();
  const res = await app.call({ op: "track_get", token: "sample" });
  assert.equal(res.status, 200);
  assert.equal(res.body.track.sample, true);
  assert.equal(res.body.track.state, "working");
  assert.equal(res.body.track.steps.length, 6);
});

test("견본 건은 사고수리 건이라 정비소인 금이점으로 보인다", async () => {
  const app = makeApp();
  const res = await app.call({ op: "track_get", token: "sample" });
  assert.equal(res.body.track.shop.id, "mokgam");
  assert.equal(res.body.track.shop.does, "사고수리·보험수리·정비");
});

test("모양이 틀린 토큰은 400, 모양은 맞는데 없으면 404", async () => {
  const app = makeApp();
  for (const token of [undefined, "", "abc", 123, `${makeToken()}x`, "sample "]) {
    const res = await app.call({ op: "track_get", token });
    assert.equal(res.status, 400, String(token));
  }
  const res = await app.call({ op: "track_get", token: makeToken() });
  assert.equal(res.status, 404);
  assert.deepEqual(res.body, { error: "not_found" });
});

test("숨긴 건은 없는 토큰과 똑같이 404", async () => {
  const app = makeApp();
  const { token, row } = await app.addTrack();
  await app.store.update(row.id, { hidden_at: new Date(app.clock.now).toISOString() });
  const hidden = await app.call({ op: "track_get", token });
  const missing = await app.call({ op: "track_get", token: makeToken() });
  assert.equal(hidden.status, 404);
  assert.equal(hidden.text, missing.text);
});

test("since가 지금 updatedAt과 같으면 unchanged만", async () => {
  const app = makeApp();
  const { token, row } = await app.addTrack();
  const first = await app.call({ op: "track_get", token });
  const since = first.body.track.updatedAt;

  const same = await app.call({ op: "track_get", token, since });
  assert.equal(same.status, 200);
  assert.deepEqual(same.body, { ok: true, unchanged: true });

  await app.store.update(row.id, nextStage(row, app.clock.now + HOUR));
  const changed = await app.call({ op: "track_get", token, since });
  assert.equal(changed.body.track.current, "check");

  const bad = await app.call({ op: "track_get", token, since: 12345 });
  assert.equal(bad.status, 400);
});

test("견본도 since가 같으면 unchanged", async () => {
  const app = makeApp();
  const first = await app.call({ op: "track_get", token: "sample" });
  const again = await app.call({ op: "track_get", token: "sample", since: first.body.track.updatedAt });
  assert.deepEqual(again.body, { ok: true, unchanged: true });
});

test("닫힌 지 30일 경계: 직전은 200, 지난 뒤는 410", async () => {
  const app = makeApp();
  const { token, row } = await app.addTrack({ kind: "wash" });
  const closed = await closeTrack(app, row);
  const closedMs = Date.parse(closed.closed_at);

  app.clock.now = closedMs + CLOSED_VISIBLE_MS - 1;
  const before = await app.call({ op: "track_get", token });
  assert.equal(before.status, 200);
  assert.equal(before.body.track.state, "closed");
  assert.equal(before.body.track.closedAt, closed.closed_at);

  app.clock.now = closedMs + CLOSED_VISIBLE_MS + 1;
  const after = await app.call({ op: "track_get", token });
  assert.equal(after.status, 410);
  assert.deepEqual(after.body, { error: "gone" });
});

/* ───────── 공통 검사 ───────── */

test("POST가 아니면 405 method", async () => {
  const app = makeApp();
  const res = await app.raw({ method: "GET" });
  assert.equal(res.status, 405);
  assert.deepEqual(res.body, { error: "method" });
});

test("JSON이 아니거나 객체가 아니면 400", async () => {
  const app = makeApp();
  for (const rawBody of ["", "not json", "[1,2]", "null", "\"track_get\""]) {
    const res = await app.raw({ rawBody });
    assert.equal(res.status, 400, rawBody);
  }
});

test("본문 8KB 초과는 413, 8KB까지는 받는다", async () => {
  const app = makeApp();
  const base = JSON.stringify({ op: "track_get", token: "sample", pad: "" });
  const fits = JSON.stringify({ op: "track_get", token: "sample", pad: "a".repeat(8192 - base.length) });
  assert.equal(new TextEncoder().encode(fits).length, 8192);
  assert.equal((await app.raw({ rawBody: fits })).status, 200);

  const tooBig = JSON.stringify({ op: "track_get", token: "sample", pad: "a".repeat(8193 - base.length) });
  const res = await app.raw({ rawBody: tooBig });
  assert.equal(res.status, 413);
  assert.deepEqual(res.body, { error: "too_large" });
});

test("한글은 글자 수가 아니라 바이트로 센다(한 글자 3바이트)", async () => {
  const app = makeApp();
  const rawBody = JSON.stringify({ op: "track_get", token: "sample", pad: "가".repeat(3000) });
  assert.ok(rawBody.length < 8192);
  assert.equal((await app.raw({ rawBody })).status, 413);
});

test("같은 IP 1분에 60번까지는 되고 61번째는 429 + retryAfter", async () => {
  const app = makeApp();
  for (let i = 0; i < 60; i += 1) {
    const ok = await app.call({ op: "track_get", token: "sample" }, { ip: "198.51.100.7" });
    assert.equal(ok.status, 200, `${i + 1}번째`);
  }
  app.advance(20 * SEC);
  const limited = await app.call({ op: "track_get", token: "sample" }, { ip: "198.51.100.7" });
  assert.equal(limited.status, 429);
  assert.equal(limited.body.error, "rate_limited");
  assert.equal(limited.body.retryAfter, 40);

  // 다른 IP는 상관없다
  const other = await app.call({ op: "track_get", token: "sample" }, { ip: "198.51.100.8" });
  assert.equal(other.status, 200);

  // 1분이 지나면 다시 된다
  app.advance(40 * SEC);
  const again = await app.call({ op: "track_get", token: "sample" }, { ip: "198.51.100.7" });
  assert.equal(again.status, 200);
});

test("출처: 없음·같은 출처·허용 목록은 통과, 다른 출처는 403", async () => {
  const app = makeApp({ allowedOrigins: ["capacitor://localhost"] });
  const body = { op: "track_get", token: "sample" };
  assert.equal((await app.call(body)).status, 200);
  assert.equal((await app.call(body, { headers: { origin: new URL(API_URL).origin } })).status, 200);
  assert.equal((await app.call(body, { headers: { origin: "capacitor://localhost" } })).status, 200);

  const evil = await app.call(body, { headers: { origin: "https://evil.example" } });
  assert.equal(evil.status, 403);
  assert.deepEqual(evil.body, { error: "bad_origin" });
  // http/https가 달라도 다른 출처
  const http = await app.call(body, { headers: { origin: "http://app.example.test" } });
  assert.equal(http.status, 403);
});

test("응답 머리말", async () => {
  const app = makeApp();
  for (const res of [await app.call({ op: "track_get", token: "sample" }), await app.call({ op: "nope" })]) {
    assert.equal(res.headers.get("cache-control"), "no-store");
    assert.equal(res.headers.get("referrer-policy"), "no-referrer");
    assert.equal(res.headers.get("x-robots-tag"), "noindex");
    assert.equal(res.headers.get("content-type"), "application/json; charset=utf-8");
  }
});

test("저장소가 터지면 500 server, 자세한 내용은 안 나간다", async (t) => {
  const app = makeApp();
  app.store.findByTokenHash = async () => {
    throw new Error("db password wrong SECRET-DETAIL");
  };
  t.mock.method(console, "error", () => {});
  const res = await app.call({ op: "track_get", token: makeToken() });
  assert.equal(res.status, 500);
  assert.deepEqual(res.body, { error: "server" });
  assert.ok(!res.text.includes("SECRET-DETAIL"));
});

test("시각은 주입한 now를 쓴다(30일 계산이 실제 시계와 상관없다)", async () => {
  const app = makeApp({ now: Date.UTC(2030, 0, 1) });
  const { token, row } = await app.addTrack({ kind: "wash" });
  await closeTrack(app, row);
  app.advance(31 * DAY);
  assert.equal((await app.call({ op: "track_get", token })).status, 410);
});

/* ───────── 손님 없는 줄(공장차·직원차)은 링크가 없다 ───────── */

test("공장차 줄의 토큰은 없는 토큰과 똑같이 404", async () => {
  const app = makeApp();
  const { token } = await app.addTrack({ factory: true });
  const res = await app.call({ op: "track_get", token });
  assert.equal(res.status, 404);
  assert.deepEqual(res.body, { error: "not_found" });
});

test("직원차(staff 표시) 줄의 토큰도 404", async () => {
  const app = makeApp();
  const { token } = await app.addTrack({ tags: ["staff"] });
  const res = await app.call({ op: "track_get", token });
  assert.equal(res.status, 404);
  assert.deepEqual(res.body, { error: "not_found" });
});

test("다른 표시(현금·AS)가 붙은 손님 줄은 그대로 200", async () => {
  const app = makeApp();
  const { token } = await app.addTrack({ tags: ["cash", "as"] });
  const res = await app.call({ op: "track_get", token });
  assert.equal(res.status, 200);
  assert.ok(!res.text.includes("cash"));
});

/* ───────── 오시는 길(mapUrl) ───────── */

function appWithMaps(shopMaps) {
  const handle = createHandler({ store: createMemoryStore({ now: () => T0 }), now: () => T0, config: { shopPhones: TEST_PHONES, shopMaps } });
  return async (body) => {
    const response = await handle(new Request(API_URL, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }), { ip: "203.0.113.9" });
    return response.json();
  };
}

test("지도 주소가 https면 track.shop.mapUrl로 나간다", async () => {
  const call = appWithMaps({ mokgam: "  https://map.example.test/place?id=1  " });
  const body = await call({ op: "track_get", token: "sample" });
  assert.equal(body.track.shop.mapUrl, "https://map.example.test/place?id=1");
});

test("지도 주소가 없거나 https가 아니면 mapUrl 칸 자체가 없다", async () => {
  const cases = [{}, { mokgam: "" }, { mokgam: "http://map.example.test/" }, { mokgam: "javascript:alert(1)" }, { mokgam: "지도" }];
  for (const shopMaps of cases) {
    const body = await appWithMaps(shopMaps)({ op: "track_get", token: "sample" });
    assert.equal(Object.hasOwn(body.track.shop, "mapUrl"), false, JSON.stringify(shopMaps));
  }
});

test("configFromEnv: APP_SHOP_MAP_GEUMI·APP_SHOP_MAP_MOKGAM을 읽는다", () => {
  const config = configFromEnv({ APP_SHOP_MAP_GEUMI: "https://map.example.test/a", APP_SHOP_MAP_MOKGAM: "https://map.example.test/b" });
  assert.deepEqual(config.shopMaps, { geumi: "https://map.example.test/a", mokgam: "https://map.example.test/b" });
  assert.deepEqual(configFromEnv({}).shopMaps, { geumi: "", mokgam: "" });
});

/* ───────── 가게 주소(address)·리뷰 주소(reviewUrl) ───────── */

function appWithShopConfig(extra) {
  const handle = createHandler({ store: createMemoryStore({ now: () => T0 }), now: () => T0, config: { shopPhones: TEST_PHONES, ...extra } });
  return async (body) => {
    const response = await handle(new Request(API_URL, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }), { ip: "203.0.113.9" });
    return response.json();
  };
}

test("가게 주소가 설정돼 있으면 track.shop.address로 나가고, 지도 주소가 없으면 그 주소로 지도 링크를 만든다", async () => {
  const call = appWithShopConfig({ shopAddrs: { mokgam: " 경기 시흥시 예시로 1 " } });
  const body = await call({ op: "track_get", token: "sample" });
  assert.equal(body.track.shop.address, "경기 시흥시 예시로 1");
  assert.equal(body.track.shop.mapUrl, `https://map.naver.com/p/search/${encodeURIComponent("경기 시흥시 예시로 1")}`);
});

test("가게 주소가 없으면 address 칸 자체가 없다", async () => {
  for (const shopAddrs of [undefined, {}, { mokgam: "" }, { geumi: "경기 시흥시 예시로 1" }]) {
    const body = await appWithShopConfig({ shopAddrs })({ op: "track_get", token: "sample" });
    assert.equal(Object.hasOwn(body.track.shop, "address"), false, JSON.stringify(shopAddrs));
  }
});

test("리뷰 주소가 https면 track.shop.reviewUrl로 나가고, 아니면 칸 자체가 없다", async () => {
  const ok = await appWithShopConfig({ shopReviews: { mokgam: "https://review.example.test/m" } })({ op: "track_get", token: "sample" });
  assert.equal(ok.track.shop.reviewUrl, "https://review.example.test/m");
  for (const shopReviews of [undefined, {}, { mokgam: "http://review.example.test/" }, { mokgam: "javascript:alert(1)" }]) {
    const body = await appWithShopConfig({ shopReviews })({ op: "track_get", token: "sample" });
    assert.equal(Object.hasOwn(body.track.shop, "reviewUrl"), false, JSON.stringify(shopReviews));
  }
});

test("configFromEnv: APP_SHOP_ADDR_*·APP_SHOP_REVIEW_*를 읽는다", () => {
  const config = configFromEnv({
    APP_SHOP_ADDR_GEUMI: "경기 시흥시 예시로 1", APP_SHOP_ADDR_MOKGAM: "경기 시흥시 예시로 2",
    APP_SHOP_REVIEW_GEUMI: "https://review.example.test/g", APP_SHOP_REVIEW_MOKGAM: "https://review.example.test/m",
  });
  assert.deepEqual(config.shopAddrs, { geumi: "경기 시흥시 예시로 1", mokgam: "경기 시흥시 예시로 2" });
  assert.deepEqual(config.shopReviews, { geumi: "https://review.example.test/g", mokgam: "https://review.example.test/m" });
  assert.deepEqual(configFromEnv({}).shopAddrs, { geumi: "", mokgam: "" });
  assert.deepEqual(configFromEnv({}).shopReviews, { geumi: "", mokgam: "" });
});
