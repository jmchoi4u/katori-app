// track-view.mjs — 서버 응답(track)을 "화면에 쓸 글·숫자"로 바꾸는 순수 함수 모음.
//
// 왜 따로 두나?
// - 여기 함수들은 DOM(document, window)을 전혀 만지지 않는다. 그래서 브라우저 없이
//   `node --test`로 바로 시험할 수 있다(tests/ui-track-view.test.mjs).
// - "지금 시각(now)"과 "시간대(timeZone)"를 늘 바깥에서 받는다. Date.now()를 안에서 부르면
//   테스트할 때마다 결과가 달라지기 때문이다.
// - 화면 문구(한국어)를 한곳에 모아 두면 말투를 고칠 때 이 파일만 보면 된다.

export const SEOUL = 'Asia/Seoul';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

// ── 토큰 ─────────────────────────────────────────────

// 토큰 모양: base64url 글자 43개, 또는 견본 "sample" (docs/API.md 2번).
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export function isTokenShape(token) {
  return token === 'sample' || TOKEN_PATTERN.test(String(token || ''));
}

// 주소에서 토큰을 꺼낸다. 받는 값: { pathname, search, hash } (location과 같은 모양).
// - 보통은 `/t/#토큰` → hash에서 읽는다.
// - `/t/?k=토큰`으로 오면 토큰을 꺼내고, ?k=를 지운 새 주소(`/t/#토큰`)를 함께 돌려준다.
//   왜? `?` 뒤는 서버 기록·리퍼러에 남을 수 있지만 `#` 뒤는 서버로 안 가기 때문이다.
export function readToken(where) {
  const params = new URLSearchParams(where.search || '');
  const fromQuery = params.get('k');
  if (fromQuery) {
    params.delete('k');
    const rest = params.toString();
    const replaceUrl = (where.pathname || '/t/') + (rest ? '?' + rest : '') + '#' + fromQuery;
    return { token: fromQuery.trim(), replaceUrl };
  }
  const raw = String(where.hash || '').replace(/^#/, '');
  let token = raw;
  try {
    token = decodeURIComponent(raw);
  } catch {
    // %가 이상하게 섞인 주소면 그대로 둔다. 모양 검사에서 걸러진다.
  }
  return { token: token.trim(), replaceUrl: null };
}

// ── 시간 ─────────────────────────────────────────────

// 어떤 시각을 정해진 시간대의 "년·월·일·시·분·요일"로 쪼갠다.
// Intl을 쓰는 이유: 폰의 시간대가 한국이 아니어도(해외 로밍 등) 가게 기준 한국 시간으로 보여 주려고.
export function zonedParts(time, timeZone = SEOUL) {
  const date = new Date(time);
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
  }).formatToParts(date);
  const pick = (type) => Number(parts.find((p) => p.type === type).value);
  const year = pick('year');
  const month = pick('month');
  const day = pick('day');
  // 요일은 그 시간대의 "날짜"만으로 계산한다(시각과 상관없음).
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return { year, month, day, hour: pick('hour') % 24, minute: pick('minute'), weekday };
}

// 두 시각이 그 시간대 달력으로 며칠 차이 나는지(0 = 같은 날, 1 = 다음 날).
export function calendarDayDiff(from, to, timeZone = SEOUL) {
  const a = zonedParts(from, timeZone);
  const b = zonedParts(to, timeZone);
  const dayNumber = (p) => Date.UTC(p.year, p.month - 1, p.day) / DAY;
  return Math.round(dayNumber(b) - dayNumber(a));
}

function ampm(hour) {
  return hour < 12 ? '오전' : '오후';
}

function hour12(hour) {
  return hour % 12 === 0 ? 12 : hour % 12;
}

// "오전 9:10" 모양. 기록·마지막 확인 시각에 쓴다.
export function formatClock(time, timeZone = SEOUL) {
  const p = zonedParts(time, timeZone);
  return `${ampm(p.hour)} ${hour12(p.hour)}:${String(p.minute).padStart(2, '0')}`;
}

// "오후 5시" 또는 "오후 5시 30분" 모양. 끝나는 시각에 쓴다(말로 읽기 쉬운 쪽).
function formatSpokenHour(p) {
  const minute = p.minute === 0 ? '' : ` ${p.minute}분`;
  return `${ampm(p.hour)} ${hour12(p.hour)}시${minute}`;
}

