/* 한 줄 풀이 — 칠판에 적던 꼴의 한 줄("11:00 카니발 레벨2 13")을 예약 칸으로 나눈다.
 * 규칙: docs/PLAYBOOK-board.md 4장(읽는 순서), 11-1(가격표 맞추기), 11-7(줄 표시).
 * import 0개인 순수 모듈. "지금" 시각을 읽지 않는다(오늘 날짜 today를 받는다).
 * 원본은 여기, 직원 앱 사본은 katori-staff-track/public/js/shared/board-line.js. */

// 일 낱말(종류별). 낱말이 토큰과 똑같을 때만 일 낱말로 본다(영문은 대소문자 무시).
export const WORK_WORDS = {
  wash: ["세차", "실내", "실내세차", "외부", "디테일링", "광택", "유리막", "코팅", "왁스", "클리닝", "크리닝", "엔진룸"],
  wrap: ["랩핑", "PPF", "썬팅", "틴팅", "필름"],
  repair: ["수리", "판금", "도장", "덴트", "정비", "점검", "범퍼", "휠", "복원", "보험", "사고"],
};
// 뒤에 100 미만 숫자가 붙어도 차 이름인 낱말(아이오닉 5, 포터 2 …)
export const CAR_NUMBER_NAMES = ["아이오닉", "모델", "포터", "봉고", "EV", "SM", "QM", "K", "G", "GV", "X"];
// 줄 표시(11-7). 공장차는 factory 칸이라 여기 없음.
export const TAG_WORDS = { staff: ["직원", "직원차"], as: ["as", "에이에스"], free: ["써", "서비스"], cash: ["현금"] };
const TAG_ORDER = ["staff", "as", "free", "cash"];
const TAG_LETTERS = { factory: "공", staff: "직원", as: "AS", free: "써", cash: "현금" };
const FACTORY_WORDS = ["공", "공장", "공장차"];

const SHOP_DEFAULT_KIND = { geumi: "wash", mokgam: "repair" };
const KIND_RANK = ["wrap", "repair", "wash"]; // 여러 종류가 섞이면 앞의 것
const FIELD_MAX = 40; // 차·일 글자 수
const PAST_DAYS_TO_NEXT_YEAR = 60; // 읽은 날짜가 이만큼 넘게 과거면 다음 해
const FUTURE_DAYS_TO_LAST_YEAR = 300; // 올해로 읽은 날짜가 이만큼 넘게 미래면 지난해(1월 초에 12.30)
const PRICE_SURE_BELOW = 100; // 일·레벨 뒤 숫자가 이보다 작으면 금액 sure
const WON_PER_MAN = 10000;
const DAY_MS = 24 * 60 * 60 * 1000;
const RELATIVE_DAYS = { 오늘: 0, 내일: 1, 모레: 2 };
const BLOCKING = ["empty", "no_time", "bad_time", "no_car", "too_long", "long_number"];

const PHONE_RE = /(?<!\d)(?:\+?82[\s.-]?)?0?1[016789][\s.-]?\d{3,4}[\s.-]?\d{4}(?!\d)/;
const LONG_NUMBER_RE = /\d(?:[\s.-]?\d){6,}/g; // track.mjs hasLongNumber와 같은 모양
const PLATE_RE = /^\d{2,3}[가-힣]\d{4}$/;
const PRICE_RE = /^(\d{1,3}(?:\.\d)?)(만원|만)?$/;
const WON_RE = /^(\d{1,3}(?:,\d{3})+|\d+)원$/;

const lower = (s) => String(s).toLowerCase();
const squash = (s) => lower(s).replace(/\s+/g, "");
const pad2 = (n) => String(n).padStart(2, "0");
const workKind = (token) => {
  const t = lower(token);
  return KIND_RANK.find((kind) => WORK_WORDS[kind].some((w) => lower(w) === t)) ?? null;
};
const tagOf = (token) => {
  const t = lower(token);
  return TAG_ORDER.find((tag) => TAG_WORDS[tag].some((w) => lower(w) === t)) ?? null;
};

// ── 0차례: 정리 ──
function tidy(text) {
  return String(text ?? "")
    .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^(?:[-•·]\s*)+/, "")
    .trim();
}

