/* track.mjs 순수 함수 테스트 — 저장소 없이 줄(row)과 시각만으로 확인한다. */

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ACTS_KEEP, CLOSED_VISIBLE_MS, InputError, PHONE_KEEP_MS, UNDO_PICKUP_MS, addAct, cancelTrack, checkItems,
  checkPhone, checkTags, checkText, hasLongNumber, isGone, itemsTotal, newTrack, nextStage, noCustomer,
  phoneExpired, phoneTail, pickUp, plateTail, previousStage, publicView, redoTrack, restoreTrack,
  setBoardFields, setDelay, setEta, setNote, setPhone, setSchedule, stateOf, undoPickUp,
} from "../netlify/lib/track.mjs";
import { HOUR, MIN, T0 } from "./helpers.mjs";

const MADE = { id: "row-1", tokenHash: "hash-1", staffId: "staff-1", now: T0 };

function makeRow(input = {}) {
  return newTrack({ shop: "geumi", kind: "repair", car: "현대 쏘나타", plate: "12가3456", ...input }, MADE);
}

// patch를 줄에 덮어쓴 새 줄(저장소가 하는 일을 흉내)
const apply = (row, patch) => ({ ...row, ...patch });

test("새 건: 입고 단계에서 시작하고 입고 기록이 하나 있다", () => {
  const row = makeRow();
  assert.equal(row.stage, "in");
  assert.deepEqual(row.events, [{ stage: "in", at: new Date(T0).toISOString() }]);
  assert.equal(row.closed_at, null);
  assert.equal(row.hidden_at, null);
  assert.equal(stateOf(row), "working");
});

test("새 건: 틀린 가게·종류·단계 빼기는 InputError", () => {
  assert.throws(() => makeRow({ shop: "seoul" }), InputError);
  assert.throws(() => makeRow({ kind: "paint" }), InputError);
  assert.throws(() => makeRow({ skip: ["in"] }), InputError);
  assert.throws(() => makeRow({ skip: "paint" }), InputError);
  assert.deepEqual(makeRow({ skip: ["paint"] }).steps, ["in", "check", "body", "finish", "ready"]);
});

test("단계 앞으로: 한 칸씩, 들어간 시각이 기록된다", () => {
  let row = makeRow();
  row = apply(row, nextStage(row, T0 + HOUR));
  assert.equal(row.stage, "check");
  assert.equal(row.events.at(-1).at, new Date(T0 + HOUR).toISOString());
  assert.equal(row.updated_at, new Date(T0 + HOUR).toISOString());
});

test("단계 뒤로: 떠나는 단계의 doneAt이 지워진다", () => {
  let row = makeRow();
  row = apply(row, nextStage(row, T0 + HOUR));
  row = apply(row, nextStage(row, T0 + 2 * HOUR));
  row = apply(row, previousStage(row, T0 + 3 * HOUR));
  assert.equal(row.stage, "check");
  const view = publicView(row);
  assert.equal(view.steps[2].doneAt, null); // body
  assert.notEqual(view.steps[1].doneAt, null); // check
});

test("처음에서 뒤로, 끝에서 앞으로는 못 간다", () => {
  const row = makeRow({ kind: "wash" });
  assert.throws(() => previousStage(row, T0), InputError);
  let moved = row;
  for (let i = 0; i < 2; i += 1) moved = apply(moved, nextStage(moved, T0 + i * MIN)); // 세차: in → work → ready
  assert.equal(moved.stage, "ready");
  assert.equal(stateOf(moved), "ready");
  assert.throws(() => nextStage(moved, T0), InputError);
});

test("찾아감: 준비 끝에서만, 닫힌 뒤에는 아무것도 못 바꾼다", () => {
  let row = makeRow({ kind: "wash" });
  assert.throws(() => pickUp(row, T0), InputError);
  for (let i = 0; i < 2; i += 1) row = apply(row, nextStage(row, T0 + i * MIN));
  row = apply(row, pickUp(row, T0 + HOUR));
  assert.equal(stateOf(row), "closed");
  assert.throws(() => nextStage(row, T0), InputError);
  assert.throws(() => previousStage(row, T0), InputError);
  assert.throws(() => setNote(row, "안녕하세요", T0), InputError);
});

