/* 진행 건(track) 규칙 — 전부 "순수 함수"다.
 * 순수 함수 = 저장소·시계를 직접 건드리지 않고, 받은 값으로만 계산해서 돌려준다.
 * 그래서 테스트가 쉽고, 저장소가 메모리든 Supabase든 같은 규칙을 쓴다.
 *
 * 줄(row) 모양은 docs/API.md 4절(저장 모양)과 같다. 시각 칸은 ISO 글자열로 둔다
 * (2단계 Supabase가 돌려주는 모양과 맞추려고).
 *
 * 단계를 바꾸는 함수들은 줄 전체가 아니라 "바뀐 칸만 담은 patch"를 돌려준다.
 * 부르는 쪽이 store.update(row.id, patch)로 저장한다. */

import { BOOKED_STEP, LAST_STEP, findStep, isKind, kindName, pickSteps } from "./stages.mjs";
import { isShop, shopInfo } from "./shops.mjs";

const DAY_MS = 24 * 60 * 60 * 1000;
export const CLOSED_VISIBLE_MS = 30 * DAY_MS; // 찾아간 뒤(또는 취소한 뒤) 손님이 볼 수 있는 기간
export const PHONE_KEEP_MS = 30 * DAY_MS; // 닫힌 뒤(또는 취소된 채) 손님 번호를 두는 기간
export const UNDO_PICKUP_MS = 10 * 60 * 1000; // "찾아갔어요"를 되돌릴 수 있는 시간

export const LIMITS = {
  car: 40, plate: 12, note: 200, delayNote: 80, memo: 500, job: 40, cancelReason: 40,
  itemName: 12, itemClass: 12, itemId: 40, actBy: 64,
};
export const PRICE_MAX_WON = 100_000_000;
export const LEVEL_MIN = 1;
export const LEVEL_MAX = 9;
export const ITEMS_MAX = 12;
export const ACTS_KEEP = 80;

// 줄 표시(칠판의 동그라미 글자). 공장차는 따로 factory 칸이라 여기에 없다.
export const TAGS = ["staff", "as", "free", "cash"];
// acts에 적을 수 있는 "누른 것"
export const ACT_WHATS = ["create", "move", "back", "pickup", "unpick", "cancel", "restore", "redo", "delay"];
// 어디서 눌렀나(없으면 직원 폰)
export const ACT_VIAS = ["kiosk"];

// 손님이 잘못 고른 값이 아니라 "입력이 틀렸다"는 뜻의 오류. field로 어느 칸인지 알려 준다.
export class InputError extends Error {
  constructor(field, code = "bad_request") {
    super(`${code}: ${field}`);
    this.field = field;
    this.code = code;
  }
}

const iso = (ms) => new Date(ms).toISOString();

/* ───────── 글 칸 검사 ───────── */

/* 전화번호처럼 보이는 긴 숫자: 숫자 7개 이상이 이어짐.
 * "010-0000-0000"처럼 사이에 - . 빈칸을 끼워도 이어진 것으로 본다. */
const LONG_NUMBER = /\d(?:[\s.-]?\d){6,}/;
// 줄바꿈 말고 눈에 안 보이는 제어 글자는 막는다
const CONTROL_CHARS = /[\u0000-\u0009\u000B-\u001F\u007F]/;

export function hasLongNumber(text) {
  return LONG_NUMBER.test(text);
}

/* 글 칸 하나를 검사해서 앞뒤 빈칸을 뗀 값을 돌려준다. 틀리면 InputError.
 * options.blockNumbers = true면 긴 숫자(전화번호)를 막는다. */
export function checkText(value, field, max, { blockNumbers = true } = {}) {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string") throw new InputError(field);
  const text = value.trim();
  if (text.length > max) throw new InputError(field);
  if (CONTROL_CHARS.test(text)) throw new InputError(field);
  if (blockNumbers && hasLongNumber(text)) throw new InputError(field);
  return text;
}