// ── 0차례 뒤: 받아쓰기(말로 넣기, 11-13)의 한글 숫자를 세 모양에서만 숫자로 ──
// 차 이름·낱말(삼성, 일산, 이천, 구형, 이클래스 …)은 건드리지 않게 토큰 경계와 뒤 글자까지 본다.
const SPOKEN_HOURS = { 한: 1, 두: 2, 세: 3, 네: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 아홉: 9, 열: 10, 열한: 11, 열두: 12 };
const SINO_DIGITS = { 일: 1, 이: 2, 삼: 3, 사: 4, 오: 5, 육: 6, 칠: 7, 팔: 8, 구: 9 };
const SPOKEN_HOUR_RE = /(?<=^|\s|오전|오후)(열한|열두|다섯|여섯|일곱|여덟|아홉|한|두|세|네|열) ?시(?=$|\s|\d|반(?:$|\s))/g;
const SPOKEN_LEVEL_RE = /(?<=^|\s)레벨 ?([일이삼사오육칠팔구])(?=$|\s)/g;
const SPOKEN_MAN_RE = /(?<=^|\s)(?:([이삼사오육칠팔구])?(십))?([일이삼사오육칠팔구])?만(?: ?원)?(?=$|\s)/g;

function spokenNumbers(line) {
  return line
    .replace(SPOKEN_HOUR_RE, (_, h) => `${SPOKEN_HOURS[h]}시`)
    .replace(SPOKEN_LEVEL_RE, (_, d) => `레벨${SINO_DIGITS[d]}`)
    .replace(SPOKEN_MAN_RE, (all, tensDigit, ten, ones) => {
      if (!ten && !ones) return all; // "만" 혼자는 그대로
      const tens = ten ? (tensDigit ? SINO_DIGITS[tensDigit] : 1) : 0;
      return `${tens * 10 + (ones ? SINO_DIGITS[ones] : 0)}만`;
    });
}

// ── 1차례: 전화번호 ──
function phoneDigits(raw) {
  const plus82 = /^\+?82/.test(raw);
  let digits = raw.replace(/\D/g, "");
  if (plus82) digits = digits.slice(2);
  return digits.startsWith("0") ? digits : `0${digits}`;
}

// ── 날짜 계산(UTC 자정 기준 숫자만, "지금"은 안 씀) ──
function dayNumber(ymd) {
  const [y, m, d] = ymd.split("-").map(Number);
  return Date.UTC(y, m - 1, d) / DAY_MS;
}
function ymdOf(dayNum) {
  const d = new Date(dayNum * DAY_MS);
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}
// → { date, conf } 또는 null. 60일 넘게 과거면 다음 해(sure), 300일 넘게 미래면 지난해(guess).
function monthDay(month, day, today) {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  let year = Number(today.slice(0, 4));
  let conf = "sure";
  const make = (y) => `${y}-${pad2(month)}-${pad2(day)}`;
  if (ymdOf(dayNumber(make(year))) !== make(year)) return null; // 2월 30일 같은 날
  const ahead = dayNumber(make(year)) - dayNumber(today);
  if (-ahead > PAST_DAYS_TO_NEXT_YEAR) year += 1;
  else if (ahead > FUTURE_DAYS_TO_LAST_YEAR) { year -= 1; conf = "guess"; }
  return ymdOf(dayNumber(make(year))) === make(year) ? { date: make(year), conf } : null;
}

// ── 4차례: 시각 모양(값 검사는 clock) ──
// tokens[i]부터 시각 모양이면 { len, half, hour, minute }, 아니면 null
function timeShapeAt(tokens, i) {
  let len = 0;
  let half = null;
  let head = tokens[i];
  if (head === undefined) return null;
  const halfMatch = /^(오전|오후)(.*)$/.exec(head);
  if (halfMatch) {
    half = halfMatch[1];
    if (halfMatch[2]) head = halfMatch[2];
    else { len = 1; head = tokens[i + 1]; }
    if (head === undefined) return null;
  }
  let m = /^(\d{1,2}):(\d{2})$/.exec(head);
  if (m) return { len: len + 1, half, hour: +m[1], minute: +m[2] };
  m = /^(\d{1,2})시(?:(\d{1,2})분|(반))?$/.exec(head);
  if (!m) return null;
  const shape = { len: len + 1, half, hour: +m[1], minute: m[2] ? +m[2] : m[3] ? 30 : 0 };
  if (m[2] || m[3]) return shape;
  const next = tokens[i + shape.len];
  if (next === "반") return { ...shape, len: shape.len + 1, minute: 30 };
  const min = next && /^(\d{1,2})분$/.exec(next);
  if (min) return { ...shape, len: shape.len + 1, minute: +min[1] };
  return shape;
}

