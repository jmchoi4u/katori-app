/* Supabase 확인 스크립트 — 대표가 supabase.sql을 실행하고 환경 변수를 넣은 뒤 직접 돌린다.
 *   SUPABASE_URL=... SUPABASE_PUBLISHABLE_KEY=... npm run check:supabase
 *
 * 두 가지를 본다(손님앱이 쓰는 그 열쇠 = publishable key로).
 *   ① 없는 해시로 함수 app_track_by_hash를 부르면 빈 결과가 온다   → 함수가 있고, 이 열쇠로 부를 수 있다
 *   ② 같은 열쇠로 표 app_tracks를 직접 읽으려 하면 막힌다           → 손님앱 열쇠로는 표를 통째로 못 본다
 *      (권한 오류 401·403이나 빈 배열이면 통과, 줄이 하나라도 나오면 실패)
 *
 * 주소·열쇠·Supabase가 돌려준 본문은 절대 찍지 않는다. "통과/실패"와 짧은 이유만 찍는다.
 * 하나라도 실패하면 끝 상태 코드 1(스크립트에서 확인하기 쉽게).
 * 이 파일은 _dev/에 있어서 배포되지 않는다. */

import { createSupabaseStore } from "../netlify/lib/store-supabase.mjs";

const NO_SUCH_HASH = "0".repeat(64); // 토큰 해시는 SHA-256이라 이 값이 나올 일은 사실상 없다
const TIMEOUT_MS = 8000;

function readEnv() {
  const url = String(process.env.SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const key = String(process.env.SUPABASE_PUBLISHABLE_KEY || "").trim();
  return { url, key };
}

// ① 함수 부르기 — 운영 함수와 똑같은 저장소 코드를 쓴다
async function checkFunction(url, key) {
  const store = createSupabaseStore({ url, key });
  try {
    const row = await store.findByTokenHash(NO_SUCH_HASH);
    if (row === null) return { ok: true, why: "빈 결과" };
    return { ok: false, why: "없는 해시인데 줄이 나왔다" };
  } catch (err) {
    // 저장소의 오류 글에는 주소·열쇠가 없다(상태 번호·시간 초과 정도만)
    return { ok: false, why: `${err.message} (SQL을 실행했나? 주소·열쇠가 맞나?)` };
  }
}

// ② 표 직접 읽기 — 막혀야 통과
async function checkTableBlocked(url, key) {
  let res;
  try {
    res = await fetch(`${url}/rest/v1/app_tracks?select=shop&limit=1`, {
      headers: { apikey: key, Authorization: `Bearer ${key}`, Accept: "application/json" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    return { ok: false, why: "연결 안 됨 또는 시간 초과" };
  }
  if (res.status === 401 || res.status === 403) return { ok: true, why: `권한 오류 ${res.status}로 막힘` };
  if (res.status === 404) return { ok: false, why: "표를 못 찾음 (SQL을 실행했나?)" };
  if (res.status !== 200) return { ok: false, why: `예상 밖 상태 ${res.status}` };
  const rows = await res.json().catch(() => null);
  if (Array.isArray(rows) && rows.length === 0) return { ok: true, why: "빈 배열 (줄이 안 보임)" };
  return { ok: false, why: "표의 줄이 보인다! RLS·revoke를 확인해야 함" };
}

function print(label, result) {
  console.log(`${result.ok ? "통과" : "실패"}  ${label} — ${result.why}`);
}

async function main() {
  const { url, key } = readEnv();
  if (url === "" || key === "") {
    console.log("실패  SUPABASE_URL과 SUPABASE_PUBLISHABLE_KEY를 환경 변수로 넣고 다시 돌려 주세요");
    process.exitCode = 1;
    return;
  }
  const fnResult = await checkFunction(url, key);
  print("① 함수 app_track_by_hash(없는 해시) → 빈 결과", fnResult);
  const tableResult = await checkTableBlocked(url, key);
  print("② 같은 열쇠로 표 app_tracks 직접 읽기 → 막힘", tableResult);
  if (!fnResult.ok || !tableResult.ok) process.exitCode = 1;
}

await main();
