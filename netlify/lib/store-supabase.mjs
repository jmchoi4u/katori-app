/* Supabase 저장소 — 2단계 운영용. 손님앱은 "읽기 전용"이다(docs/API.md 4-2절).
 *
 * 왜 이렇게 생겼나
 * - 의존성 0개를 지키려고 Supabase 라이브러리 대신 fetch로 PostgREST 주소를 직접 부른다.
 * - 쓰는 열쇠는 publishable key(힘이 약한 열쇠)다. 이 열쇠로는 표 app_tracks를 직접 못 읽고,
 *   기본 app_track_by_hash 또는 선택한 공개 업무번호 포함 조회만 호출한다. 그 함수는 손님에게 보여도 되는 칸만 돌려준다.
 * - 그래서 여기서 받는 줄에는 id·hidden_at·memo·staff_id가 없다. handler와 publicView는 그런 줄로도 돈다
 *   (tests/store-supabase.test.mjs가 지킨다).
 * - insert·update는 직원 앱만 한다. 여기서는 부르면 바로 오류를 던진다(실수로 쓰는 코드를 넣지 않게).
 * - 횟수 제한(rateHit)은 DB에 묻지 않고 메모리에서 센다(rate-memory.mjs).
 *
 * 오류 글에는 주소·열쇠·Supabase가 돌려준 본문을 넣지 않는다.
 * handler는 이 오류를 모르는 오류로 보고 손님에게 500 { error: "server" }만 돌려준다. */

import { createRateCounter } from "./rate-memory.mjs";

const DEFAULT_TIMEOUT_MS = 8000; // Supabase가 멈춰도 손님 화면이 오래 기다리지 않게
const TOKEN_HASH_PATTERN = /^[0-9a-f]{64}$/; // SHA-256 hex (supabase.sql의 check와 같다)

// 주소 끝의 / 를 뗀다("https://x.supabase.co/" → "https://x.supabase.co")
function trimSlash(url) {
  return String(url).replace(/\/+$/, "");
}

/* Supabase에 묻다가 생긴 오류. 글에는 "무엇이 틀렸나"만 담는다(열쇠·주소 없음).
 * upstreamStatus는 테스트와 서버 기록에서 원인을 볼 수 있게 숫자만 남긴다. */
export class SupabaseReadError extends Error {
  constructor(reason, upstreamStatus = null) {
    super(`Supabase 읽기 실패: ${reason}`);
    this.name = "SupabaseReadError";
    this.upstreamStatus = upstreamStatus;
  }
}

// async라서 "await store.insert()"처럼 불러도 다른 저장소와 똑같이 거절된 약속(Promise)으로 온다
async function refuseWrite() {
  throw new Error("손님앱은 쓰지 않는다: 진행 건을 만들고 고치는 일은 직원 앱이 한다");
}

export function createSupabaseStore({ url, key, businessContact = false, fetchImpl = fetch, timeoutMs = DEFAULT_TIMEOUT_MS, now = Date.now }) {
  const rpcUrl = `${trimSlash(url)}/rest/v1/rpc/${businessContact ? "app_track_with_contact" : "app_track_by_hash"}`;
  const rateHit = createRateCounter({ now });

  // 요청 하나 보내기. 인터넷 오류·시간 초과는 원래 오류 대신 깨끗한 오류로 바꾼다
  // (원래 오류에는 주소가 들어 있을 수 있어서 cause로도 붙이지 않는다).
  async function postRpc(body, target = rpcUrl) {
    try {
      return await fetchImpl(target, {
        method: "POST",
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (err) {
      const timedOut = err?.name === "TimeoutError" || err?.name === "AbortError";
      throw new SupabaseReadError(timedOut ? "시간 초과" : "연결 안 됨");
    }
  }

  // 응답 본문을 배열로 읽는다. 200이 아니거나 모양이 이상하면 오류.
  async function readRows(res) {
    if (res.status !== 200) throw new SupabaseReadError(`상태 ${res.status}`, res.status);
    let rows;
    try {
      rows = await res.json();
    } catch {
      throw new SupabaseReadError("본문이 JSON이 아님", res.status);
    }
    if (!Array.isArray(rows)) throw new SupabaseReadError("본문이 배열이 아님", res.status);
    return rows;
  }

  async function findByTokenHash(hash) {
    // handler는 늘 hashToken()의 결과를 넘긴다. 그래도 모양이 틀리면 DB에 묻지 않고 "없음"으로 본다.
    if (typeof hash !== "string" || !TOKEN_HASH_PATTERN.test(hash)) return null;
    let res = await postRpc({ p_hash: hash });
    if (businessContact && [403,404].includes(res.status)) {
      // 배포 순서가 엇갈려도 기존 읽기 전용 조회로만 되돌아간다.
      res = await postRpc({ p_hash: hash }, rpcUrl.replace(/app_track_with_contact$/, "app_track_by_hash"));
    }
    const rows = await readRows(res);
    return rows.length > 0 ? rows[0] : null;
  }

  return {
    findByTokenHash,
    insert: refuseWrite,
    update: refuseWrite,
    rateHit,
  };
}
