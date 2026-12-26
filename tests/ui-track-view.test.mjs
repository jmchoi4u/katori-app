// 진행 화면의 순수 함수 시험. 시각(now)과 시간대를 고정해서 언제 돌려도 같은 결과가 나오게 한다.
// 기준 시각: 2026-11-28(토) 한국 오후 2:00 = UTC 05:00
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SEOUL,
  bodyShape,
  buildTrackView,
  checkedText,
  errorView,
  formatAppointment,
  formatClock,
  formatEta,
  formatMoment,
  formatRemaining,
  isTokenShape,
  listStepName,
  nextCheckDelay,
  UNDO_WINDOW_MS,
  readToken,
  safeMapUrl,
  splitWhen,
  telHref,
} from '../public/assets/track-view.mjs';
import { STAGE_SETS } from '../netlify/lib/stages.mjs';
import { UNDO_PICKUP_MS } from '../netlify/lib/track.mjs';

const NOW = Date.parse('2026-11-28T05:00:00.000Z');
const HOUR = 3600 * 1000;
const TOKEN = 'Abcdefghij_klmnopqrst-uvwxyz0123456789ABCDE'; // 43글자

// docs/API.md 2번의 응답 예시와 같은 모양
function sampleTrack(overrides = {}) {
  return {
    sample: false,
    shop: { id: 'mokgam', name: '금이점', does: '사고수리·보험수리·정비', phone: '031-000-0000' },
    kind: 'repair',
    kindName: '사고수리·정비',
    car: 'BMW 520i',
    plateTail: '4567',
    steps: [
      { id: 'in', name: '입고', now: '차가 가게에 들어왔어요', doneAt: '2026-11-28T00:10:00.000Z' },
      { id: 'check', name: '점검', now: '어디를 고칠지 살펴보고 있어요', doneAt: '2026-11-28T01:00:00.000Z' },
      { id: 'body', name: '수리', now: '지금 수리하고 있어요', doneAt: '2026-11-28T02:00:00.000Z' },
      { id: 'paint', name: '도장', now: '지금 도장하고 있어요', doneAt: null },
      { id: 'finish', name: '마무리', now: '마무리하고 꼼꼼히 살펴보고 있어요', doneAt: null },
      { id: 'ready', name: '준비 끝', now: '다 됐어요. 찾으러 오시면 돼요', doneAt: null },
    ],
    current: 'body',
    currentIndex: 2,
    state: 'working',
    eta: '2026-11-28T08:00:00.000Z',
    delay: null,
    note: '범퍼 안쪽도 같이 보고 있어요.',
    startedAt: '2026-11-28T00:10:00.000Z',
    updatedAt: '2026-11-28T02:00:00.000Z',
    closedAt: null,
    ...overrides,
  };
}

// ── 끝나는 시각 ──

test('eta가 오늘이면 "오늘 오후 5시쯤"과 남은 시간', () => {
  const eta = formatEta('2026-11-28T08:00:00.000Z', NOW, SEOUL);
  assert.equal(eta.when, '오늘 오후 5시쯤');
  assert.equal(eta.left, '약 3시간 남았어요');
  assert.equal(eta.overdue, false);
});

test('eta가 내일이면 "내일 오전 11시쯤"', () => {
  assert.equal(formatEta('2026-11-29T02:00:00.000Z', NOW, SEOUL).when, '내일 오전 11시쯤');
});

test('eta가 모레 이후면 "11월 30일(월) 오후 3시쯤"', () => {
  assert.equal(formatEta('2026-11-30T06:00:00.000Z', NOW, SEOUL).when, '11월 30일(월) 오후 3시쯤');
});

test('eta가 해를 넘기면 연도를 붙인다', () => {
  assert.equal(formatEta('2027-01-02T01:00:00.000Z', NOW, SEOUL).when, '2027년 1월 2일(토) 오전 10시쯤');
});

test('분이 있으면 "오후 2시 30분쯤"', () => {
  const eta = formatEta('2026-11-28T05:30:00.000Z', NOW, SEOUL);
  assert.equal(eta.when, '오늘 오후 2시 30분쯤');
  assert.equal(eta.left, '약 30분 남았어요');
});

test('끝나는 시각은 10분 단위로 반올림해서 말한다', () => {
  assert.equal(formatEta('2026-11-28T08:02:00.000Z', NOW, SEOUL).when, '오늘 오후 5시쯤');
  assert.equal(formatEta('2026-11-28T08:26:00.000Z', NOW, SEOUL).when, '오늘 오후 5시 30분쯤');
  // 자정 직전은 반올림하면 다음 날이 된다
  assert.equal(formatEta('2026-11-28T14:57:00.000Z', NOW, SEOUL).when, '내일 오전 12시쯤');
});

test('오늘/내일은 UTC가 아니라 한국 날짜로 가른다', () => {
  // 한국 밤 11:30, eta는 한국 다음 날 0:30 (UTC로는 둘 다 28일)
  const lateNight = Date.parse('2026-11-28T14:30:00.000Z');
  assert.equal(formatEta('2026-11-28T15:30:00.000Z', lateNight, SEOUL).when, '내일 오전 12시 30분쯤');
  // 같은 시각을 UTC 기준으로 보면 "오늘"
  assert.equal(formatEta('2026-11-28T15:30:00.000Z', lateNight, 'UTC').when, '오늘 오후 3시 30분쯤');
});

test('eta가 이미 지났으면 재촉 없이 "정성껏 작업하고 있어요"', () => {
  const eta = formatEta('2026-11-28T04:00:00.000Z', NOW, SEOUL);
  assert.equal(eta.when, '정성껏 작업하고 있어요');
  assert.equal(eta.left, '');
  assert.equal(eta.overdue, true);
});

test('eta가 없으면 "정해지면 여기에 보여 드릴게요"(시각이 정해져도 카톡은 안 가므로 알려 준다고 안 한다)', () => {
  assert.equal(formatEta(null, NOW, SEOUL).when, '끝나는 시각은 정해지면 여기에 보여 드릴게요');
  assert.equal(formatEta('이상한 값', NOW, SEOUL).hasEta, false);
});

test('남은 시간은 길수록 뭉뚱그린다', () => {
  assert.equal(formatRemaining(10 * 60 * 1000), '곧 끝나요');
  assert.equal(formatRemaining(42 * 60 * 1000), '약 40분 남았어요');
  assert.equal(formatRemaining(58 * 60 * 1000), '약 1시간 남았어요');
  assert.equal(formatRemaining(1.5 * HOUR), '약 1시간 30분 남았어요');
  assert.equal(formatRemaining(2 * HOUR), '약 2시간 남았어요');
  assert.equal(formatRemaining(7.4 * HOUR), '약 7시간 남았어요');
  assert.equal(formatRemaining(30 * HOUR), '약 하루 남았어요');
  assert.equal(formatRemaining(60 * HOUR), '약 3일 남았어요');
  assert.equal(formatRemaining(0), '');
});

// ── 시각 글 ──

test('formatClock은 "오전 9:10" 모양', () => {
  assert.equal(formatClock('2026-11-28T00:10:00.000Z', SEOUL), '오전 9:10');
  assert.equal(formatClock('2026-11-28T03:05:00.000Z', SEOUL), '오후 12:05');
  assert.equal(formatClock('2026-11-28T15:00:00.000Z', SEOUL), '오전 12:00');
});

test('formatMoment는 오늘이면 시각만, 아니면 날을 붙인다', () => {
  assert.equal(formatMoment('2026-11-28T00:10:00.000Z', NOW, SEOUL), '오전 9:10');
  assert.equal(formatMoment('2026-11-27T09:00:00.000Z', NOW, SEOUL), '어제 오후 6:00');
  assert.equal(formatMoment('2026-11-26T09:00:00.000Z', NOW, SEOUL), '11월 26일(목) 오후 6:00');
});

test('마지막 확인 줄', () => {
  const at = NOW - 20 * 1000;
  assert.equal(checkedText(at, NOW, SEOUL), '오후 1:59 기준 · 저절로 바뀌어요');
  assert.equal(checkedText(NOW - 3 * 60 * 1000, NOW, SEOUL), '3분 전에 확인했어요 · 오후 1:57');
  assert.equal(checkedText(at, NOW, SEOUL, 'offline'), '인터넷에 연결되면 바로 확인할게요 · 마지막 확인 오후 1:59');
  assert.equal(checkedText(0, NOW, SEOUL), '');
});

