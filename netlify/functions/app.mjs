/* Netlify 함수 입구(운영) — 저장소·시계·설정을 끼워서 handler를 부르기만 한다.
 * 규칙은 전부 netlify/lib에 있다. 주소 연결(/api/app → 이 함수)은 netlify.toml에 있다.
 *
 * 저장소 고르기(netlify/lib/store-from-env.mjs):
 *   SUPABASE_URL과 SUPABASE_PUBLISHABLE_KEY가 둘 다 있으면 → Supabase 저장소(2단계, 읽기 전용)
 *   하나라도 없으면 → "빈" 메모리 저장소(1단계와 같음)
 *     → 견본(sample) 토큰만 답하고, 나머지 토큰은 전부 404 not_found.
 * 어느 쪽이든 분당 횟수 제한은 이 함수 인스턴스 안에서만 센다(인스턴스가 여럿이면 각자 센다). */

import { configFromEnv, createHandler } from "../lib/handler.mjs";
import { storeFromEnv } from "../lib/store-from-env.mjs";

const { store } = storeFromEnv(process.env);

const handle = createHandler({
  store,
  now: Date.now,
  // APP_SHOP_PHONE_GEUMI, APP_SHOP_PHONE_MOKGAM, APP_SHOP_MAP_GEUMI, APP_SHOP_MAP_MOKGAM,
  // APP_SHOP_ADDR_GEUMI, APP_SHOP_ADDR_MOKGAM, APP_SHOP_REVIEW_GEUMI, APP_SHOP_REVIEW_MOKGAM, APP_ALLOWED_ORIGINS
  config: configFromEnv(process.env),
});

export default async (request, context) => handle(request, { ip: context?.ip });
