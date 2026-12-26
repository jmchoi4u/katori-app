/* 운영 함수가 어떤 저장소를 쓸지 고른다(docs/API.md 4-2절 환경 변수 표).
 * - SUPABASE_URL과 SUPABASE_PUBLISHABLE_KEY가 둘 다 있으면 → Supabase 저장소(읽기 전용)
 * - 하나라도 없으면 → 빈 메모리 저장소(견본 sample만 보이고 나머지는 404)
 *
 * 함수 파일(netlify/functions/app.mjs)에서 떼어 낸 이유: 함수 파일은 불러오는 순간 환경 변수를 읽어서
 * 세 경우(둘 다/하나만/없음)를 따로 테스트하기 어렵다. 여기서는 env를 값으로 받으니 테스트가 쉽다.
 * 돌려주는 kind는 "어느 쪽을 골랐나"를 테스트가 확인하는 용도다. */

import { createMemoryStore } from "./store-memory.mjs";
import { createSupabaseStore } from "./store-supabase.mjs";

// 빈칸만 있는 값도 "없음"으로 본다(Netlify 화면에 실수로 빈칸을 넣었을 때)
function envValue(env, name) {
  return String(env[name] || "").trim();
}

export function storeFromEnv(env, { fetchImpl = fetch } = {}) {
  const url = envValue(env, "SUPABASE_URL");
  const key = envValue(env, "SUPABASE_PUBLISHABLE_KEY");
  if (url !== "" && key !== "") {
    return { kind: "supabase", store: createSupabaseStore({ url, key, fetchImpl, businessContact: envValue(env, "TRACK_PUBLIC_CONTACTS") === "1" }) };
  }
  return { kind: "memory", store: createMemoryStore() };
}
