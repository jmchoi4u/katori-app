/* 시험장 직원 쪽의 "무엇을 보여 줄지" 규칙 — 화면(DOM)을 안 만지는 순수 함수라 테스트하기 쉽다.
 * 브라우저(play.js·play-board.js)와 node(dev-api.mjs, tests/dev-play.test.mjs)가 같이 쓴다.
 * 브라우저가 /_dev/play-rules.mjs로 바로 읽으니 import는 0개로 둔다.
 * "지금 시각"은 안에서 읽지 않는다(부르는 쪽이 now를 넘긴다). 시각은 늘 한국 시간(+9)으로 계산한다. */

/* ───────── 옛 탭 "지금 맡은 차" ───────── */

// 큰 버튼 하나가 지금 할 일. 직원은 이 버튼만 누르면 된다.
export function mainAction(view) {
  if (view.state === "closed") return { op: null, label: "손님이 찾아갔어요", tone: "done" };
  if (view.state === "canceled") return { op: null, label: "취소된 예약이에요", tone: "done" };
  if (view.state === "ready") return { op: "pickup", label: "손님이 찾아갔어요 ✓", tone: "done" };
  const next = view.steps[view.currentIndex + 1];
  return { op: "next", label: `다음: ${next.name} ▶`, tone: "go" };
}

// 되돌리기는 첫 단계가 아니고 아직 안 찾아갔을 때만
export function canGoBack(view) {
  return view.state !== "closed" && view.state !== "canceled" && view.currentIndex > 0;
}

// 다 되는 시각 고르기 단추. now = 밀리초. 값은 ISO 문자열(서버 규칙 setEta가 받는 모양), 지우기는 null.
export function etaChoices(now) {
  const HOUR = 60 * 60 * 1000;
  const tomorrow5pm = new Date(now);
  tomorrow5pm.setDate(tomorrow5pm.getDate() + 1);
  tomorrow5pm.setHours(17, 0, 0, 0);
  return [
    { label: "1시간 뒤", value: new Date(now + HOUR).toISOString() },
    { label: "3시간 뒤", value: new Date(now + 3 * HOUR).toISOString() },
    { label: "내일 오후 5시", value: tomorrow5pm.toISOString() },
    { label: "지우기", value: null },
  ];
}

// 늦어짐 한 번에 알리기 단추. 빈 글 = 알림 지우기.
export const DELAY_CHOICES = [
  { label: "부품이 늦게 와요", value: "부품이 늦게 와요" },
  { label: "작업이 길어져요", value: "작업이 생각보다 길어져요" },
  { label: "보험 확인 중", value: "보험사 확인을 기다리고 있어요" },
  { label: "알림 지우기", value: "" },
];

// 목록 한 칸의 상태 딱지
export function statusPill(view) {
  if (view.state === "canceled") return { text: "취소", tone: "late" };
  if (view.state === "closed") return { text: "찾아감", tone: "" };
  if (view.state === "ready") return { text: "준비 끝", tone: "ready" };
  if (view.delay) return { text: "늦어짐", tone: "late" };
  return { text: view.steps[view.currentIndex].name, tone: "" };
}

// 손님에게 보낼 문자 내용(미리보기). 가게 이름과 링크만 — 번호판·전화번호는 안 넣는다.
export function smsText(view, link) {
  const car = view.car ? `${view.car} ` : "";
  return `[카토리 ${view.shop.name}] ${car}차를 잘 받았어요.\n진행 상황은 여기서 볼 수 있어요.\n${link}`;
}

/* ───────── 한국 시간 ───────── */

const MIN_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MIN_MS;
const KST_OFFSET_MS = 9 * 60 * MIN_MS; // 한국은 일광 절약 시간이 없어 늘 +9시간
const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];
const DATE_SHAPE = /^\d{4}-\d{2}-\d{2}$/;
const pad2 = (n) => String(n).padStart(2, "0");

// ms → 한국 시간의 { date: "YYYY-MM-DD", hour, minute, month, day, weekday }
export function kstParts(ms) {
  const d = new Date(ms + KST_OFFSET_MS);
  return {
    date: `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`,
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    weekday: WEEKDAYS[d.getUTCDay()],
  };
}

export const kstToday = (now) => kstParts(now).date;

// "YYYY-MM-DD"가 진짜 있는 날짜인가
export function isDateText(date) {
  if (typeof date !== "string" || !DATE_SHAPE.test(date)) return false;
  return kstToday(Date.parse(`${date}T00:00:00+09:00`)) === date;
}

