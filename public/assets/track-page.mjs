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
//      - 새 내용/바뀐 것 없음 → 바꿔 그리고 "방금 확인했어요", 저장본도 새로 저장한다.
//      - 404·410 → 저장본을 지우고(목록에서도 빠짐) 안내 화면.
//      - 인터넷 끊김 → 저장본을 그대로 두고 "인터넷이 끊겼어요 · 마지막 확인 ○○".
//   6) 화면이 보이는 동안 20초마다 다시 묻는다. 찾아간 건(closed)은 열 때 한 번만 묻는다.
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
  checkedAt: 0, // 그 track을 서버에서 받은 시각(저장본이면 저장해 둔 시각)
  mode: 'ok', // checkedText의 mode: ok · refreshing · offline · waiting · trouble
  timer: 0,
  busy: false,
  stepsKey: '', // 단계 막대를 다시 그릴 필요가 있는지 비교용
  historyKey: '',
  round: 0, // 토큰이 바뀔 때마다 1씩 늘린다. 예전 토큰의 늦은 답을 버리려고.
};

const $ = (id) => document.getElementById(id);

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
  setRefreshBusy(false);
  state.token = token;
  state.track = null;
  state.checkedAt = 0;
  state.mode = 'ok';
  state.stepsKey = '';
  state.historyKey = '';
  document.title = '진행 상황 | 카토리';
  showView('loading');
}

function showSnapshot(snapshot) {
  state.track = snapshot.track;
  state.checkedAt = snapshot.checkedAt;
  state.mode = 'refreshing'; // 알림 없이 바로 바꾼다(처음 그리는 것이라 알릴 게 없다).
  renderTrack(null);
}

// ── 서버에 묻기 ──────────────────────────────────────

// pendingAnswer: start()가 미리 보내 둔 첫 요청(Promise). 없으면 여기서 새로 묻는다.
async function checkNow(pendingAnswer) {
  if (state.busy || !state.token) return;
  stopTimer();
  state.busy = true;
  setRefreshBusy(true);

  const round = state.round;
  const since = state.track ? state.track.updatedAt : '';
  const result = await (pendingAnswer || getTrack(state.token, since));
  if (round !== state.round) return; // 기다리는 사이 다른 링크로 바뀜 → 이 답은 버린다.

  state.busy = false;
  setRefreshBusy(false);
  handleResult(result);

  const delay = nextCheckDelay(result, state.track ? state.track.state : '');
  if (delay != null && document.visibilityState === 'visible') scheduleNext(delay);
}

function handleResult(result) {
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
  if (mode === 'offline') announce('인터넷이 끊겼어요. 마지막으로 본 내용을 보여 드려요.');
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
  if (name !== 'track') $('dock').hidden = true;
  document.body.classList.toggle('has-dock', name === 'track' && !$('dock').hidden);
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

  $('hero').dataset.state = view.state;
  $('hero').dataset.eta = view.etaKind;
  setSame('shop-name', view.shopName);
  setSame('car', view.car);
  $('plate').textContent = view.plateTail;
  $('plate-wrap').hidden = !view.plateTail;
  $('sample-tag').hidden = !view.sample;

  // 단계가 바뀌었을 때만 큰 줄을 부드럽게 바꾼다(처음 그릴 때는 그냥 넣는다).
  const stepChanged = before && before.current !== state.track.current;
  const stateChanged = before && before.state !== state.track.state;
  setHeadline(view.headline, Boolean(stepChanged || stateChanged));

  setText('eta-label', view.etaLabel);
  setText('eta-when', view.etaWhen);
  setText('eta-left', view.etaLeft);

  $('progress').hidden = !view.showProgress;
  renderSteps(view);
  setText('step-caption', view.stepCaption);
  setText('next-caption', view.nextCaption);

  $('delay').hidden = !view.hasDelay;
  setText('delay-note', view.delayNote);

  $('note').hidden = !view.note;
  setSame('note-text', view.note);
  setSame('note-from', `${view.shopName}에서 남긴 말`);

  renderGuide(view.guide);
  renderPay(view.pay);
  renderHistory(view.history);
  renderChecked();

  const call = $('call');
  call.hidden = !view.tel;
  if (view.tel) {
    call.href = view.tel;
    call.setAttribute('aria-label', `${view.shopName}에 전화하기 ${view.phone}`);
  }
  const map = $('map');
  map.hidden = !view.mapUrl;
  if (view.mapUrl) map.href = view.mapUrl;
  setText('addr', view.address); // 가게 주소는 글자 그대로(textContent)
  document.body.classList.toggle('has-addr', Boolean(view.address));
  $('dock').hidden = !view.tel && !view.mapUrl && !view.address;
  renderThanks(view);

  document.title = `${view.car} 진행 상황 | 카토리`;
  showView('track');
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

function setHeadline(text, animate) {
  const headline = $('headline');
  if (headline.textContent === text) return;
  headline.textContent = text;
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
  list.dataset.count = String(view.steps.length);
}

// 가게 이용 안내 카드. 글은 전부 textContent로(가게가 적은 글이라도 HTML로 넣지 않는다).
function renderGuide(guide) {
  $('guide').hidden = !guide;
  setText('guide-text', guide ? guide.text : '');
  setSame('door-code', guide ? guide.doorCode : '');
  $('door-wrap').hidden = !(guide && guide.doorCode);
}

// 입금 계좌 카드. 계좌번호가 바뀌면 복사 안내 글을 지운다.
function renderPay(pay) {
  $('pay').hidden = !pay;
  setText('pay-bank', pay ? pay.bank : '');
  setText('pay-holder', pay ? `예금주 ${pay.holder}` : '');
  $('pay-holder').hidden = !(pay && pay.holder);
  if ($('pay-number').textContent !== (pay ? pay.number : '')) setText('pay-copy-note', '');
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
  setText('pay-copy-note', copied ? '계좌번호를 복사했어요' : '복사가 안 됐어요. 계좌번호를 길게 눌러 복사해 주세요');
}

// 찾아간 뒤 감사 인사 카드. 리뷰 주소가 있을 때만 리뷰 부탁 글과 큰 버튼을 보인다.
function renderThanks(view) {
  $('thanks').hidden = !view.thanks;
  $('trust').hidden = Boolean(view.thanks); // 찾아간 뒤엔 감사 카드(사진 포함)가 대신
  const review = $('review');
  review.hidden = !view.reviewUrl;
  $('thanks-ask').hidden = !view.reviewUrl;
  if (view.reviewUrl) review.href = view.reviewUrl;
}

function renderHistory(rows) {
  const key = JSON.stringify(rows);
  if (key === state.historyKey) return;
  state.historyKey = key;

  const template = $('tpl-history');
  const items = rows.map((row) => {
    const li = template.content.firstElementChild.cloneNode(true);
    li.querySelector('.history-time').textContent = row.time;
    li.querySelector('.history-name').textContent = row.name;
    return li;
  });
  $('history').replaceChildren(...items);
}

function renderChecked() {
  const checked = $('checked');
  setSame('checked', checkedText(state.checkedAt, Date.now(), SEOUL, state.mode));
  checked.dataset.mode = state.mode;
}

function setRefreshBusy(busy) {
  const button = $('refresh');
  button.disabled = busy;
  button.classList.toggle('is-busy', busy);
  $('error-retry').disabled = busy;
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

$('refresh').addEventListener('click', () => checkNow());
$('error-retry').addEventListener('click', () => checkNow());
$('pay-copy').addEventListener('click', copyAccount);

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