// ── 진행 건 전체 ──

test('진행 중인 건을 화면 글로 바꾼다', () => {
  const view = buildTrackView(sampleTrack(), NOW, SEOUL);
  assert.equal(view.state, 'working');
  assert.equal(view.shopName, '금이점');
  assert.equal(view.car, 'BMW 520i');
  assert.equal(view.plateTail, '4567');
  assert.equal(view.headline, '지금 수리하고 있어요');
  assert.equal(view.etaLabel, '끝나는 시각');
  assert.equal(view.etaWhen, '오늘 오후 5시쯤');
  assert.equal(view.etaLeft, '약 3시간 남았어요');
  assert.deepEqual(view.steps.map((s) => s.status), ['done', 'done', 'current', 'todo', 'todo', 'todo']);
  assert.equal(view.steps[2].isCurrent, true);
  assert.equal(view.steps[0].srText, '1단계 입고, 끝남');
  assert.equal(view.stepCaption, '3 / 6단계 · 수리');
  assert.equal(view.nextCaption, '다음은 도장');
  assert.equal(view.note, '범퍼 안쪽도 같이 보고 있어요.');
  assert.equal(view.tel, 'tel:0310000000');
  assert.equal(view.etaKind, 'time');
  assert.equal(buildTrackView(sampleTrack({ eta: null }), NOW, SEOUL).etaKind, 'none');
});

test('진행 순서: 지난 단계는 시각, 지금 단계는 current, 남은 단계는 이름만. 마지막 단계 옆에는 카드와 같은 끝나는 시각', () => {
  const view = buildTrackView(sampleTrack(), NOW, SEOUL);
  assert.deepEqual(view.timeline.map((row) => [row.name, row.status, row.time]), [
    ['입고', 'done', '오전 9:10'],
    ['점검', 'done', '오전 10:00'],
    ['수리', 'current', '오전 11:00'],
    ['도장', 'todo', ''],
    ['마무리', 'todo', ''],
    ['준비 끝', 'todo', '오늘 오후 5시쯤'],
  ]);
  assert.equal(view.etaWhen, '오늘 오후 5시쯤', '카드의 시각과 똑같다');
});

test('진행 순서: 카드에 끝나는 시각이 없거나 이미 지났으면 마지막 단계 옆에도 시각을 쓰지 않는다', () => {
  for (const eta of [null, '2026-11-28T04:00:00.000Z']) {
    const { timeline } = buildTrackView(sampleTrack({ eta }), NOW, SEOUL);
    assert.deepEqual([timeline.at(-1).name, timeline.at(-1).time], ['준비 끝', ''], String(eta));
  }
});

test('진행 순서: 직원이 여러 단계를 한 번에 넘겨 시각이 똑같으면 마지막 단계에만 시각을 쓴다', () => {
  // 준비: 예약 뒤 "다 됐어요"를 한 번에 누른 건 — 입고·작업·다 됨의 시각이 전부 같다
  const jumped = '2026-11-28T04:03:00.000Z';
  const steps = BOOKED_STEPS.map((step) => (step.id === 'booked' ? step : { ...step, doneAt: jumped }));
  // 실행
  const view = buildTrackView(bookedTrack({ steps, state: 'ready', current: 'ready', currentIndex: 3 }), NOW, SEOUL);
  // 확인
  assert.deepEqual(view.timeline.map((row) => row.time), ['', '', '', '오후 1:03']);
  assert.ok(view.timeline.every((row) => row.status === 'done'));
});

test('진행 순서: 예약 줄에는 시각을 안 쓴다 — 직원이 적어 넣은 시각이라 예약한 시각으로 잘못 읽힌다', () => {
  const view = buildTrackView(bookedTrack(), NOW, SEOUL);
  assert.deepEqual(view.timeline[0], { name: '예약', status: 'current', time: '' });
});

test('진행 순서: 예약만 하고 취소했으면 보여 줄 기록이 없고, 맡긴 뒤 취소했으면 지난 단계만 남긴다', () => {
  assert.deepEqual(buildTrackView(bookedTrack({ state: 'canceled' }), NOW, SEOUL).timeline, []);
  const steps = BOOKED_STEPS.map((step) => (step.id === 'in' ? { ...step, doneAt: '2026-11-28T01:00:00.000Z' } : step));
  const cameIn = buildTrackView(bookedTrack({ steps, state: 'canceled', current: 'in', currentIndex: 1 }), NOW, SEOUL);
  assert.deepEqual(cameIn.timeline.map((row) => [row.name, row.status]), [['예약', 'done'], ['입고', 'done']]);
});

test('늦어짐이 있으면 옛 시각을 새 시각이라고 단정하지 않는다: "예상 완료 시각" + 오기 전에 전화', () => {
  // 준비: 직원이 늦어짐 이유만 적고 끝나는 시각은 안 바꾼 경우가 있다(화면은 구별할 수 없다)
  const delay = { note: '부품이 하루 늦게 와요', at: '2026-11-28T03:00:00.000Z' };
  // 실행
  const view = buildTrackView(sampleTrack({ delay }), NOW, SEOUL);
  const noPhone = buildTrackView(sampleTrack({ delay, shop: { name: '금이점', phone: '' } }), NOW, SEOUL);
  // 확인
  assert.equal(view.etaLabel, '예상 완료 시각');
  assert.equal(view.etaLeft, '찾으러 오시기 전에 전화 한 통 부탁드려요', '"약 3시간 남았어요"라고 하지 않는다');
  assert.equal(noPhone.etaLeft, '');
});

test('늦어졌다는 말과 이유는 어느 상태에서도 화면으로 내보내지 않는다(2026-12-22 재민: 부정적인 표현 없애기)', () => {
  const delay = { note: '부품이 하루 늦게 와요', at: null };
  const etas = [null, '2026-11-28T04:00:00.000Z', '2026-11-28T09:00:00.000Z'];
  for (const make of [sampleTrack, bookedTrack, readyTrack]) {
    for (const eta of etas) {
      const text = JSON.stringify(buildTrackView(make({ delay, eta }), NOW, SEOUL));
      assert.doesNotMatch(text, /늦|부품이 하루/, `${make.name} ${eta}`);
    }
  }
});

test('eta가 지났으면 큰 시각 대신 "정성껏 작업하고 있어요"', () => {
  const view = buildTrackView(sampleTrack({ eta: '2026-11-28T04:00:00.000Z' }), NOW, SEOUL);
  assert.equal(view.etaWhen, '정성껏 작업하고 있어요');
  assert.equal(view.etaLabel, '');
  assert.equal(view.overdue, true);
  assert.equal(view.etaKind, 'overdue');
});

test('준비 끝(ready)이면 모든 단계가 채워지고 끝난 시각', () => {
  const track = sampleTrack({ kind: 'wrap', state: 'ready', current: 'ready', currentIndex: 5, delay: { note: '늦음', at: null } });
  track.steps.forEach((step, i) => { step.doneAt = `2026-11-28T0${i}:30:00.000Z`; });
  const view = buildTrackView(track, NOW, SEOUL);
  assert.equal(view.state, 'ready');
  assert.equal(view.headline, '다 됐어요. 찾으러 오시면 돼요');
  assert.equal(view.etaWhen, '오후 2:30에 끝났어요');
  assert.ok(view.steps.every((s) => s.status === 'done'));
  assert.equal(view.nextCaption, '');
});

test('찾아감(closed)이면 감사 인사가 큰 줄, 단계 막대·다시 확인은 숨기고 찾아감 기록은 남긴다', () => {
  const track = sampleTrack({ state: 'closed', current: 'ready', currentIndex: 5, closedAt: '2026-11-28T04:40:00.000Z' });
  track.steps[5].doneAt = '2026-11-28T03:00:00.000Z';
  const view = buildTrackView(track, NOW, SEOUL);
  assert.equal(view.headline, '믿고 맡겨 주셔서 감사합니다');
  assert.equal(view.etaWhen, '오늘도 정말 좋은 하루 되세요 ☀️');
  assert.equal(view.showProgress, false, '이미 찾아간 차에 단계 막대는 필요 없다');
  assert.equal(view.showCheck, false, '더 바뀌지 않으니 다시 확인도 없다');
  assert.equal(view.timeline.at(-1).name, '찾아감');
  assert.equal(view.timeline.at(-1).time, '오후 1:40');
});

