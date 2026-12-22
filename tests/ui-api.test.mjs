// api.mjs 시험: 가짜 fetch를 넣어서, 서버 응답이 화면용 네 가지 모양으로 바뀌는지 본다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { API_PATH, getTrack } from '../public/assets/api.mjs';

const TOKEN = 'A'.repeat(43);

// 부른 내용을 기록하고, 정해 둔 응답을 돌려주는 가짜 fetch
function fakeFetch(status, body, calls = []) {
  return async (url, options) => {
    calls.push({ url, options });
    const text = typeof body === 'string' ? body : JSON.stringify(body);
    return new Response(text, { status, headers: { 'Content-Type': 'application/json' } });
  };
}

test('POST /api/app 으로 op·token·since를 보낸다', async () => {
  const calls = [];
  await getTrack(TOKEN, '2026-11-28T01:00:00.000Z', { fetchImpl: fakeFetch(200, { ok: true, unchanged: true }, calls) });
  assert.equal(calls[0].url, API_PATH);
  assert.equal(calls[0].options.method, 'POST');
  assert.deepEqual(JSON.parse(calls[0].options.body), { op: 'track_get', token: TOKEN, since: '2026-11-28T01:00:00.000Z' });
});

test('since가 없으면 보내지 않는다', async () => {
  const calls = [];
  await getTrack(TOKEN, '', { fetchImpl: fakeFetch(200, { ok: true, track: {} }, calls) });
  assert.equal('since' in JSON.parse(calls[0].options.body), false);
});

test('성공 → track, 바뀐 것 없음 → unchanged', async () => {
  const track = { car: 'BMW 520i' };
  assert.deepEqual(await getTrack(TOKEN, '', { fetchImpl: fakeFetch(200, { ok: true, track }) }), { type: 'track', track });
  assert.deepEqual(await getTrack(TOKEN, 'x', { fetchImpl: fakeFetch(200, { ok: true, unchanged: true }) }), { type: 'unchanged' });
});

test('오류 → 코드만 꺼낸다(서버 문구는 버림)', async () => {
  const result = await getTrack(TOKEN, '', { fetchImpl: fakeFetch(404, { error: 'not_found', message: '서버 문구' }) });
  assert.deepEqual(result, { type: 'error', code: 'not_found', retryAfter: 0 });
  const gone = await getTrack(TOKEN, '', { fetchImpl: fakeFetch(410, { error: 'gone' }) });
  assert.equal(gone.code, 'gone');
});

test('429 → retryAfter 초를 함께', async () => {
  const result = await getTrack(TOKEN, '', { fetchImpl: fakeFetch(429, { error: 'rate_limited', retryAfter: 12 }) });
  assert.deepEqual(result, { type: 'error', code: 'rate_limited', retryAfter: 12 });
});

test('JSON이 아닌 오류 응답 → 상태 번호로 짐작', async () => {
  assert.equal((await getTrack(TOKEN, '', { fetchImpl: fakeFetch(502, '<html>bad gateway</html>') })).code, 'server');
  assert.equal((await getTrack(TOKEN, '', { fetchImpl: fakeFetch(404, 'nope') })).code, 'not_found');
});

test('인터넷이 끊김(fetch가 실패) → network', async () => {
  const offline = async () => { throw new TypeError('Failed to fetch'); };
  assert.deepEqual(await getTrack(TOKEN, '', { fetchImpl: offline }), { type: 'network' });
});

test('너무 오래 걸리면 끊고 network', async () => {
  // signal이 끊기면 reject하는 가짜 fetch
  const slow = (url, options) => new Promise((resolve, reject) => {
    options.signal.addEventListener('abort', () => reject(new Error('aborted')));
  });
  assert.deepEqual(await getTrack(TOKEN, '', { fetchImpl: slow, timeoutMs: 20 }), { type: 'network' });
});

test('머리말만 오고 내용이 안 오면 시간 제한에서 끊고 "network"로 돌려준다(안 그러면 다시 확인이 영영 돈다)', async () => {
  // 준비: 응답은 왔지만 본문은 끊길 때까지 안 오는 가짜 fetch
  const fetchImpl = async (_url, { signal }) => ({
    ok: true,
    status: 200,
    json: () => new Promise((_done, fail) => signal.addEventListener('abort', () => fail(new Error('aborted')))),
  });
  // 실행·확인
  assert.deepEqual(await getTrack(TOKEN, '', { fetchImpl, timeoutMs: 20 }), { type: 'network' });
});
