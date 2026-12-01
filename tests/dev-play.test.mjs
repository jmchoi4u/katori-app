// 시험장(/_dev/play): 직원 쪽 규칙(순수 함수)과 "틀 안에 띄우기" 머리말을 검사한다.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  DELAY_CHOICES, LATE_AFTER_MS, boardTotals, canGoBack, cancelReasons, customerKindFor, dateTitle, etaChoices, groupByHalf,
  halfForHour, isDateText, kstToday, lateMinutes, mainAction, manText, pickTime, priceFromList, readback, rowAction,
  rowMoney, rowPill, shiftDate, smsText, statusPill, timeLabel, totalsLine, undoFor, undoToast, actLine,
} from "../_dev/play-rules.mjs";
import { PRACTICE_PRICE_LIST } from "../_dev/dev-api.mjs";
import { UNDO_PICKUP_MS as SERVER_UNDO_PICKUP_MS } from "../netlify/lib/track.mjs";
import { UNDO_PICKUP_MS } from "../_dev/play-rules.mjs";
import { devHeadersFor, headersForPath } from "../_dev/headers.mjs";

const steps = ["입고", "점검", "판금", "도색", "마무리", "출고 준비"].map((name, i) => ({ id: `s${i}`, name }));
const view = (over = {}) => ({ state: "working", currentIndex: 1, steps, delay: null, car: "현대 쏘나타", shop: { name: "금이점" }, ...over });

test("큰 버튼: 진행 중이면 다음 단계 이름을 보여 준다", () => {
  assert.deepEqual(mainAction(view()), { op: "next", label: "다음: 판금 ▶", tone: "go" });
});

test("큰 버튼: 준비 끝이면 찾아감, 찾아간 뒤엔 누를 게 없다", () => {
  assert.equal(mainAction(view({ state: "ready", currentIndex: 5 })).op, "pickup");
  assert.equal(mainAction(view({ state: "closed", currentIndex: 5 })).op, null);
});

test("되돌리기: 첫 단계이거나 찾아간 뒤엔 숨긴다", () => {
  assert.equal(canGoBack(view({ currentIndex: 0 })), false);
  assert.equal(canGoBack(view({ state: "closed", currentIndex: 5 })), false);
  assert.equal(canGoBack(view()), true);
});

test("예상 시각 단추: 1시간·3시간 뒤, 내일 오후 5시, 지우기(null)", () => {
  const now = Date.parse("2026-11-28T03:00:00Z");
  const choices = etaChoices(now);
  assert.equal(choices[0].value, "2026-11-28T04:00:00.000Z");
  assert.equal(choices[1].value, "2026-11-28T06:00:00.000Z");
  assert.equal(new Date(choices[2].value).getHours(), 17);
  assert.equal(choices[3].value, null);
});

test("늦어짐 단추: 마지막은 지우기(빈 글), 문구에 금지어·긴 숫자 없음", () => {
  assert.equal(DELAY_CHOICES.at(-1).value, "");
  for (const { value } of DELAY_CHOICES) {
    assert.doesNotMatch(value, /\d{7,}|보장|보상|책임집니다|최고/);
    assert.ok(value.length <= 80);
  }
});

test("상태 딱지: 늦어짐이 단계 이름보다 먼저 보인다", () => {
  assert.equal(statusPill(view()).text, "점검");
  assert.equal(statusPill(view({ delay: { note: "x" } })).text, "늦어짐");
  assert.equal(statusPill(view({ state: "ready" })).tone, "ready");
});

test("문자 미리보기: 가게 이름과 링크만, 번호판은 안 들어간다", () => {
  const text = smsText(view(), "http://127.0.0.1:8795/t/#abc");
  assert.match(text, /카토리 금이점/);
  assert.ok(text.endsWith("http://127.0.0.1:8795/t/#abc"));
});