test('전화번호가 비면 전화 버튼 주소도 비운다', () => {
  const view = buildTrackView(sampleTrack({ shop: { name: '금이점', phone: '' } }), NOW, SEOUL);
  assert.equal(view.tel, '');
  assert.equal(telHref('031-000-0000'), 'tel:0310000000');
  assert.equal(telHref('javascript:alert(1)'), '', '숫자가 아니면 tel 주소를 만들지 않는다');
});

test('번호판이 없거나 칸이 비어도 깨지지 않는다', () => {
  const view = buildTrackView({ steps: [], state: 'working' }, NOW, SEOUL);
  assert.equal(view.plateTail, '');
  assert.equal(view.steps.length, 0);
  assert.equal(typeof view.headline, 'string');
});

// ── 토큰 ──

test('토큰 모양 검사', () => {
  assert.equal(isTokenShape(TOKEN), true);
  assert.equal(isTokenShape('sample'), true);
  assert.equal(isTokenShape(TOKEN.slice(1)), false);
  assert.equal(isTokenShape(TOKEN.slice(1) + '!'), false);
  assert.equal(isTokenShape(''), false);
});

test('#뒤에서 토큰을 읽는다', () => {
  assert.deepEqual(readToken({ pathname: '/t/', search: '', hash: '#' + TOKEN }), { token: TOKEN, replaceUrl: null });
  assert.deepEqual(readToken({ pathname: '/t/', search: '', hash: '#sample' }), { token: 'sample', replaceUrl: null });
  assert.equal(readToken({ pathname: '/t/', search: '', hash: '' }).token, '');
});

test('?k=로 오면 #로 옮긴 새 주소를 돌려준다', () => {
  assert.deepEqual(readToken({ pathname: '/t/', search: '?k=' + TOKEN, hash: '' }), {
    token: TOKEN,
    replaceUrl: '/t/#' + TOKEN,
  });
  // 다른 매개변수는 남기고 k만 지운다
  assert.equal(readToken({ pathname: '/t/', search: '?a=1&k=' + TOKEN, hash: '' }).replaceUrl, '/t/?a=1#' + TOKEN);
});

// ── 오류·다시 묻기 ──

test('오류 코드마다 쉬운 말이 있고, 모르는 코드도 기본 문구로', () => {
  assert.equal(errorView('not_found').title, '링크를 한 번 더 눌러 주세요');
  assert.equal(errorView('gone').title, '진행 기록 보관이 끝났어요');
  assert.match(errorView('rate_limited', 12).body, /12초 뒤/);
  assert.equal(errorView('rate_limited').retry, true);
  assert.equal(errorView('network').title, '인터넷 연결을 확인해 주세요');
  assert.equal(errorView('server').title, '잠시만 기다려 주세요');
  assert.equal(errorView('처음 보는 코드').title, '잠시만 기다려 주세요');
  assert.equal(errorView('not_found').retry, false);
});

test('다음에 다시 묻는 간격', () => {
  assert.equal(nextCheckDelay({ type: 'track' }, 'working'), 20000);
  assert.equal(nextCheckDelay({ type: 'unchanged' }, 'ready'), 20000);
  assert.equal(nextCheckDelay({ type: 'track' }, 'closed'), null, '찾아간 건은 그만 묻는다');
  assert.equal(nextCheckDelay({ type: 'network' }, 'working'), 20000);
  assert.equal(nextCheckDelay({ type: 'error', code: 'rate_limited', retryAfter: 7 }, 'working'), 7500);
  assert.equal(nextCheckDelay({ type: 'error', code: 'not_found' }, ''), null);
  assert.equal(nextCheckDelay({ type: 'error', code: 'gone' }, ''), null);
  assert.equal(nextCheckDelay({ type: 'error', code: 'server' }, ''), 30000);
});

test('찾아감을 잘못 눌러 되돌릴 수 있는 10분 동안은 계속 묻고, 그 뒤엔 멈춘다', () => {
  const minutesAgo = (n) => new Date(NOW - n * 60 * 1000).toISOString();
  assert.equal(UNDO_WINDOW_MS, UNDO_PICKUP_MS, '서버의 되돌리기 시간과 같다');
  assert.equal(nextCheckDelay({ type: 'track' }, 'closed', minutesAgo(3), NOW), 20000);
  assert.equal(nextCheckDelay({ type: 'unchanged' }, 'closed', minutesAgo(10), NOW), 20000, '마지막 순간에 되돌린 것도 한 번 더 본다');
  assert.equal(nextCheckDelay({ type: 'unchanged' }, 'closed', minutesAgo(11), NOW), null);
});

// ── 예약 · 취소 (PLAYBOOK 7-3) ──

const BOOKED_STEPS = [
  { id: 'booked', name: '예약', now: '예약됐어요', doneAt: '2026-11-27T01:00:00.000Z' },
  { id: 'in', name: '입고', now: '차가 가게에 들어왔어요', doneAt: null },
  { id: 'work', name: '작업 중', now: '지금 작업하고 있어요', doneAt: null },
  { id: 'ready', name: '다 됐어요', now: '다 됐어요. 찾으러 오시면 돼요', doneAt: null },
];

function bookedTrack(overrides = {}) {
  return sampleTrack({
    steps: BOOKED_STEPS, current: 'booked', currentIndex: 0, state: 'booked', eta: null,
    scheduledAt: '2026-11-30T02:00:00.000Z', canceledAt: null, guide: '', doorCode: '', pay: null, ...overrides,
  });
}

function readyTrack(overrides = {}) {
  return sampleTrack({ kind: 'wrap', state: 'ready', current: 'ready', currentIndex: 5, ...overrides });
}

test('예약 시각 글: 다른 날은 "11월 30일(월) 오전 11시", 오늘이면 "오늘 오후 5시"', () => {
  assert.equal(formatAppointment('2026-11-30T02:00:00.000Z', NOW, SEOUL), '11월 30일(월) 오전 11시');
  assert.equal(formatAppointment('2026-11-28T08:00:00.000Z', NOW, SEOUL), '오늘 오후 5시');
  assert.equal(formatAppointment('2026-11-28T08:30:00.000Z', NOW, SEOUL), '오늘 오후 5시 30분');
  assert.equal(formatAppointment(null, NOW, SEOUL), '');
  assert.equal(formatAppointment('이상한 값', NOW, SEOUL), '');
});

test('예약 상태면 큰 줄 "예약됐어요"와 예약 시각, 예약이 지금 단계', () => {
  const view = buildTrackView(bookedTrack(), NOW, SEOUL);
  assert.equal(view.state, 'booked');
  assert.equal(view.headline, '예약됐어요');
  assert.equal(view.etaLabel, '예약 시각');
  assert.equal(view.etaWhen, '11월 30일(월) 오전 11시');
  assert.equal(view.etaLeft, '시간에 맞춰 오시면 돼요');
  assert.equal(view.etaKind, 'booked');
  assert.equal(view.showProgress, true);
  assert.equal(view.steps[0].status, 'current');
  assert.equal(view.steps[1].status, 'todo');
});

test('시간 모름 예약(한국 0시 정각)은 날짜만 보여 준다: "오늘" / "12월 3일(목)"', () => {
  // 준비: 한국 11월 28일 0시 = UTC 27일 15시, 한국 12월 3일 0시 = UTC 2일 15시
  const today = '2026-11-27T15:00:00.000Z';
  const later = '2026-12-02T15:00:00.000Z';
  // 실행·확인
  assert.equal(formatAppointment(today, NOW, SEOUL), '오늘');
  assert.equal(formatAppointment(later, NOW, SEOUL), '12월 3일(목)');
  assert.equal(formatAppointment('2026-12-02T15:00:01.000Z', NOW, SEOUL), '12월 3일(목) 오전 12시');
});

