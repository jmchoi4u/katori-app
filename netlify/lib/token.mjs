/* 손님 링크의 토큰 — 이게 곧 열쇠다(로그인 없음).
 * 32바이트 무작위 값을 base64url로 바꾸면 늘 43글자가 된다.
 * 저장소에는 토큰 원문 대신 SHA-256 해시만 둔다. DB가 새어도 링크를 다시 만들 수 없게. */

import { createHash, createHmac, randomBytes } from "node:crypto";

export const SAMPLE_TOKEN = "sample";
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const MIN_SECRET_LENGTH = 32;

// 연습용(로컬 개발 서버): 그냥 무작위 토큰
export function makeToken() {
  return randomBytes(32).toString("base64url");
}

/* 운영용: 진행 건 번호(id)와 서버만 아는 비밀 값으로 토큰을 "계산"한다(HMAC-SHA256 → 43글자).
 * 왜 무작위가 아니라 계산인가: 저장소에는 해시만 두는데, 손님이 문자를 지웠을 때
 * 직원이 같은 링크를 다시 보내 줄 수 있어야 해서. 비밀 값과 id만 있으면 언제든 같은 토큰이 나온다.
 * 비밀 값이 없거나 짧으면 null — 부르는 쪽이 "아직 설정 안 됨"으로 처리한다. */
export function linkToken(secret, trackId) {
  const secretOk = typeof secret === "string" && secret.length >= MIN_SECRET_LENGTH;
  const idOk = typeof trackId === "string" && trackId !== "";
  if (!secretOk || !idOk) return null;
  return createHmac("sha256", secret).update(`track-link|${trackId}`).digest("base64url");
}

export function hashToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

// 모양만 본다(43글자, 허용 글자만). 진짜 있는 토큰인지는 저장소가 판단한다.
export function looksLikeToken(value) {
  return typeof value === "string" && TOKEN_PATTERN.test(value);
}
