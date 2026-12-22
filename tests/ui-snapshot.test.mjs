// 저장본(다시 열 때 먼저 그리는 마지막 track) 시험 — saved.mjs의 track 칸과 lastSeen, 표시 문구.
// 진짜 localStorage 대신 가짜 storage를 넣는다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MAX_TRACKS, STORAGE_KEY, createSavedStore } from '../public/assets/saved.mjs';
import { SEOUL, checkedText } from '../public/assets/track-view.mjs';

function fakeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => { map.set(key, String(value)); },
    removeItem: (key) => { map.delete(key); },
    raw: map,
  };
}

const blockedStorage = {
  getItem() { throw new Error('SecurityError'); },
  setItem() { throw new Error('SecurityError'); },
  removeItem() { throw new Error('SecurityError'); },
};

// 글자 수가 limit을 넘는 값을 저장하려 하면 꽉 찬 것처럼 예외를 던지는 storage
function smallStorage(limit) {
  const storage = fakeStorage();
  const setItem = storage.setItem;
  storage.setItem = (key, value) => {
    if (String(value).length > limit) throw new Error('QuotaExceededError');
    setItem(key, value);
  };
  return storage;
}

const token = (n) => 'T'.repeat(41) + String(n).padStart(2, '0');

// 서버가 주는 track 모양(docs/API.md 2절)을 줄인 것
function track(extra = {}) {
  return {
    sample: false,
    shop: { id: 'mokgam', name: '금이점', does: '사고수리', phone: '031-000-0000' },
    kind: 'repair',
    kindName: '사고수리·정비',
    car: '현대 쏘나타',
    plateTail: '3456',
    steps: [
      { id: 'in', name: '입고', now: '차가 가게에 들어왔어요', doneAt: '2026-11-28T00:10:00.000Z' },
      { id: 'ready', name: '준비 끝', now: '다 됐어요', doneAt: null },
    ],
    current: 'in',
    currentIndex: 0,
    state: 'working',
    eta: null,
    delay: null,
    note: '',
    startedAt: '2026-11-28T00:10:00.000Z',
    updatedAt: '2026-11-28T00:10:00.000Z',
    closedAt: null,
    ...extra,
  };
}

function entry(n, extra = {}) {
  return { token: token(n), car: `차${n}`, plateTail: '3456', shopName: '금이점', stepName: '입고', closed: false, checkedAt: 1000 + n, track: track({ car: `차${n}` }), ...extra };
}

test('저장본을 저장하고 토큰으로 다시 꺼낸다 (서버 응답 그대로, 같은 키 katori.tracks)', () => {
  const storage = fakeStorage();
  const store = createSavedStore(storage);
  store.remember(entry(1));
  const seen = store.lastSeen(token(1));
  assert.deepEqual(seen, { track: track({ car: '차1' }), checkedAt: 1001 });
  assert.deepEqual([...storage.raw.keys()], [STORAGE_KEY]);
});

test('저장본이 없거나 모르는 토큰이면 null', () => {
  const store = createSavedStore(fakeStorage());
  store.remember(entry(1, { track: undefined }));
  assert.equal(store.lastSeen(token(1)), null);
  assert.equal(store.lastSeen(token(2)), null);
});

test('목록에서 지우면 저장본도 같이 지워진다', () => {
  const store = createSavedStore(fakeStorage());
  store.remember(entry(1));
  store.remember(entry(2));
  store.remove(token(1));
  assert.equal(store.lastSeen(token(1)), null);
  assert.ok(store.lastSeen(token(2)));
});

test('10건을 넘겨 밀려난 건은 저장본도 같이 밀려난다', () => {
  const storage = fakeStorage();
  const store = createSavedStore(storage);
  for (let n = 1; n <= MAX_TRACKS + 1; n += 1) store.remember(entry(n));
  assert.equal(store.lastSeen(token(1)), null);
  assert.ok(store.lastSeen(token(MAX_TRACKS + 1)));
  // 디스크(localStorage)에도 밀려난 건의 내용이 남아 있지 않다
  assert.ok(!storage.raw.get(STORAGE_KEY).includes(token(1)));
});

test('견본은 저장본으로 남기지 않는다 (토큰이 sample이거나 track.sample이 true)', () => {
  const store = createSavedStore(fakeStorage());
  store.remember({ ...entry(1), token: 'sample', track: track({ sample: true }) });
  assert.equal(store.lastSeen('sample'), null);
  store.remember(entry(2, { track: track({ sample: true }) }));
  assert.equal(store.lastSeen(token(2)), null);
  assert.equal(store.list().length, 1); // 목록 줄은 남지만(토큰이 진짜 모양) 저장본은 없음
});

