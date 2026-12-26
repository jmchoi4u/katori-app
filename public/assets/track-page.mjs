// track-page.mjs — 진행 화면(/t/)의 DOM을 다루는 곳.
//
// 흐름 (순서가 중요하다 — "저장본을 먼저 그리고 뒤에서 새로 확인한다")
//   1) 주소에서 토큰을 읽는다(#토큰, 또는 ?k=토큰 → #로 바꿈).
//   2) 폰에 저장해 둔 마지막 답(저장본, saved.mjs)이 있는지 본다. 읽기만 하고 아직 그리지 않는다.
//   3) 서버에 묻기를 **제일 먼저** 시작한다(api.mjs). 답을 기다리지 않고 바로 4번으로 간다.
//      저장본이 있으면 그 updatedAt을 since로 보내서, 바뀐 게 없으면 서버가 짧게 "unchanged"만 답한다.
//      (진행 중·다 됨 저장본은 since 없이 묻는다. 저장본엔 안내·계좌 칸이 빠져 있어서 — saved.mjs)
//   4) 저장본이 있으면 그걸 바로 그린다. 마지막 확인 줄은 "마지막 확인 ○○ · 새로 확인하고 있어요".
//      저장본이 없으면 HTML에 처음부터 있는 뼈대(불러오는 중)가 그대로 보인다.
//   5) 서버 답이 오면:
//      - 새 내용/바뀐 것 없음 → 바꿔 그리고 "오후 ○○ 기준", 저장본도 새로 저장한다.
//      - 404·410 → 저장본을 지우고(목록에서도 빠짐) 안내 화면.
//      - 인터넷 끊김 → 저장본을 그대로 두고 "인터넷에 연결되면 바로 확인할게요 · 마지막 확인 ○○".
//   6) 화면이 보이는 동안 20초마다 다시 묻는다. 찾아간 건(closed)은 되돌릴 수 있는 10분이 지나면 그만 묻는다.
//      가려지면 멈추고, 다시 보이면(뒤로 가기 캐시에서 되살아난 경우 포함) 바로 한 번 묻는다.
//
// 지키는 것
// - 서버에서 온 글은 전부 textContent로 넣는다(innerHTML 금지: 글 속 태그가 실행되지 않게).
// - 스타일 값은 class와 data-* 속성으로만 바꾼다(CSP가 style="" 속성을 막기 때문).
// - 저장본 → 새 답으로 바뀔 때 글이 같으면 DOM을 건드리지 않는다(화면 읽기 프로그램이 같은 말을 두 번 읽지 않게).

import { getTrack } from './api.mjs';
import {
  SEOUL,
  buildTrackView,
  checkedText,
  errorView,
  isTokenShape,
  listStepName,
  nextCheckDelay,
  readToken,
} from './track-view.mjs';
import { createSavedStore, sinceForSnapshot } from './saved.mjs';

const saved = createSavedStore();

// 이 화면이 기억하는 값 한 묶음.
const state = {
  token: '',
  track: null, // 지금 화면에 그린 track (저장본이거나 서버의 새 답). 인터넷이 끊겨도 이걸 계속 보여 준다.
  fromSaved: false, // 지금 화면이 폰 저장본인가(서버의 온전한 답을 아직 못 받음)
  checkedAt: 0, // 그 track을 서버에서 받은 시각(저장본이면 저장해 둔 시각)
  mode: 'ok', // checkedText의 mode: ok · refreshing · offline · waiting · trouble
  timer: 0,
  busy: false,
  byHand: false, // 지금 기다리는 답을 손님이 직접 눌러서 물었나
  stepsKey: '', // 단계 막대를 다시 그릴 필요가 있는지 비교용
  timelineKey: '',
  copiedTimer: 0,
  round: 0, // 토큰이 바뀔 때마다 1씩 늘린다. 예전 토큰의 늦은 답을 버리려고.
};