test("닫힌 지 30일: 딱 30일까지는 보이고, 지나면 gone", () => {
  const row = { closed_at: new Date(T0).toISOString() };
  assert.equal(isGone(row, T0 + CLOSED_VISIBLE_MS - 1), false);
  assert.equal(isGone(row, T0 + CLOSED_VISIBLE_MS), false);
  assert.equal(isGone(row, T0 + CLOSED_VISIBLE_MS + 1), true);
  assert.equal(isGone({ closed_at: null }, T0 + 999 * CLOSED_VISIBLE_MS), false);
});

test("예상 시각: ISO로 바꿔 저장하고, 빈 값은 null, 틀린 값은 InputError", () => {
  const row = makeRow();
  assert.equal(setEta(row, "2026-11-29T17:00:00+09:00", T0).eta, "2026-11-29T08:00:00.000Z");
  assert.equal(setEta(row, "", T0).eta, null);
  assert.equal(setEta(row, null, T0).eta, null);
  assert.throws(() => setEta(row, "내일 저녁", T0), InputError);
  assert.throws(() => setEta(row, 12345, T0), InputError);
});

test("늦어짐: 글을 적으면 알린 시각이 생기고, 비우면 지워진다", () => {
  const row = makeRow();
  const delayed = apply(row, setDelay(row, "부품이 하루 늦게 와요", T0 + HOUR));
  assert.deepEqual(publicView(delayed).delay, { note: "부품이 하루 늦게 와요", at: new Date(T0 + HOUR).toISOString() });
  const cleared = apply(delayed, setDelay(delayed, "", T0 + 2 * HOUR));
  assert.equal(publicView(cleared).delay, null);
  assert.throws(() => setDelay(row, "가".repeat(81), T0), InputError);
});

test("한마디: 200자까지", () => {
  const row = makeRow();
  assert.equal(setNote(row, "  범퍼도 같이 봐요  ", T0).note, "범퍼도 같이 봐요");
  assert.equal(setNote(row, "가".repeat(200), T0).note.length, 200);
  assert.throws(() => setNote(row, "가".repeat(201), T0), InputError);
});

test("글 칸 검사: 전화번호처럼 긴 숫자는 막는다", () => {
  assert.equal(hasLongNumber("1234567"), true);
  assert.equal(hasLongNumber("010-0000-0000"), true);
  assert.equal(hasLongNumber("031 000 0000"), true);
  assert.equal(hasLongNumber("123456"), false);
  assert.equal(hasLongNumber("11-29에 와요"), false);
  assert.throws(() => checkText("연락 01000000000", "note", 200), InputError);
  assert.throws(() => makeRow({ car: "쏘나타 0310000000" }), InputError);
  assert.throws(() => makeRow({ memo: "손님 010-0000-0000" }), InputError);
  assert.throws(() => checkText(42, "note", 200), InputError);
  assert.throws(() => checkText("줄\u0000바꿈", "note", 200), InputError);
});

test("글 칸 길이: 차종 40자, 번호판 12자", () => {
  assert.throws(() => makeRow({ car: "가".repeat(41) }), InputError);
  assert.equal(makeRow({ plate: "가".repeat(12) }).plate.length, 12);
  assert.throws(() => makeRow({ plate: "가".repeat(13) }), InputError);
  // 번호판은 숫자가 7개 넘어도 된다
  assert.equal(makeRow({ plate: "123가4567" }).plate, "123가4567");
});

test("번호판 끝 4자리만", () => {
  assert.equal(plateTail("12가3456"), "3456");
  assert.equal(plateTail("123가4567"), "4567");
  assert.equal(plateTail(""), "");
  assert.equal(plateTail("가12"), ""); // 숫자가 4개보다 적으면 비운다
});

