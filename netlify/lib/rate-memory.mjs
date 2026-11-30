/* 횟수 제한을 "이 함수 인스턴스의 메모리"에서 세는 작은 도구.
 * 메모리 저장소와 Supabase 저장소가 같이 쓴다(docs/API.md 4-2절: DB 왕복을 줄이려고 메모리에서 센다).
 * 인스턴스가 여럿이면 각자 세서 느슨해진다. 토큰이 256비트라 추측 공격용이 아니라 남용 막기용이다.
 *
 * 고정 창(window) 방식: 창이 열린 뒤 windowSec초 안에 max번까지 허용.
 * 넘으면 창이 닫힐 때까지 남은 초를 retryAfter로 알려 준다. */

const MAX_KEYS_BEFORE_CLEANUP = 5000;

export function createRateCounter({ now = Date.now } = {}) {
  const hits = new Map(); // 횟수 제한 열쇠 → { startMs, count }

  async function rateHit(key, windowSec, max) {
    const nowMs = now();
    const windowMs = windowSec * 1000;
    if (hits.size > MAX_KEYS_BEFORE_CLEANUP) forgetOldHits(nowMs, windowMs);
    let entry = hits.get(key);
    if (!entry || nowMs - entry.startMs >= windowMs) {
      entry = { startMs: nowMs, count: 0 };
      hits.set(key, entry);
    }
    entry.count += 1;
    if (entry.count <= max) return { ok: true, retryAfter: 0 };
    const leftMs = entry.startMs + windowMs - nowMs;
    return { ok: false, retryAfter: Math.max(1, Math.ceil(leftMs / 1000)) };
  }

  // 기록이 너무 쌓이면 끝난 창은 버린다(오래 켜 둔 서버의 메모리가 계속 늘지 않게)
  function forgetOldHits(nowMs, windowMs) {
    for (const [key, entry] of hits) {
      if (nowMs - entry.startMs >= windowMs) hits.delete(key);
    }
  }

  return rateHit;
}