// "오늘" / "내일" / "어제" / "11월 30일(월)" (해가 다르면 "2027년 1월 2일(토)").
export function formatDayLabel(time, now, timeZone = SEOUL) {
  const diff = calendarDayDiff(now, time, timeZone);
  if (diff === 0) return '오늘';
  if (diff === 1) return '내일';
  if (diff === -1) return '어제';
  const p = zonedParts(time, timeZone);
  const nowYear = zonedParts(now, timeZone).year;
  const year = p.year === nowYear ? '' : `${p.year}년 `;
  return `${year}${p.month}월 ${p.day}일(${WEEKDAYS[p.weekday]})`;
}

// 기록·목록용 "언제": 오늘이면 "오전 9:10", 아니면 "어제 오후 6:00", "11월 26일(목) 오후 6:00".
export function formatMoment(time, now, timeZone = SEOUL) {
  const clock = formatClock(time, timeZone);
  const day = formatDayLabel(time, now, timeZone);
  return day === '오늘' ? clock : `${day} ${clock}`;
}

// 시간 모름 예약: 직원 앱은 그날 한국 0시 0분 0초 정각(밀리초도 0)으로 저장한다.
// 한국은 일광 절약 시간이 없어 늘 +9시간이라, 화면 시간대와 상관없이 이 규칙으로 본다.
const KST_OFFSET = 9 * HOUR;
export function isTimeUnknown(time) {
  const at = time ? Date.parse(time) : NaN;
  return Number.isFinite(at) && (at + KST_OFFSET) % DAY === 0;
}

// 예약 시각: "오늘 오전 11시" / "내일 오후 2시 30분" / "11월 30일(월) 오전 11시". 없거나 이상하면 "".
// 시간 모름이면 날짜만: "오늘" / "12월 3일(목)".
// 끝나는 시각과 달리 10분 단위로 뭉뚱그리지 않는다(약속한 시각 그대로).
export function formatAppointment(time, now, timeZone = SEOUL) {
  const at = time ? Date.parse(time) : NaN;
  if (!Number.isFinite(at)) return '';
  if (isTimeUnknown(time)) return formatDayLabel(at, now, timeZone);
  return `${formatDayLabel(at, now, timeZone)} ${formatSpokenHour(zonedParts(at, timeZone))}`;
}

// 남은 시간을 "약 2시간 남았어요"처럼. 남은 시간이 길수록 더 크게 뭉뚱그린다
// (정확한 분 단위를 보여 주면 늦어질 때 손님이 더 신경 쓰이기 때문).
export function formatRemaining(ms) {
  if (ms <= 0) return '';
  if (ms < 15 * MINUTE) return '곧 끝나요';
  if (ms < HOUR) {
    const minutes = Math.round(ms / (10 * MINUTE)) * 10;
    return minutes >= 60 ? '약 1시간 남았어요' : `약 ${minutes}분 남았어요`;
  }
  if (ms < 3 * HOUR) {
    const halfHours = Math.round(ms / (30 * MINUTE));
    const hours = Math.floor(halfHours / 2);
    const half = halfHours % 2 === 1 ? ' 30분' : '';
    return `약 ${hours}시간${half} 남았어요`;
  }
  if (ms < DAY) return `약 ${Math.round(ms / HOUR)}시간 남았어요`;
  if (ms < 36 * HOUR) return '약 하루 남았어요';
  return `약 ${Math.round(ms / DAY)}일 남았어요`;
}

// 끝나는 시각 문구 한 묶음.
// 돌려주는 값: { when: 큰 글, left: 작은 글, hasEta, overdue }
export function formatEta(eta, now, timeZone = SEOUL) {
  const etaTime = eta ? Date.parse(eta) : NaN;
  if (!Number.isFinite(etaTime)) {
    return { when: '끝나는 시각은 정해지면 알려 드릴게요', left: '', hasEta: false, overdue: false };
  }
  const ms = etaTime - now;
  if (ms <= 0) {
    // 이미 지났는데 아직 안 끝남: 재촉하거나 사과문처럼 보이지 않게 담담하게.
    return { when: '조금 더 걸리고 있어요', left: '', hasEta: true, overdue: true };
  }
  // "2시 2분쯤"은 어색하므로 10분 단위로 반올림해서 말한다(2:02 → 2시, 2:26 → 2시 30분).
  const rounded = Math.round(etaTime / (10 * MINUTE)) * 10 * MINUTE;
  const p = zonedParts(rounded, timeZone);
  const when = `${formatDayLabel(rounded, now, timeZone)} ${formatSpokenHour(p)}쯤`;
  return { when, left: formatRemaining(ms), hasEta: true, overdue: false };
}