// 예상 시각: null(안 정함) 또는 날짜로 읽히는 글자열 → ISO
export function checkTime(value, field) {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string") throw new InputError(field);
  const ms = Date.parse(value);
  if (Number.isNaN(ms)) throw new InputError(field);
  return iso(ms);
}

/* 손님 휴대폰 번호 → 숫자만("01000000000"). 빈 값이면 null.
 * 빈칸·-·.·괄호를 떼고, 앞의 +82/82는 0으로 바꾼다. 휴대폰 모양이 아니면 InputError("phone").
 * 이 칸은 전화 칸이라 긴 숫자 막기(checkText)를 타지 않는다. */
const PHONE_SHAPE = /^01[016789]\d{7,8}$/;
export function checkPhone(value) {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") throw new InputError("phone");
  let digits = value.replace(/[\s().-]/g, "");
  if (digits.startsWith("+82")) digits = `0${digits.slice(3)}`;
  else if (digits.startsWith("82")) digits = `0${digits.slice(2)}`;
  if (!PHONE_SHAPE.test(digits)) throw new InputError("phone");
  return digits;
}

// 금액(원): null(안 적음) 또는 0~1억 정수
export function checkPrice(value, field = "priceWon") {
  if (value === undefined || value === null) return null;
  if (!Number.isInteger(value) || value < 0 || value > PRICE_MAX_WON) throw new InputError(field);
  return value;
}

// 레벨: null 또는 1~9 정수
function checkLevel(value) {
  if (value === undefined || value === null) return null;
  if (!Number.isInteger(value) || value < LEVEL_MIN || value > LEVEL_MAX) throw new InputError("level");
  return value;
}

function checkBool(value, field) {
  if (value === undefined) return false;
  if (typeof value !== "boolean") throw new InputError(field);
  return value;
}

/* 줄 표시 목록 검사: 배열, TAGS 안의 값만, 중복 없음. 없으면 [] */
export function checkTags(tags) {
  if (tags === undefined || tags === null) return [];
  if (!Array.isArray(tags)) throw new InputError("tags");
  for (const tag of tags) if (!TAGS.includes(tag)) throw new InputError("tags");
  if (new Set(tags).size !== tags.length) throw new InputError("tags");
  return [...tags];
}

/* 가격표 항목 사본 검사: [{ id, name, className, priceWon, addon }], 12개까지.
 * 금액은 화면이 아니라 서버가 가격표에서 찾아 넣지만, 저장하기 전에 모양을 한 번 더 본다. */
export function checkItems(items) {
  if (items === undefined || items === null) return [];
  if (!Array.isArray(items) || items.length > ITEMS_MAX) throw new InputError("items");
  return items.map((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) throw new InputError("items");
    const id = checkText(item.id, "items", LIMITS.itemId, { blockNumbers: false });
    const name = checkText(item.name, "items", LIMITS.itemName);
    if (id === "" || name === "") throw new InputError("items");
    return {
      id,
      name,
      className: checkText(item.className, "items", LIMITS.itemClass),
      priceWon: checkPrice(item.priceWon, "items"),
      addon: checkBool(item.addon, "items"),
    };
  });
}

// 항목 금액 합계(금액 없는 항목은 0으로)
export function itemsTotal(items) {
  return (items || []).reduce((sum, item) => sum + (item.priceWon || 0), 0);
}

// 공장차·직원차: 손님이 없는 줄 → 번호 못 넣음·손님 카톡 없음·링크 없음
export function noCustomer(row) {
  return row.factory === true || (Array.isArray(row.tags) && row.tags.includes("staff"));
}

// 손님 없는 줄인데 번호가 있으면 오류. code는 어느 쪽 때문인지(factory/staff)
function noCustomerCode(row) {
  return row.factory === true ? "factory" : "staff";
}

/* ───────── 새 건 만들기 ───────── */