test('시간 모름 예약이면 날짜만 쓰고 아래 줄은 "오시는 시간은 가게에서 연락드려요"', () => {
  const view = buildTrackView(bookedTrack({ scheduledAt: '2026-12-02T15:00:00.000Z' }), NOW, SEOUL);
  assert.equal(view.etaLabel, '예약 날짜');
  assert.equal(view.etaWhen, '12월 3일(목)');
  assert.equal(view.etaLeft, '오시는 시간은 가게에서 연락드려요');
});

test('예약 시각이 없으면 예약 시각 줄은 비운다', () => {
  const view = buildTrackView(bookedTrack({ scheduledAt: null }), NOW, SEOUL);
  assert.equal(view.etaLabel, '');
  assert.equal(view.etaWhen, '');
});

test('취소된 예약은 "예약이 취소됐어요", 단계 막대·늦어짐·끝나는 시각을 숨기고 전화는 남긴다', () => {
  const track = bookedTrack({ state: 'canceled', canceledAt: '2026-11-28T04:00:00.000Z', eta: '2026-11-30T06:00:00.000Z', delay: { note: '부품', at: null } });
  const view = buildTrackView(track, NOW, SEOUL);
  assert.equal(view.state, 'canceled');
  assert.equal(view.headline, '예약이 취소됐어요');
  assert.equal(view.etaWhen, '전화 주시면 다시 예약을 잡아 드릴게요');
  assert.equal(view.etaLabel, '');
  assert.equal(view.etaLeft, '');
  assert.equal(view.etaKind, 'canceled');
  assert.equal(view.showProgress, false);
  assert.equal(view.nextCaption, '');
  assert.equal(view.tel, 'tel:0310000000');
  assert.equal(view.mapUrl, '');
});

test('취소돼도 계속 확인한다(되살리면 저절로 정상 화면)', () => {
  assert.equal(nextCheckDelay({ type: 'track' }, 'canceled'), 20000);
  assert.equal(nextCheckDelay({ type: 'unchanged' }, 'canceled'), 20000);
  assert.equal(nextCheckDelay({ type: 'unchanged' }, 'booked'), 20000);
});

test('모르는 state는 진행 중으로 보고 지금 단계의 now 글을 그린다', () => {
  const view = buildTrackView(sampleTrack({ state: 'paused' }), NOW, SEOUL);
  assert.equal(view.state, 'working');
  assert.equal(view.headline, '지금 수리하고 있어요');
});

test('오시는 길: 가게에 와야 하는 때(예약·다 됨)에만, https 주소일 때만', () => {
  const shop = { name: '금이점', phone: '031-000-0000', mapUrl: 'https://map.example.test/geumi' };
  assert.equal(buildTrackView(bookedTrack({ shop }), NOW, SEOUL).mapUrl, 'https://map.example.test/geumi');
  assert.equal(buildTrackView(sampleTrack({ shop }), NOW, SEOUL).mapUrl, '', '진행 중엔 없음');
  assert.equal(buildTrackView(readyTrack({ shop }), NOW, SEOUL).mapUrl, 'https://map.example.test/geumi', '완료 카톡 버튼이 "오시는 길 보기"');
  assert.equal(buildTrackView(bookedTrack({ shop: { ...shop, mapUrl: 'javascript:alert(1)' } }), NOW, SEOUL).mapUrl, '');
  assert.equal(buildTrackView(bookedTrack({ shop: { name: '금이점', phone: '' } }), NOW, SEOUL).mapUrl, '');
  assert.equal(safeMapUrl('http://map.example.test/'), '');
  assert.equal(safeMapUrl(''), '');
});

test('내 차 목록 한 줄: 예약됨 · 예약 취소 · 지금 단계 이름', () => {
  assert.equal(listStepName(bookedTrack()), '예약됨');
  assert.equal(listStepName(bookedTrack({ state: 'canceled' })), '예약 취소');
  assert.equal(listStepName(sampleTrack()), '수리');
});

// ── 가게 이용 안내 · 입금 계좌 (PLAYBOOK 11-12) ──

const PAY = { bank: '은행', holder: '카토리', number: '000-000000-00' };

test('안내 글이 있으면 가게 이용 안내 카드, 문 번호는 있을 때만', () => {
  const withDoor = buildTrackView(sampleTrack({ guide: '주차는 건물 뒤에 해 주세요', doorCode: '1234' }), NOW, SEOUL);
  assert.deepEqual(withDoor.guide, { text: '주차는 건물 뒤에 해 주세요', doorCode: '1234' });
  const noDoor = buildTrackView(sampleTrack({ guide: '주차는 건물 뒤에 해 주세요', doorCode: '' }), NOW, SEOUL);
  assert.deepEqual(noDoor.guide, { text: '주차는 건물 뒤에 해 주세요', doorCode: '' });
  assert.equal(buildTrackView(sampleTrack({ guide: '', doorCode: '' }), NOW, SEOUL).guide, null);
  assert.equal(buildTrackView(sampleTrack(), NOW, SEOUL).guide, null, '옛 응답(칸 없음)도 카드 없음');
});

test('입금 계좌 카드는 다 됐을 때만, 계좌번호가 있을 때만', () => {
  const ready = sampleTrack({ state: 'ready', currentIndex: 5, current: 'ready', pay: PAY });
  assert.deepEqual(buildTrackView(ready, NOW, SEOUL).pay, PAY);
  assert.equal(buildTrackView(sampleTrack({ pay: PAY }), NOW, SEOUL).pay, null, '진행 중엔 없음');
  assert.equal(buildTrackView({ ...ready, pay: { ...PAY, number: '' } }, NOW, SEOUL).pay, null);
  assert.equal(buildTrackView({ ...ready, pay: null }, NOW, SEOUL).pay, null);
});

test('예약·취소·찾아간 뒤 화면에는 안내·계좌 카드가 없다(서버가 잘못 보내도)', () => {
  const copies = { guide: '안내', doorCode: '1234', pay: PAY };
  const cases = [
    bookedTrack(copies),
    bookedTrack({ ...copies, state: 'canceled' }),
    sampleTrack({ ...copies, state: 'closed', closedAt: '2026-11-28T04:00:00.000Z' }),
  ];
  for (const track of cases) {
    const view = buildTrackView(track, NOW, SEOUL);
    assert.equal(view.guide, null, track.state);
    assert.equal(view.pay, null, track.state);
  }
});

test('새 화면 글에 금지어·번호 저장 이야기·금액·레벨이 없다', () => {
  const views = [
    buildTrackView(bookedTrack(), NOW, SEOUL),
    buildTrackView(bookedTrack({ state: 'canceled' }), NOW, SEOUL),
    buildTrackView(sampleTrack({ state: 'ready', currentIndex: 5, current: 'ready', guide: '안내', pay: PAY }), NOW, SEOUL),
  ];
  const text = JSON.stringify(views);
  const banned = ['최고', '최저가', '가장 싼', '전국에서 가장', '보장', '보상', '무제한', '모든 부담', '부담 ZERO',
    '책임집니다', '추가 비용 걱정 없이', '사고 걱정 없는', '면책금 0원', '번호를 저장', '번호 저장', '전화번호', '금액', '레벨', '원'];
  for (const word of banned) assert.ok(!text.includes(word), word);
});

// ── 가게 주소·찾아간 뒤 감사 인사 ──────────────────────

test('가게 주소: 예약 화면에서 오시는 길 버튼과 함께 주소 글을 보여 준다', () => {
  const shop = { name: '목감점', phone: '031-000-0000', mapUrl: 'https://map.example.test/g', address: '경기 시흥시 예시로 1' };
  const view = buildTrackView(bookedTrack({ shop }), NOW, SEOUL);
  assert.equal(view.address, '경기 시흥시 예시로 1');
  assert.equal(view.mapUrl, 'https://map.example.test/g');
});

test('가게 주소: 예약·다 됨 화면이 아니거나 주소가 없으면 빈 글자', () => {
  const shop = { name: '목감점', phone: '', mapUrl: 'https://map.example.test/g', address: '경기 시흥시 예시로 1' };
  assert.equal(buildTrackView(sampleTrack({ shop }), NOW, SEOUL).address, '', '진행 중엔 없음');
  assert.equal(buildTrackView(readyTrack({ shop }), NOW, SEOUL).address, '경기 시흥시 예시로 1', '다 됨엔 있음');
  assert.equal(buildTrackView(bookedTrack({ shop: { name: '목감점', phone: '' } }), NOW, SEOUL).address, '');
  assert.equal(buildTrackView(bookedTrack({ shop: { name: '목감점', address: 123 } }), NOW, SEOUL).address, '');
});