// "방금 확인했어요 · 오후 2:31" 같은 마지막 확인 줄.
// mode: 'ok'(정상) · 'offline'(인터넷 끊김) · 'waiting'(429로 잠깐 쉼) · 'trouble'(서버 오류)
//       · 'refreshing'(폰에 저장해 둔 내용을 보여 주면서 서버에 새로 묻는 중)
// refreshing 문구에 "마지막 확인 ○○"을 꼭 넣는 이유: 옛 내용을 지금 것으로 착각하지 않게.
export function checkedText(checkedAt, now, timeZone = SEOUL, mode = 'ok') {
  if (!checkedAt) return mode === 'refreshing' ? '새로 확인하고 있어요' : '';
  const clock = formatMoment(checkedAt, now, timeZone);
  if (mode === 'refreshing') return `마지막 확인 ${clock} · 새로 확인하고 있어요`;
  if (mode === 'offline') return `인터넷이 끊겼어요 · 마지막 확인 ${clock}`;
  if (mode === 'waiting') return `잠깐 쉬었다가 다시 확인할게요 · 마지막 확인 ${clock}`;
  if (mode === 'trouble') return `지금은 확인이 어려워요 · 마지막 확인 ${clock}`;
  const minutes = Math.floor((now - checkedAt) / MINUTE);
  if (minutes < 1) return `방금 확인했어요 · ${clock}`;
  return `${minutes}분 전에 확인했어요 · ${clock}`;
}

// ── 진행 건 전체 ─────────────────────────────────────

// 번호 문자열을 tel: 주소로. 숫자와 + 말고는 뺀다(이상한 글자가 주소에 섞이지 않게).
export function telHref(phone) {
  const digits = String(phone || '').replace(/[^0-9+]/g, '');
  return digits.length >= 7 ? `tel:${digits}` : '';
}

// 단계 목록 → 막대에 그릴 항목. status: 'done'(지남) · 'current'(지금) · 'todo'(남음)
// 준비 끝(ready)·찾아감(closed)이면 모든 단계를 "지남"으로 칠한다.
export function buildStepItems(track) {
  const steps = Array.isArray(track.steps) ? track.steps : [];
  const currentIndex = Number.isInteger(track.currentIndex) ? track.currentIndex : 0;
  const finished = track.state === 'ready' || track.state === 'closed';
  return steps.map((step, index) => {
    let status = 'todo';
    if (finished || index < currentIndex) status = 'done';
    else if (index === currentIndex) status = 'current';
    const statusWord = { done: '끝남', current: '지금 단계', todo: '남음' }[status];
    return {
      name: String(step.name || ''),
      status,
      isCurrent: index === currentIndex,
      srText: `${index + 1}단계 ${step.name}, ${statusWord}`,
    };
  });
}

// 기록: 단계에 들어간 시각(doneAt)이 있는 것만 시간순으로, 찾아간 시각도 끝에 붙인다.
export function buildHistory(track, now, timeZone = SEOUL) {
  const rows = [];
  for (const step of track.steps || []) {
    const at = Date.parse(step.doneAt);
    if (Number.isFinite(at)) rows.push({ at, name: String(step.name || '') });
  }
  const closedAt = Date.parse(track.closedAt);
  if (track.state === 'closed' && Number.isFinite(closedAt)) rows.push({ at: closedAt, name: '찾아감' });
  rows.sort((a, b) => a.at - b.at);
  return rows.map((row) => ({ time: formatMoment(row.at, now, timeZone), name: row.name, at: row.at }));
}

// 화면이 아는 상태. 모르는 값은 working으로 본다(서버가 새 상태를 더해도 깨지지 않게).
const KNOWN_STATES = ['booked', 'working', 'ready', 'closed', 'canceled'];
// 가게 이용 안내를 보여 주는 상태(입고 뒤~찾아가기 전). 서버도 같은 규칙으로 거르지만 한 번 더 본다.
const GUIDE_STATES = ['working', 'ready'];

export function stateOfTrack(track) {
  return KNOWN_STATES.includes(track && track.state) ? track.state : 'working';
}

// 오시는 길 주소: https만 쓴다(설정이 잘못돼도 이상한 주소로 안 보내게).
export function safeMapUrl(value) {
  try {
    const url = new URL(String(value || ''));
    return url.protocol === 'https:' ? url.href : '';
  } catch {
    return '';
  }
}

