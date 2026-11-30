// 내 차 목록(localStorage) 시험. 진짜 localStorage 대신 가짜 storage를 넣는다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_TRACKS, STORAGE_KEY, cleanSnapshot, createSavedStore, sinceForSnapshot, sortForDisplay, upsertEntry } from '../public/assets/saved.mjs';

// Map으로 흉내 낸 localStorage
function fakeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => { map.set(key, String(value)); },
    removeItem: (key) => { map.delete(key); },
    raw: map,
  };
}

// 무엇을 하든 예외를 던지는 storage (사생활 보호 모드 흉내)
const blockedStorage = {
  getItem() { throw new Error('SecurityError'); },
  setItem() { throw new Error('SecurityError'); },
  removeItem() { throw new Error('SecurityError'); },
};

// 43글자 토큰 만들기: 끝 두 글자만 다르게
const token = (n) => 'T'.repeat(41) + String(n).padStart(2, '0');

function entry(n, extra = {}) {
  return { token: token(n), car: `차${n}`, plateTail: '1234', shopName: '금이점', stepName: '수리', closed: false, checkedAt: 1000 + n, ...extra };
}

test('저장하고 다시 읽는다 (키는 katori.tracks)', () => {
  const storage = fakeStorage();
  const store = createSavedStore(storage);
  store.remember(entry(1));
  assert.ok(storage.raw.has(STORAGE_KEY));
  const list = store.list();
  assert.equal(list.length, 1);
  assert.deepEqual(list[0], entry(1));
});

test('최대 10건, 넘으면 가장 오래전에 본 것부터 빠진다', () => {
  const store = createSavedStore(fakeStorage());
  for (let n = 1; n <= 12; n += 1) store.remember(entry(n));
  const tokens = store.list().map((item) => item.token);
  assert.equal(tokens.length, MAX_TRACKS);
  assert.ok(!tokens.includes(token(1)));
  assert.ok(!tokens.includes(token(2)));
  assert.ok(tokens.includes(token(12)));
});

test('같은 토큰은 새 줄을 만들지 않고 값을 바꾼다', () => {
  const store = createSavedStore(fakeStorage());
  store.remember(entry(1));
  store.remember(entry(2));
  store.remember(entry(1, { stepName: '도장', checkedAt: 9999 }));
  const list = store.list();
  assert.equal(list.length, 2);
  assert.equal(list[0].token, token(1));
  assert.equal(list[0].stepName, '도장');
});

test('찾아간 건은 아래로, 나머지는 최근 확인 순', () => {
  const sorted = sortForDisplay([
    entry(1, { closed: true, checkedAt: 5000 }),
    entry(2, { checkedAt: 100 }),
    entry(3, { checkedAt: 300 }),
  ]);
  assert.deepEqual(sorted.map((item) => item.token), [token(3), token(2), token(1)]);
});

test('한 건 지우기', () => {
  const store = createSavedStore(fakeStorage());
  store.remember(entry(1));
  store.remember(entry(2));
  store.remove(token(1));
  assert.deepEqual(store.list().map((item) => item.token), [token(2)]);
});

test('견본·모양이 틀린 토큰은 저장하지 않는다', () => {
  const store = createSavedStore(fakeStorage());
  store.remember({ ...entry(1), token: 'sample' });
  store.remember({ ...entry(1), token: 'short' });
  assert.equal(store.list().length, 0);
  assert.equal(upsertEntry([], { token: '<script>' }).length, 0);
});

test('localStorage가 막혀 있어도 예외 없이 빈 목록', () => {
  const store = createSavedStore(blockedStorage);
  assert.doesNotThrow(() => store.remember(entry(1)));
  assert.deepEqual(store.list(), []);
  assert.equal(store.remove(token(1)), false);
  assert.equal(store.available(), false);
  assert.equal(createSavedStore(null).available(), false);
});

test('저장된 값이 깨져 있으면 무시하고, 이상한 줄만 버린다', () => {
  assert.deepEqual(createSavedStore(fakeStorage({ [STORAGE_KEY]: '{깨진 json' })).list(), []);
  assert.deepEqual(createSavedStore(fakeStorage({ [STORAGE_KEY]: '{"a":1}' })).list(), []);
  const mixed = JSON.stringify([entry(1), null, { token: 'x' }, 'text']);
  assert.equal(createSavedStore(fakeStorage({ [STORAGE_KEY]: mixed })).list().length, 1);
});

test('긴 글은 잘라서 저장한다', () => {
  const store = createSavedStore(fakeStorage());
  store.remember(entry(1, { car: '가'.repeat(100), plateTail: '123456' }));
  const [saved] = store.list();
  assert.equal(saved.car.length, 40);
  assert.equal(saved.plateTail, '1234');
});

// ── 가게 이용 안내·문 번호·입금 계좌는 폰에 저장하지 않는다 (PLAYBOOK A4 【2판】) ──

function readyTrack() {
  return {
    sample: false, car: '차', state: 'ready', steps: [{ id: 'ready', name: '다 됐어요' }], currentIndex: 0,
    updatedAt: '2026-11-28T05:00:00.000Z',
    guide: '주차는 건물 뒤에 해 주세요', doorCode: '4321', pay: { bank: '은행', holder: '카토리', number: '000-000000-00' },
  };
}

test('저장본에는 guide·doorCode·pay를 빼고 저장한다', () => {
  const storage = fakeStorage();
  const store = createSavedStore(storage);
  store.remember(entry(1, { track: readyTrack() }));
  const raw = storage.raw.get(STORAGE_KEY);
  for (const secret of ['guide', 'doorCode', 'pay', '주차는', '4321', '000-000000-00', '카토리']) {
    assert.ok(!raw.includes(secret), `저장소에 "${secret}"가 있다`);
  }
  const snapshot = store.lastSeen(token(1)).track;
  assert.equal(snapshot.car, '차');
  assert.equal(snapshot.state, 'ready');
  assert.equal(Object.hasOwn(snapshot, 'pay'), false);
});

test('예전에 저장된 저장본에 계좌가 있어도 읽을 때 빼고, 다음 저장 때 지워진다', () => {
  const old = [{ ...entry(1), track: readyTrack() }];
  const storage = fakeStorage({ [STORAGE_KEY]: JSON.stringify(old) });
  const store = createSavedStore(storage);
  assert.equal(Object.hasOwn(store.lastSeen(token(1)).track, 'doorCode'), false);
  store.remember(entry(2));
  assert.ok(!storage.raw.get(STORAGE_KEY).includes('000-000000-00'));
});

test('cleanSnapshot은 받은 track을 바꾸지 않는다', () => {
  const track = readyTrack();
  const kept = cleanSnapshot(track);
  assert.equal(track.doorCode, '4321');
  assert.equal(Object.hasOwn(kept, 'doorCode'), false);
});

test('진행 중·다 됨 저장본은 since 없이 묻는다(빠진 안내·계좌를 새로 받으려고), 그 밖엔 updatedAt', () => {
  const at = '2026-11-28T05:00:00.000Z';
  assert.equal(sinceForSnapshot({ state: 'ready', updatedAt: at }), '');
  assert.equal(sinceForSnapshot({ state: 'working', updatedAt: at }), '');
  assert.equal(sinceForSnapshot({ state: 'booked', updatedAt: at }), at);
  assert.equal(sinceForSnapshot({ state: 'canceled', updatedAt: at }), at);
  assert.equal(sinceForSnapshot({ state: 'closed', updatedAt: at }), at);
  assert.equal(sinceForSnapshot(null), '');
});
