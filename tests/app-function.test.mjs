/* 운영 함수 입구(netlify/functions/app.mjs) 테스트 — 1단계는 견본만 답하고 나머지는 404. */

import { test } from "node:test";
import assert from "node:assert/strict";
import { configFromEnv } from "../netlify/lib/handler.mjs";
import { makeToken } from "../netlify/lib/token.mjs";

// 함수 파일은 불러올 때 환경 변수를 읽으므로, 먼저 가짜 값을 넣고 불러온다
process.env.APP_SHOP_PHONE_MOKGAM = "031-000-0000"; // 견본 건은 정비소(id mokgam, 이름 금이점)
process.env.APP_ALLOWED_ORIGINS = "capacitor://localhost";
// 내 컴퓨터에 Supabase 값이 들어 있어도 테스트가 진짜 Supabase로 요청을 보내지 않게 지운다(→ 빈 메모리 저장소)
delete process.env.SUPABASE_URL;
delete process.env.SUPABASE_PUBLISHABLE_KEY;
const { default: appFunction } = await import("../netlify/functions/app.mjs");

const URL_ = "https://app.example.test/api/app";

function post(body, headers = {}) {
  return new Request(URL_, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

test("1단계 운영 함수: 견본 토큰은 200", async () => {
  const res = await appFunction(post({ op: "track_get", token: "sample" }), { ip: "203.0.113.9" });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.track.sample, true);
  assert.equal(data.track.shop.phone, "031-000-0000");
});

test("1단계 운영 함수: 진짜 모양의 토큰도 저장소가 비어 있어 404", async () => {
  const res = await appFunction(post({ op: "track_get", token: makeToken() }), { ip: "203.0.113.9" });
  assert.equal(res.status, 404);
  assert.deepEqual(await res.json(), { error: "not_found" });
});

test("1단계 운영 함수: 환경 변수의 허용 출처를 쓴다", async () => {
  const ok = await appFunction(post({ op: "track_get", token: "sample" }, { origin: "capacitor://localhost" }), {});
  assert.equal(ok.status, 200);
  const bad = await appFunction(post({ op: "track_get", token: "sample" }, { origin: "https://evil.example" }), {});
  assert.equal(bad.status, 403);
});

test("configFromEnv: 쉼표 목록을 나누고 빈 값은 버린다", () => {
  const config = configFromEnv({ APP_ALLOWED_ORIGINS: " https://a.example , ,capacitor://localhost", APP_SHOP_PHONE_MOKGAM: "031-000-0000" });
  assert.deepEqual(config.allowedOrigins, ["https://a.example", "capacitor://localhost"]);
  assert.deepEqual(config.shopPhones, { geumi: "", mokgam: "031-000-0000" });
  assert.deepEqual(configFromEnv({}).allowedOrigins, []);
});