const $ = (id) => document.getElementById(id);

// 단계가 이만큼 많고 줄이 좁으면(320px 폰) 지금 단계 이름만 적는다.
const MANY_STEPS = 6;
const NARROW_STEPS_PX = 270;
// 복사 버튼이 "복사했어요"로 보이는 시간. 그 뒤엔 다시 무엇을 하는 버튼인지 보인다.
const COPIED_LABEL_MS = 3 * 1000;

// 서버의 이 답이 오면 저장본을 지운다(링크가 없어졌거나 기간이 지남).
const FORGET_CODES = ['not_found', 'gone'];
// 이 답이 오면 보던 내용이 있어도 안내 화면으로 바꾼다.
const STOP_CODES = ['not_found', 'gone', 'bad_request'];

// ── 시작 ─────────────────────────────────────────────

function start() {
  const found = readToken(window.location);
  if (found.replaceUrl) {
    // ?k=토큰 으로 왔으면 주소창을 /t/#토큰 으로 바꿔 둔다(새로 고침·공유해도 서버 기록에 안 남게).
    history.replaceState(null, '', found.replaceUrl);
  }
  const token = found.token;
  const canAsk = Boolean(token) && isTokenShape(token);

  // 2) + 3) 저장본을 읽고, 그리기 전에 서버에 먼저 묻기 시작한다.
  const snapshot = canAsk ? saved.lastSeen(token) : null;
  const firstAnswer = canAsk ? getTrack(token, snapshot ? sinceForSnapshot(snapshot.track) : '') : null;

  resetFor(token);
  if (!token) return showError('no_token');
  if (!canAsk) return showError('not_found');

  // 4) 저장본이 있으면 네트워크를 기다리지 않고 바로 그린다.
  if (snapshot) showSnapshot(snapshot);
  checkNow(firstAnswer);
}

function resetFor(token) {
  stopTimer();
  state.round += 1;
  state.busy = false;
  state.byHand = false;
  setRefreshBusy(false);
  state.token = token;
  state.track = null;
  state.fromSaved = false;
  state.checkedAt = 0;
  state.mode = 'ok';
  state.stepsKey = '';
  state.timelineKey = '';
  document.title = '진행 상황 | 카토리';
  showView('loading');
}

function showSnapshot(snapshot) {
  state.track = snapshot.track;
  state.fromSaved = true;
  state.checkedAt = snapshot.checkedAt;
  state.mode = 'refreshing'; // 알림 없이 바로 바꾼다(처음 그리는 것이라 알릴 게 없다).
  renderTrack(null);
}

// ── 서버에 묻기 ──────────────────────────────────────

// pendingAnswer: start()가 미리 보내 둔 첫 요청(Promise). 없으면 여기서 새로 묻는다.
// byHand: 손님이 "다시 확인"을 직접 눌렀나. 그때만 버튼을 돌리고 결과를 말로 알린다(20초마다 하면 시끄럽다).
// 저절로 묻는 중에 눌렀으면 새로 묻지 않고 그 요청에 붙인다(누른 게 무시된 것처럼 보이지 않게).
async function checkNow(pendingAnswer, { byHand = false } = {}) {
  if (!state.token) return;
  if (byHand) {
    state.byHand = true;
    setRefreshBusy(true);
  }
  if (state.busy) return;
  stopTimer();
  state.busy = true;

  const round = state.round;
  const since = sinceForNext();
  const result = await (pendingAnswer || getTrack(state.token, since));
  if (round !== state.round) return; // 기다리는 사이 다른 링크로 바뀜 → 이 답은 버린다.

  const askedByHand = state.byHand;
  state.busy = false;
  state.byHand = false;
  setRefreshBusy(false);
  const before = state.track;
  handleResult(result);
  if (askedByHand && state.mode === 'ok' && state.track) {
    const changed = !before || before.updatedAt !== state.track.updatedAt;
    announce(changed ? '새 내용으로 바꿨어요.' : '확인했어요. 지금 보시는 내용이 최신이에요.');
  }

  const { state: lastState = '', closedAt = null } = state.track || {};
  const delay = nextCheckDelay(result, lastState, closedAt);
  if (delay != null && document.visibilityState === 'visible') scheduleNext(delay);
}