test('찾아간 뒤(closed)에는 감사 인사를 보이고, 리뷰 주소가 https면 리뷰 버튼 주소도 준다', () => {
  const shop = { name: '금이점', phone: '', reviewUrl: 'https://review.example.test/m' };
  const view = buildTrackView(sampleTrack({ shop, state: 'closed', closedAt: '2026-11-28T04:40:00.000Z' }), NOW, SEOUL);
  assert.equal(view.thanks, true);
  assert.equal(view.reviewUrl, 'https://review.example.test/m');
});

test('찾아간 뒤라도 리뷰 주소가 없거나 https가 아니면 감사 인사만 보인다', () => {
  for (const reviewUrl of [undefined, '', 'http://review.example.test/', 'javascript:alert(1)']) {
    const view = buildTrackView(sampleTrack({ shop: { name: '금이점', reviewUrl }, state: 'closed' }), NOW, SEOUL);
    assert.equal(view.thanks, true, String(reviewUrl));
    assert.equal(view.reviewUrl, '', String(reviewUrl));
  }
});

test('찾아가기 전(예약·진행·다 됨·취소)에는 감사 인사와 리뷰 버튼이 없다', () => {
  const shop = { name: '금이점', reviewUrl: 'https://review.example.test/m' };
  for (const track of [bookedTrack({ shop }), sampleTrack({ shop }), sampleTrack({ shop, state: 'ready' }), bookedTrack({ shop, state: 'canceled' })]) {
    const view = buildTrackView(track, NOW, SEOUL);
    assert.equal(view.thanks, false, track.state);
    assert.equal(view.reviewUrl, '', track.state);
  }
});

// ── 손님 만족 개편 (2026-12-22) ──────────────────────
// 목감점은 직원 버튼이 예약 → 다 됐어요로 바로 넘어가서, 차를 맡긴 손님도 작업 내내 "예약" 화면을 본다.

const PAST_BOOKING = { scheduledAt: '2026-11-28T02:00:00.000Z' }; // 오늘 오전 11시, 지금은 오후 2시
const WAIT_TEXT = '차를 맡기셨다면 편하게 기다려 주세요. 아직이면 오시기 전에 전화 주세요';

test('예약 시각이 지나면 "시간에 맞춰 오시면 돼요" 대신, 맡긴 손님도 못 온 손님도 할 일을 알 수 있다', () => {
  const view = buildTrackView(bookedTrack(PAST_BOOKING), NOW, SEOUL);
  const noPhone = buildTrackView(bookedTrack({ ...PAST_BOOKING, shop: { name: '목감점', phone: '' } }), NOW, SEOUL);
  assert.equal(view.headline, '다 되면 여기서 알려 드릴게요');
  assert.equal(view.etaWhen, '오늘 오전 11시');
  assert.equal(view.etaLeft, WAIT_TEXT);
  assert.equal(noPhone.etaLeft, '차를 맡기셨다면 편하게 기다려 주세요');
});

test('예약 시각이 지난 차는 어디까지 했는지 모르므로 "예약 지금"이라고 단정하지 않는다(단계 막대·진행 순서 숨김)', () => {
  const past = buildTrackView(bookedTrack(PAST_BOOKING), NOW, SEOUL);
  assert.equal(past.showProgress, false);
  assert.deepEqual(past.timeline, []);
  const coming = buildTrackView(bookedTrack(), NOW, SEOUL);
  assert.equal(coming.showProgress, true, '아직 안 온 예약에는 앞으로 할 순서를 보여 준다');
  assert.equal(coming.timeline.length, 4);
});

test('예약 시각이 지난 차에 끝나는 시각이 있으면 예약 시각보다 그걸 크게 보여 준다', () => {
  const view = buildTrackView(bookedTrack({ ...PAST_BOOKING, eta: '2026-11-28T09:00:00.000Z' }), NOW, SEOUL);
  assert.equal(view.etaLabel, '끝나는 시각');
  assert.equal(view.etaWhen, '오늘 오후 6시쯤');
  assert.equal(view.etaLeft, WAIT_TEXT);
});

test('그 끝나는 시각도 지나면 옛 예약 시각으로 돌아가지 않고 "정성껏 작업하고 있어요"', () => {
  const view = buildTrackView(bookedTrack({ ...PAST_BOOKING, eta: '2026-11-28T04:00:00.000Z', delay: { note: '앞차가 길어졌어요', at: null } }), NOW, SEOUL);
  assert.equal(view.etaLabel, '');
  assert.equal(view.etaWhen, '정성껏 작업하고 있어요');
  assert.match(view.etaLeft, /출발 전에 전화 주시면/);
  assert.equal(view.etaKind, 'overdue', '큰 노란 글이 아니라 담담한 글로');
});

test('늦어짐 카톡은 맡긴 차에만 가므로, 날짜만 잡은 예약·일찍 맡긴 차에도 예상 완료 시각을 보여 준다', () => {
  const late = { delay: { note: '앞차 작업이 길어졌어요', at: null }, eta: '2026-11-28T09:00:00.000Z' };
  const dayOnlyToday = '2026-11-27T15:00:00.000Z'; // 한국 28일 0시 = 시간 모름
  const inHalfHour = '2026-11-28T05:30:00.000Z';
  for (const scheduledAt of [PAST_BOOKING.scheduledAt, dayOnlyToday, inHalfHour]) {
    const view = buildTrackView(bookedTrack({ ...late, scheduledAt }), NOW, SEOUL);
    assert.equal(view.etaLabel, '예상 완료 시각', scheduledAt);
    assert.equal(view.etaWhen, '오늘 오후 6시쯤', scheduledAt);
    assert.equal(view.etaLeft, '찾으러 오시기 전에 전화 한 통 부탁드려요', scheduledAt);
  }
});

test('며칠 전 예약이 그대로여도 "시간에 맞춰 오시면 돼요"라고 하지 않는다', () => {
  const view = buildTrackView(bookedTrack({ scheduledAt: '2026-11-26T02:00:00.000Z' }), NOW, SEOUL);
  assert.equal(view.etaLeft, WAIT_TEXT);
});

const DAY_ONLY_TODAY = { scheduledAt: '2026-11-27T15:00:00.000Z' }; // 한국 28일 0시 = 시간 모름, 오늘

test('날짜만 잡은 예약의 당일에는, 이미 맡긴 손님도 아직 안 온 손님도 할 일을 알 수 있다', () => {
  const view = buildTrackView(bookedTrack(DAY_ONLY_TODAY), NOW, SEOUL);
  assert.equal(view.headline, '예약됐어요');
  assert.equal(view.etaWhen, '오늘');
  assert.equal(view.etaLeft, '차를 맡기셨다면 편하게 기다려 주세요. 아직이면 오시는 시간은 가게에서 연락드려요');
  assert.equal(view.showProgress, false, '맡긴 손님에게 "예약 지금"이라고 하지 않는다');
  assert.deepEqual(view.timeline, []);
});

test('날짜만 잡은 예약의 당일에 직원이 끝나는 시각을 적으면 그 시각을 보여 준다', () => {
  const view = buildTrackView(bookedTrack({ ...DAY_ONLY_TODAY, eta: '2026-11-28T09:00:00.000Z' }), NOW, SEOUL);
  assert.equal(view.headline, '다 되면 여기서 알려 드릴게요');
  assert.equal(view.etaLabel, '끝나는 시각');
  assert.equal(view.etaWhen, '오늘 오후 6시쯤');
});

test('날짜만 잡은 예약은 그날이 다 지나야 지난 예약으로 본다', () => {
  const tomorrow = buildTrackView(bookedTrack({ scheduledAt: '2026-11-28T15:00:00.000Z' }), NOW, SEOUL);
  const yesterday = buildTrackView(bookedTrack({ scheduledAt: '2026-11-26T15:00:00.000Z' }), NOW, SEOUL);
  assert.equal(tomorrow.etaLeft, '오시는 시간은 가게에서 연락드려요');
  assert.equal(yesterday.headline, '다 되면 여기서 알려 드릴게요');
  assert.equal(yesterday.etaLeft, WAIT_TEXT);
});