// 가게 주소 글: 그냥 글자만(화면은 textContent로 넣는다). 글자가 아니면 "".
// 길이·빈칸 정리는 서버(shops.mjs shopAddress)가 하고, 여기선 모양만 한 번 더 본다.
const ADDRESS_MAX = 100;
function safeAddress(value) {
  if (typeof value !== 'string') return '';
  const text = value.replace(/\s+/g, ' ').trim();
  return text.length > ADDRESS_MAX ? '' : text;
}

// 가게 이용 안내 카드: { text, doorCode } 또는 null(카드 없음)
function guideCard(track, state) {
  if (!GUIDE_STATES.includes(state)) return null;
  const text = String(track.guide || '');
  const doorCode = String(track.doorCode || '');
  return text || doorCode ? { text, doorCode } : null;
}

// 입금 계좌 카드: 다 됐을 때만, 계좌번호가 있을 때만. { bank, holder, number } 또는 null
function payCard(track, state) {
  const pay = track.pay;
  if (state !== 'ready' || !pay || typeof pay !== 'object') return null;
  const number = String(pay.number || '');
  if (!number) return null;
  return { bank: String(pay.bank || ''), holder: String(pay.holder || ''), number };
}

// 내 차 목록 한 줄에 쓸 상태 글: 예약됨 · 예약 취소 · 지금 단계 이름
export function listStepName(track) {
  const state = stateOfTrack(track);
  if (state === 'booked') return '예약됨';
  if (state === 'canceled') return '예약 취소';
  const current = (track.steps || [])[track.currentIndex] || {};
  return String(current.name || '');
}

// 서버 응답의 track 하나 → 화면에 필요한 모든 글.
export function buildTrackView(track, now, timeZone = SEOUL) {
  const steps = buildStepItems(track);
  const total = steps.length;
  const currentIndex = Number.isInteger(track.currentIndex) ? track.currentIndex : 0;
  const currentStep = (track.steps || [])[currentIndex] || {};
  const state = stateOfTrack(track);

  let headline = String(currentStep.now || currentStep.name || '진행 상황을 확인하고 있어요');
  let etaLabel = '끝나는 시각';
  const eta = formatEta(track.eta, now, timeZone);
  let etaWhen = eta.when;
  let etaLeft = eta.left;
  if (!eta.hasEta) etaLabel = '';
  if (eta.overdue) etaLabel = '';

  if (state === 'ready') {
    // 서버의 now 글("다 됐어요. 찾으러 오시면 돼요")을 그대로 큰 줄로 쓰고, 끝난 시각을 붙인다.
    const readyAt = Date.parse(currentStep.doneAt);
    etaLabel = '';
    etaWhen = Number.isFinite(readyAt) ? `${formatMoment(readyAt, now, timeZone)}에 끝났어요` : '작업이 끝났어요';
    etaLeft = '';
  }
  if (state === 'closed') {
    headline = '찾아가셨어요';
    etaLabel = '';
    etaWhen = '이용해 주셔서 고마워요';
    etaLeft = '';
  }
  if (state === 'booked') {
    headline = '예약됐어요';
    etaWhen = formatAppointment(track.scheduledAt, now, timeZone);
    const timeUnknown = isTimeUnknown(track.scheduledAt);
    etaLabel = !etaWhen ? '' : timeUnknown ? '예약 날짜' : '예약 시각';
    etaLeft = timeUnknown ? '오시는 시간은 가게에서 연락드려요' : '시간에 맞춰 오시면 돼요';
  }
  if (state === 'canceled') {
    headline = '예약이 취소됐어요';
    etaLabel = '';
    etaWhen = '다시 예약하시려면 가게로 전화해 주세요';
    etaLeft = '';
  }

  const percent = state === 'booked' ? 0
    : total <= 1 || state !== 'working' ? 100 : Math.round((currentIndex / (total - 1)) * 100);
  const nextStep = state === 'working' ? (track.steps || [])[currentIndex + 1] : null;
  const shop = track.shop || {};
  const delayNote = track.delay && state === 'working' ? String(track.delay.note || '') : '';

  return {
    state,
    sample: track.sample === true,
    shopName: String(shop.name || '카토리'),
    car: String(track.car || '내 차'),
    plateTail: String(track.plateTail || ''),
    kindName: String(track.kindName || ''),
    headline,
    etaLabel,
    etaWhen,
    etaLeft,
    overdue: state === 'working' && eta.overdue,
    // 끝나는 시각 줄의 종류: time(시각 있음) · none(아직 안 정함) · overdue(지남) · done(다 됨)
    //   · booked(예약 시각) · canceled(취소 안내)
    etaKind: etaKindOf(state, eta),
    // 취소된 예약은 단계 막대를 숨긴다(늦어짐·끝나는 시각도 위에서 비움)
    showProgress: state !== 'canceled',
    steps,
    percent,
    stepCaption: total ? `${Math.min(currentIndex + 1, total)} / ${total}단계 · ${currentStep.name || ''}` : '',
    nextCaption: nextStep ? `다음은 ${nextStep.name}` : '',
    // 늦어짐 띠는 진행 중일 때만 보인다. 이유가 비어 있어도 띠 제목은 보여 준다.
    hasDelay: Boolean(track.delay) && state === 'working',
    delayNote,
    note: String(track.note || ''),
    history: buildHistory(track, now, timeZone),
    phone: String(shop.phone || ''),
    tel: telHref(shop.phone),
    // 오시는 길 버튼은 예약 화면에서만(차를 가져와야 할 때), 주소가 설정돼 있을 때만
    mapUrl: state === 'booked' ? safeMapUrl(shop.mapUrl) : '',
    // 가게 주소 글도 오시는 길 버튼과 같이(예약 화면에서만)
    address: state === 'booked' ? safeAddress(shop.address) : '',
    // 찾아간 뒤에만 감사 인사 카드. 리뷰 주소(https)가 있으면 큰 "리뷰 남기기" 버튼도
    thanks: state === 'closed',
    reviewUrl: state === 'closed' ? safeMapUrl(shop.reviewUrl) : '',
    guide: guideCard(track, state),
    pay: payCard(track, state),
    currentId: String(track.current || ''),
  };
}