// 이미 가진 내용의 updatedAt을 보내면 서버가 "바뀐 것 없음"으로 짧게 답한다.
// 저장본에는 계좌·문 번호가 없어서, 온전한 답을 한 번 받을 때까지는 저장본 규칙(saved.mjs)을 따른다.
function sinceForNext() {
  if (!state.track) return '';
  return state.track?.contactPhone ? '' : state.fromSaved ? sinceForSnapshot(state.track) : state.track.updatedAt;
}

function handleResult(result) {
  if (result.type === 'track' || result.type === 'unchanged') state.fromSaved = false;
  if (result.type === 'track') {
    const before = state.track;
    state.track = result.track;
    state.checkedAt = Date.now();
    setMode('ok');
    rememberThisTrack();
    renderTrack(before);
    return;
  }
  if (result.type === 'unchanged') {
    state.checkedAt = Date.now();
    setMode('ok');
    rememberThisTrack(); // 내용은 같아도 "마지막 확인" 시각은 새로 저장한다.
    renderTrack(state.track);
    return;
  }

  const code = result.type === 'network' ? 'network' : result.code;
  if (FORGET_CODES.includes(code)) saved.remove(state.token);
  if (state.track && !STOP_CODES.includes(code)) {
    // 이미 본 내용(저장본 포함)이 있으면 지우지 않고, 마지막 확인 줄만 바꾼다.
    if (state.track.contactPhone) delete state.track.contactPhone;
    if (code === 'network') setMode('offline');
    else if (code === 'rate_limited') setMode('waiting');
    else setMode('trouble');
    renderTrack(state.track);
    return;
  }
  state.track = null;
  showError(code, result.retryAfter);
}

// 상태가 바뀔 때만 화면 읽기 프로그램에 짧게 알린다(20초마다 읽으면 시끄럽다).
// refreshing → ok 는 알리지 않는다(내용이 바뀌었으면 큰 줄이 스스로 읽힌다).
function setMode(mode) {
  if (state.mode === mode) return;
  if (mode === 'offline') announce('인터넷에 연결되면 바로 확인할게요. 마지막으로 본 내용을 보여 드려요.');
  if (mode === 'ok' && state.mode === 'offline') announce('다시 연결됐어요.');
  state.mode = mode;
}

function scheduleNext(ms) {
  stopTimer();
  state.timer = window.setTimeout(() => checkNow(), ms);
}

function stopTimer() {
  if (state.timer) window.clearTimeout(state.timer);
  state.timer = 0;
}

// 목록 한 줄 + 저장본을 함께 저장한다. 견본은 저장하지 않는다(saved.mjs도 한 번 더 거른다).
function rememberThisTrack() {
  const track = state.track;
  if (state.token === 'sample' || !track || track.sample === true) return;
  saved.remember({
    token: state.token,
    car: track.car,
    plateTail: track.plateTail,
    shopName: track.shop && track.shop.name,
    stepName: listStepName(track),
    closed: track.state === 'closed',
    checkedAt: state.checkedAt,
    track,
  });
}

// ── 그리기 ───────────────────────────────────────────

function showView(name) {
  $('view-loading').hidden = name !== 'loading';
  $('view-error').hidden = name !== 'error';
  $('view-track').hidden = name !== 'track';
  if (name === 'track') return;
  for (const id of ['dock', 'checked', 'refresh']) $(id).hidden = true;
}

