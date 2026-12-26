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
  return formatDate(time, now, timeZone);
}

// "11월 30일(월)" (해가 다르면 "2027년 1월 2일(토)").
export function formatDate(time, now, timeZone = SEOUL) {
  const p = zonedParts(time, timeZone);
  const nowYear = zonedParts(now, timeZone).year;
  const year = p.year === nowYear ? '' : `${p.year}년 `;
  return `${year}${p.month}월 ${p.day}일(${WEEKDAYS[p.weekday]})`;
}

// 이름표에 날짜를 붙인다: "예약 시각" → "예약 시각 · 12월 23일(수)".
// 큰 글이 "내일 오전 11시"처럼 날짜 없이 나올 때만 쓴다(달력과 맞춰 보거나 가족에게 캡처를 보낼 때 필요).
function labelWithDate(label, time, now, timeZone) {
  const isNear = Math.abs(calendarDayDiff(now, time, timeZone)) <= 1;
  return isNear ? `${label} · ${formatDate(time, now, timeZone)}` : label;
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

// 예약 시각이 지났는데 아직 "예약" 단계인가?
// 직원 앱은 예약에서 "다 됐어요"로 바로 넘기는 일이 많아서, 차를 이미 맡긴 손님도 이 화면을 본다.
// 시간 모름 예약은 그날이 다 지나야 지난 것으로 본다.
export function isPastBooking(scheduledAt, now, timeZone = SEOUL) {
  const at = scheduledAt ? Date.parse(scheduledAt) : NaN;
  if (!Number.isFinite(at)) return false;
  return isTimeUnknown(scheduledAt) ? calendarDayDiff(at, now, timeZone) > 0 : now > at;
}

// 날짜만 잡은 예약의 당일인가? 몇 시에 오는지 모르니 이미 맡긴 차일 수도, 아직 안 온 차일 수도 있다.
function isDayOnlyToday(scheduledAt, now, timeZone) {
  return isTimeUnknown(scheduledAt) && calendarDayDiff(now, Date.parse(scheduledAt), timeZone) === 0;
}

// 차가 가게에 있을 수 있는가? 진행 중이거나, "예약"이지만 예약 시각이 지났거나, 당일이거나, 늦어짐을 알린 차.
// 늦어짐 카톡은 "맡기신 차 작업이 늦어지고 있어요"라서, 늦어짐이 있으면 이미 맡긴 차로 본다.
// 단, 예약이 내일 이후면 아니다: 늦어짐을 적은 뒤 예약을 다른 날로 옮겨도 옛 늦어짐은 안 지워진다.
function isCarInShop(track, state, now, timeZone) {
  if (state === 'working') return true;
  if (state !== 'booked') return false;
  const at = Date.parse(track.scheduledAt || '');
  if (Number.isFinite(at) && calendarDayDiff(now, at, timeZone) > 0) return false;
  return Boolean(track.delay)
    || isPastBooking(track.scheduledAt, now, timeZone)
    || isDayOnlyToday(track.scheduledAt, now, timeZone);
}

// 예약을 옮기기 전에 적어 둔 끝나는 시각인가? 예약 시각보다 이른데 이미 지났으면 지금 예약과 상관없는 값이다.
function isStaleEta(track, state, now) {
  const etaTime = Date.parse(track.eta || '');
  return state === 'booked' && etaTime <= now && etaTime < Date.parse(track.scheduledAt || '');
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
// 돌려주는 값: { when: 큰 글, left: 작은 글, hasEta, overdue, shownAt: 큰 글에 쓴(반올림한) 시각 }
export function formatEta(eta, now, timeZone = SEOUL) {
  const etaTime = eta ? Date.parse(eta) : NaN;
  if (!Number.isFinite(etaTime)) {
    return { when: '끝나는 시각은 정해지면 여기에 보여 드릴게요', left: '', hasEta: false, overdue: false };
  }
  const ms = etaTime - now;
  if (ms <= 0) {
    // 이미 지났는데 아직 안 끝남: 재촉하거나 사과문처럼 보이지 않게, 하고 있는 일을 말한다.
    return { when: '정성껏 작업하고 있어요', left: '', hasEta: true, overdue: true };
  }
  // "2시 2분쯤"은 어색하므로 10분 단위로 반올림해서 말한다(2:02 → 2시, 2:26 → 2시 30분).
  const rounded = Math.round(etaTime / (10 * MINUTE)) * 10 * MINUTE;
  const p = zonedParts(rounded, timeZone);
  const when = `${formatDayLabel(rounded, now, timeZone)} ${formatSpokenHour(p)}쯤`;
  return { when, left: formatRemaining(ms), hasEta: true, overdue: false, shownAt: rounded };
}

// "오후 2:31 기준 · 저절로 바뀌어요" 같은 마지막 확인 줄.
// "방금 확인했어요"라고 쓰지 않는 이유: 가게가 방금 내 차를 봤다는 말로 읽힐 수 있다(실제로는 화면이 서버에 물은 시각).
// mode: 'ok'(정상) · 'offline'(인터넷 끊김) · 'waiting'(429로 잠깐 쉼) · 'trouble'(서버 오류)
//       · 'refreshing'(폰에 저장해 둔 내용을 보여 주면서 서버에 새로 묻는 중)
// refreshing 문구에 "마지막 확인 ○○"을 꼭 넣는 이유: 옛 내용을 지금 것으로 착각하지 않게.
export function checkedText(checkedAt, now, timeZone = SEOUL, mode = 'ok') {
  if (!checkedAt) return mode === 'refreshing' ? '새로 확인하고 있어요' : '';
  const clock = formatMoment(checkedAt, now, timeZone);
  if (mode === 'refreshing') return `마지막 확인 ${clock} · 새로 확인하고 있어요`;
  if (mode === 'offline') return `인터넷에 연결되면 바로 확인할게요 · 마지막 확인 ${clock}`;
  if (mode === 'waiting') return `잠깐 쉬었다가 다시 확인할게요 · 마지막 확인 ${clock}`;
  if (mode === 'trouble') return `잠시 뒤에 다시 확인할게요 · 마지막 확인 ${clock}`;
  const minutes = Math.floor((now - checkedAt) / MINUTE);
  if (minutes < 1) return `${clock} 기준 · 저절로 바뀌어요`;
  return `${minutes}분 전에 확인했어요 · ${clock}`;
}

// 숫자만 크게 그리려고 나눈다: "오늘 오후 3시 50분쯤" → { day: 오늘, half: 오후, main: 3:50, tail: 쯤 }.
// 이미 만든 글에서만 떼어 낸다(큰 숫자와 글이 서로 달라질 수 없게). 시각도 날짜도 아닌 문장이면 null.
const WHEN_TIME = /^(.+) (오전|오후) (\d{1,2})시(?: (\d{1,2})분)?(쯤)?$/;
const WHEN_DAY = /^(오늘|내일|어제|(?:\d+년 )?\d+월 \d+일)(?:\((.)\))?$/;
export function splitWhen(text) {
  const time = WHEN_TIME.exec(text);
  if (time) {
    const [, day, half, hour, minute = '0', tail = ''] = time;
    return { day, half, main: `${hour}:${minute.padStart(2, '0')}`, tail };
  }
  const date = WHEN_DAY.exec(text);
  if (!date) return null;
  return { day: '', half: '', main: date[1], tail: date[2] ? `${date[2]}요일` : '' };
}

// 차 이름 → 그림에 쓸 차 모양: 'sedan'(승용차) · 'suv' · 'van'(승합차). 모르는 이름이면 sedan.
// 짧은 영문 이름은 앞뒤 글자까지 본다: MX5를 X5로, Q50을 Q5로 잘못 읽지 않게.
// 앞 글자는 (?:^|[^…])로 본다. 정규식 뒤돌아보기를 쓰면 iOS 16.3 이하 아이폰에서 화면이 통째로 안 열린다.
const VAN_NAMES = /카니발|스타리아|스타렉스|carnival|staria|starex|투리스모|로디우스|시에나|오[딧디]세이|v ?클래스|스프린터|쏠라티|봉고|(?:^|[^가-힣])레이(?![가-힣])/;
const SUV_NAMES = new RegExp([
  '[쏘소]렌토|싼타 ?페|투싼|스포티지|[팰펠]리세이드|셀토스|코나|니로|넥쏘|베뉴|캐스퍼|모하비|(?:맥스|베라)크루즈|아이오닉 ?9',
  '토레스|티볼리|코란도|렉스턴|액티언|콜레오스|아르카나|트레일 ?블레이저|트랙스|이쿼녹스|트래버스|타호|에스컬레이드',
  '카이엔|마칸|티구안|투아렉|익스플로러|브롱코|랭글러|체로키|레니게이드|레인지 ?로버|이보크|벨라|디스커버리|디펜더|컨트리맨|모델 ?[xy]',
  '[g지] ?바겐|g ?클래스|우루스|벤테이가|컬리넌|르반떼|라브 ?4|파일럿|하이랜더|푸조 ?[2-5]008|e-?tron|id\\.? ?4',
  'sorento|santa ?fe|tucson|sportage|palisade|seltos|kona|niro|nexo|torres|tivoli|korando|rexton|trailblazer|trax',
  'cayenne|macan|tiguan|touareg|explorer|wrangler|cherokee|range ?rover|discovery|defender|countryman|model ?[xy](?![a-z])',
  '(?:^|[^a-z0-9])(?:gv ?[678]0|g ?63|qm ?[356]|xm ?3|ev ?[359]|i?x ?[1-7]|(?:rs|s)?q ?[2-8]|xc ?[469]0|qx ?[568]0|xt ?[456]|cx-?\\d0?|[chr]r-?v|rav ?4|[nru]x ?\\d{3}|[gl]x ?[4-7]\\d0)(?!\\d)|(?:^|[^a-z])(?:gl[abceks]|eq[abc]|ix)(?![a-z])',
].join('|'));
export function bodyShape(car) {
  const name = String(car || '').toLowerCase();
  if (VAN_NAMES.test(name)) return 'van';
  return SUV_NAMES.test(name) ? 'suv' : 'sedan';
}

// 차 그림의 장면. 서버가 알려 준 지금 단계로만 고른다.
// 어디까지 했는지 모르면(stepUnknown) 작업 그림 대신 차 한 잔(wait).
const STEP_SCENES = {
  wash: { work: 'foam', outside: 'foam', finish: 'check' },
  wrap: { prep: 'wipe', apply: 'film', finish: 'gloss' },
  repair: { check: 'lift', body: 'lift', paint: 'spray', finish: 'check' },
};
export function sceneOf(track, state, stepUnknown) {
  if (stepUnknown) return 'wait';
  if (state === 'working') return (STEP_SCENES[track.kind] || {})[track.current] || 'shine';
  // 광택 작업 사진이라 사고수리 손님에게는 그림을 보여 준다.
  if (state === 'closed') return track.kind === 'repair' ? 'bye' : 'photo';
  return { booked: 'road', ready: 'ready', canceled: 'again' }[state];
}

// 필름을 다 붙인 차인가? 시공(apply) 단계를 지난 랩핑 차는 마무리·다 됨에서도 필름을 붙인 채로 그린다.
function isFilmedCar(track, state, currentIndex) {
  const applyIndex = (track.steps || []).findIndex((step) => step.id === 'apply');
  return track.kind === 'wrap' && applyIndex >= 0 && currentIndex > applyIndex && ['working', 'ready'].includes(state);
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

// 진행 순서: 모든 단계를 위에서 아래로. 지난 단계는 시각, 지금 단계는 current, 남은 단계는 이름만.
// finishWhen: 카드에 보이는 끝나는 시각. 있으면 마지막 단계 옆에도 적는다.
// 돌려주는 값: [{ name, status, time }] (time이 없으면 "")
export function buildTimeline(track, now, timeZone = SEOUL, finishWhen = '') {
  const steps = Array.isArray(track.steps) ? track.steps : [];
  const state = stateOfTrack(track);
  const enteredAt = (index) => Date.parse(steps[index] && steps[index].doneAt);
  let rows = buildStepItems(track).map((item, index) => {
    const at = enteredAt(index);
    // 직원이 여러 단계를 한 번에 넘기면 시각이 전부 똑같다. 그 사이 단계의 시각은 진짜가 아니라서 비운다.
    const passedAtOnce = at === enteredAt(index + 1);
    // 예약 단계의 시각은 직원이 적어 넣은 때라, 예약한 시각으로 잘못 읽힌다. 예약 시각은 큰 카드에 있다.
    const isBooking = steps[index].id === 'booked';
    const showTime = item.status !== 'todo' && Number.isFinite(at) && !passedAtOnce && !isBooking;
    return { name: item.name, status: item.status, time: showTime ? formatMoment(at, now, timeZone) : '' };
  });
  const last = rows[rows.length - 1];
  if (finishWhen && last && last.status === 'todo') last.time = finishWhen;
  if (state === 'canceled') {
    rows = rows.filter((row) => row.status !== 'todo').map((row) => ({ ...row, status: 'done' }));
    if (rows.length <= 1) rows = []; // 예약만 하고 취소했으면 보여 줄 기록이 없다
  }
  const closedAt = Date.parse(track.closedAt);
  if (state === 'closed' && Number.isFinite(closedAt)) {
    rows.push({ name: '찾아감', status: 'done', time: formatMoment(closedAt, now, timeZone) });
  }
  return rows;
}

// 화면이 아는 상태. 모르는 값은 working으로 본다(서버가 새 상태를 더해도 깨지지 않게).
const KNOWN_STATES = ['booked', 'working', 'ready', 'closed', 'canceled'];
// 가게 이용 안내를 보여 주는 상태(입고 뒤~찾아가기 전). 서버도 같은 규칙으로 거르지만 한 번 더 본다.
const GUIDE_STATES = ['working', 'ready'];
// 손님이 가게로 와야 하는 상태: 오시는 길·주소를 보여 준다(완료 카톡의 버튼이 "오시는 길 보기"다).
const VISIT_STATES = ['booked', 'ready'];
// 찾아감으로 바뀐 뒤에도 오시는 길 버튼을 남겨 두는 시간.
// 직원 앱이 밤에 그날 차를 자동으로 찾아감 처리해서, 아침에 찾으러 오는 손님도 이 화면을 본다.
const MAP_AFTER_CLOSED_MS = 2 * DAY;
// 작업 사진·약속 카드를 보여 주는 상태. 다 된 뒤엔 계좌·문 번호가 먼저라 숨긴다.
const TRUST_STATES = ['booked', 'working'];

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

// ── 큰 카드의 글: 상태마다 함수 하나 ──
// 모두 { headline, etaLabel, etaWhen, etaLeft }를 돌려준다.
// ctx = { track, step(지금 단계), eta, now, timeZone, hasPhone, isInShop(차가 가게에 있을 수 있는가) }

function bookedText({ track, eta, now, timeZone, hasPhone, isInShop }) {
  const timeUnknown = isTimeUnknown(track.scheduledAt);
  const etaWhen = formatAppointment(track.scheduledAt, now, timeZone);
  const label = timeUnknown ? '예약 날짜' : '예약 시각';
  const etaLabel = etaWhen ? labelWithDate(label, track.scheduledAt, now, timeZone) : '';
  if (!isInShop) {
    const etaLeft = timeUnknown ? SHOP_WILL_CALL : '시간에 맞춰 오시면 돼요';
    return { headline: '예약됐어요', etaLabel, etaWhen, etaLeft };
  }
  const headline = '다 되면 여기서 알려 드릴게요';
  if (eta.overdue) return { headline, ...overdueText(eta, hasPhone) };
  const isToday = isDayOnlyToday(track.scheduledAt, now, timeZone);
  const etaLeft = track.delay && hasPhone ? CALL_FIRST : waitingText(isToday, hasPhone);
  if (!eta.hasEta && !track.delay) return { headline: isToday ? '예약됐어요' : headline, etaLabel, etaWhen, etaLeft };
  // 지나간 예약 시각보다 끝나는 시각이 궁금하다. 늦어졌는데 새 시각이 없으면 아직 안 정해졌다고 말한다
  // (예약 시각을 크게 두면 그걸 새 시각으로 읽는다).
  return { headline, etaLabel: eta.hasEta ? finishLabel(track, eta, now, timeZone) : '', etaWhen: eta.when, etaLeft };
}

// 맡겼는지 아직 오는 중인지 화면은 모른다. 양쪽 다 할 일을 알 수 있게 말한다.
function waitingText(isDayOnly, hasPhone) {
  const waiting = '차를 맡기셨다면 편하게 기다려 주세요';
  if (isDayOnly) return `${waiting}. 아직이면 ${SHOP_WILL_CALL}`;
  return hasPhone ? `${waiting}. 아직이면 오시기 전에 전화 주세요` : waiting;
}

// 날짜만 잡고 시각은 안 정한 예약
const SHOP_WILL_CALL = '오시는 시간은 가게에서 연락드려요';

// 직원이 늦어짐을 누른 차에 "약 3시간 남았어요"라고 하면 그 시각에 맞춰 헛걸음한다. 그 자리에 대신 쓰는 말.
// 늦어졌다는 말과 이유는 화면에 쓰지 않는다(2026-12-22 재민: 부정적인 표현 없애기). 헛걸음만 막는다.
const CALL_FIRST = '찾으러 오시기 전에 전화 한 통 부탁드려요';

// 예상 시각이 지났는데 아직 안 끝났을 때
function overdueText(eta, hasPhone) {
  const callFirst = hasPhone ? '. 출발 전에 전화 주시면 지금 상황을 알려 드릴게요' : '';
  return { etaLabel: '', etaWhen: eta.when, etaLeft: `다 되면 이 화면이 바로 바뀌어요${callFirst}` };
}

// 끝나는 시각의 이름표. 늦어졌으면 "예상 완료 시각"이라고만 한다:
// 직원이 이유만 적고 시각은 안 바꾼 때가 있는데, 화면은 새 시각인지 옛 시각인지 모른다.
// 날짜는 큰 글과 같은 반올림한 시각으로 붙인다(밤 11시 59분 → 다음 날 0시).
function finishLabel(track, eta, now, timeZone) {
  const label = track.delay ? '예상 완료 시각' : '끝나는 시각';
  const isToday = calendarDayDiff(now, eta.shownAt, timeZone) === 0;
  return isToday ? label : labelWithDate(label, eta.shownAt, now, timeZone);
}

// 끝나는 시각이 없을 때: 멈춘 게 아니라 언제부터 하고 있는지 알려 준다.
function startedText(step, now, timeZone) {
  const startedAt = Date.parse(step.doneAt);
  if (!Number.isFinite(startedAt)) return '';
  return `${formatMoment(startedAt, now, timeZone)}에 ${step.id === 'in' ? '들어왔어요' : '시작했어요'}`;
}

function workingText({ track, step, eta, now, timeZone, hasPhone }) {
  const text = {
    headline: String(step.now || step.name || '진행 상황을 확인하고 있어요'),
    etaLabel: '',
    etaWhen: eta.when,
    etaLeft: eta.left,
  };
  if (eta.overdue) return { ...text, ...overdueText(eta, hasPhone) };
  if (!eta.hasEta) return { ...text, etaLeft: startedText(step, now, timeZone) };
  const etaLabel = finishLabel(track, eta, now, timeZone);
  if (!track.delay) return { ...text, etaLabel };
  return { ...text, etaLabel, etaLeft: hasPhone ? CALL_FIRST : '' };
}

function readyText({ track, step, now, timeZone }) {
  // 서버의 now 글("다 됐어요. 찾으러 오시면 돼요")을 그대로 큰 줄로 쓰고, 끝난 시각을 붙인다.
  // 사고수리는 탁송·렌터카 회수로 가져다드리는 차도 있어서 "찾으러 오시면 돼요"라고 단정하지 않는다.
  const readyAt = Date.parse(step.doneAt);
  const isRepair = track.kind === 'repair';
  return {
    headline: isRepair ? '다 됐어요' : String(step.now || step.name || '다 됐어요'),
    etaLabel: '',
    etaWhen: Number.isFinite(readyAt) ? `${formatMoment(readyAt, now, timeZone)}에 끝났어요` : '작업이 끝났어요',
    etaLeft: isRepair ? '차 받는 방법은 가게에서 안내드린 대로예요' : '',
  };
}

const closedText = () => ({
  headline: '믿고 맡겨 주셔서 감사합니다', etaLabel: '', etaWhen: '오늘도 정말 좋은 하루 되세요 ☀️', etaLeft: '',
});

const canceledText = () => ({
  headline: '예약이 취소됐어요', etaLabel: '', etaWhen: '전화 주시면 다시 예약을 잡아 드릴게요', etaLeft: '',
});

const HERO_TEXT = {
  booked: bookedText, working: workingText, ready: readyText, closed: closedText, canceled: canceledText,
};

// 버튼 줄에 둘 것: call(전화) · map(오시는 길) · copy(계좌 복사). 가장 권하는 것이 맨 앞.
function dockActions({ tel, mapUrl, dockMain }, hasPay) {
  const order = dockMain === 'map' ? ['map', 'call', 'copy'] : ['call', 'map', 'copy'];
  const usable = { call: tel, map: mapUrl, copy: hasPay };
  return order.filter((name) => usable[name]);
}

// 아래 고정 버튼: 무엇을 가장 크게 권할지. call(전화) · map(오시는 길) · none(리뷰 버튼이 주인공)
function dockView(track, state, shopName, now) {
  const shop = track.shop || {};
  const isVisit = VISIT_STATES.includes(state);
  const justClosed = state === 'closed' && now - Date.parse(track.closedAt) < MAP_AFTER_CLOSED_MS;
  const mapUrl = isVisit || justClosed ? safeMapUrl(shop.mapUrl) : '';
  const reviewUrl = state === 'closed' ? safeMapUrl(shop.reviewUrl) : '';
  let dockMain = 'call';
  if (state === 'ready' && mapUrl && track.kind !== 'repair') dockMain = 'map';
  if (reviewUrl) dockMain = 'none';
  return {
    mapUrl,
    reviewUrl,
    dockMain,
    address: isVisit ? safeAddress(shop.address) : '',
    callText: mapUrl ? '전화하기' : `${shopName}에 전화하기`,
  };
}

// 서버 응답의 track 하나 → 화면에 필요한 모든 글.
// 손님에게 한마디로 공개한 마지막 한 줄만 사용한다. 직원 상담 기록은 읽지 않는다.
function contactLine(track,state,now) {
  const note=String(track.note || '');
  const match=/(?:^|\n)다음 연락 예정 · (\d{4})년 (\d{2})월 (\d{2})일 (\d{2}:\d{2})$/.exec(note);
  if(!match || track.kind!=='repair' || track.sample) return {note,contactTime:''};
  const [,year,month,day,time]=match;
  const date=year+'-'+month+'-'+day+'T'+time;
  const at=Date.parse(date+'+09:00');
  if(!Number.isFinite(at) || new Date(at+KST_OFFSET).toISOString().slice(0,16)!==date)return {note,contactTime:''};
  const text=note.slice(0,match.index);
  if(state==='closed'||state==='canceled')return {note:text,contactTime:''};
  return {note:text,contactTel:telHref(track.contactPhone),contactTime:Number(month)+'월 '+Number(day)+'일 '+time,contactPast:now>at};
}

export function buildTrackView(track, now, timeZone = SEOUL) {
  const steps = buildStepItems(track);
  const total = steps.length;
  const currentIndex = Number.isInteger(track.currentIndex) ? track.currentIndex : 0;
  const step = (track.steps || [])[currentIndex] || {};
  const state = stateOfTrack(track);
  const shop = track.shop || {};
  const shopName = String(shop.name || '카토리');
  const tel = telHref(shop.phone);
  const eta = formatEta(isStaleEta(track, state, now) ? null : track.eta, now, timeZone);
  const isInShop = isCarInShop(track, state, now, timeZone);
  // 예약에서 바로 "다 됐어요"로 넘기는 가게의 차: 어디까지 했는지 화면은 모르므로 단계를 보여 주지 않는다.
  const stepUnknown = state === 'booked' && isInShop;
  const nextStep = state === 'working' ? (track.steps || [])[currentIndex + 1] : null;
  const text = HERO_TEXT[state]({ track, step, eta, now, timeZone, hasPhone: Boolean(tel), isInShop });
  const etaKind = etaKindOf(state, eta, isInShop, Boolean(track.delay));
  // 이미 지난 예약 시각을 크게 보여 주면 새 약속으로 읽힌다. 기다림 안내를 크게, 시각은 작게.
  const isWaiting = stepUnknown && etaKind === 'booked' && !eta.hasEta;
  const dock = dockView(track, state, shopName, now);
  const pay = payCard(track, state);

  return {
    state,
    sample: track.sample === true,
    shopName,
    car: String(track.car || '내 차'),
    plateTail: String(track.plateTail || ''),
    kindName: String(track.kindName || ''),
    ...text,
    isWaiting,
    etaBig: isWaiting ? null : splitWhen(text.etaWhen),
    // etaLeft가 긴 안내가 아니라 "약 2시간 남았어요"인가(노란 알약으로 보여 준다).
    isLeftTime: Boolean(eta.left) && text.etaLeft === eta.left,
    body: bodyShape(track.car),
    scene: sceneOf(track, state, stepUnknown),
    isFilmed: isFilmedCar(track, state, currentIndex),
    overdue: isInShop && eta.overdue,
    // 끝나는 시각 줄의 종류: time(시각 있음) · none(아직 안 정함) · overdue(지남) · done(다 됨)
    //   · booked(예약 시각) · canceled(취소 안내)
    etaKind,
    // 취소된 예약·찾아간 차는 단계 막대를 숨긴다(자세한 건 아래 진행 순서에 남아 있다)
    showProgress: state !== 'canceled' && state !== 'closed' && !stepUnknown,
    // 찾아간 건은 "다시 확인"이 필요 없다(잘못 눌러 되돌리는 10분 동안은 저절로 다시 묻는다: nextCheckDelay)
    showCheck: state !== 'closed',
    steps,
    stepCaption: total ? `${Math.min(currentIndex + 1, total)} / ${total}단계 · ${step.name || ''}` : '',
    nextCaption: nextStep ? `다음은 ${nextStep.name}` : '',
    ...contactLine(track,state,now),
    timeline: stepUnknown ? [] : buildTimeline(track, now, timeZone, etaKind === 'time' ? eta.when : ''),
    timelineTitle: state === 'closed' || state === 'canceled' ? '기록' : '진행 순서',
    phone: String(shop.phone || ''),
    tel,
    ...dock,
    dockActions: dockActions({ tel, ...dock }, Boolean(pay)),
    // 찾아간 뒤에만 감사 카드
    thanks: state === 'closed',
    showProof: state !== 'canceled',
    showTrust: TRUST_STATES.includes(state),
    // 사진은 광택 작업 모습이라 사고수리 손님에게는 안 보인다
    trustPhoto: track.kind !== 'repair',
    guide: guideCard(track, state),
    pay,
    currentId: String(track.current || ''),
  };
}

function etaKindOf(state, eta, isInShop, hasDelay) {
  if (isInShop && eta.overdue) return 'overdue';
  if (isInShop && hasDelay && !eta.hasEta) return 'none';
  if (state === 'booked' || state === 'canceled') return state;
  if (state !== 'working') return 'done';
  return eta.hasEta ? 'time' : 'none';
}

// ── 오류 ─────────────────────────────────────────────

// 오류 코드 → 손님에게 보일 쉬운 말. 서버가 보낸 문구는 절대 그대로 쓰지 않는다.
// retry: 자동으로 다시 물어볼지, homeLink: "내 차 목록" 링크를 보일지
export function errorView(code, retryAfterSeconds = 0) {
  switch (code) {
    case 'no_token':
      return { title: '문자 링크로 열어 주세요', body: '가게에서 받은 문자의 링크를 누르면 내 차가 보여요.', retry: false };
    case 'bad_request':
    case 'not_found':
      return {
        title: '링크를 한 번 더 눌러 주세요',
        body: '문자로 받은 링크를 처음부터 끝까지 열어 주세요. 그래도 이 화면이 나오면 가게에 말씀해 주세요.',
        retry: false,
      };
    case 'gone':
      return {
        title: '진행 기록 보관이 끝났어요',
        body: '진행 기록은 30일 동안 보여 드려요. 궁금한 점은 가게로 편하게 전화 주세요.',
        retry: false,
      };
    case 'rate_limited': {
      const seconds = Math.max(1, Math.round(retryAfterSeconds || 0));
      return { title: '잠깐만 기다려 주세요', body: `${seconds}초 뒤에 저절로 다시 확인할게요.`, retry: true };
    }
    case 'network':
      return { title: '인터넷 연결을 확인해 주세요', body: '연결되면 저절로 다시 확인할게요.', retry: true };
    default:
      // server, bad_origin, method, too_large, 모르는 코드
      return { title: '잠시만 기다려 주세요', body: '잠시 뒤에 저절로 다시 확인할게요.', retry: true };
  }
}

// 다음에 언제 다시 물어볼지(밀리초). null이면 더 묻지 않는다.
// result.type: 'track' | 'unchanged' | 'error' | 'network'  (api.mjs가 돌려주는 모양)
export const POLL_MS = 20 * 1000;
// 직원이 "찾아갔어요"를 잘못 눌렀을 때 되돌릴 수 있는 시간. 서버(track.mjs UNDO_PICKUP_MS)와 같아야 한다.
export const UNDO_WINDOW_MS = 10 * MINUTE;

export function nextCheckDelay(result, lastState, closedAt = null, now = Date.now()) {
  if (result.type === 'track' || result.type === 'unchanged') {
    // 취소된 예약은 계속 묻는다 — 가게가 되살리면 저절로 정상 화면이 되게.
    if (lastState !== 'closed') return POLL_MS;
    // 찾아간 건은 되돌릴 수 있는 동안만 묻고(마지막 순간을 놓치지 않게 한 번 더), 그 뒤엔 멈춘다.
    return now - Date.parse(closedAt) < UNDO_WINDOW_MS + POLL_MS ? POLL_MS : null;
  }
  if (result.type === 'network') return POLL_MS;
  if (result.code === 'rate_limited') return Math.max(1, result.retryAfter || 10) * 1000 + 500;
  if (['not_found', 'gone', 'bad_request'].includes(result.code)) return null;
  return 30 * 1000;
}