test("틀 머리말: iframe 요청일 때만 같은 출처를 허락, 평소엔 운영과 같다", () => {
  assert.deepEqual(devHeadersFor("/t/", undefined), headersForPath("/t/"));
  assert.match(devHeadersFor("/t/", "document")["Content-Security-Policy"], /frame-ancestors 'none'/);
  const framed = devHeadersFor("/t/", "iframe");
  assert.match(framed["Content-Security-Policy"], /frame-ancestors 'self'/);
  assert.equal(framed["Cache-Control"], "no-cache");
});

test("운영 설정(netlify.toml)은 계속 frame-ancestors 'none'", () => {
  const toml = readFileSync(new URL("../netlify.toml", import.meta.url), "utf8");
  assert.match(toml, /frame-ancestors 'none'/);
  assert.doesNotMatch(toml, /frame-ancestors 'self'/);
});

test("시험장 HTML: 인라인 스크립트·스타일 없음(CSP)", () => {
  const html = readFileSync(new URL("../_dev/play.html", import.meta.url), "utf8");
  assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)[^>]*>/);
  assert.doesNotMatch(html, /\sstyle=/);
  assert.doesNotMatch(html, /<style/);
});

/* ───────── 오늘 칠판 규칙(7-1 · 11-2 · 11-3 · 11-7) ───────── */

const at = (hhmm, date = "2026-11-30") => Date.parse(`${date}T${hhmm}:00+09:00`);
const washSteps = ["booked", "in", "work", "ready"].map((id, i) => ({ id, name: ["예약", "입고", "작업 중", "다 됐어요"][i] }));
const row = (over = {}) => ({ state: "booked", kind: "wash", stage: "booked", steps: washSteps, currentIndex: 0, tags: [], priceWon: null, scheduledAt: at("11:00"), ...over });

test("큰 버튼(rowAction): 7-1 표대로", () => {
  assert.deepEqual(rowAction(row()), { op: "next", label: "입고했어요" });
  assert.equal(rowAction(row({ state: "working", stage: "in", currentIndex: 1 })).label, "작업 시작");
  assert.equal(rowAction(row({ state: "working", stage: "work", currentIndex: 2 })).label, "다 됐어요");
  assert.deepEqual(rowAction(row({ state: "ready", stage: "ready", currentIndex: 3 })), { op: "pickup", label: "손님이 찾아갔어요" });
  assert.deepEqual(rowAction(row({ state: "closed" })), { op: null, label: "찾아간 차예요" });
  assert.deepEqual(rowAction(row({ state: "canceled" })), { op: "restore", label: "되살리기" });
  const repair = [{ id: "booked", name: "예약" }, { id: "in", name: "입고" }, { id: "check", name: "점검" }, { id: "ready", name: "준비 끝" }];
  assert.equal(rowAction(row({ kind: "repair", state: "working", stage: "in", steps: repair, currentIndex: 1 })).label, "다음: 점검");
});

test("합계(boardTotals): 취소·공장차·직원차는 매출에서 빼고, AS·서비스는 대수에서 뺀다", () => {
  const totals = boardTotals([
    row({ priceWon: 130000 }),
    row({ priceWon: null }),
    row({ state: "canceled", priceWon: 50000 }),
    row({ tags: ["factory"], priceWon: 130000 }),
    row({ tags: ["staff"], priceWon: 30000 }),
    row({ tags: ["as"], priceWon: 20000 }),
    row({ tags: ["free"], priceWon: null }),
    row({ state: "ready", priceWon: 30000, tags: ["cash"] }),
  ]);
  assert.deepEqual(totals, {
    cars: 3, done: 1, canceled: 1, factoryCars: 1, staffCars: 1, asCars: 1, freeCars: 1,
    priceWon: 180000, factoryPriceWon: 130000, noPrice: 1,
  });
  assert.equal(totalsLine(totals), "예상 18만 · 3대 · 공장차 1 · 직원차 1 · AS 1 · 서비스 1 · 취소 1");
  assert.equal(totalsLine(boardTotals([])), "예상 0만 · 0대");
});