// ── 6차례: 오전/오후 추정. 틀린 값이면 null(bad_time) ──
function clock(hour, minute, half) {
  if (minute > 59) return null;
  let h;
  let conf = "sure";
  if (half) {
    if (hour < 1 || hour > 12) return null;
    if (half === "오후") h = hour === 12 ? 12 : hour + 12;
    else if (hour === 12) { h = 12; conf = "guess"; } // 오전 12시: 가게는 0시에 안 여니 낮 12시로 본다
    else h = hour;
  } else {
    if (hour === 0 || hour >= 24) return null;
    h = hour >= 8 ? hour : hour + 12;
    if (hour === 7 || hour === 8) conf = "guess";
  }
  return { time: `${pad2(h)}:${pad2(minute)}`, conf };
}

// ── 3차례: 날짜(줄 맨 앞에서만) ──
function readDate(tokens, today) {
  const first = tokens[0];
  if (first === undefined) return null;
  if (first in RELATIVE_DAYS) return { len: 1, date: ymdOf(dayNumber(today) + RELATIVE_DAYS[first]), conf: "sure" };
  let m = /^(\d{1,2})\/(\d{1,2})$/.exec(first);
  if (m) return withDate(1, monthDay(+m[1], +m[2], today));
  m = /^(\d{1,2})월(?:(\d{1,2})일)?$/.exec(first);
  if (m && m[2]) return withDate(1, monthDay(+m[1], +m[2], today));
  const day = m && /^(\d{1,2})일$/.exec(tokens[1] ?? "");
  if (day) return withDate(2, monthDay(+m[1], +day[1], today));
  m = /^(\d{1,2})\.(\d{1,2})$/.exec(first);
  if (m && timeShapeAt(tokens, 1)) return withDate(1, monthDay(+m[1], +m[2], today));
  return null;
}
const withDate = (len, read) => (read ? { len, ...read } : null);

// ── 4~6차례: 시각 읽기. tokens에서 읽은 토큰을 뺀다 ──
function readTime(tokens, out) {
  for (let i = 0; i < tokens.length; i += 1) {
    const shape = timeShapeAt(tokens, i);
    if (!shape) continue;
    const raw = tokens.splice(i, shape.len).join(" ");
    const read = clock(shape.hour, shape.minute, shape.half);
    if (!read) return badTime(raw, out);
    out.time = read.time;
    out.conf.time = read.conf;
    return;
  }
  const m = /^(\d{1,2})\.(\d{2})$/.exec(tokens[0] ?? ""); // 5차례: 맨 앞 H.MM
  if (!m || +m[2] > 59) return;
  const raw = tokens.shift();
  const read = clock(+m[1], +m[2], null);
  if (!read) return badTime(raw, out);
  out.time = read.time;
  out.conf.time = "guess";
}
function badTime(raw, out) {
  out.leftover.push(raw);
  out.warnings.push("bad_time");
}

// ── 8차례: 레벨 토큰. tokens[i]부터 레벨이면 { len, level } ──
function levelAt(tokens, i) {
  const t = tokens[i];
  let m = /^(?:레벨|lv)([1-9])$/i.exec(t) || /^([1-9])레벨$/.exec(t);
  if (m) return { len: 1, level: +m[1] };
  m = t === "레벨" && /^([1-9])$/.exec(tokens[i + 1] ?? "");
  return m ? { len: 2, level: +m[1] } : null;
}