test("손님용 보기: 지금 단계까지만 doneAt이 있다", () => {
  let row = makeRow();
  row = apply(row, nextStage(row, T0 + HOUR));
  row = apply(row, nextStage(row, T0 + 2 * HOUR));
  const view = publicView(row, { geumi: "031-000-0000" });
  assert.equal(view.current, "body");
  assert.equal(view.currentIndex, 2);
  assert.equal(view.state, "working");
  assert.deepEqual(view.steps.map((step) => step.doneAt !== null), [true, true, true, false, false, false]);
  assert.deepEqual(view.shop, { id: "geumi", name: "목감점", does: "세차·디테일링·랩핑", phone: "031-000-0000" });
  assert.equal(view.sample, false);
  assert.equal(view.plateTail, "3456");
});

test("손님용 보기: 가게 전화 설정이 없으면 빈 글자", () => {
  assert.equal(publicView(makeRow()).shop.phone, "");
});

/* ───────── 예약(booked)으로 시작 ───────── */

const AT = (ms) => new Date(ms).toISOString();
const LATER = AT(T0 + 26 * HOUR); // 내일 예약

// 오류의 code(·field)까지 확인
function throwsCode(fn, code, field) {
  assert.throws(fn, (err) => err instanceof InputError && err.code === code && (field === undefined || err.field === field));
}

test("예약 시각이 있으면 booked에서 시작하고 scheduled_at이 그 시각", () => {
  const row = makeRow({ scheduledAt: LATER });
  assert.equal(row.stage, "booked");
  assert.equal(row.steps[0], "booked");
  assert.deepEqual(row.events, [{ stage: "booked", at: AT(T0) }]);
  assert.equal(row.scheduled_at, LATER);
  assert.equal(stateOf(row), "booked");
});

test("예약 시각이 없으면 옛 동작: 입고부터, scheduled_at은 만든 시각", () => {
  const row = makeRow();
  assert.equal(row.stage, "in");
  assert.deepEqual(row.steps, ["in", "check", "body", "paint", "finish", "ready"]);
  assert.equal(row.scheduled_at, AT(T0));
});

test("예약 시각이 있어도 arrived: true면 입고부터", () => {
  const row = makeRow({ scheduledAt: LATER, arrived: true });
  assert.equal(row.stage, "in");
  assert.equal(row.scheduled_at, LATER);
});

test("arrived: false면 예약 시각이 없어도 booked부터(시각은 만든 시각)", () => {
  const row = makeRow({ arrived: false });
  assert.equal(row.stage, "booked");
  assert.equal(row.scheduled_at, AT(T0));
});

test("예약 단계에서 앞으로 가면 입고", () => {
  let row = makeRow({ kind: "wash", scheduledAt: LATER });
  row = apply(row, nextStage(row, T0 + HOUR));
  assert.equal(row.stage, "in");
  assert.equal(stateOf(row), "working");
});

test("새 건: 틀린 예약 시각·arrived는 InputError", () => {
  throwsCode(() => makeRow({ scheduledAt: "내일" }), "bad_request", "scheduledAt");
  throwsCode(() => makeRow({ arrived: "yes" }), "bad_request", "arrived");
  throwsCode(() => makeRow({ skip: ["booked"] }), "bad_request", "skip");
});

/* ───────── 옛 세차 줄 ───────── */

test("옛 세차 줄(in, inside, outside, finish, ready)도 publicView가 그린다", () => {
  const at = AT(T0);
  const row = {
    ...makeRow({ kind: "wash" }),
    steps: ["in", "inside", "outside", "finish", "ready"],
    stage: "outside",
    events: [{ stage: "in", at }, { stage: "inside", at }, { stage: "outside", at }],
  };
  const view = publicView(row);
  assert.deepEqual(view.steps.map((step) => step.name), ["입고", "실내", "외부", "마무리", "다 됐어요"]);
  assert.equal(view.currentIndex, 2);
  assert.equal(view.state, "working");
});

/* ───────── 취소·되살리기 ───────── */

test("취소: canceled_at·이유가 적히고 state가 canceled", () => {
  const row = makeRow({ scheduledAt: LATER });
  const patch = cancelTrack(row, T0 + HOUR, " 비 와서 ");
  assert.deepEqual(patch, { canceled_at: AT(T0 + HOUR), cancel_reason: "비 와서", updated_at: AT(T0 + HOUR) });
  assert.equal(stateOf(apply(row, patch)), "canceled");
  assert.equal(cancelTrack(row, T0).cancel_reason, ""); // 이유는 안 골라도 된다
});