test('이상한 저장본(배열·단계 없음·너무 큼)은 버리고 목록 줄은 지킨다', () => {
  const store = createSavedStore(fakeStorage());
  store.remember(entry(1, { track: [1, 2] }));
  store.remember(entry(2, { track: { car: 'x' } }));
  store.remember(entry(3, { track: track({ note: '가'.repeat(20000) }) }));
  for (const n of [1, 2, 3]) assert.equal(store.lastSeen(token(n)), null, String(n));
  assert.equal(store.list().length, 3);
});

test('localStorage가 막혀 있어도 예외 없이 저장본 없음', () => {
  const store = createSavedStore(blockedStorage);
  assert.doesNotThrow(() => store.remember(entry(1)));
  assert.equal(store.lastSeen(token(1)), null);
  assert.equal(createSavedStore(null).lastSeen(token(1)), null);
});

test('저장 공간이 꽉 차면 저장본을 빼고 목록만이라도 저장한다', () => {
  const store = createSavedStore(smallStorage(600)); // 목록 한 줄은 들어가고 저장본까지는 안 들어가는 크기
  assert.equal(store.remember(entry(1)), true);
  assert.equal(store.list().length, 1);
  assert.equal(store.list()[0].car, '차1');
  assert.equal(store.lastSeen(token(1)), null);
});

test('저장 공간이 아예 없으면 false, 예외 없음', () => {
  const store = createSavedStore(smallStorage(5));
  assert.equal(store.remember(entry(1)), false);
  assert.deepEqual(store.list(), []);
});

test('목록 화면용 줄 모양은 그대로(저장본이 없으면 track 칸이 없다)', () => {
  const store = createSavedStore(fakeStorage());
  store.remember(entry(1, { track: undefined }));
  assert.equal(Object.hasOwn(store.list()[0], 'track'), false);
});

// ── 표시 문구 ──

const NOW = Date.UTC(2026, 10, 28, 5, 0, 0); // 한국 오후 2:00

test('저장본을 보여 주는 동안: "마지막 확인 ○○ · 새로 확인하고 있어요"', () => {
  assert.equal(checkedText(NOW - 60 * 1000, NOW, SEOUL, 'refreshing'), '마지막 확인 오후 1:59 · 새로 확인하고 있어요');
  const yesterday = NOW - 24 * 60 * 60 * 1000;
  assert.equal(checkedText(yesterday, NOW, SEOUL, 'refreshing'), '마지막 확인 어제 오후 2:00 · 새로 확인하고 있어요');
  assert.equal(checkedText(0, NOW, SEOUL, 'refreshing'), '새로 확인하고 있어요');
});

test('새 답이 오면 그 시각 "기준", 인터넷이 끊기면 저장해 둔 시각으로 "마지막 확인"', () => {
  assert.equal(checkedText(NOW, NOW, SEOUL, 'ok'), '오후 2:00 기준 · 저절로 바뀌어요');
  assert.equal(checkedText(NOW - 3 * 60 * 60 * 1000, NOW, SEOUL, 'offline'), '인터넷에 연결되면 바로 확인할게요 · 마지막 확인 오전 11:00');
});

// ── 진행 화면 스크립트의 순서(정적 검사) ──

test('track-page.mjs: 서버 요청을 저장본 그리기보다 먼저 보내고, 뒤로 가기 캐시 복원 때 다시 묻는다', () => {
  const js = readFileSync(new URL('../public/assets/track-page.mjs', import.meta.url), 'utf8');
  const startBody = js.slice(js.indexOf('function start()'), js.indexOf('function resetFor('));
  const ask = startBody.indexOf('getTrack(');
  const draw = startBody.indexOf('showSnapshot(snapshot)');
  const reset = startBody.indexOf('resetFor(');
  assert.ok(ask > 0 && draw > 0 && reset > 0);
  assert.ok(ask < reset && ask < draw, 'getTrack이 DOM을 만지는 resetFor·showSnapshot보다 앞');
  assert.match(js, /addEventListener\('pageshow'[\s\S]{0,80}event\.persisted/);
  assert.match(js, /saved\.remove\(state\.token\)/);
});