// 남은 토큰을 [{ text, at, level? }]로. 레벨은 표시만 해 두고 차·일에서 뺀다.
function markLevels(tokens, out) {
  const entries = [];
  for (let i = 0; i < tokens.length; i += 1) {
    const lv = levelAt(tokens, i);
    if (!lv) { entries.push({ text: tokens[i], at: i }); continue; }
    const raw = tokens.slice(i, i + lv.len).join(" ");
    if (out.level === null) {
      out.level = lv.level;
      out.conf.level = "sure";
    } else {
      out.leftover.push(raw);
      out.extraLevels.push(lv.level);
    }
    entries.push({ text: raw, at: i, level: lv.level });
    i += lv.len - 1;
  }
  return entries;
}

// ── 10차례: 금액 후보인가. 금액이면 { man, conf }, 차 이름이면 null ──
function priceOf(entry, prev, afterWorkOrLevel) {
  const won = WON_RE.exec(entry.text);
  if (won) return { man: Number(won[1].replace(/,/g, "")) / WON_PER_MAN, conf: "sure" };
  const m = PRICE_RE.exec(entry.text);
  if (!m) return null;
  const man = Number(m[1]);
  if (m[2]) return { man, conf: "sure" };
  if (afterWorkOrLevel) return { man, conf: man < PRICE_SURE_BELOW ? "sure" : "guess" };
  if (man >= PRICE_SURE_BELOW) return null;
  if (prev && CAR_NUMBER_NAMES.some((name) => lower(name) === lower(prev.text))) return null;
  return { man, conf: "sure" };
}

// ── 9·10차례: 차·일·금액 나누기 ──
function splitCarJob(entries, out) {
  const words = entries.filter((e) => e.level === undefined);
  const levelAt0 = entries.find((e) => e.level !== undefined)?.at ?? Infinity;
  const workPos = words.findIndex((e, idx) => idx > 0 && workKind(e.text));
  const workAt = workPos === -1 ? Infinity : words[workPos].at;
  const prices = [];
  words.forEach((e, idx) => {
    if (idx === 0) return; // 첫 토큰은 늘 차
    const p = priceOf(e, words[idx - 1], e.at > workAt || e.at > levelAt0);
    if (p) { e.price = p; prices.push(e); }
  });
  if (prices.length) {
    const last = prices[prices.length - 1];
    out.priceMan = last.price.man;
    out.conf.price = prices.length > 1 ? "guess" : last.price.conf;
    out.priceFrom = "typed";
    for (const e of prices.slice(0, -1)) out.leftover.push(e.text);
    if (prices.length > 1) out.warnings.push("extra_number");
  }
  const kept = words.filter((e) => !e.price);
  const carPart = kept.filter((e) => e.at < workAt);
  const jobPart = kept.filter((e) => e.at >= workAt);
  return { carPart, jobPart };
}

// ── 11차례: 종류 ──
function pickKind(jobPart, out, shop) {
  const kinds = new Set(jobPart.map((e) => workKind(e.text)).filter(Boolean));
  if (out.level !== null) kinds.add("wash");
  if (kinds.size === 0) {
    out.kind = SHOP_DEFAULT_KIND[shop] ?? "wash";
    out.conf.kind = "guess";
    return;
  }
  out.kind = KIND_RANK.find((k) => kinds.has(k));
  out.conf.kind = kinds.size > 1 ? "guess" : "sure";
}

// 차급 맞히기(11-1): 차 글에 표의 이름 중 가장 긴 것이 들어 있으면 그 줄의 차급들.
export function guessClasses(car, models) {
  const text = squash(car ?? "");
  let best = null;
  for (const model of Array.isArray(models) ? models : []) {
    const name = squash(model?.name ?? "");
    if (!name || !text.includes(name)) continue;
    if (!best || name.length > squash(best.name).length) best = model;
  }
  return best ? { ...best.classes } : {};
}