test("취소 이유: 40자까지, 긴 숫자는 막힌다", () => {
  const row = makeRow();
  assert.equal(cancelTrack(row, T0, "가".repeat(40)).cancel_reason.length, 40);
  throwsCode(() => cancelTrack(row, T0, "가".repeat(41)), "bad_request", "cancelReason");
  throwsCode(() => cancelTrack(row, T0, "손님 010-0000-0000"), "bad_request", "cancelReason");
});

test("이미 취소된 줄을 또 취소하면 canceled, 닫힌 줄은 closed", () => {
  const row = makeRow();
  const canceled = apply(row, cancelTrack(row, T0));
  throwsCode(() => cancelTrack(canceled, T0), "canceled");
  throwsCode(() => cancelTrack({ ...row, closed_at: AT(T0) }, T0), "closed");
});

test("되살리기: 취소가 지워지고 이유도 지워진다, 취소가 아니면 not_canceled", () => {
  const row = makeRow({ scheduledAt: LATER });
  const canceled = apply(row, cancelTrack(row, T0, "손님 사정"));
  const restored = apply(canceled, restoreTrack(canceled, T0 + HOUR));
  assert.equal(restored.canceled_at, null);
  assert.equal(restored.cancel_reason, "");
  assert.equal(restored.updated_at, AT(T0 + HOUR));
  assert.equal(stateOf(restored), "booked");
  throwsCode(() => restoreTrack(row, T0), "not_canceled");
});

test("취소된 줄은 단계·예상 시각·한마디·늦어짐·예약 시각·칠판 칸을 못 고친다", () => {
  let row = makeRow();
  row = apply(row, nextStage(row, T0));
  const canceled = apply(row, cancelTrack(row, T0));
  throwsCode(() => nextStage(canceled, T0), "canceled");
  throwsCode(() => previousStage(canceled, T0), "canceled");
  throwsCode(() => setEta(canceled, LATER, T0), "canceled");
  throwsCode(() => setNote(canceled, "안녕하세요", T0), "canceled");
  throwsCode(() => setDelay(canceled, "늦어요", T0), "canceled");
  throwsCode(() => setSchedule(canceled, LATER, T0), "canceled");
  throwsCode(() => setBoardFields(canceled, { priceWon: 10000 }), "canceled");
});

test("stateOf 다섯 값: canceled → closed → booked → ready → working", () => {
  const row = makeRow();
  assert.equal(stateOf({ ...row, stage: "check" }), "working");
  assert.equal(stateOf({ ...row, stage: "ready" }), "ready");
  assert.equal(stateOf({ ...row, stage: "booked" }), "booked");
  assert.equal(stateOf({ ...row, stage: "ready", closed_at: AT(T0) }), "closed");
  assert.equal(stateOf({ ...row, stage: "booked", canceled_at: AT(T0) }), "canceled");
});

test("취소된 채 30일: 딱 30일까지는 보이고, 지나면 gone", () => {
  const row = { closed_at: null, canceled_at: AT(T0) };
  assert.equal(isGone(row, T0 + CLOSED_VISIBLE_MS), false);
  assert.equal(isGone(row, T0 + CLOSED_VISIBLE_MS + 1), true);
});

/* ───────── 예약 시각 ───────── */

test("예약 시각 바꾸기: ISO로, 빈 값·틀린 값은 InputError, 닫힌 줄은 closed", () => {
  const row = makeRow();
  assert.deepEqual(setSchedule(row, "2026-11-30T11:00:00+09:00", T0), {
    scheduled_at: "2026-11-30T02:00:00.000Z", updated_at: AT(T0),
  });
  throwsCode(() => setSchedule(row, "", T0), "bad_request", "scheduledAt");
  throwsCode(() => setSchedule(row, "모레", T0), "bad_request", "scheduledAt");
  throwsCode(() => setSchedule({ ...row, closed_at: AT(T0) }, LATER, T0), "closed");
});

