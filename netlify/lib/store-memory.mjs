/* 메모리 저장소 — 1단계와 테스트용. 서버를 끄면 다 사라진다.
 * 2단계의 Supabase 저장소도 아래 네 함수를 똑같은 모양으로 내준다(docs/API.md 4절):
 *   findByTokenHash(hash) → 줄 또는 null
 *   insert(row)           → 줄
 *   update(id, patch)     → 줄
 *   rateHit(key, windowSec, max) → { ok, retryAfter }
 * listAll()은 개발 서버의 연습 화면만 쓴다(운영 저장소에는 없음).
 *
 * 줄을 넣고 꺼낼 때마다 structuredClone으로 복사한다.
 * 밖에서 받은 객체를 고쳐도 저장된 값이 몰래 바뀌지 않게(진짜 DB처럼). */

import { createRateCounter } from "./rate-memory.mjs";

export function createMemoryStore({ now = Date.now } = {}) {
  const rows = new Map(); // id → 줄
  // 횟수 제한은 Supabase 저장소와 같은 도구로 센다(rate-memory.mjs)
  const rateHit = createRateCounter({ now });

  async function findByTokenHash(hash) {
    for (const row of rows.values()) {
      if (row.token_hash === hash) return structuredClone(row);
    }
    return null;
  }

  async function insert(row) {
    if (rows.has(row.id)) throw new Error("duplicate id");
    rows.set(row.id, structuredClone(row));
    return structuredClone(row);
  }

  async function update(id, patch) {
    const old = rows.get(id);
    if (!old) throw new Error("no such row");
    const changed = { ...old, ...structuredClone(patch) };
    rows.set(id, changed);
    return structuredClone(changed);
  }

  async function listAll() {
    return [...rows.values()].map((row) => structuredClone(row));
  }

  return { findByTokenHash, insert, update, rateHit, listAll };
}