test('늦어짐을 적은 예약을 다른 날로 옮기면 새 예약 시각을 보여 준다(옛 늦어짐·옛 끝나는 시각은 숨김)', () => {
  const delay = { note: '앞차 작업이 길어졌어요', at: null };
  const passedEta = '2026-11-28T04:00:00.000Z';
  const laterToday = '2026-11-28T09:00:00.000Z';
  for (const eta of [null, passedEta, laterToday]) {
    const view = buildTrackView(bookedTrack({ scheduledAt: '2026-11-29T02:00:00.000Z', delay, eta }), NOW, SEOUL);
    assert.equal(view.headline, '예약됐어요', String(eta));
    assert.equal(view.etaWhen, '내일 오전 11시', String(eta));
    assert.equal(view.etaLeft, '시간에 맞춰 오시면 돼요', String(eta));
    assert.equal(view.etaKind, 'booked', String(eta));
  }
});

test('예약을 옮기기 전에 적은 끝나는 시각이면 "정성껏 작업하고 있어요"라고 하지 않는다', () => {
  const view = buildTrackView(bookedTrack({ ...PAST_BOOKING, eta: '2026-11-27T09:00:00.000Z' }), NOW, SEOUL); // 끝나는 시각이 어제
  assert.equal(view.etaWhen, '오늘 오전 11시');
  assert.equal(view.etaLeft, WAIT_TEXT);
  assert.equal(view.overdue, false);
});

test('늦어졌는데 새 시각을 아직 안 적었으면, 옛 예약 시각 대신 아직 안 정해졌다고 말한다', () => {
  // 늦어짐 카톡이 "바뀐 예상 시각은 아래 버튼에서 볼 수 있어요"라고 해서, 큰 글이 예약 시각이면 그걸 새 시각으로 읽는다.
  const delay = { note: '부품이 내일 와요', at: null };
  for (const booking of [PAST_BOOKING, DAY_ONLY_TODAY]) {
    const view = buildTrackView(bookedTrack({ ...booking, delay }), NOW, SEOUL);
    assert.equal(view.etaLabel, '');
    assert.equal(view.etaWhen, '끝나는 시각은 정해지면 여기에 보여 드릴게요');
    assert.equal(view.etaLeft, '찾으러 오시기 전에 전화 한 통 부탁드려요');
    assert.equal(view.etaKind, 'none', '큰 노란 글이 아니라 담담한 글로');
  }
  const noPhone = buildTrackView(bookedTrack({ ...PAST_BOOKING, delay, shop: { name: '목감점', phone: '' } }), NOW, SEOUL);
  assert.equal(noPhone.etaLeft, '차를 맡기셨다면 편하게 기다려 주세요', '전화번호가 없으면 전화하라고 하지 않는다');
});

test('끝나는 시각을 반올림해서 다음 날이 되면 이름표 날짜도 같은 날로 맞춘다', () => {
  const lateTomorrow = buildTrackView(sampleTrack({ eta: '2026-11-29T14:59:00.000Z' }), NOW, SEOUL); // 내일 밤 11시 59분
  assert.equal(lateTomorrow.etaWhen, '11월 30일(월) 오전 12시쯤');
  assert.equal(lateTomorrow.etaLabel, '끝나는 시각');
});

test('오늘·내일 예약은 이름표에 날짜와 요일을 같이 적는다(달력과 맞춰 볼 수 있게)', () => {
  const tomorrow = buildTrackView(bookedTrack({ scheduledAt: '2026-11-29T02:00:00.000Z' }), NOW, SEOUL);
  assert.equal(tomorrow.etaLabel, '예약 시각 · 11월 29일(일)');
  assert.equal(tomorrow.etaWhen, '내일 오전 11시');
});

test('끝나는 시각이 내일이면 이름표에 날짜를 같이 적는다', () => {
  assert.equal(buildTrackView(sampleTrack({ eta: '2026-11-29T02:00:00.000Z' }), NOW, SEOUL).etaLabel, '끝나는 시각 · 11월 29일(일)');
});

test('끝나는 시각이 없으면 언제 시작했는지 보여 준다 — 모든 작업 종류·단계에서 자연스러운 말로', () => {
  const doneAt = '2026-11-28T02:00:00.000Z';
  for (const [kind, set] of Object.entries(STAGE_SETS)) {
    const steps = set.steps.map((step) => ({ ...step, doneAt }));
    steps.slice(1, -1).forEach((step, i) => {
      const view = buildTrackView(sampleTrack({ kind, steps, current: step.id, currentIndex: i + 1, eta: null }), NOW, SEOUL);
      assert.equal(view.etaLeft, step.id === 'in' ? '오전 11:00에 들어왔어요' : '오전 11:00에 시작했어요', `${kind} ${step.id}`);
    });
  }
});

test('예상 시각이 지나면 다음에 무엇을 하면 되는지 알려 준다. 전화번호가 없으면 전화 이야기는 뺀다', () => {
  const past = { eta: '2026-11-28T04:00:00.000Z' };
  assert.equal(buildTrackView(sampleTrack(past), NOW, SEOUL).etaLeft, '다 되면 이 화면이 바로 바뀌어요. 출발 전에 전화 주시면 지금 상황을 알려 드릴게요');
  const noPhone = buildTrackView(sampleTrack({ ...past, shop: { name: '금이점', phone: '' } }), NOW, SEOUL);
  assert.equal(noPhone.etaLeft, '다 되면 이 화면이 바로 바뀌어요');
});

test('무엇을 맡겼는지(작업 종류)를 화면 값으로 준다', () => {
  assert.equal(buildTrackView(sampleTrack(), NOW, SEOUL).kindName, '사고수리·정비');
});

test('평점 카드는 취소된 예약에서만 숨긴다', () => {
  for (const track of [bookedTrack(), sampleTrack(), readyTrack(), sampleTrack({ state: 'closed' })]) {
    assert.equal(buildTrackView(track, NOW, SEOUL).showProof, true, track.state);
  }
  assert.equal(buildTrackView(bookedTrack({ state: 'canceled' }), NOW, SEOUL).showProof, false);
});

test('약속 카드는 예약·진행 중에만. 사고수리에는 세차 사진을 안 보인다', () => {
  const wash = { kind: 'wash' };
  assert.equal(buildTrackView(bookedTrack(wash), NOW, SEOUL).showTrust, true);
  assert.equal(buildTrackView(sampleTrack(wash), NOW, SEOUL).trustPhoto, true);
  assert.equal(buildTrackView(sampleTrack({ kind: 'repair' }), NOW, SEOUL).trustPhoto, false);
  for (const track of [readyTrack(), sampleTrack({ state: 'closed' }), bookedTrack({ state: 'canceled' })]) {
    assert.equal(buildTrackView(track, NOW, SEOUL).showTrust, false, track.state);
  }
});

test('아래 고정 버튼: 다 되면 오시는 길이, 찾아간 뒤엔 리뷰가 주인공이고 그 밖엔 전화', () => {
  const shop = { name: '목감점', phone: '031-000-0000', mapUrl: 'https://map.example.test/g', reviewUrl: 'https://review.example.test/g' };
  assert.equal(buildTrackView(bookedTrack({ shop }), NOW, SEOUL).dockMain, 'call');
  assert.equal(buildTrackView(sampleTrack({ shop }), NOW, SEOUL).dockMain, 'call');
  assert.equal(buildTrackView(readyTrack({ shop }), NOW, SEOUL).dockMain, 'map');
  assert.equal(buildTrackView(sampleTrack({ shop, state: 'closed' }), NOW, SEOUL).dockMain, 'none');
  assert.equal(buildTrackView(readyTrack({ shop: { name: '목감점', phone: '031-000-0000' } }), NOW, SEOUL).dockMain, 'call', '지도 주소가 없으면 전화');
});