/* ───────── 전화번호 ───────── */

test("checkPhone: 여러 모양을 숫자만으로", () => {
  for (const value of ["010-0000-0000", "010 0000 0000", "+82 10-0000-0000", "821000000000", "(010)0000.0000", "01000000000"]) {
    assert.equal(checkPhone(value), "01000000000", value);
  }
  assert.equal(checkPhone(""), null);
  assert.equal(checkPhone(null), null);
  assert.equal(checkPhone(undefined), null);
});

test("checkPhone: 집 전화·글자·짧은 숫자는 InputError(phone)", () => {
  for (const value of ["031-000-0000", "공일공", "010-000", "0100000000000", 1000000000]) {
    throwsCode(() => checkPhone(value), "bad_request", "phone");
  }
});

test("job: 40자까지, 긴 숫자는 막히고 전화 칸은 안 막힌다", () => {
  const row = makeRow({ job: "세차 랩핑", phone: "010-0000-0000" });
  assert.equal(row.job, "세차 랩핑");
  assert.equal(row.customer_phone, "01000000000");
  throwsCode(() => makeRow({ job: "연락 01000000000" }), "bad_request", "job");
  throwsCode(() => makeRow({ job: "가".repeat(41) }), "bad_request", "job");
});

test("새 건: 칠판 칸(금액·레벨·공장차) 검사", () => {
  const row = makeRow({ priceWon: 130000, level: 2, factory: false });
  assert.equal(row.price_won, 130000);
  assert.equal(row.level, 2);
  assert.equal(row.factory, false);
  assert.deepEqual(row.cust_msgs, {});
  assert.equal(row.phone_erased_at, null);
  throwsCode(() => makeRow({ priceWon: -1 }), "bad_request", "priceWon");
  throwsCode(() => makeRow({ priceWon: 100_000_001 }), "bad_request", "priceWon");
  throwsCode(() => makeRow({ priceWon: 5.5 }), "bad_request", "priceWon");
  throwsCode(() => makeRow({ level: 0 }), "bad_request", "level");
  throwsCode(() => makeRow({ level: 10 }), "bad_request", "level");
  throwsCode(() => makeRow({ factory: "yes" }), "bad_request", "factory");
});

test("공장차·직원차도 번호를 넣으면 들어가고 손님 차처럼 된다 (대표 요청 12/2)", () => {
  assert.equal(makeRow({ factory: true, phone: "01000000000" }).customer_phone, "01000000000");
  assert.equal(makeRow({ tags: ["staff"], phone: "01000000000" }).customer_phone, "01000000000");
  assert.equal(makeRow({ factory: true }).customer_phone, null);
});

test("setPhone: 넣기·지우기, 공장차·직원차도 넣을 수 있고 닫힌 건·취소된 건에는 못 넣는다", () => {
  const row = makeRow();
  assert.deepEqual(setPhone(row, "010-0000-0000"), { customer_phone: "01000000000", phone_erased_at: null });
  assert.deepEqual(setPhone(row, ""), { customer_phone: null, phone_erased_at: null });
  assert.equal(setPhone({ ...row, factory: true }, "01000000000").customer_phone, "01000000000");
  assert.equal(setPhone({ ...row, tags: ["staff"] }, "01000000000").customer_phone, "01000000000");
  throwsCode(() => setPhone({ ...row, closed_at: AT(T0) }, "01000000000"), "closed");
  throwsCode(() => setPhone({ ...row, canceled_at: AT(T0) }, "01000000000"), "canceled");
  // 지우기는 취소·닫힌 줄에서도 된다
  assert.equal(setPhone({ ...row, canceled_at: AT(T0), customer_phone: "01000000000" }, null).customer_phone, null);
});