// 그날 한국 0시 ~ 다음 날 0시 (ms)
export function dayRange(date) {
  const from = Date.parse(`${date}T00:00:00+09:00`);
  return { from, to: from + DAY_MS };
}

export const shiftDate = (date, days) => kstToday(dayRange(date).from + days * DAY_MS);

// 머리의 날짜 글: "11월 30일 (월)"
export function dateTitle(date) {
  const p = kstParts(dayRange(date).from);
  return `${p.month}월 ${p.day}일 (${p.weekday})`;
}

/* ───────── 오전/오후 (11-2) ───────── */

export const HOUR_CHIPS = [8, 9, 10, 11, 12, 1, 2, 3, 4, 5, 6, 7]; // 가게 시간 순서
export const MINUTE_CHIPS = [0, 10, 20, 30, 40, 50];

// 시 칩 → 가게 규칙의 오전/오후: 8~11은 오전, 12와 1~7은 오후
export function halfForHour(hour) {
  return hour >= 8 && hour <= 11 ? "오전" : "오후";
}

// { half, hour(1~12), minute } → "HH:MM"(24시간). 오전 12시는 0시로 본다.
export function pickTime({ half, hour, minute }) {
  const h12 = hour % 12;
  const h24 = half === "오후" ? h12 + 12 : h12;
  return `${pad2(h24)}:${pad2(minute)}`;
}

// "HH:MM" → 칩 고른 모양 { half, hour, minute }
export function splitTime(time) {
  const [h, m] = time.split(":").map(Number);
  return { half: h < 12 ? "오전" : "오후", hour: h % 12 || 12, minute: m };
}

// ms → { half: "오전"|"오후", clock: "11:00"(12시간) }
export function timeLabel(ms) {
  const { hour, minute } = kstParts(ms);
  return { half: hour < 12 ? "오전" : "오후", clock: `${hour % 12 || 12}:${pad2(minute)}` };
}

// 넣기 창 칩 아래 한 줄: "→ 오전 11:00 에 와요" (오늘이 아니면 날짜를 앞에)
export function readback(date, time, today) {
  const { half, hour, minute } = splitTime(time);
  const day = date && date !== today ? `${dateTitle(date)} ` : "";
  return `→ ${day}${half} ${hour}:${pad2(minute)} 에 와요`;
}

// 줄을 오전(12시 전)·오후(12시부터)로 묶는다. 빈 묶음은 안 돌려준다.
export function groupByHalf(items) {
  const groups = [{ half: "오전", items: [] }, { half: "오후", items: [] }];
  for (const item of items) groups[timeLabel(item.scheduledAt).half === "오전" ? 0 : 1].items.push(item);
  return groups.filter((group) => group.items.length > 0);
}

/* ───────── 아직 안 옴 (11-2) ───────── */

export const LATE_AFTER_MS = 10 * MIN_MS;

// 예약 상태로 예약 시각이 10분 넘게 지났으면 지난 분, 아니면 0. 판단은 서버 시계(now)로.
export function lateMinutes(item, now) {
  if (item.state !== "booked" || typeof item.scheduledAt !== "number") return 0;
  const passed = now - item.scheduledAt;
  return passed >= LATE_AFTER_MS ? Math.floor(passed / MIN_MS) : 0;
}

/* ───────── 줄 하나: 큰 버튼·딱지·금액 자리 (7-1) ───────── */

// 줄 창의 큰 버튼. op는 dev-api op 이름.
export function rowAction(item) {
  if (item.state === "canceled") return { op: "restore", label: "되살리기" };
  if (item.state === "closed") return { op: null, label: "찾아간 차예요" };
  if (item.state === "ready") return { op: "pickup", label: "손님이 찾아갔어요" };
  if (item.state === "booked") return { op: "next", label: "입고했어요" };
  const next = item.steps[item.currentIndex + 1];
  if (item.kind === "wash" && item.stage === "in") return { op: "next", label: "작업 시작" };
  if (item.kind === "wash" && next.id === "ready") return { op: "next", label: "다 됐어요" };
  return { op: "next", label: `다음: ${next.name}` };
}

// 줄 오른쪽 상태 딱지 { text, tone }
export function rowPill(item) {
  if (item.state === "canceled") return { text: "취소", tone: "cx" };
  if (item.state === "closed") return { text: "찾아감", tone: "done" };
  if (item.state === "ready") return { text: "다 됐어요", tone: "done" };
  if (item.state === "booked") return { text: "예약", tone: "book" };
  if (item.stage === "in") return { text: "입고", tone: "in" };
  return { text: item.steps[item.currentIndex].name, tone: "work" };
}