test('사고수리는 탁송으로 받는 손님도 있어서 "찾으러 오시면 돼요"라고 단정하지 않는다', () => {
  const shop = { name: '금이점', phone: '031-000-0000', mapUrl: 'https://map.example.test/m', address: '경기 시흥시 예시로 2' };
  const view = buildTrackView(readyTrack({ kind: 'repair', shop }), NOW, SEOUL);
  assert.equal(view.headline, '다 됐어요');
  assert.equal(view.etaLeft, '차 받는 방법은 가게에서 안내드린 대로예요');
  assert.equal(view.dockMain, 'call', '길찾기를 가장 크게 권하지 않는다');
  assert.equal(view.mapUrl, 'https://map.example.test/m', '직접 오는 손님을 위해 버튼은 남긴다');
});

test('찾아감으로 바뀐 지 이틀 안에는 오시는 길 버튼을 남긴다(밤에 자동으로 닫힌 뒤 아침에 찾으러 오는 손님)', () => {
  const shop = { name: '목감점', phone: '031-000-0000', mapUrl: 'https://map.example.test/g' };
  const closedAt = (hours) => sampleTrack({ shop, state: 'closed', closedAt: new Date(NOW - hours * 3600 * 1000).toISOString() });
  assert.equal(buildTrackView(closedAt(12), NOW, SEOUL).mapUrl, 'https://map.example.test/g');
  assert.notEqual(buildTrackView(closedAt(12), NOW, SEOUL).dockMain, 'map', '크게 권하지는 않는다');
  assert.equal(buildTrackView(closedAt(49), NOW, SEOUL).mapUrl, '');
});

test('취소된 예약도 30일 뒤 닫히므로 "찾아가신 지"라고 하지 않는다', () => {
  assert.match(errorView('gone').body, /^진행 기록은 30일 동안 보여 드려요/);
  assert.doesNotMatch(errorView('gone').body, /찾아가신/);
});

test('전화 버튼에 어느 지점인지 보인다', () => {
  const shop = { name: '목감점', phone: '031-000-0000', mapUrl: 'https://map.example.test/g' };
  assert.equal(buildTrackView(sampleTrack({ shop }), NOW, SEOUL).callText, '목감점에 전화하기');
  assert.equal(buildTrackView(readyTrack({ shop }), NOW, SEOUL).callText, '전화하기', '버튼이 둘이면 짧게');
});

// ── 한눈에 보는 패스: 큰 숫자와 차 그림 (2026-12-22) ──

test('큰 숫자는 만들어 둔 글에서만 떼어 내서, 다시 붙이면 같은 시각이다', () => {
  const cases = ['오늘 오후 3시 50분쯤', '내일 오전 11시', '12월 24일(목) 오후 12시 5분', '2027년 1월 2일(토) 오전 9시쯤'];
  for (const text of cases) {
    const { day, half, main, tail } = splitWhen(text);
    const [hour, minute] = main.split(':').map(Number);
    assert.equal(`${day} ${half} ${hour}시${minute ? ` ${minute}분` : ''}${tail}`, text);
  }
  assert.equal(splitWhen('오늘 오후 3시 5분쯤').main, '3:05', '분은 두 자리');
});

test('날짜만 잡은 예약은 날짜가 큰 글이 되고, 시각이 아닌 문장은 나누지 않는다', () => {
  assert.deepEqual(splitWhen('12월 25일(금)'), { day: '', half: '', main: '12월 25일', tail: '금요일' });
  assert.deepEqual(splitWhen('오늘'), { day: '', half: '', main: '오늘', tail: '' });
  for (const text of ['', '정성껏 작업하고 있어요', '끝나는 시각은 정해지면 여기에 보여 드릴게요', '오후 1:26에 끝났어요']) {
    assert.equal(splitWhen(text), null, text);
  }
});

test('끝나는 시각이 없거나 지났으면 큰 숫자를 만들지 않는다', () => {
  assert.equal(buildTrackView(sampleTrack({ eta: null }), NOW, SEOUL).etaBig, null);
  assert.equal(buildTrackView(sampleTrack({ eta: '2026-11-28T04:00:00.000Z' }), NOW, SEOUL).etaBig, null);
  assert.equal(buildTrackView(sampleTrack(), NOW, SEOUL).etaBig.tail, '쯤', '어림한 시각이라는 말을 떼지 않는다');
});

test('차 그림의 장면은 서버가 알려 준 지금 단계로만 고른다', () => {
  const sceneAt = (kind, current, state = 'working') => buildTrackView(sampleTrack({ kind, current, state }), NOW, SEOUL).scene;
  assert.equal(sceneAt('wash', 'work'), 'foam');
  assert.equal(sceneAt('wrap', 'apply'), 'film');
  assert.equal(sceneAt('repair', 'body'), 'lift');
  assert.equal(sceneAt('wrap', 'prep'), 'wipe', '필름을 붙이기 전에는 필름 대신 닦는 천');
  assert.equal(sceneAt('wrap', 'finish'), 'gloss');
  assert.equal(sceneAt('repair', 'paint'), 'spray');
  assert.equal(sceneAt('repair', 'finish'), 'check');
  for (const kind of ['wash', 'wrap', 'repair']) assert.equal(sceneAt(kind, 'in'), 'shine', '입고는 아직 작업 그림이 아니다');
  assert.equal(sceneAt('wash', '모르는단계'), 'shine');
  assert.equal(sceneAt('wash', 'ready', 'ready'), 'ready');
  assert.equal(sceneAt('wash', 'ready', 'closed'), 'photo', '목감점 손님은 실제 작업장 사진');
  assert.equal(sceneAt('repair', 'ready', 'closed'), 'bye', '사고수리 손님에게는 광택 작업 사진을 안 보여 준다');
  assert.equal(sceneAt('wash', 'booked', 'canceled'), 'again');
});

test('랩핑은 시공 단계를 지나면 끝까지 필름을 붙인 차로 보인다(마무리·다 됨에서 맨 차로 돌아가지 않는다)', () => {
  const names = ['booked', 'in', 'prep', 'apply', 'finish', 'ready'];
  const filmedAt = (current, { state = 'working', steps = names, kind = 'wrap' } = {}) => buildTrackView(sampleTrack({
    kind, state, current, currentIndex: steps.indexOf(current), steps: steps.map((id) => ({ id, name: id, now: '', doneAt: null })),
  }), NOW, SEOUL).isFilmed;
  assert.deepEqual(['in', 'prep', 'apply'].map((id) => filmedAt(id)), [false, false, false], '붙이기 전·붙이는 중');
  assert.deepEqual([filmedAt('finish'), filmedAt('ready', { state: 'ready' })], [true, true]);
  assert.equal(filmedAt('ready', { state: 'ready', steps: ['in', 'prep', 'finish', 'ready'] }), false, '시공 단계가 없는 차에는 필름을 그리지 않는다');
  assert.equal(filmedAt('ready', { state: 'ready', kind: 'wash', steps: ['in', 'work', 'ready'] }), false);
  assert.equal(filmedAt('booked', { state: 'canceled' }), false);
});

test('차가 이미 와 있을 수 있는 예약이면 "오는 길" 그림도 단계도 보여 주지 않는다(화면이 모르는 일이라서)', () => {
  const booked = { state: 'booked', current: 'booked', currentIndex: 0, eta: null };
  const later = buildTrackView(sampleTrack({ ...booked, scheduledAt: '2026-11-29T05:00:00.000Z' }), NOW, SEOUL);
  const past = buildTrackView(sampleTrack({ ...booked, scheduledAt: '2026-11-28T03:00:00.000Z' }), NOW, SEOUL);
  assert.equal(later.scene, 'road');
  assert.equal(past.scene, 'wait');
  assert.equal(past.showProgress, false);
});

// ── 최종판: 차 모양·지난 예약·버튼 줄 (2026-12-22) ──