/* 예약으로 시작하나? scheduledAt이 있고 arrived가 true가 아니면, 또는 arrived가 false면 예약부터.
 * 둘 다 없으면 옛 동작(바로 입고). */
function startsBooked(input, scheduledAt) {
  if (input.arrived === false) return true;
  return scheduledAt !== null && input.arrived !== true;
}

/* input = { shop, kind, car, plate, skip, note, memo, eta,
 *           scheduledAt, arrived, priceWon, factory, level, job, phone, items, tags } (직원이 고른 값)
 * made  = { id, tokenHash, staffId, now } (만드는 쪽이 정해 주는 값) */
export function newTrack(input, made) {
  if (!isShop(input.shop)) throw new InputError("shop");
  if (!isKind(input.kind)) throw new InputError("kind");
  const skip = input.skip === undefined ? [] : input.skip;
  if (!Array.isArray(skip)) throw new InputError("skip");
  if (input.arrived !== undefined && typeof input.arrived !== "boolean") throw new InputError("arrived");
  const scheduledAt = checkTime(input.scheduledAt, "scheduledAt");
  const steps = pickSteps(input.kind, skip, { booked: startsBooked(input, scheduledAt) });
  if (!steps) throw new InputError("skip");

  const at = iso(made.now);
  return {
    ...boardFields(input),
    ...newTrackBase(input, made, steps, at),
    scheduled_at: scheduledAt || at,
  };
}

// 칠판 칸(금액·공장차·레벨·일·번호·항목·표시). 공장차·직원차에 번호가 있으면 InputError("phone")
function boardFields(input) {
  const fields = {
    price_won: checkPrice(input.priceWon),
    factory: checkBool(input.factory, "factory"),
    level: checkLevel(input.level),
    job: checkText(input.job, "job", LIMITS.job),
    customer_phone: checkPhone(input.phone),
    phone_erased_at: null,
    cust_msgs: {},
    items: checkItems(input.items),
    tags: checkTags(input.tags),
  };
  if (fields.customer_phone && noCustomer(fields)) throw new InputError("phone", noCustomerCode(fields));
  return fields;
}

function newTrackBase(input, made, steps, at) {
  return {
    id: made.id,
    token_hash: made.tokenHash,
    shop: input.shop,
    kind: input.kind,
    car: checkText(input.car, "car", LIMITS.car),
    // 번호판은 숫자가 7개 넘게 들어갈 수 있어서(예: 123가4567) 긴 숫자 검사를 하지 않는다
    plate: checkText(input.plate, "plate", LIMITS.plate, { blockNumbers: false }),
    steps,
    stage: steps[0],
    events: [{ stage: steps[0], at }],
    eta: checkTime(input.eta, "eta"),
    delay_note: "",
    delay_at: null,
    note: checkText(input.note, "note", LIMITS.note),
    memo: checkText(input.memo, "memo", LIMITS.memo),
    staff_id: made.staffId || null,
    created_at: at,
    updated_at: at,
    closed_at: null,
    hidden_at: null,
    canceled_at: null,
    cancel_reason: "",
    acts: [],
    cust_guide: "",
    cust_door: "",
    cust_pay: null,
  };
}

/* ───────── 단계 앞으로 / 뒤로 / 찾아감 ───────── */

function stageIndex(row) {
  return row.steps.indexOf(row.stage);
}

// 닫힌 건·취소된 건은 못 고친다(취소된 줄은 되살리기·숨기기·번호 지우기만 된다)
function mustBeOpen(row) {
  if (row.closed_at) throw new InputError("stage", "closed");
  if (row.canceled_at) throw new InputError("stage", "canceled");
}

// 한 칸 앞으로. 이미 마지막(준비 끝)이면 앞으로 갈 수 없다 → 찾아감(pickUp)을 쓴다.
export function nextStage(row, now) {
  mustBeOpen(row);
  const index = stageIndex(row);
  if (index >= row.steps.length - 1) throw new InputError("stage", "cannot_move");
  const stage = row.steps[index + 1];
  const events = [...row.events, { stage, at: iso(now) }];
  return { stage, events, updated_at: iso(now) };
}