function showError(code, retryAfter) {
  const view = errorView(code, retryAfter);
  $('error-title').textContent = view.title;
  $('error-body').textContent = view.body;
  $('error-retry').hidden = !view.retry;
  const wasHidden = $('view-error').hidden;
  showView('error');
  document.title = `${view.title} | 카토리`;
  if (wasHidden) announce(view.title);
}

function renderTrack(before) {
  const view = buildTrackView(state.track, Date.now(), SEOUL);

  renderPass(view);
  // 단계가 바뀌었을 때만 큰 줄을 부드럽게 바꾼다(처음 그릴 때는 그냥 넣는다).
  const stepChanged = before && before.current !== state.track.current;
  const stateChanged = before && before.state !== state.track.state;
  setHeadline(view.headline, Boolean(stepChanged || stateChanged));

  renderWhen(view);

  // 단계 줄은 작업 중에만. 예약·다 됨은 주소와 계좌가 먼저다.
  $('progress').hidden = !view.showProgress || view.state !== 'working';
  renderSteps(view);
  renderBody(view.body);
  setText('step-caption', view.stepCaption);
  setText('next-caption', view.nextCaption);

  const promise=$('next-contact');
  promise.hidden=!view.contactTime;
  if(view.contactTime){
    setSame('contact-time',view.contactTime);
    const call=$('contact-call');
    const number=view.contactTel || view.tel;
    call.hidden=!number;
    setSame('contact-call',view.contactTel?'담당 책임자에게 전화하기':'정비소로 전화하기');
    if(number)call.href=number;
    else call.removeAttribute('href');
    setSame('contact-text',view.contactPast?'연락을 기다리고 계신가요? 전화로 현재 작업 상황을 확인하실 수 있어요.':'담당 책임자가 진행 상황을 안내드릴 예정입니다. 궁금한 점은 전화로도 문의해 주세요.');
  }else $('contact-call').removeAttribute('href');
  $('note').hidden = !view.note;
  setSame('note-text', view.note);
  setSame('note-from', `${view.shopName}에서 남긴 말`);

  renderGuide(view.guide, view.state === 'ready');
  renderPay(view.pay);
  renderTimeline(view);
  for (const id of ['checked', 'refresh']) $(id).hidden = !view.showCheck;
  renderChecked();
  renderThanks(view);
  renderDock(view);
  $('proof').hidden = !view.showProof || state.track?.shop?.id !== 'geumi';
  $('trust').hidden = !view.showTrust;
  $('trust-photo').hidden = !view.trustPhoto;

  // 안에 보일 것이 하나도 없는 묶음은 통째로 숨긴다(빈 절취선·빈 카드가 남지 않게).
  for (const id of ['stub', 'more']) $(id).hidden = shownChildren(id) === 0;

  document.title = `${view.car} 진행 상황 | 카토리`;
  showView('track');
}

function shownChildren(id) {
  return [...$(id).children].filter((child) => !child.hidden).length;
}

// 카드 윗줄과 종이 색(data-state)·그림 장면(data-scene)·필름을 붙인 차인지(data-film)
// ·크게 쓸 것(data-big: 숫자 yes · 문장 no · 기다림 안내 wait).
function renderPass(view) {
  const { dataset } = $('hero');
  dataset.state = view.state;
  dataset.scene = view.scene;
  dataset.film = view.isFilmed ? 'yes' : 'no';
  dataset.big = view.isWaiting ? 'wait' : view.etaBig ? 'yes' : 'no';
  setSame('shop-name', view.shopName);
  setSame('kind-name', view.kindName);
  $('kind-wrap').hidden = !view.kindName;
  setSame('car', view.car);
  setSame('plate', view.plateTail);
  $('plate-wrap').hidden = !view.plateTail;
  $('sample-tag').hidden = !view.sample;
}

// 차 모양: 그림 조각이 가리키는 이름을 "sedan-trim" → "suv-trim"처럼 바꾼다.
function renderBody(body) {
  for (const use of document.querySelectorAll('[data-part]')) {
    const href = `#${body}${use.dataset.part}`;
    if (use.getAttribute('href') !== href) use.setAttribute('href', href);
  }
}