// ── 11-1: 가격표 맞추기 ──
function matchItems(list, jobPart, out) {
  const main = Array.isArray(list.main) ? list.main : [];
  const addons = Array.isArray(list.addons) ? list.addons : [];
  let mainItem = out.level === null ? null : main.find((it) => it.level === out.level) ?? null;
  const addonItems = [];
  if (out.extraLevels.some((lv) => main.some((it) => it.level === lv))) out.warnings.push("extra_item");
  const named = [...main, ...addons].filter((it) => squash(it?.name ?? ""));
  const keep = [];
  for (let i = 0; i < jobPart.length; ) {
    const hit = longestNameAt(jobPart, i, named);
    if (!hit) { keep.push(jobPart[i]); i += 1; continue; }
    const raw = jobPart.slice(i, i + hit.len);
    if (addons.includes(hit.item)) {
      if (!addonItems.includes(hit.item)) addonItems.push(hit.item);
      keep.push(...raw);
    } else if (!mainItem) {
      mainItem = hit.item;
      keep.push(...raw);
    } else {
      out.leftover.push(raw.map((e) => e.text).join(" "));
      if (!out.warnings.includes("extra_item")) out.warnings.push("extra_item");
    }
    i += hit.len;
  }
  const items = mainItem ? [mainItem, ...addonItems] : addonItems;
  out.itemIds = items.map((it) => it.id);
  return { items, jobPart: keep };
}
function longestNameAt(entries, i, items) {
  for (let len = entries.length - i; len >= 1; len -= 1) {
    const text = squash(entries.slice(i, i + len).map((e) => e.text).join(""));
    const item = items.find((it) => squash(it.name) === text);
    if (item) return { item, len };
  }
  return null;
}
function listPrice(items, classes) {
  let total = 0;
  for (const it of items) {
    const won = it.classSet ? it.prices?.[classes[it.classSet]] : it.priceWon;
    if (typeof won !== "number" || !Number.isFinite(won)) return null;
    total += won;
  }
  return total;
}

function blankResult(today) {
  return {
    ok: false, date: today, time: null, car: "", plate: "", job: "", level: null, priceMan: null,
    factory: false, phone: null, kind: "wash", tags: [], itemIds: [], classes: {}, priceFrom: null,
    conf: { date: "none", time: "none", car: "none", job: "none", level: "none", price: "none",
      factory: "none", phone: "none", kind: "none", class: "none" },
    leftover: [], warnings: [],
  };
}

// 한 줄 → 칸. today는 "YYYY-MM-DD"(한국 날짜), shop은 geumi/mokgam, priceList는 그 지점 { classSets, main, addons, models }.
export function parseBoardLine(text, { today, shop, priceList } = {}) {
  const out = { ...blankResult(today), extraLevels: [] };
  let line = spokenNumbers(tidy(text));
  if (!line) { out.warnings.push("empty"); delete out.extraLevels; return out; }

  const phone = PHONE_RE.exec(line); // 1차례
  if (phone) {
    out.phone = phoneDigits(phone[0]);
    out.conf.phone = "sure";
    line = line.replace(phone[0], " ");
  }
  const longs = line.match(LONG_NUMBER_RE) ?? [];
  for (const raw of longs) { out.leftover.push(raw.trim()); line = line.replace(raw, " "); }
  if (longs.length) out.warnings.push("long_number");

  let tokens = line.split(" ").filter(Boolean);
  tokens = tokens.filter((t) => { // 2차례: 번호판
    if (!PLATE_RE.test(t)) return true;
    if (out.plate) out.leftover.push(t);
    else out.plate = t;
    return false;
  });
  const date = readDate(tokens, today); // 3차례
  if (date) { out.date = date.date; out.conf.date = date.conf; tokens.splice(0, date.len); }
  readTime(tokens, out); // 4~6차례
  tokens = tokens.filter((t) => { // 7차례 공장차 + 11-7 줄 표시
    if (FACTORY_WORDS.includes(t)) { out.factory = true; out.conf.factory = "sure"; return false; }
    const tag = tagOf(t);
    if (tag && !out.tags.includes(tag)) out.tags.push(tag);
    return !tag;
  });
  out.tags.sort((a, b) => TAG_ORDER.indexOf(a) - TAG_ORDER.indexOf(b));

  const entries = markLevels(tokens, out); // 8차례
  const split = splitCarJob(entries, out); // 9·10차례
  const carPart = split.carPart;
  let jobPart = split.jobPart;
  pickKind(jobPart, out, shop); // 11차례
  out.car = carPart.map((e) => e.text).join(" ");
  if (priceList) ({ jobPart } = applyPriceList(priceList, jobPart, out));
  out.job = jobPart.map((e) => e.text).join(" ");
  if (out.car) out.conf.car = "sure";
  if (out.job) out.conf.job = "sure";

  finishWarnings(out); // 12차례
  delete out.extraLevels;
  return out;
}