// 한 칸 뒤로(잘못 눌렀을 때). 떠나는 단계의 기록은 지운다 → 그 단계의 doneAt이 다시 null.
export function previousStage(row, now) {
  mustBeOpen(row);
  const index = stageIndex(row);
  if (index <= 0) throw new InputError("stage", "cannot_move");
  const leaving = row.stage;
  const events = row.events.filter((event) => event.stage !== leaving);
  return { stage: row.steps[index - 1], events, updated_at: iso(now) };
}

// 손님이 차를 찾아감 → 건을 닫는다. 준비 끝 단계에서만 된다.
export function pickUp(row, now) {
  mustBeOpen(row);
  if (row.stage !== LAST_STEP) throw new InputError("stage", "not_ready");
  return { closed_at: iso(now), updated_at: iso(now) };
}

/* 찾아감을 잘못 눌렀을 때 되돌리기. 닫힌 지 10분(UNDO_PICKUP_MS)까지만 된다(딱 10분은 됨). */
export function undoPickUp(row, now) {
  if (!row.closed_at) throw new InputError("stage", "not_closed");
  if (now - Date.parse(row.closed_at) > UNDO_PICKUP_MS) throw new InputError("stage", "too_late");
  return { closed_at: null, updated_at: iso(now) };
}

/* "다시 작업". 닫힌 건(30일 안)이면 단계는 그대로 두고 기록만 남기게 빈 patch,
 * 준비 끝 단계면 한 칸 뒤로(previousStage와 같은 patch). 그 밖엔 not_ready. */
export function redoTrack(row, now) {
  if (row.closed_at) {
    if (isGone(row, now)) throw new InputError("stage", "not_ready");
    return {};
  }
  if (row.stage !== LAST_STEP) throw new InputError("stage", "not_ready");
  return previousStage(row, now);
}

/* ───────── 취소 / 되살리기 ───────── */

// 예약 취소(줄 긋기). 지우지 않고 canceled_at만 적는다. reason은 40자, 긴 숫자 막기.
export function cancelTrack(row, now, reason) {
  if (row.closed_at) throw new InputError("stage", "closed");
  if (row.canceled_at) throw new InputError("stage", "canceled");
  const cancelReason = checkText(reason, "cancelReason", LIMITS.cancelReason);
  return { canceled_at: iso(now), cancel_reason: cancelReason, updated_at: iso(now) };
}

export function restoreTrack(row, now) {
  if (!row.canceled_at) throw new InputError("stage", "not_canceled");
  return { canceled_at: null, cancel_reason: "", updated_at: iso(now) };
}

/* ───────── 칠판 칸: 예약 시각 / 금액·레벨·일·표시 / 번호 ───────── */

export function setSchedule(row, at, now) {
  mustBeOpen(row);
  const scheduledAt = checkTime(at, "scheduledAt");
  if (scheduledAt === null) throw new InputError("scheduledAt");
  return { scheduled_at: scheduledAt, updated_at: iso(now) };
}

/* 금액·레벨·일·공장차·표시·항목 고치기. 보낸 칸만 patch에 담는다.
 * 손님에게 안 보이는 칸이라 updated_at은 안 건드린다. 취소된 줄은 못 고친다(닫힌 줄은 금액을 나중에 적을 수 있게 둔다). */
export function setBoardFields(row, fields) {
  if (row.canceled_at) throw new InputError("stage", "canceled");
  const patch = {};
  if (fields.priceWon !== undefined) patch.price_won = checkPrice(fields.priceWon);
  if (fields.level !== undefined) patch.level = checkLevel(fields.level);
  if (fields.job !== undefined) patch.job = checkText(fields.job, "job", LIMITS.job);
  if (fields.factory !== undefined) patch.factory = checkBool(fields.factory, "factory");
  if (fields.tags !== undefined) patch.tags = checkTags(fields.tags);
  if (fields.items !== undefined) patch.items = checkItems(fields.items);
  const after = { ...row, ...patch };
  if (row.customer_phone && noCustomer(after)) {
    throw new InputError(after.factory === true ? "factory" : "tags", "has_phone");
  }
  return patch;
}

