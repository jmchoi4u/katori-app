import { test } from "node:test";
import assert from "node:assert/strict";
import { SAMPLE_TOKEN, hashToken, looksLikeToken, makeToken } from "../netlify/lib/token.mjs";

test("만든 토큰은 43글자이고 모양 검사를 통과한다", () => {
  const token = makeToken();
  assert.equal(token.length, 43);
  assert.ok(looksLikeToken(token));
});

test("토큰은 만들 때마다 다르다", () => {
  assert.notEqual(makeToken(), makeToken());
});

test("해시는 SHA-256 hex(64글자)이고 같은 토큰이면 같다", () => {
  const token = makeToken();
  const hash = hashToken(token);
  assert.match(hash, /^[0-9a-f]{64}$/);
  assert.equal(hashToken(token), hash);
  assert.notEqual(hash, token);
});

test("모양이 틀린 토큰은 거른다", () => {
  const good = makeToken();
  assert.equal(looksLikeToken(good.slice(0, 42)), false); // 짧음
  assert.equal(looksLikeToken(`${good}A`), false); // 김
  assert.equal(looksLikeToken(`${good.slice(0, 42)}=`), false); // 허용 안 된 글자
  assert.equal(looksLikeToken(`${good.slice(0, 42)}/`), false);
  assert.equal(looksLikeToken(123), false);
  assert.equal(looksLikeToken(null), false);
  assert.equal(looksLikeToken(SAMPLE_TOKEN), false); // 견본은 handler가 따로 본다
});