test('차 모양은 차 이름으로 고른다: suv·승합차 이름이면 그 모양, 나머지는 승용차', () => {
  const cases = {
    suv: [
      '기아 쏘렌토', '더 뉴 쏘렌토 하이브리드', '싼타페', '투싼 NX4', '스포티지', '팰리세이드', '셀토스', '코나', '니로', 'QM6', '토레스', '제네시스 GV60', 'gv70', 'GV 80',
      '벤츠 GLC 300', 'GLE', 'GLC300', 'BMW X3', 'X5 M', 'BMW iX3', '아우디 Q5', 'SQ7', '포르쉐 카이엔', '모델Y', '모델 y', 'Tesla Model Y', 'EV9', 'XM3', 'XC60', 'Sorento', 'Santa Fe',
      'G바겐', '지바겐', 'G클래스', '벤츠 G63 AMG', 'GLK', 'EQA', 'BMW iX', 'iX xDrive50', '아우디 RSQ8', 'e-tron', 'Q4 e-tron', '혼다 HR-V', '라브4', '렉서스 LX600', 'GX460', 'NX350h',
      '레인지로버 이보크', '벨라', '레니게이드', '이쿼녹스', '트래버스', '타호', '브롱코', '캐딜락 에스컬레이드', 'XT5', '람보르기니 우루스', '벤틀리 벤테이가', '컬리넌', '마세라티 르반떼',
      '맥스크루즈', '베라크루즈', '아이오닉 9', '마쯔다 CX-5', '폭스바겐 ID.4', '파일럿', '하이랜더', '푸조 3008', '코란도 스포츠',
    ],
    van: ['카니발', '기아 카니발 하이리무진', '스타리아', '그랜드 스타렉스', 'Carnival', 'STARIA', '코란도 투리스모', '시에나', '혼다 오딧세이', '오디세이', '벤츠 V클래스', '스프린터', '쏠라티', '레이', '봉고3', '로디우스'],
    sedan: [
      'BMW 520i', '모델3', '모델 S', 'Model 3', '현대 쏘나타', '아반떼', 'G80', 'G90', '인피니티 Q50', '마쯔다 MX-5', 'MX5', 'RX-7', '벤츠 E클래스', 'S클래스', 'CLA', 'K5', 'K8', 'EV6',
      '아우디 A6', '7시리즈', '모닝', '모르는 차', '', null, undefined,
      'BMW 320d xDrive', 'i7 xDrive60', 'Q60', 'Q70', 'G70 슈팅브레이크', '그랜저 IG', '아이오닉 6', 'BMW i5', 'EQE', 'EQS', 'CLE', '캐딜락 CT6', '크레이지', '마이바흐 S680', '벤츠 C63', 'E 53', 'RS7', 'LS500h', '911 카레라', '더 뉴 아반떼 CN7', '그레이 아반떼',
    ],
  };
  for (const [shape, names] of Object.entries(cases)) {
    for (const name of names) assert.equal(bodyShape(name), shape, String(name));
  }
  assert.equal(buildTrackView(sampleTrack({ car: '카니발' }), NOW, SEOUL).body, 'van', '화면이 이 값을 쓴다');
});

// 예약 상태의 차. scheduledAt·scheduledDay를 바꿔 "올 시각이 남음 / 지남 / 오늘 중"을 만든다.
const bookedAt = (overrides) => sampleTrack({ state: 'booked', current: 'booked', currentIndex: 0, eta: null, ...overrides });

test('지난 예약 시각은 큰 숫자로 보여 주지 않고, 기다림 안내를 크게 한다(시각은 작은 글로 남긴다)', () => {
  // 준비
  const past = bookedAt({ scheduledAt: '2026-11-28T03:00:00.000Z' });
  const coming = bookedAt({ scheduledAt: '2026-11-29T05:00:00.000Z' });
  const pastWithEta = { ...past, eta: '2026-11-28T08:00:00.000Z' };
  // 실행
  const [pastView, comingView, etaView] = [past, coming, pastWithEta].map((track) => buildTrackView(track, NOW, SEOUL));
  // 확인
  assert.deepEqual([pastView.isWaiting, pastView.etaBig], [true, null]);
  assert.equal(pastView.etaWhen, '오늘 오후 12시', '예약 시각은 작은 글에 그대로 있다');
  assert.ok(pastView.etaLeft, '크게 보여 줄 기다림 안내가 있다');
  assert.deepEqual([comingView.isWaiting, comingView.etaBig.main], [false, '2:00'], '아직 안 지난 예약은 큰 숫자');
  assert.deepEqual([etaView.isWaiting, etaView.etaBig.main], [false, '5:00'], '끝나는 시각을 알면 그 시각이 큰 숫자');
});

test('어디까지 했는지 모르는 차에는 어떤 종류든 작업 그림을 보여 주지 않는다', () => {
  const workScenes = ['foam', 'film', 'lift', 'shine', 'ready'];
  for (const kind of ['wash', 'wrap', 'repair']) {
    for (const eta of [null, '2026-11-28T08:00:00.000Z', '2026-11-28T04:00:00.000Z']) {
      for (const delay of [null, { note: '', at: '2026-11-28T03:00:00.000Z' }]) {
        const view = buildTrackView(bookedAt({ kind, eta, delay, scheduledAt: '2026-11-28T03:00:00.000Z' }), NOW, SEOUL);
        assert.equal(view.showProgress, false);
        assert.ok(!workScenes.includes(view.scene), `${kind}: ${view.scene}`);
        assert.equal(view.scene, 'wait');
      }
    }
  }
});

test('화면 아래 버튼 줄은 상태마다 필요한 것을 권하는 순서로 둔다', () => {
  const shop = { name: '목감점', phone: '031-000-0000', mapUrl: 'https://map.example.test/g', address: '경기 시흥시 예시로 1' };
  const pay = { bank: '예시은행', number: '000-0000-0000', holder: '예시' };
  const actionsOf = (overrides) => buildTrackView(sampleTrack({ kind: 'wash', shop, pay, ...overrides }), NOW, SEOUL).dockActions;
  assert.deepEqual(actionsOf({ state: 'booked', current: 'booked', scheduledAt: '2026-11-29T05:00:00.000Z' }), ['call', 'map']);
  assert.deepEqual(actionsOf({ state: 'booked', current: 'booked', scheduledAt: '2026-11-28T03:00:00.000Z' }), ['call', 'map'], '지난 예약');
  assert.deepEqual(actionsOf({}), ['call'], '작업 중');
  assert.deepEqual(actionsOf({ state: 'ready', current: 'ready' }), ['map', 'call', 'copy'], '찾으러 올 때');
  assert.deepEqual(actionsOf({ state: 'ready', current: 'ready', pay: null }), ['map', 'call'], '계좌를 안 받았으면 복사 버튼도 없다');
  assert.deepEqual(actionsOf({ state: 'closed', current: 'ready', closedAt: '2026-11-28T03:00:00.000Z' }), ['call', 'map'], '방금 찾아감');
  assert.deepEqual(actionsOf({ state: 'closed', current: 'ready', closedAt: '2026-11-20T03:00:00.000Z' }), ['call'], '찾아간 지 오래되면 길 안내는 뺀다');
  assert.deepEqual(actionsOf({ state: 'canceled', current: 'booked' }), ['call']);
  assert.deepEqual(actionsOf({ shop: { name: '목감점', phone: '' } }), [], '누를 것이 없으면 빈 줄');
});

test('남은 시간일 때만 알약으로 보여 주고, 긴 안내 문장은 글로 둔다', () => {
  assert.equal(buildTrackView(sampleTrack(), NOW, SEOUL).isLeftTime, true);
  assert.equal(buildTrackView(sampleTrack({ eta: null }), NOW, SEOUL).isLeftTime, false);
  assert.equal(buildTrackView(sampleTrack({ delay: { note: '', at: '2026-11-28T03:00:00.000Z' } }), NOW, SEOUL).isLeftTime, false);
});

test('고객에게 약속한 다음 연락 시각은 정비 차량에만 보이고 종료 후에는 사라진다', () => {
  const t=sampleTrack({kind:'repair',state:'working',sample:false,note:'확인 중입니다.\n다음 연락 예정 · 2026년 11월 28일 15:20'});
  const view=buildTrackView(t,NOW,SEOUL);
  assert.equal(view.contactTime,'11월 28일 15:20');
  assert.equal(view.note,'확인 중입니다.');
  for(const state of ['closed','canceled']){
    const end=buildTrackView({...t,state},NOW,SEOUL);
    assert.equal(end.contactTime,'');
    assert.doesNotMatch(end.note,/15:20/);
  }
  assert.equal(buildTrackView({...t,kind:'wash'},NOW).contactTime,'');
  assert.equal(buildTrackView({...t,note:'아직 협의 중'},NOW).contactTime,'');
});