/* 손님 번호 넣기·바꾸기. 빈 값이면 지우기(취소·닫힌 줄에서도 지우기는 된다).
 * 공장차·직원차·닫힌 건·취소된 건에는 못 넣는다. */
export function setPhone(row, phone) {
  const customerPhone = checkPhone(phone);
  if (customerPhone !== null) {
    if (noCustomer(row)) throw new InputError("phone", noCustomerCode(row));
    if (row.closed_at) throw new InputError("phone", "closed");
    if (row.canceled_at) throw new InputError("phone", "canceled");
  }
  return { customer_phone: customerPhone, phone_erased_at: null };
}

// 번호를 둘 기간이 지났나: 닫힌 지 30일 넘음, 또는 취소된 채 30일 넘음(딱 30일은 남음)
export function phoneExpired(row, now) {
  if (row.closed_at && now - Date.parse(row.closed_at) > PHONE_KEEP_MS) return true;
  if (row.canceled_at && now - Date.parse(row.canceled_at) > PHONE_KEEP_MS) return true;
  return false;
}

// 직원 화면용 번호 끝 4자리. 번호가 없거나 기간이 지났으면 ""
export function phoneTail(row, now) {
  if (!row.customer_phone || phoneExpired(row, now)) return "";
  return String(row.customer_phone).slice(-4);
}

/* ───────── 누가 눌렀나(acts) ───────── */

/* act = { what, stage?, by, at, via? } 를 검사해서 붙인 새 acts 배열(최근 ACTS_KEEP개)을 돌려준다.
 * 부르는 쪽이 patch에 { acts }로 합친다. 손님에게는 절대 안 나가는 칸이다. */
export function addAct(row, act) {
  if (!act || typeof act !== "object") throw new InputError("act");
  if (!ACT_WHATS.includes(act.what)) throw new InputError("act");
  const by = checkText(act.by, "act", LIMITS.actBy, { blockNumbers: false });
  const at = checkTime(act.at, "act");
  if (by === "" || at === null) throw new InputError("act");
  const clean = { what: act.what, by, at };
  if (act.stage !== undefined) {
    if (typeof act.stage !== "string" || !findStep(row.kind, act.stage)) throw new InputError("act");
    clean.stage = act.stage;
  }
  if (act.via !== undefined) {
    if (!ACT_VIAS.includes(act.via)) throw new InputError("act");
    clean.via = act.via;
  }
  const before = Array.isArray(row.acts) ? row.acts : [];
  return [...before, clean].slice(-ACTS_KEEP);
}

/* ───────── 예상 시각 / 늦어짐 / 한마디 ───────── */

export function setEta(row, eta, now) {
  mustBeOpen(row);
  return { eta: checkTime(eta, "eta"), updated_at: iso(now) };
}

// 늦어짐 알림. 빈 글이면 알림을 지운다.
export function setDelay(row, note, now) {
  mustBeOpen(row);
  const text = checkText(note, "delayNote", LIMITS.delayNote);
  const delayAt = text === "" ? null : iso(now);
  return { delay_note: text, delay_at: delayAt, updated_at: iso(now) };
}

export function setNote(row, note, now) {
  mustBeOpen(row);
  return { note: checkText(note, "note", LIMITS.note), updated_at: iso(now) };
}

/* ───────── 상태 계산 ───────── */

// canceled → closed → booked → ready → working 순으로 판정
export function stateOf(row) {
  if (row.canceled_at) return "canceled";
  if (row.closed_at) return "closed";
  if (row.stage === BOOKED_STEP) return "booked";
  if (row.stage === LAST_STEP) return "ready";
  return "working";
}