const TAG_BADGES = { factory: "공장차", staff: "직원차", as: "AS", free: "서비스" };

// 금액 글: 130000 → "13만", 55000 → "5.5만", null → ""
export function manText(won) {
  if (typeof won !== "number") return "";
  return `${Math.round(won / 1000) / 10}만`;
}

// 금액 자리: 표시 딱지가 있으면 딱지("공장차" 등), 아니면 "13만". 현금은 cash: true
export function rowMoney(item) {
  const tags = item.tags || [];
  const badge = Object.keys(TAG_BADGES).find((tag) => tags.includes(tag));
  return { badge: badge ? TAG_BADGES[badge] : "", won: manText(item.priceWon), cash: tags.includes("cash") };
}

/* ───────── 합계 (5-3 · 11-7) ───────── */

/* 칠판 머리 합계. 매출(priceWon)·cars는 취소·공장차·직원차를 뺀 줄. AS·서비스는 cars에서 빼고 따로 센다.
 * noPrice = 금액 안 적은 매출 차(AS·서비스 제외). 어제부터 있는 차(carry)는 부르는 쪽이 안 넣는다. */
export function boardTotals(items) {
  const totals = {
    cars: 0, done: 0, canceled: 0, factoryCars: 0, staffCars: 0, asCars: 0, freeCars: 0,
    priceWon: 0, factoryPriceWon: 0, noPrice: 0,
  };
  for (const item of items) {
    const tags = item.tags || [];
    if (item.state === "canceled") { totals.canceled += 1; continue; }
    if (item.state === "ready" || item.state === "closed") totals.done += 1;
    if (tags.includes("factory")) {
      totals.factoryCars += 1;
      totals.factoryPriceWon += item.priceWon || 0;
      continue;
    }
    if (tags.includes("staff")) { totals.staffCars += 1; continue; }
    totals.priceWon += item.priceWon || 0;
    const isAs = tags.includes("as");
    const isFree = tags.includes("free");
    if (isAs) totals.asCars += 1;
    if (isFree) totals.freeCars += 1;
    if (isAs || isFree) continue;
    totals.cars += 1;
    if (typeof item.priceWon !== "number") totals.noPrice += 1;
  }
  return totals;
}

// 머리 합계 한 줄: "예상 52만 · 8대 · 공장차 2 · AS 1 · 취소 1" (0인 것은 안 보임)
export function totalsLine(totals) {
  const parts = [`예상 ${manText(totals.priceWon) || "0만"}`, `${totals.cars}대`];
  const extra = [["공장차", totals.factoryCars], ["직원차", totals.staffCars], ["AS", totals.asCars], ["서비스", totals.freeCars], ["취소", totals.canceled]];
  for (const [name, count] of extra) if (count > 0) parts.push(`${name} ${count}`);
  return parts.join(" · ");
}

/* ───────── 가격표 (11-1) ───────── */

// 고른 항목 중 차급 묶음을 쓰는 것의 묶음 id들(나온 순서, 중복 없음)
export function neededClassSets(list, itemIds) {
  const sets = [];
  for (const id of itemIds) {
    const item = findListItem(list, id);
    if (item && item.classSet && !sets.includes(item.classSet)) sets.push(item.classSet);
  }
  return sets;
}

function findListItem(list, id) {
  const main = (list.main || []).find((item) => item.id === id);
  if (main) return { ...main, addon: false };
  const addon = (list.addons || []).find((item) => item.id === id);
  return addon ? { ...addon, addon: true } : null;
}

// 항목 하나의 금액(차급을 아직 안 골랐거나 그 칸이 비면 null)
export function itemPrice(item, classes = {}) {
  const won = item.classSet ? (item.prices || {})[classes[item.classSet]] : item.priceWon;
  return typeof won === "number" ? won : null;
}

/* 화면이 보낸 itemIds·classes → 가격표에서 찾은 사본과 합계. 화면이 보낸 금액은 안 믿는다.
 * 틀리면 { ok: false, field }: 없는 id·주 항목 둘·중복은 "itemIds", 필요한 차급이 빠짐·모르는 차급·빈 금액 칸은 "classes". */
