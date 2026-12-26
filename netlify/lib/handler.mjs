/* POST /api/app 의 입구 — 손님 앱이 부르는 유일한 주소.
 * createHandler({ store, now, config })가 "Request를 받아 Response를 돌려주는 함수"를 만든다.
 * 저장소·시계·설정을 밖에서 넣어 주는 이유: 테스트가 메모리 저장소와 고정 시계를 끼워
 * 운영과 똑같은 코드를 돌릴 수 있게(katori-staff와 같은 방식).
 *
 * 이 파일에는 "읽는" op만 있다. 단계를 바꾸는 일은 운영 함수에 없다(docs/API.md 0절).
 * 연습용 쓰기는 _dev/dev-api.mjs에만 있고, 그 파일은 배포되지 않는다.
 *
 * 검사 순서: 방법(POST) → 출처 → 횟수 제한 → 본문 크기 → JSON → op */

import { createHash } from "node:crypto";
import { SAMPLE_TOKEN, hashToken, looksLikeToken } from "./token.mjs";
import { isGone, noCustomer, publicView } from "./track.mjs";
import { shopAddress, shopMapUrl, shopReviewUrl } from "./shops.mjs";

const MAX_BODY_BYTES = 8 * 1024;
const RATE_WINDOW_SEC = 60;
const RATE_MAX = 60;
const HOUR_MS = 60 * 60 * 1000;
const MIN_MS = 60 * 1000;

// 정해진 실패. status와 code가 그대로 응답이 된다.
class ApiError extends Error {
  constructor(status, code, extra = {}) {
    super(code);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

function fail(status, code, extra) {
  throw new ApiError(status, code, extra);
}

function reply(status, data) {
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store", // 진행상황이 어디에도 캐시되지 않게
    "Referrer-Policy": "no-referrer",
    "X-Robots-Tag": "noindex",
  };
  return new Response(JSON.stringify(data), { status, headers });
}

/* ───────── 요청 검사 ───────── */

// Origin 머리말이 없으면 통과(같은 사이트의 일부 요청·curl). 있으면 같은 출처이거나 허용 목록에 있어야 한다.
function originAllowed(request, allowedOrigins) {
  const origin = request.headers.get("origin");
  if (origin === null) return true;
  const ownOrigin = new URL(request.url).origin;
  if (origin === ownOrigin) return true;
  return allowedOrigins.includes(origin);
}

// IP 원문을 저장소에 남기지 않으려고 해시로 바꾼 열쇠를 쓴다
function rateKey(ip) {
  const hashed = createHash("sha256").update(`app-rate|${ip}`).digest("hex").slice(0, 32);
  return `app:${hashed}`;
}

// 본문을 글자로 읽는다. 8KB를 넘으면 413.
async function readBodyText(request) {
  const declared = Number(request.headers.get("content-length") || 0);
  if (declared > MAX_BODY_BYTES) fail(413, "too_large");
  const text = await request.text();
  const bytes = new TextEncoder().encode(text).length;
  if (bytes > MAX_BODY_BYTES) fail(413, "too_large");
  return text;
}

function parseJsonObject(text) {
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    fail(400, "bad_request");
  }
  const isObject = body !== null && typeof body === "object" && !Array.isArray(body);
  if (!isObject) fail(400, "bad_request");
  return body;
}

/* ───────── 견본 ───────── */

/* 견본 건(token "sample") — 저장소를 읽지 않는다. 처음 온 손님이 화면을 미리 보는 용도.
 * 시각은 "지금" 기준으로 만들되 시(hour) 단위로 내림해서, 한 시간 안에는 updatedAt이 같다
 * (화면이 since로 물어볼 때 unchanged를 받을 수 있게). */
export function sampleRow(now) {
  const base = Math.floor(now / HOUR_MS) * HOUR_MS;
  const at = (minutesAgo) => new Date(base - minutesAgo * MIN_MS).toISOString();
  return {
    shop: "mokgam", // 사고수리 건 → 정비소 금이점
    kind: "repair",
    car: "현대 아반떼",
    plate: "00가0000",
    steps: ["in", "check", "body", "paint", "finish", "ready"],
    stage: "body",
    events: [
      { stage: "in", at: at(180) },
      { stage: "check", at: at(120) },
      { stage: "body", at: at(60) },
    ],
    eta: new Date(base + 26 * HOUR_MS).toISOString(),
    delay_note: "",
    delay_at: null,
    note: "견본 화면이에요. 실제 진행 건은 가게가 보낸 링크로 볼 수 있어요.",
    created_at: at(180),
    updated_at: at(60),
    closed_at: null,
  };
}

/* ───────── op ───────── */

function checkSince(since) {
  if (since === undefined || since === null) return null;
  if (typeof since !== "string" || since.length > 64) fail(400, "bad_request");
  return since;
}

async function findVisibleRow(ctx, token) {
  const row = await ctx.store.findByTokenHash(hashToken(token));
  // 없는 토큰과 숨긴 건은 똑같이 404 — 손님 쪽에서 둘을 구별할 수 없게
  // 공장차·직원차 줄은 손님 링크가 없다 — 토큰을 알아도 없는 토큰과 똑같이 404
  if (!row || row.hidden_at || noCustomer(row)) fail(404, "not_found");
  if (isGone(row, ctx.now)) fail(410, "gone");
  return row;
}