// 닫힌 지(또는 취소된 채) 30일이 "지났으면" true. 딱 30일째까지는 아직 보인다.
export function isGone(row, now) {
  if (row.closed_at && now - Date.parse(row.closed_at) > CLOSED_VISIBLE_MS) return true;
  if (row.canceled_at && now - Date.parse(row.canceled_at) > CLOSED_VISIBLE_MS) return true;
  return false;
}

// 번호판 끝 숫자 4자리. 숫자가 4개보다 적으면 ""(앞부분이 새지 않게)
export function plateTail(plate) {
  const digits = String(plate || "").replace(/\D/g, "");
  if (digits.length < 4) return "";
  return digits.slice(-4);
}

/* ───────── 손님용 보기 ───────── */

// 단계 하나에 "들어간 시각". 지금 단계보다 뒤면 아직 null.
function enteredAt(row, stepId, stepIndex) {
  if (stepIndex > stageIndex(row)) return null;
  const matching = row.events.filter((event) => event.stage === stepId);
  if (matching.length === 0) return null;
  const last = matching[matching.length - 1];
  return iso(Date.parse(last.at));
}

function publicSteps(row) {
  return row.steps.map((stepId, stepIndex) => {
    const step = findStep(row.kind, stepId);
    return { id: step.id, name: step.name, now: step.now, doneAt: enteredAt(row, stepId, stepIndex) };
  });
}

function publicDelay(row) {
  if (!row.delay_note) return null;
  return { note: row.delay_note, at: row.delay_at ? iso(Date.parse(row.delay_at)) : null };
}

const isoOrNull = (value) => (value ? iso(Date.parse(value)) : null);

// 손님 사본(가게 이용 안내·문 번호·입금 계좌)을 보여 줄 때: 입고 뒤~찾아가기 전, 취소 아님
const SHOWS_GUIDE = ["working", "ready"];

function publicPay(row, state) {
  const pay = row.cust_pay;
  if (state !== "ready" || !pay || typeof pay !== "object") return null;
  return { bank: String(pay.bank || ""), holder: String(pay.holder || ""), number: String(pay.number || "") };
}

/* 손님에게 나가는 모양(docs/API.md 2절).
 * 중요: 줄(row)에서 칸을 "지우는" 방식이 아니라, 보여도 되는 칸만 골라 "새 객체에 옮겨 담는다".
 * 그래야 나중에 줄에 새 칸(금액·메모 등)이 생겨도 실수로 손님에게 나가지 않는다.
 * 토큰·토큰 해시·id·번호판 전체·memo·staff_id·hidden_at, 그리고 금액·공장차·레벨·일·전화번호·
 * cust_msgs·items·cancel_reason·acts·tags는 여기서 아예 읽지 않는다. */
export function publicView(row, phones = {}, { sample = false } = {}) {
  const state = stateOf(row);
  const showGuide = SHOWS_GUIDE.includes(state);
  return {
    sample,
    shop: shopInfo(row.shop, phones),
    kind: row.kind,
    kindName: kindName(row.kind),
    car: row.car,
    plateTail: plateTail(row.plate),
    steps: publicSteps(row),
    current: row.stage,
    currentIndex: stageIndex(row),
    state,
    eta: isoOrNull(row.eta),
    delay: publicDelay(row),
    note: row.note || "",
    startedAt: iso(Date.parse(row.created_at)),
    updatedAt: iso(Date.parse(row.updated_at)),
    closedAt: isoOrNull(row.closed_at),
    scheduledAt: isoOrNull(row.scheduled_at),
    canceledAt: isoOrNull(row.canceled_at),
    guide: showGuide ? String(row.cust_guide || "") : "",
    doorCode: showGuide ? String(row.cust_door || "") : "",
    pay: publicPay(row, state),
  };
}