const NEAR_DAY_LENGTH = '오늘'.length;

// 시각은 큰 숫자로 그리고, 화면 읽기 프로그램에는 온전한 문장(eta-when)을 들려준다.
function renderWhen(view) {
  const big = view.etaBig;
  setText('eta-label', view.etaLabel);
  setText('eta-left', view.etaLeft);
  $('eta-left').classList.toggle('is-chip', view.isLeftTime);
  setText('eta-when', view.etaWhen);
  $('eta-when').classList.toggle('sr-only', Boolean(big));
  $('eta-big').hidden = !big;
  if (!big) return;
  // 모양 고르기: only(날짜만) · near(오늘·내일) · far("12월 24일(목)"처럼 긴 날짜)
  $('eta-big').dataset.day = big.day ? (big.day.length > NEAR_DAY_LENGTH ? 'far' : 'near') : 'only';
  $('big-lead').hidden = !big.day;
  setText('big-day', big.day);
  setText('big-half', big.half);
  setText('big-main', big.main);
  setText('big-tail', big.tail);
}

// 화면 아래 버튼 줄과 패스 안의 주소. data-main이 진하게 할 버튼을 고른다.
const DOCK_IDS = { call: 'call', map: 'map', copy: 'pay-copy' };

// 초점이 있는 버튼은 그대로 두고 나머지를 앞뒤로 옮긴다(옮긴 버튼은 초점을 잃어 맨 위로 튄다).
function placeButtons(buttons) {
  const held = Math.max(0, buttons.indexOf(document.activeElement));
  buttons[held]?.before(...buttons.slice(0, held));
  buttons[held]?.after(...buttons.slice(held + 1));
}

function renderDock(view) {
  if (view.tel) $('call').href = view.tel;
  if (view.mapUrl) $('map').href = view.mapUrl;
  setSame('call-text', view.callText);
  setSame('addr-text', view.address); // 가게 주소는 글자 그대로(textContent)
  $('addr').hidden = !view.address;

  const dock = $('dock');
  const names = view.dockActions;
  for (const [name, id] of Object.entries(DOCK_IDS)) $(id).hidden = !names.includes(name);
  if (dock.dataset.order !== names.join()) placeButtons(names.map((name) => $(DOCK_IDS[name])));
  dock.dataset.order = names.join();
  dock.dataset.main = view.dockMain;
  dock.dataset.count = String(names.length);
  dock.hidden = names.length === 0;
}

// 글이 그대로면 DOM을 건드리지 않는다(같은 글을 다시 넣어도 화면 읽기 프로그램이 다시 읽을 수 있다).
function setSame(id, text) {
  const element = $(id);
  if (element.textContent !== text) element.textContent = text;
}

function setText(id, text) {
  setSame(id, text);
  $(id).hidden = !text;
}

// "다 됐어요. 찾으러 오시면 돼요": 첫 문장만 아주 크게. 다른 글은 그대로 한 줄.
function headlineParts(text) {
  const [, top, rest] = /^(다 됐어요\.?)(?: (.+))?$/.exec(text) || [];
  if (!top) return [text];
  const line = (className, words) => Object.assign(document.createElement('span'), { className, textContent: words });
  return rest ? [line('headline-top', top), ' ', line('headline-sub', rest)] : [line('headline-top', top)];
}

function setHeadline(text, animate) {
  const headline = $('headline');
  if (headline.textContent === text) return;
  headline.replaceChildren(...headlineParts(text));
  if (!animate) return;
  // 애니메이션 class를 뺐다가 다시 붙여야 같은 애니메이션이 또 돈다.
  headline.classList.remove('is-new');
  void headline.offsetWidth; // 브라우저가 "뺀 상태"를 한 번 그리게 하는 요령
  headline.classList.add('is-new');
}