async function trackGet(ctx, body) {
  const { token } = body;
  const since = checkSince(body.since);
  if (token !== SAMPLE_TOKEN && !looksLikeToken(token)) fail(400, "bad_request");

  let track;
  let contactChecked = false;
  if (token === SAMPLE_TOKEN) {
    track = publicView(sampleRow(ctx.now), ctx.phones, { sample: true });
  } else {
    const row = await findVisibleRow(ctx, token);
    track = publicView(row, ctx.phones);
    // 배정·업무번호는 차량 updated_at을 갱신하지 않는다. 삭제한 번호도 다음 조회에 반영한다.
    if (row.shop === "mokgam" && row.kind === "repair" && Object.hasOwn(row, "business_line")) {
      contactChecked = true;
      if (!row.closed_at && !row.canceled_at && typeof row.business_line === "string" &&
          /^0[0-9]{1,3}-?[0-9]{3,4}-?[0-9]{4}$/.test(row.business_line) &&
          /(?:^|\n)다음 연락 예정 · \d{4}년 \d\d월 \d\d일 \d\d:\d\d$/.test(row.note || "")) {
        track.contactPhone = row.business_line;
      }
    }
  }
  // 오시는 길(https 주소)·가게 주소·리뷰 주소는 설정돼 있을 때만 붙인다.
  // 없으면 칸 자체가 없다(화면이 버튼·주소 줄을 숨김). 지도 주소가 없으면 가게 주소로 지도 링크를 만든다.
  const shopId = track.shop.id;
  const extra = {
    mapUrl: shopMapUrl(shopId, ctx.maps, ctx.addrs),
    address: shopAddress(shopId, ctx.addrs),
    reviewUrl: shopReviewUrl(shopId, ctx.reviews),
  };
  for (const [key, value] of Object.entries(extra)) {
    if (value) track.shop = { ...track.shop, [key]: value };
  }
  if (!contactChecked && since !== null && since === track.updatedAt) return { unchanged: true };
  return { track };
}

// 운영 함수가 아는 op 전부. 여기에 쓰는 op를 넣지 않는다(tests/handler.test.mjs가 지킨다).
export const OPS = { track_get: trackGet };

/* ───────── 입구 ───────── */

/* config = { shopPhones, shopMaps, shopAddrs, shopReviews (각각 { geumi, mokgam }), allowedOrigins: [...] }
 * 돌려주는 함수: handle(request, { ip }) → Response */
export function createHandler({ store, now = Date.now, config = {} }) {
  const phones = config.shopPhones || {};
  const maps = config.shopMaps || {};
  const addrs = config.shopAddrs || {};
  const reviews = config.shopReviews || {};
  const allowedOrigins = config.allowedOrigins || [];

  async function run(request, ip) {
    if (request.method !== "POST") fail(405, "method");
    if (!originAllowed(request, allowedOrigins)) fail(403, "bad_origin");
    const limit = await store.rateHit(rateKey(ip), RATE_WINDOW_SEC, RATE_MAX);
    if (!limit.ok) fail(429, "rate_limited", { retryAfter: limit.retryAfter });

    const body = parseJsonObject(await readBodyText(request));
    const opName = body.op;
    const isKnownOp = typeof opName === "string" && Object.hasOwn(OPS, opName);
    if (!isKnownOp) fail(400, "bad_request");

    const ctx = { store, now: now(), phones, maps, addrs, reviews };
    const result = await OPS[opName](ctx, body);
    return reply(200, { ok: true, ...result });
  }

  return async function handle(request, { ip } = {}) {
    const clientIp = ip || request.headers.get("x-nf-client-connection-ip") || "unknown";
    try {
      return await run(request, clientIp);
    } catch (err) {
      if (err instanceof ApiError) return reply(err.status, { error: err.code, ...err.extra });
      // 모르는 오류: 자세한 내용은 서버 기록에만, 손님에게는 코드만
      console.error("app api error:", err);
      return reply(500, { error: "server" });
    }
  };
}

/* 환경 변수 → config. 전화번호·지도 주소·가게 주소·리뷰 주소를 코드에 적지 않으려고 여기서 읽는다.
 * APP_SHOP_MAP_*·APP_SHOP_REVIEW_*는 https 주소만 쓴다(아니면 ""로 바꿔 버튼을 숨김).
 * APP_SHOP_ADDR_*는 그냥 글자(앞뒤 빈칸을 떼고 100자까지). 지도 주소가 없으면 이걸로 지도 링크를 만든다.
 * APP_ALLOWED_ORIGINS는 쉼표로 나눈 목록(3단계 앱 껍데기용). */
export function configFromEnv(env) {
  const origins = String(env.APP_ALLOWED_ORIGINS || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter((origin) => origin !== "");
  return {
    shopPhones: {
      geumi: env.APP_SHOP_PHONE_GEUMI || "",
      mokgam: env.APP_SHOP_PHONE_MOKGAM || "",
    },
    shopMaps: {
      geumi: env.APP_SHOP_MAP_GEUMI || "",
      mokgam: env.APP_SHOP_MAP_MOKGAM || "",
    },
    shopAddrs: {
      geumi: env.APP_SHOP_ADDR_GEUMI || "",
      mokgam: env.APP_SHOP_ADDR_MOKGAM || "",
    },
    shopReviews: {
      geumi: env.APP_SHOP_REVIEW_GEUMI || "",
      mokgam: env.APP_SHOP_REVIEW_MOKGAM || "",
    },
    allowedOrigins: origins,
  };
}