test("오전/오후: 11:59는 오전, 12:00은 오후, 빈 묶음은 머리도 없다", () => {
  assert.deepEqual(timeLabel(at("11:59")), { half: "오전", clock: "11:59" });
  assert.deepEqual(timeLabel(at("12:00")), { half: "오후", clock: "12:00" });
  assert.deepEqual(timeLabel(at("17:30")), { half: "오후", clock: "5:30" });
  const groups = groupByHalf([row({ scheduledAt: at("14:00") }), row({ scheduledAt: at("17:30") })]);
  assert.deepEqual(groups.map((g) => [g.half, g.items.length]), [["오후", 2]]);
});

test("시 칩: 12는 오후 12시, 7은 오후 7시, 8은 오전 8시, 오전으로 뒤집은 7은 07:00", () => {
  assert.equal(halfForHour(12), "오후");
  assert.equal(pickTime({ half: halfForHour(12), hour: 12, minute: 0 }), "12:00");
  assert.equal(pickTime({ half: halfForHour(7), hour: 7, minute: 30 }), "19:30");
  assert.equal(pickTime({ half: halfForHour(8), hour: 8, minute: 0 }), "08:00");
  assert.equal(pickTime({ half: "오전", hour: 7, minute: 0 }), "07:00");
});

test("읽어 주기 글: 오늘이면 시각만, 다른 날이면 날짜도", () => {
  assert.equal(readback("2026-11-30", "11:00", "2026-11-30"), "→ 오전 11:00 에 와요");
  assert.equal(readback("2026-12-01", "14:30", "2026-11-30"), "→ 12월 1일 (화) 오후 2:30 에 와요");
});

test("아직 안 옴: 9분 지남은 보통, 10분부터, 입고한 줄·취소 줄은 아님", () => {
  const item = row({ scheduledAt: at("11:00") });
  assert.equal(lateMinutes(item, at("11:09")), 0);
  assert.equal(lateMinutes(item, at("11:00") + LATE_AFTER_MS), 10);
  assert.equal(lateMinutes(row({ state: "working", stage: "in" }), at("13:00")), 0);
  assert.equal(lateMinutes(row({ state: "canceled" }), at("13:00")), 0);
});

test("날짜 도구: 한국 날짜, 앞뒤 날, 머리 글, 없는 날짜 거르기", () => {
  assert.equal(kstToday(Date.parse("2026-11-29T15:30:00Z")), "2026-11-30");
  assert.equal(shiftDate("2026-11-30", 1), "2026-12-01");
  assert.equal(shiftDate("2026-12-01", -1), "2026-11-30");
  assert.equal(dateTitle("2026-11-30"), "11월 30일 (월)");
  assert.equal(isDateText("2026-02-30"), false);
  assert.equal(isDateText("2026-11-30"), true);
});

test("금액 자리: 표시 딱지가 금액보다 먼저, 현금은 작은 글", () => {
  assert.equal(manText(130000), "13만");
  assert.equal(manText(55000), "5.5만");
  assert.deepEqual(rowMoney(row({ tags: ["factory"], priceWon: 130000 })), { badge: "공장차", won: "13만", cash: false });
  assert.deepEqual(rowMoney(row({ tags: ["cash"], priceWon: 30000 })), { badge: "", won: "3만", cash: true });
  assert.equal(rowPill(row({ state: "canceled" })).text, "취소");
  assert.equal(rowPill(row({ state: "working", stage: "work", currentIndex: 2 })).text, "작업 중");
});

test("가격표(priceFromList): 연습 표로 합계, 차급이 빠지거나 칸이 비면 classes", () => {
  const list = PRACTICE_PRICE_LIST.shops.geumi;
  assert.equal(priceFromList(list, ["lv2", "engine"], { A: "suv_van" }).total, 90000);
  assert.equal(priceFromList(list, ["inside", "seat"], { B: "large" }).total, 70000);
  assert.deepEqual(priceFromList(list, ["lv2"], {}), { ok: false, field: "classes" });
  assert.deepEqual(priceFromList(list, ["glass"], { B: "xlarge" }), { ok: false, field: "classes" });
  assert.deepEqual(priceFromList(list, ["lv1", "lv2"], { A: "sedan_m" }), { ok: false, field: "itemIds" });
  assert.deepEqual(priceFromList(list, ["engine", "engine"], {}), { ok: false, field: "itemIds" });
  assert.deepEqual(priceFromList(list, [], {}), { ok: true, items: [], total: 0 });
});