function renderSteps(view) {
  const key = JSON.stringify(view.steps);
  if (key === state.stepsKey) return; // 같으면 다시 그리지 않는다(움직이는 칸이 깜빡이지 않게).
  state.stepsKey = key;

  const list = $('steps');
  const template = $('tpl-step');
  const items = view.steps.map((step) => {
    const li = template.content.firstElementChild.cloneNode(true);
    li.classList.add(`is-${step.status}`);
    if (step.isCurrent) li.setAttribute('aria-current', 'step');
    li.querySelector('.step-name').textContent = step.name;
    li.querySelector('.step-sr').textContent = step.srText;
    return li;
  });
  list.replaceChildren(...items);
  fitSteps();
}

// 이름이 서로 붙거나 넘치면(좁은 폰·큰 글자) 지금 단계 이름만 남긴다.
function fitSteps() {
  const list = $('steps');
  list.classList.remove('is-tight');
  const isNarrow = list.children.length >= MANY_STEPS && list.clientWidth < NARROW_STEPS_PX;
  list.classList.toggle('is-tight', isNarrow || list.scrollWidth > list.clientWidth);
}

// 가게 이용 안내와 문 번호. 글은 전부 textContent로(가게가 적은 글이라도 HTML로 넣지 않는다).
// 문 번호는 다 됐을 때는 패스 안에, 작업 중에는 이용 안내에 보인다.
function renderGuide(guide, isReady) {
  const text = guide ? guide.text : '';
  const doorCode = guide ? guide.doorCode : '';
  setText('guide-text', text);
  setSame('door-code', doorCode);
  setSame('guide-door-code', doorCode);
  $('door-wrap').hidden = !doorCode || !isReady;
  $('guide-door').hidden = !doorCode || isReady;
  $('guide').hidden = $('guide-text').hidden && $('guide-door').hidden;
}

// 입금 계좌. 계좌번호가 바뀌면 복사 안내 글을 지운다.
function renderPay(pay) {
  $('pay').hidden = !pay;
  setText('pay-bank', pay ? pay.bank : '');
  setText('pay-holder', pay ? `예금주 ${pay.holder}` : '');
  $('pay-holder').hidden = !(pay && pay.holder);
  if ($('pay-number').textContent !== (pay ? pay.number : '')) showCopied(false, '');
  setSame('pay-number', pay ? pay.number : '');
}

// 계좌번호 복사. 클립보드를 못 쓰는 브라우저·권한 거절이면 쉬운 말로 길게 눌러 복사하라고 알린다.
async function copyAccount() {
  const number = $('pay-number').textContent;
  if (!number) return;
  let copied = false;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(number);
      copied = true;
    }
  } catch {
    copied = false;
  }
  showCopied(copied, copied ? '계좌번호를 복사했어요' : '계좌번호를 길게 누르면 복사할 수 있어요');
  if (!copied) $('pay').scrollIntoView({ block: 'center' }); // 길게 누를 번호가 보이게
}

// 복사 결과: 계좌번호 아래 글과 버튼 글자에 함께 보인다. 버튼 글자는 잠시 뒤 원래대로 돌아온다.
function showCopied(copied, note) {
  setText('pay-copy-note', note);
  setSame('copy-text', copied ? '복사했어요' : '계좌 복사');
  window.clearTimeout(state.copiedTimer);
  if (copied) state.copiedTimer = window.setTimeout(() => setSame('copy-text', '계좌 복사'), COPIED_LABEL_MS);
}

// 찾아간 뒤 감사 카드. 리뷰 주소가 있을 때만 리뷰 부탁과 큰 버튼을 보인다.
function renderThanks(view) {
  $('thanks').hidden = !view.thanks;
  const review = $('review');
  review.hidden = !view.reviewUrl;
  if (view.reviewUrl) review.href = view.reviewUrl;
  setSame('thanks-title', view.reviewUrl ? '짧은 리뷰를 남겨 주시면 저희에게 큰 힘이 됩니다' : '다음에도 정성껏 챙겨 드릴게요');
  $('thanks-call').hidden = !view.tel;
  $('thanks-photo').hidden = !view.trustPhoto || !view.thanks; // 사고수리 손님에게는 안 보인다
}