test("phoneExpired·phoneTail: 딱 30일은 남고, 지나면 지운 것으로 본다", () => {
  const row = { ...makeRow({ phone: "01000001234" }), closed_at: AT(T0) };
  assert.equal(phoneTail(row, T0 + PHONE_KEEP_MS), "1234");
  assert.equal(phoneExpired(row, T0 + PHONE_KEEP_MS), false);
  assert.equal(phoneExpired(row, T0 + PHONE_KEEP_MS + 1), true);
  assert.equal(phoneTail(row, T0 + PHONE_KEEP_MS + 1), "");

  const canceled = { ...makeRow({ phone: "01000001234" }), canceled_at: AT(T0) };
  assert.equal(phoneExpired(canceled, T0 + PHONE_KEEP_MS), false);
  assert.equal(phoneExpired(canceled, T0 + PHONE_KEEP_MS + 1), true);

  const open = makeRow({ phone: "01000001234" });
  assert.equal(phoneExpired(open, T0 + 999 * PHONE_KEEP_MS), false);
  assert.equal(phoneTail(makeRow(), T0), "");
});

/* ───────── 칠판 칸 고치기 ───────── */

test("setBoardFields: 보낸 칸만 patch, updated_at은 없다", () => {
  const row = makeRow();
  assert.deepEqual(setBoardFields(row, { priceWon: 55000, job: "실내" }), { price_won: 55000, job: "실내" });
  assert.deepEqual(setBoardFields(row, { level: null, tags: ["cash"] }), { level: null, tags: ["cash"] });
  throwsCode(() => setBoardFields(row, { job: "010-0000-0000" }), "bad_request", "job");
});

test("setBoardFields: 번호가 있는 줄도 공장차·직원차로 바꿀 수 있다 (번호는 그대로, 12/2)", () => {
  const row = makeRow({ phone: "01000000000" });
  assert.deepEqual(setBoardFields(row, { factory: true }), { factory: true });
  assert.deepEqual(setBoardFields(row, { tags: ["staff"] }), { tags: ["staff"] });
  assert.deepEqual(setBoardFields(makeRow(), { factory: true }), { factory: true });
});

/* ───────── 줄 표시 ───────── */

test("checkTags: 목록 안의 값만, 중복은 오류", () => {
  assert.deepEqual(checkTags(["as", "cash"]), ["as", "cash"]);
  assert.deepEqual(checkTags(undefined), []);
  throwsCode(() => checkTags(["factory"]), "bad_request", "tags"); // 공장차는 factory 칸
  throwsCode(() => checkTags(["cash", "cash"]), "bad_request", "tags");
  throwsCode(() => checkTags("cash"), "bad_request", "tags");
});

test("noCustomer: 공장차·직원차이고 손님 번호가 없을 때만 true (번호를 넣으면 손님 차, 12/2)", () => {
  assert.equal(noCustomer({ factory: true, tags: [] }), true);
  assert.equal(noCustomer({ factory: false, tags: ["staff"] }), true);
  assert.equal(noCustomer({ factory: true, tags: [], customer_phone: "01000000000" }), false);
  assert.equal(noCustomer({ factory: false, tags: ["staff"], customer_phone: "01000000000" }), false);
  assert.equal(noCustomer({ factory: false, tags: ["as", "cash"] }), false);
  assert.equal(noCustomer(makeRow()), false);
});

/* ───────── 가격표 항목 사본 ───────── */

const ITEMS = [
  { id: "lv2", name: "레벨2", className: "SUV 승합", priceWon: 80000, addon: false },
  { id: "engine", name: "엔진룸", className: "", priceWon: 10000, addon: true },
];

test("checkItems·itemsTotal: 모양 검사와 합계", () => {
  const items = checkItems(ITEMS);
  assert.deepEqual(items, ITEMS);
  assert.equal(itemsTotal(items), 90000);
  assert.equal(itemsTotal([]), 0);
  assert.equal(itemsTotal([{ ...ITEMS[0], priceWon: null }]), 0);
  assert.deepEqual(makeRow({ items: ITEMS }).items, ITEMS);
  assert.deepEqual(setBoardFields(makeRow(), { items: ITEMS }), { items: ITEMS });
});

