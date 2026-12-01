// 진행 화면의 순수 함수 시험. 시각(now)과 시간대를 고정해서 언제 돌려도 같은 결과가 나오게 한다.
// 기준 시각: 2026-11-28(토) 한국 오후 2:00 = UTC 05:00
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SEOUL,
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
  readToken,
  safeMapUrl,
  telHref,
} from '../public/assets/track-view.mjs';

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

test('eta가 이미 지났으면 재촉 없이 "조금 더 걸리고 있어요"', () => {
  const eta = formatEta('2026-11-28T04:00:00.000Z', NOW, SEOUL);
  assert.equal(eta.when, '조금 더 걸리고 있어요');
  assert.equal(eta.left, '');
  assert.equal(eta.overdue, true);
});

test('eta가 없으면 "정해지면 알려 드릴게요"', () => {
  assert.equal(formatEta(null, NOW, SEOUL).when, '끝나는 시각은 정해지면 알려 드릴게요');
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
  assert.equal(checkedText(at, NOW, SEOUL), '방금 확인했어요 · 오후 1:59');
  assert.equal(checkedText(NOW - 3 * 60 * 1000, NOW, SEOUL), '3분 전에 확인했어요 · 오후 1:57');
  assert.equal(checkedText(at, NOW, SEOUL, 'offline'), '인터넷이 끊겼어요 · 마지막 확인 오후 1:59');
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
  assert.equal(view.percent, 40);
  assert.equal(view.stepCaption, '3 / 6단계 · 수리');
  assert.equal(view.nextCaption, '다음은 도장');
  assert.equal(view.hasDelay, false);
  assert.equal(view.note, '범퍼 안쪽도 같이 보고 있어요.');
  assert.equal(view.tel, 'tel:0310000000');
  assert.equal(view.etaKind, 'time');
  assert.equal(buildTrackView(sampleTrack({ eta: null }), NOW, SEOUL).etaKind, 'none');
});

test('기록은 단계에 들어간 시각을 시간순으로', () => {
  const track = sampleTrack();
  // 일부러 순서를 섞어도 시간순으로 나와야 한다
  track.steps = [track.steps[2], track.steps[0], track.steps[1], ...track.steps.slice(3)];
  const view = buildTrackView(track, NOW, SEOUL);
  assert.deepEqual(
    view.history.map((row) => `${row.time} ${row.name}`),
    ['오전 9:10 입고', '오전 10:00 점검', '오전 11:00 수리'],
  );
});

test('늦어짐이 있으면 띠와 이유', () => {
  const view = buildTrackView(sampleTrack({ delay: { note: '부품이 하루 늦게 와요', at: '2026-11-28T03:00:00.000Z' } }), NOW, SEOUL);
  assert.equal(view.hasDelay, true);
  assert.equal(view.delayNote, '부품이 하루 늦게 와요');
});

test('eta가 지났으면 큰 시각 대신 "조금 더 걸리고 있어요"', () => {
  const view = buildTrackView(sampleTrack({ eta: '2026-11-28T04:00:00.000Z' }), NOW, SEOUL);
  assert.equal(view.etaWhen, '조금 더 걸리고 있어요');
  assert.equal(view.etaLabel, '');
  assert.equal(view.overdue, true);
  assert.equal(view.etaKind, 'overdue');
});

test('준비 끝(ready)이면 모든 단계가 채워지고 끝난 시각', () => {
  const track = sampleTrack({ state: 'ready', current: 'ready', currentIndex: 5, delay: { note: '늦음', at: null } });
  track.steps.forEach((step, i) => { step.doneAt = `2026-11-28T0${i}:30:00.000Z`; });
  const view = buildTrackView(track, NOW, SEOUL);
  assert.equal(view.state, 'ready');
  assert.equal(view.headline, '다 됐어요. 찾으러 오시면 돼요');
  assert.equal(view.etaWhen, '오후 2:30에 끝났어요');
  assert.ok(view.steps.every((s) => s.status === 'done'));
  assert.equal(view.percent, 100);
  assert.equal(view.hasDelay, false, '다 끝난 뒤에는 늦어짐 띠를 숨긴다');
  assert.equal(view.nextCaption, '');
});

test('찾아감(closed)이면 고마워요 문구와 찾아감 기록', () => {
  const track = sampleTrack({ state: 'closed', current: 'ready', currentIndex: 5, closedAt: '2026-11-28T04:40:00.000Z' });
  track.steps[5].doneAt = '2026-11-28T03:00:00.000Z';
  const view = buildTrackView(track, NOW, SEOUL);
  assert.equal(view.headline, '찾아가셨어요');
  assert.equal(view.etaWhen, '이용해 주셔서 고마워요');
  assert.equal(view.history.at(-1).name, '찾아감');
  assert.equal(view.history.at(-1).time, '오후 1:40');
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
  assert.equal(errorView('not_found').title, '링크를 찾을 수 없어요');
  assert.equal(errorView('gone').title, '볼 수 있는 기간이 지났어요');
  assert.match(errorView('rate_limited', 12).body, /12초 뒤/);
  assert.equal(errorView('rate_limited').retry, true);
  assert.equal(errorView('network').title, '인터넷이 끊겼어요');
  assert.equal(errorView('server').title, '지금은 불러오지 못했어요');
  assert.equal(errorView('처음 보는 코드').title, '지금은 불러오지 못했어요');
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
  assert.equal(view.percent, 0);
  assert.equal(view.hasDelay, false);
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
  assert.equal(view.etaWhen, '다시 예약하시려면 가게로 전화해 주세요');
  assert.equal(view.etaLabel, '');
  assert.equal(view.etaLeft, '');
  assert.equal(view.etaKind, 'canceled');
  assert.equal(view.showProgress, false);
  assert.equal(view.hasDelay, false);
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

test('오시는 길: 예약 화면에서만, https 주소일 때만', () => {
  const shop = { name: '금이점', phone: '031-000-0000', mapUrl: 'https://map.example.test/geumi' };
  assert.equal(buildTrackView(bookedTrack({ shop }), NOW, SEOUL).mapUrl, 'https://map.example.test/geumi');
  assert.equal(buildTrackView(sampleTrack({ shop }), NOW, SEOUL).mapUrl, '', '진행 중엔 없음');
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

test('가게 주소: 예약 화면이 아니거나 주소가 없으면 빈 글자', () => {
  const shop = { name: '목감점', phone: '', mapUrl: 'https://map.example.test/g', address: '경기 시흥시 예시로 1' };
  assert.equal(buildTrackView(sampleTrack({ shop }), NOW, SEOUL).address, '', '진행 중엔 없음');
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