// 눈에 보이는 건 "지금"뿐이다. "끝남·남음"은 화면 읽기 프로그램용(track.css의 .tl-word).
const TIMELINE_WORD = { done: '끝남', current: '지금', todo: '남음' };

function renderTimeline(view) {
  $('timeline-card').hidden = !view.timeline.length;
  setSame('timeline-title', view.timelineTitle);
  const key = JSON.stringify(view.timeline);
  if (key === state.timelineKey) return;
  state.timelineKey = key;

  const template = $('tpl-timeline');
  const items = view.timeline.map((row) => {
    const li = template.content.firstElementChild.cloneNode(true);
    li.classList.add(`is-${row.status}`);
    li.querySelector('.tl-name').textContent = row.name;
    const word = li.querySelector('.tl-word');
    word.textContent = TIMELINE_WORD[row.status] || '';
    word.hidden = !word.textContent;
    li.querySelector('.tl-time').textContent = row.time;
    return li;
  });
  $('timeline').replaceChildren(...items);
}

const TWO_LINE_MODES = ['offline', 'waiting', 'trouble'];

function renderChecked() {
  const checked = $('checked');
  const text = checkedText(state.checkedAt, Date.now(), SEOUL, state.mode);
  // 긴 안내는 가운뎃점 자리에서 두 줄로 나눈다(좁은 폰에서 둘째 줄이 "·"로 시작하지 않게).
  setSame('checked', TWO_LINE_MODES.includes(state.mode) ? text.replace(' · ', '\n') : text);
  checked.dataset.mode = state.mode;
}

function setRefreshBusy(busy) {
  // disabled를 쓰면 그 순간 초점이 사라져 맨 위로 튄다. 두 번 묻는 건 state.busy가 막는다.
  for (const id of ['refresh', 'error-retry']) $(id).setAttribute('aria-disabled', String(busy));
  $('refresh').classList.toggle('is-busy', busy);
}

function announce(text) {
  $('announce').textContent = text;
}

// ── 시작과 이벤트 ────────────────────────────────────

// 서버 요청을 가장 먼저 보내려고 이벤트 연결보다 앞에서 시작한다.
start();

function askAgainIfReady() {
  if (state.token && isTokenShape(state.token)) checkNow();
}

// 본문 바로가기: 이 화면은 주소의 #뒤를 토큰으로 쓰므로, 링크가 #main으로 바꾸지 못하게 막고 초점만 옮긴다.
document.querySelector('.skip').addEventListener('click', (event) => {
  event.preventDefault();
  $('main').focus();
});

$('refresh').addEventListener('click', () => checkNow(null, { byHand: true }));
$('error-retry').addEventListener('click', () => checkNow(null, { byHand: true }));
$('pay-copy').addEventListener('click', copyAccount);
new ResizeObserver(fitSteps).observe($('steps'));

// 화면이 가려지면(다른 앱으로 감, 화면 꺼짐) 묻기를 멈추고, 다시 보이면 바로 한 번 묻는다.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') askAgainIfReady();
  else stopTimer();
});

// 뒤로 가기 캐시(bfcache)에서 화면이 그대로 되살아난 경우: 멈춰 있던 화면이므로 바로 한 번 묻는다.
window.addEventListener('pageshow', (event) => {
  if (event.persisted) askAgainIfReady();
});

// 인터넷이 다시 연결되면 기다리지 않고 바로 묻는다.
window.addEventListener('online', askAgainIfReady);

// 화면이 열린 채로 다른 문자 링크(#다른토큰)를 누른 경우.
window.addEventListener('hashchange', start);