export function priceFromList(list, itemIds, classes = {}) {
  if (!Array.isArray(itemIds) || new Set(itemIds).size !== itemIds.length) return { ok: false, field: "itemIds" };
  if (classes === null || typeof classes !== "object" || Array.isArray(classes)) return { ok: false, field: "classes" };
  const items = [];
  let mains = 0;
  for (const id of itemIds) {
    const item = findListItem(list, id);
    if (!item) return { ok: false, field: "itemIds" };
    if (!item.addon && (mains += 1) > 1) return { ok: false, field: "itemIds" };
    let className = "";
    if (item.classSet) {
      const set = (list.classSets || []).find((candidate) => candidate.id === item.classSet);
      const picked = set && set.classes.find((cls) => cls.id === classes[item.classSet]);
      if (!picked) return { ok: false, field: "classes" };
      className = picked.name;
    }
    const priceWon = itemPrice(item, classes);
    if (priceWon === null) return { ok: false, field: "classes" };
    items.push({ id: item.id, name: item.name, className, priceWon, addon: item.addon });
  }
  return { ok: true, items, total: items.reduce((sum, item) => sum + item.priceWon, 0) };
}

/* ───────── 되돌리기·취소 (11-3) ───────── */

export const UNDO_SHOW_MS = 6 * 1000;
// "찾아감 취소" 버튼을 보여 주는 시간. 진짜로 막는 건 서버(track.mjs UNDO_PICKUP_MS, 같은 값 — 테스트가 지킴)
export const UNDO_PICKUP_MS = 10 * MIN_MS;

// 취소 이유 칩. "직접 적기"는 화면이 따로 붙인다.
export function cancelReasons() {
  return ["비 와서", "손님 사정", "안 오심", "날짜 바꿈"];
}

// 누른 것의 반대 op. 되돌릴 수 없으면 null
export function undoFor(action, id) {
  const opposite = { next: "back", back: "next", pickup: "unpick", cancel: "restore", restore: "cancel", create: "hide" };
  return Object.hasOwn(opposite, action) ? { op: opposite[action], body: { id } } : null;
}

// 토스트 글. before = 누르기 전 줄, customer = 응답의 customer 예상(미리보기가 떴으면 will: "preview")
export function undoToast(action, before, customer) {
  const texts = { pickup: "찾아갔어요", cancel: "취소했어요", restore: "되살렸어요", create: "넣었어요", back: "한 칸 뒤로 갔어요" };
  let text = texts[action] || "";
  if (action === "next") {
    const next = before.steps[before.currentIndex + 1];
    if (before.state === "booked") text = "입고했어요";
    else if (next && next.id === "ready") text = "다 됐어요";
    else if (before.stage === "in") text = "작업을 시작했어요";
    else text = `${next ? next.name : "다음 단계"}(으)로 넘겼어요`;
  }
  if (customer && customer.will === "preview") text += " · 손님 카톡(연습) 미리보기가 떴어요";
  return text;
}

// 카톡이 간 뒤에 되돌렸을 때의 글
export const UNDO_AFTER_KAKAO = "되돌렸어요. 이미 보낸 카톡은 못 물려요 — 필요하면 손님에게 전화해 주세요";

const ACT_TEXTS = {
  create: "예약 넣음", move: "다음 단계로", back: "한 칸 뒤로", pickup: "찾아갔어요", unpick: "찾아감 되돌림",
  cancel: "예약 취소", restore: "되살림", redo: "다시 작업", delay: "늦어짐 알림",
};

// 줄 창 기록 한 줄: "연습 직원 · 오전 10:58 입고했어요"
export function actLine(act, stepName = "") {
  const { half, clock } = timeLabel(act.at);
  const what = act.what === "move" && stepName ? `${stepName}(으)로` : ACT_TEXTS[act.what] || act.what;
  return `${act.byName} · ${half} ${clock} ${what}`;
}

/* ───────── 손님 카톡 (5-6 · 6-3) ───────── */

/* 바뀐 일 → 손님 카톡 종류(customer-msgs.mjs 키). 없으면 null.
 * after = { stage, steps(단계 id 배열), delayNote }. 예약 카톡(cust_booked)은 직원이 고를 때만이라 여기 없다. */
export function customerKindFor(what, after) {
  if (what === "cancel") return "cust_canceled";
  if (what === "restore") return "cust_restored";
  if (what === "pickup") return "cust_picked";
  if (what === "delay") return after.delayNote ? "cust_delayed" : null;
  if (what !== "move") return null;
  if (after.stage === "ready") return "cust_done";
  const inIndex = after.steps.indexOf("in");
  return inIndex >= 0 && after.steps.indexOf(after.stage) === inIndex + 1 ? "cust_started" : null;
}
