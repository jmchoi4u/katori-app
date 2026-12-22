// api.mjs — 서버(POST /api/app)에 묻는 곳은 여기 한 곳뿐이다.
//
// 왜 한 곳에?
// - 주소·머리말·시간 제한을 한 번만 정하면 된다.
// - 응답을 늘 같은 네 가지 모양으로 바꿔서 돌려준다. 화면 쪽은 이 네 가지만 알면 된다.
//     { type: 'track', track }        새 내용
//     { type: 'unchanged' }           since와 같아서 바뀐 게 없음
//     { type: 'error', code, retryAfter }   서버가 오류 코드를 보냄 (docs/API.md 1번)
//     { type: 'network' }             인터넷이 끊겼거나 너무 오래 걸림
// - fetchImpl을 바깥에서 넣을 수 있어서, 테스트에서 가짜 fetch로 시험할 수 있다.

export const API_PATH = '/api/app';
const TIMEOUT_MS = 15 * 1000;

export async function getTrack(token, since, { fetchImpl = globalThis.fetch, timeoutMs = TIMEOUT_MS } = {}) {
  const body = { op: 'track_get', token };
  if (since) body.since = since;

  // 너무 오래 기다리지 않게 시간 제한을 건다(지하 주차장처럼 신호가 약할 때).
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let response;
  let data;
  try {
    response = await fetchImpl(API_PATH, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      cache: 'no-store',
      credentials: 'omit',
      signal: controller.signal,
    });
    data = await readJson(response); // 내용까지 다 받을 때까지 시간 제한을 건다(머리말만 오고 끊기는 일이 있다)
    if (controller.signal.aborted) return { type: 'network' };
  } catch {
    return { type: 'network' };
  } finally {
    clearTimeout(timer);
  }

  if (response.ok && data && data.ok === true) {
    if (data.unchanged === true) return { type: 'unchanged' };
    if (data.track && typeof data.track === 'object') return { type: 'track', track: data.track };
    return { type: 'error', code: 'server', retryAfter: 0 };
  }
  // 코드만 쓴다. 서버가 함께 보낸 문구가 있어도 화면에 내보내지 않는다.
  const code = data && typeof data.error === 'string' ? data.error : codeFromStatus(response.status);
  const retryAfter = data && Number.isFinite(data.retryAfter) ? data.retryAfter : 0;
  return { type: 'error', code, retryAfter };
}

async function readJson(response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

// JSON이 아닌 응답(예: 중간 프록시의 오류 화면)일 때 상태 번호로 코드를 짐작한다.
function codeFromStatus(status) {
  if (status === 404) return 'not_found';
  if (status === 410) return 'gone';
  if (status === 429) return 'rate_limited';
  if (status === 400) return 'bad_request';
  return 'server';
}