function etaKindOf(state, eta) {
  if (state === 'booked' || state === 'canceled') return state;
  if (state !== 'working') return 'done';
  if (!eta.hasEta) return 'none';
  return eta.overdue ? 'overdue' : 'time';
}

// ── 오류 ─────────────────────────────────────────────

// 오류 코드 → 손님에게 보일 쉬운 말. 서버가 보낸 문구는 절대 그대로 쓰지 않는다.
// retry: 자동으로 다시 물어볼지, homeLink: "내 차 목록" 링크를 보일지
export function errorView(code, retryAfterSeconds = 0) {
  switch (code) {
    case 'no_token':
      return { title: '링크가 비어 있어요', body: '가게에서 받은 문자의 링크를 다시 눌러 주세요.', retry: false };
    case 'bad_request':
    case 'not_found':
      return {
        title: '링크를 찾을 수 없어요',
        body: '문자에 온 링크가 끝까지 열렸는지 확인해 주세요. 그래도 안 되면 가게에 물어봐 주세요.',
        retry: false,
      };
    case 'gone':
      return {
        title: '볼 수 있는 기간이 지났어요',
        body: '차를 찾아가신 지 30일이 지나서 진행 기록이 닫혔어요.',
        retry: false,
      };
    case 'rate_limited': {
      const seconds = Math.max(1, Math.round(retryAfterSeconds || 0));
      return { title: '잠깐만 기다려 주세요', body: `확인이 많이 몰렸어요. ${seconds}초 뒤에 저절로 다시 확인할게요.`, retry: true };
    }
    case 'network':
      return { title: '인터넷이 끊겼어요', body: '연결되면 저절로 다시 확인할게요.', retry: true };
    default:
      // server, bad_origin, method, too_large, 모르는 코드
      return { title: '지금은 불러오지 못했어요', body: '잠시 뒤에 저절로 다시 확인할게요.', retry: true };
  }
}

// 다음에 언제 다시 물어볼지(밀리초). null이면 더 묻지 않는다.
// result.type: 'track' | 'unchanged' | 'error' | 'network'  (api.mjs가 돌려주는 모양)
export const POLL_MS = 20 * 1000;

export function nextCheckDelay(result, lastState) {
  if (result.type === 'track' || result.type === 'unchanged') {
    // 찾아간 건은 더 바뀌지 않으므로 그만 묻는다(손으로 누르는 새로고침은 된다).
    // 취소된 예약은 계속 묻는다 — 가게가 되살리면 저절로 정상 화면이 되게.
    return lastState === 'closed' ? null : POLL_MS;
  }
  if (result.type === 'network') return POLL_MS;
  if (result.code === 'rate_limited') return Math.max(1, result.retryAfter || 10) * 1000 + 500;
  if (['not_found', 'gone', 'bad_request'].includes(result.code)) return null;
  return 30 * 1000;
}