function applyPriceList(priceList, jobPart, out) {
  const matched = matchItems(priceList, jobPart, out);
  out.classes = guessClasses(out.car, priceList.models);
  out.conf.class = Object.keys(out.classes).length ? "guess" : "none";
  if (out.priceMan === null && matched.items.length) {
    const won = listPrice(matched.items, out.classes);
    if (won !== null) {
      out.priceMan = won / WON_PER_MAN;
      out.priceFrom = "list";
      out.conf.price = matched.items.some((it) => it.classSet) ? "guess" : "sure";
    }
  }
  return matched;
}

function finishWarnings(out) {
  const w = out.warnings;
  if (!out.car) w.push("no_car");
  if (!out.time && !w.includes("bad_time")) w.push("no_time");
  if (out.car.length > FIELD_MAX || out.job.length > FIELD_MAX) w.push("too_long");
  if (out.phone && out.factory) w.push("factory_phone");
  if (out.phone && out.tags.includes("staff")) w.push("no_customer_phone");
  out.ok = Boolean(out.time && out.car) && !w.some((x) => BLOCKING.includes(x));
}

// 풀이 결과 → 만들기 본문. 공장차·직원차는 번호를 안 넣는다.
export function toCreateInput(parsed, shop) {
  const noCustomer = parsed.factory || (parsed.tags ?? []).includes("staff");
  return {
    shop,
    kind: parsed.kind,
    car: parsed.car,
    plate: parsed.plate,
    job: parsed.job,
    level: parsed.level,
    priceWon: parsed.priceMan === null ? null : Math.round(parsed.priceMan * WON_PER_MAN),
    factory: parsed.factory,
    phone: noCustomer ? null : parsed.phone,
    scheduledAt: parsed.time ? new Date(`${parsed.date}T${parsed.time}:00+09:00`).toISOString() : null,
    tags: [...(parsed.tags ?? [])],
    itemIds: [...(parsed.itemIds ?? [])],
    classes: { ...(parsed.classes ?? {}) },
  };
}

// 한국 시각(ISO 글 또는 ms) → { date, time }
function kstParts(scheduledAt) {
  const d = new Date(new Date(scheduledAt).getTime() + 9 * 60 * 60 * 1000);
  return {
    date: `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`,
    time: `${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`,
  };
}

// 칸 → 칠판 꼴 한 줄(단톡 공유용). 전화번호·번호판은 절대 안 넣는다.
// fields: { date, time } 또는 { scheduledAt }, car, job, level, priceWon, factory, tags
export function toBoardLine(fields, { today } = {}) {
  const when = fields.scheduledAt !== undefined && fields.scheduledAt !== null && !fields.time
    ? kstParts(fields.scheduledAt) : { date: fields.date ?? today, time: fields.time ?? null };
  const parts = [];
  if (when.date && when.date !== today) {
    const [, m, d] = when.date.split("-").map(Number);
    parts.push(`${m}.${d}`);
  }
  if (when.time) {
    const [h, min] = when.time.split(":").map(Number);
    parts.push(`${h % 12 || 12}:${pad2(min)}`);
  }
  if (fields.car) parts.push(fields.car);
  if (fields.job) parts.push(fields.job);
  if (fields.level) parts.push(`레벨${fields.level}`);
  if (typeof fields.priceWon === "number") parts.push(String(Math.round(fields.priceWon / 1000) / 10));
  const tags = fields.tags ?? [];
  if (fields.factory || tags.includes("factory")) parts.push(TAG_LETTERS.factory);
  for (const tag of TAG_ORDER) if (tags.includes(tag)) parts.push(TAG_LETTERS[tag]);
  return parts.join(" ");
}

// 숫자만 남기고 010-0000-0000 꼴로(치는 중에도 하이픈).
export function formatPhone(digits) {
  const d = String(digits ?? "").replace(/\D/g, "").slice(0, 11);
  if (d.length <= 3) return d;
  if (d.length <= 7) return `${d.slice(0, 3)}-${d.slice(3)}`;
  const mid = d.length === 10 ? 3 : 4; // 10자리 번호만 3-3-4
  return `${d.slice(0, 3)}-${d.slice(3, 3 + mid)}-${d.slice(3 + mid)}`;
}
