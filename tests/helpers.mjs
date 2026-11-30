/* 테스트 공용 도구 — 메모리 저장소 + 고정 시계로 진짜 handler를 부른다.
 * (이름이 .test.mjs가 아니라서 이 파일 자체는 테스트로 돌지 않는다) */

import { createHandler } from "../netlify/lib/handler.mjs";
import { createMemoryStore } from "../netlify/lib/store-memory.mjs";
import { hashToken, makeToken } from "../netlify/lib/token.mjs";
import { newTrack } from "../netlify/lib/track.mjs";

// 2026-11-28 09:00 KST
export const T0 = Date.UTC(2026, 10, 28, 0, 0, 0);
export const SEC = 1000;
export const MIN = 60 * SEC;
export const HOUR = 60 * MIN;
export const DAY = 24 * HOUR;

export const TEST_PHONES = { geumi: "031-000-0000", mokgam: "" };
export const API_URL = "https://app.example.test/api/app";

export function makeApp({ now = T0, allowedOrigins = [] } = {}) {
  const clock = { now };
  const getNow = () => clock.now;
  const store = createMemoryStore({ now: getNow });
  const handle = createHandler({ store, now: getNow, config: { shopPhones: TEST_PHONES, allowedOrigins } });

  // 요청 하나 보내기. 응답의 글자열(text)도 같이 돌려준다(새는 칸 검사용).
  async function raw({ method = "POST", body, rawBody, headers = {}, ip = "203.0.113.5", url = API_URL } = {}) {
    const init = { method, headers: { "content-type": "application/json", ...headers } };
    if (method !== "GET") init.body = rawBody ?? JSON.stringify(body);
    const response = await handle(new Request(url, init), { ip });
    const text = await response.text();
    return { status: response.status, headers: response.headers, text, body: JSON.parse(text) };
  }

  const call = (body, options = {}) => raw({ ...options, body });

  // 저장소에 건 하나를 넣고 { token, row }를 돌려준다
  async function addTrack(input = {}, made = {}) {
    const token = makeToken();
    const row = newTrack(
      { shop: "geumi", kind: "repair", car: "현대 쏘나타", plate: "12가3456", ...input },
      { id: made.id || `id-${token.slice(0, 8)}`, tokenHash: hashToken(token), staffId: "staff-1", now: clock.now },
    );
    await store.insert(row);
    return { token, row };
  }

  return {
    clock, store, handle, raw, call, addTrack,
    advance(ms) { clock.now += ms; },
  };
}
