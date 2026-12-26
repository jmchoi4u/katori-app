/* 엣지 함수의 몸통 — POST /api/app 을 손님 가까운 곳(엣지)에서 같은 handler로 답한다.
 * 껍데기: netlify/edge-functions/app-edge.js (Netlify 전역을 끼워 넣기만 한다)
 * 테스트: tests/edge.test.mjs (Netlify 전역 없이 가짜 context로 Node에서 돌린다)
 *
 * 왜 엣지?
 *   서버 함수는 한 지역(미국 등)에서 돌아서, 한국 손님은 요청 한 번에 바다를 건너갔다 온다.
 *   엣지는 손님 가까운 곳에서 돈다. 직원 앱은 같은 방식으로 한국에서 0.58초 → 0.24초가 됐다.
 *
 * 서버 함수(netlify/functions/app.mjs)와 같은 것
 *   handler(createHandler) · 저장소 고르기(storeFromEnv) · 설정 읽기(configFromEnv) 전부 같은 코드.
 *   다른 점은 환경 변수를 process.env 대신 getEnv()로 받는다는 것뿐(엣지 런타임 Deno에는 process.env가 없다).
 *
 * 서버 함수로 넘기는 경우(context.next(), 안전한 쪽)
 *   - POST가 아님 / APP_EDGE_OFF=1 / content-length가 8KB를 넘는다고 밝힘 → 본문을 읽지 않고 그대로
 *   - handler가 500 이상을 답하거나 예외 → 읽어 둔 본문을 새 Request에 담아서(track_get은 읽기라 두 번 돌아도 안전)
 *   (본문은 한 번만 읽을 수 있어서, 읽은 뒤에 넘길 때는 새 Request를 만들어야 한다 — Netlify 문서)
 *
 * 엣지가 답한 응답에는 머리말 x-app-runtime: edge 를 붙인다(배포 뒤 브라우저 개발자 도구로 어디서 답했는지 보려고). */

import { configFromEnv, createHandler } from "./handler.mjs";
import { storeFromEnv } from "./store-from-env.mjs";

export const RUNTIME_HEADER = "x-app-runtime";
export const EDGE_MAX_BODY = 8 * 1024; // handler의 본문 한도와 같다

// 서버 함수가 읽는 환경 변수 전부 + 엣지 끄기 스위치. 엣지 껍데기가 이 이름들만 Netlify.env.get으로 읽는다.
export const EDGE_ENV_NAMES = [
  "TRACK_PUBLIC_CONTACTS",
  "SUPABASE_URL",
  "SUPABASE_PUBLISHABLE_KEY",
  "APP_SHOP_PHONE_GEUMI",
  "APP_SHOP_PHONE_MOKGAM",
  "APP_SHOP_MAP_GEUMI",
  "APP_SHOP_MAP_MOKGAM",
  "APP_SHOP_ADDR_GEUMI",
  "APP_SHOP_ADDR_MOKGAM",
  "APP_SHOP_REVIEW_GEUMI",
  "APP_SHOP_REVIEW_MOKGAM",
  "APP_ALLOWED_ORIGINS",
  "APP_EDGE_OFF",
];

// getValue(이름) → 값. 이름 목록대로 { 이름: 값 } 묶음을 만든다(없는 값은 빼고).
export function readEnv(getValue) {
  const env = {};
  for (const name of EDGE_ENV_NAMES) {
    const value = getValue(name);
    if (value !== undefined && value !== null) env[name] = String(value);
  }
  return env;
}

export function isEdgeOff(env) {
  return String(env.APP_EDGE_OFF || "").trim() === "1";
}

// 응답에 x-app-runtime: edge 를 붙인다. 머리말을 못 바꾸는(immutable) Response면 새로 만든다.
function markEdge(response) {
  try {
    response.headers.set(RUNTIME_HEADER, "edge");
    return response;
  } catch {
    const headers = new Headers(response.headers);
    headers.set(RUNTIME_HEADER, "edge");
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  }
}

/* getEnv()      → { 이름: 값 } (요청마다 부른다)
 * createStore(env) → 저장소 (기본: 서버 함수와 같은 storeFromEnv)
 * now()         → 밀리초
 * 돌려주는 함수: (request, context) → Response  (Netlify 엣지 함수 모양) */
export function makeEdgeHandler({ getEnv, createStore = (env) => storeFromEnv(env).store, now = Date.now }) {
  // handler는 환경 변수가 같으면 한 번만 만든다. 그래야 분당 횟수 제한(저장소 안 메모리)이
  // 요청마다 새로 시작되지 않고, 이 엣지 인스턴스가 살아 있는 동안 이어서 센다.
  let made = { key: null, handle: null };
  function handleFor(env) {
    const key = JSON.stringify(env);
    if (made.key !== key) {
      made = { key, handle: createHandler({ store: createStore(env), now, config: configFromEnv(env) }) };
    }
    return made.handle;
  }

  return async (request, context) => {
    if (request.method !== "POST") return context.next();
    const env = getEnv() || {};
    if (isEdgeOff(env)) return context.next();
    if (Number(request.headers.get("content-length") || 0) > EDGE_MAX_BODY) return context.next();

    const raw = await request.text(); // 본문은 여기서 한 번만 읽는다
    const toServer = () => context.next(new Request(request, { body: raw }));
    try {
      const response = await handleFor(env)(new Request(request, { body: raw }), { ip: context.ip });
      if (!response || response.status >= 500) return toServer();
      return markEdge(response);
    } catch {
      return toServer();
    }
  };
}