test("연습 가격표(세차 레벨)는 세차장인 목감점에만 있다", () => {
  assert.deepEqual(Object.keys(PRACTICE_PRICE_LIST.shops), ["geumi"]);
  assert.ok(PRACTICE_PRICE_LIST.shops.geumi.main.some((item) => item.id === "lv2"));
});

test("연습 가격표는 1만 단위 지어낸 값만(11-1)", () => {
  const list = PRACTICE_PRICE_LIST.shops.geumi;
  const wons = [...list.main.flatMap((i) => Object.values(i.prices || {})), ...list.addons.map((i) => i.priceWon)];
  assert.ok(wons.every((won) => won % 10000 === 0 && won <= 100000));
});

test("되돌리기 짝과 토스트 글(11-3)", () => {
  assert.deepEqual(undoFor("next", "x"), { op: "back", body: { id: "x" } });
  assert.equal(undoFor("pickup", "x").op, "unpick");
  assert.equal(undoFor("cancel", "x").op, "restore");
  assert.equal(undoFor("restore", "x").op, "cancel");
  assert.equal(undoFor("create", "x").op, "hide");
  assert.equal(undoFor("phone", "x"), null);
  assert.equal(undoToast("next", row(), null), "입고했어요");
  assert.equal(undoToast("next", row({ state: "working", stage: "in", currentIndex: 1 }), null), "작업을 시작했어요");
  assert.equal(undoToast("next", row({ state: "working", stage: "work", currentIndex: 2 }), { will: "preview" }), "다 됐어요 · 손님 카톡(연습) 미리보기가 떴어요");
  assert.equal(undoToast("cancel", row(), { will: "no_phone" }), "취소했어요");
  assert.deepEqual(cancelReasons(), ["비 와서", "손님 사정", "안 오심", "날짜 바꿈"]);
});

test("찾아감 취소 버튼 시간은 서버 규칙과 같다", () => {
  assert.equal(UNDO_PICKUP_MS, SERVER_UNDO_PICKUP_MS);
});

test("기록 한 줄과 손님 카톡 종류", () => {
  assert.equal(actLine({ what: "create", byName: "연습 직원", at: at("09:12") }), "연습 직원 · 오전 9:12 예약 넣음");
  assert.equal(actLine({ what: "move", byName: "연습 직원", at: at("10:58") }, "입고"), "연습 직원 · 오전 10:58 입고(으)로");
  const steps = ["booked", "in", "work", "ready"];
  assert.equal(customerKindFor("move", { stage: "in", steps }), null);
  assert.equal(customerKindFor("move", { stage: "work", steps }), "cust_started");
  assert.equal(customerKindFor("move", { stage: "ready", steps }), "cust_done");
  assert.equal(customerKindFor("cancel", { stage: "booked", steps }), "cust_canceled");
  assert.equal(customerKindFor("delay", { stage: "work", steps, delayNote: "" }), null);
  assert.equal(customerKindFor("back", { stage: "in", steps }), null);
});

test("시험장 화면 글: 금지어 없음, 인라인 스크립트·스타일 없음, 사람 글은 textContent로만", () => {
  const banned = /최고|최저가|가장 싼|보장|보상|무제한|책임집니다|면책금/;
  for (const name of ["play.html", "play.js", "play-board.js"]) {
    const text = readFileSync(new URL(`../_dev/${name}`, import.meta.url), "utf8");
    assert.doesNotMatch(text, banned, name);
    assert.doesNotMatch(text, /\.innerHTML\s*=|\.outerHTML\s*=|insertAdjacentHTML\(/, name);
  }
});

test("시험장: 찾아갔어요를 누르면 손님에게 감사 카톡(cust_picked)이 간다", () => {
  const steps = ["booked", "in", "work", "ready"];
  assert.equal(customerKindFor("pickup", { stage: "ready", steps }), "cust_picked");
  assert.equal(customerKindFor("unpick", { stage: "ready", steps }), null, "되돌리기는 안 보낸다");
});