test("checkItems: 12개 넘음·긴 이름·긴 숫자·틀린 금액·addon은 오류", () => {
  throwsCode(() => checkItems(Array.from({ length: 13 }, (_, i) => ({ ...ITEMS[1], id: `x${i}` }))), "bad_request", "items");
  throwsCode(() => checkItems([{ ...ITEMS[0], name: "가".repeat(13) }]), "bad_request", "items");
  throwsCode(() => checkItems([{ ...ITEMS[0], name: "01000000000" }]), "bad_request", "items");
  throwsCode(() => checkItems([{ ...ITEMS[0], className: "가".repeat(13) }]), "bad_request", "items");
  throwsCode(() => checkItems([{ ...ITEMS[0], priceWon: 100_000_001 }]), "bad_request", "items");
  throwsCode(() => checkItems([{ ...ITEMS[0], addon: "no" }]), "bad_request", "items");
  throwsCode(() => checkItems("lv2"), "bad_request", "items");
});

/* ───────── 찾아감 되돌리기 · 다시 작업 ───────── */

function readyRow(kind = "wash") {
  let row = makeRow({ kind });
  while (row.stage !== "ready") row = apply(row, nextStage(row, T0));
  return row;
}

test("찾아감 되돌리기: 딱 10분까지 되고, 지나면 too_late, 닫힌 게 아니면 not_closed", () => {
  const ready = readyRow();
  const closed = apply(ready, pickUp(ready, T0));
  assert.deepEqual(undoPickUp(closed, T0 + UNDO_PICKUP_MS), { closed_at: null, updated_at: AT(T0 + UNDO_PICKUP_MS) });
  throwsCode(() => undoPickUp(closed, T0 + UNDO_PICKUP_MS + 1), "too_late");
  throwsCode(() => undoPickUp(ready, T0), "not_closed");
  assert.equal(stateOf(apply(closed, undoPickUp(closed, T0 + MIN))), "ready");
});

test("다시 작업: ready면 한 칸 뒤로, 닫힌 건(30일 안)이면 기록만, 그 밖엔 not_ready", () => {
  const ready = readyRow();
  assert.deepEqual(redoTrack(ready, T0 + HOUR), previousStage(ready, T0 + HOUR));
  assert.equal(apply(ready, redoTrack(ready, T0 + HOUR)).stage, "work");

  const closed = apply(ready, pickUp(ready, T0));
  assert.deepEqual(redoTrack(closed, T0 + CLOSED_VISIBLE_MS), {});
  throwsCode(() => redoTrack(closed, T0 + CLOSED_VISIBLE_MS + 1), "not_ready");
  throwsCode(() => redoTrack(makeRow(), T0), "not_ready");
});

/* ───────── 누가 눌렀나 ───────── */

test("addAct: 검사해서 붙이고, 최근 80개에서 자른다", () => {
  const row = makeRow();
  const acts = addAct(row, { what: "move", stage: "check", by: "staff-1", at: AT(T0), via: "kiosk", extra: "버림" });
  assert.deepEqual(acts, [{ what: "move", by: "staff-1", at: AT(T0), stage: "check", via: "kiosk" }]);

  const full = { ...row, acts: Array.from({ length: ACTS_KEEP }, (_, i) => ({ what: "move", by: `s${i}`, at: AT(T0) })) };
  const next = addAct(full, { what: "pickup", by: "staff-9", at: AT(T0 + MIN) });
  assert.equal(next.length, ACTS_KEEP);
  assert.equal(next[0].by, "s1");
  assert.equal(next.at(-1).what, "pickup");
  assert.equal(full.acts.length, ACTS_KEEP); // 원래 줄은 그대로
});

test("addAct: 모르는 what·stage·via, 빈 by·at은 오류", () => {
  const row = makeRow();
  const ok = { what: "cancel", by: "staff-1", at: AT(T0) };
  assert.equal(addAct(row, ok).length, 1);
  throwsCode(() => addAct(row, { ...ok, what: "drop" }), "bad_request", "act");
  throwsCode(() => addAct(row, { ...ok, stage: "nope" }), "bad_request", "act");
  throwsCode(() => addAct(row, { ...ok, via: "web" }), "bad_request", "act");
  throwsCode(() => addAct(row, { ...ok, by: "" }), "bad_request", "act");
  throwsCode(() => addAct(row, { ...ok, at: null }), "bad_request", "act");
});
