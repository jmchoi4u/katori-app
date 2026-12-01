/* 새는 칸 검사 — 손님에게 나가면 안 되는 값이 응답 글자열 어디에도 없는지 본다.
 * 줄의 모든 내부 칸에 독특한 표시 값(MARK-...)을 넣고, 아직 없는 "미래의 칸"(금액·직원 이름 등)도 일부러 넣는다.
 * publicView가 "허용한 칸만 옮겨 담는" 방식이라 이 칸들은 절대 나가면 안 된다. */

import { test } from "node:test";
import assert from "node:assert/strict";
import { hashToken, makeToken } from "../netlify/lib/token.mjs";
import { publicView } from "../netlify/lib/track.mjs";
import { ADDRESS_MAX, shopAddress, shopMapUrl, shopReviewUrl } from "../netlify/lib/shops.mjs";
import { T0, makeApp } from "./helpers.mjs";

const PLATE = "88허4567"; // 앞부분 "88허"가 새면 안 된다

function leakyRow(token) {
  const at = new Date(T0).toISOString();
  return {
    id: "MARK-ID-7f3a9c",
    token_hash: hashToken(token),
    shop: "geumi",
    kind: "repair",
    car: "현대 쏘나타",
    plate: PLATE,
    steps: ["in", "check", "body", "paint", "finish", "ready"],
    stage: "check",
    events: [
      { stage: "in", at, by: "MARK-EVENT-BY" },
      { stage: "check", at, staff_id: "MARK-EVENT-STAFF" },
    ],
    eta: null,
    delay_note: "",
    delay_at: null,
    note: "",
    memo: "MARK-MEMO-내부메모",
    staff_id: "MARK-STAFF-ID",
    created_at: at,
    updated_at: at,
    closed_at: null,
    hidden_at: null,
    scheduled_at: at,
    canceled_at: null,
    // 칠판 칸 — 손님에게 절대 안 나간다
    price_won: 987654,
    factory: false,
    level: 7,
    job: "MARK-JOB-일",
    customer_phone: "01000005678",
    phone_erased_at: null,
    cust_msgs: { booked: "MARK-CUSTMSG" },
    items: [{ id: "MARK-ITEM-ID", name: "MARK-ITEM", className: "MARK-CLASS", priceWon: 876543, addon: false }],
    cancel_reason: "MARK-CANCEL-REASON",
    acts: [{ what: "move", stage: "check", by: "MARK-ACT-BY-staff-77", at, via: "kiosk" }],
    tags: ["cash", "as"],
    // 손님 사본 — 상태에 맞을 때만 나간다
    cust_guide: "",
    cust_door: "",
    cust_pay: null,
    // 지금은 없지만 나중에 생길 수 있는 칸들
    price: "MARK-PRICE-990000",
    amount: "MARK-AMOUNT",
    staff_name: "MARK-STAFF-NAME",
    internal: { secret: "MARK-NESTED" },
    token: token,
  };
}

function assertNoLeak(text, token) {
  const forbidden = [
    "MARK-", token, hashToken(token), "88허", PLATE,
    "token_hash", "memo", "staff_id", "hidden_at", "price", "amount",
    "factory", "level", "job", "customer_phone", "customerPhone", "phoneTail", "cust_msgs", "custMsgs",
    "items", "cancel_reason", "cancelReason", "acts", "tags", "kiosk",
    "987654", "876543", "01000005678", "5678", "cash",
  ];
  for (const value of forbidden) assert.ok(!text.includes(value), `응답에 "${value}"가 있다: ${text}`);
}

test("publicView 결과에는 허용한 칸만 있다", () => {
  const token = makeToken();
  const view = publicView(leakyRow(token), { geumi: "031-000-0000" });
  assert.deepEqual(Object.keys(view).sort(), [
    "canceledAt", "car", "closedAt", "current", "currentIndex", "delay", "doorCode", "eta", "guide", "kind",
    "kindName", "note", "pay", "plateTail", "sample", "scheduledAt", "shop", "startedAt", "state", "steps",
    "updatedAt",
  ]);
  assert.deepEqual(Object.keys(view.shop).sort(), ["does", "id", "name", "phone"]);
  for (const step of view.steps) assert.deepEqual(Object.keys(step).sort(), ["doneAt", "id", "name", "now"]);
  assert.equal(view.plateTail, "4567");
  assertNoLeak(JSON.stringify(view), token);
});

test("track_get 응답 글자열 전체에 내부 값이 없다", async () => {
  const app = makeApp();
  const token = makeToken();
  await app.store.insert(leakyRow(token));
  const res = await app.call({ op: "track_get", token });
  assert.equal(res.status, 200);
  assert.equal(res.body.track.current, "check");
  assertNoLeak(res.text, token);
});

test("publicView는 원래 줄을 바꾸지 않는다", () => {
  const token = makeToken();
  const row = leakyRow(token);
  const before = JSON.stringify(row);
  publicView(row);
  assert.equal(JSON.stringify(row), before);
});

/* ───────── 예약·취소 상태 ───────── */

test("publicView: 예약 시각·취소 시각과 state booked·canceled", () => {
  const token = makeToken();
  const later = new Date(T0 + 3600_000).toISOString();
  const booked = { ...leakyRow(token), steps: ["booked", "in", "check", "ready"], stage: "booked", scheduled_at: later };
  const view = publicView(booked);
  assert.equal(view.state, "booked");
  assert.equal(view.scheduledAt, later);
  assert.equal(view.canceledAt, null);

  const canceled = publicView({ ...booked, canceled_at: later });
  assert.equal(canceled.state, "canceled");
  assert.equal(canceled.canceledAt, later);
  assertNoLeak(JSON.stringify(canceled), token);
});

/* ───────── 손님 사본(가게 이용 안내·문 번호·입금 계좌) ───────── */

const COPIES = {
  cust_guide: "주차는 건물 뒤에 해 주세요",
  cust_door: "1234",
  cust_pay: { bank: "은행", holder: "카토리", number: "000-0000-0000", extra: "MARK-PAY-EXTRA" },
};

function copyRow(token, changes) {
  return { ...leakyRow(token), steps: ["booked", "in", "check", "ready"], ...COPIES, ...changes };
}

test("guide·doorCode는 입고 뒤~찾아가기 전에만, pay는 ready일 때만 보인다", () => {
  const token = makeToken();
  const working = publicView(copyRow(token, { stage: "check" }));
  assert.equal(working.guide, COPIES.cust_guide);
  assert.equal(working.doorCode, "1234");
  assert.equal(working.pay, null);

  const ready = publicView(copyRow(token, { stage: "ready" }));
  assert.equal(ready.guide, COPIES.cust_guide);
  assert.deepEqual(ready.pay, { bank: "은행", holder: "카토리", number: "000-0000-0000" });
  assert.ok(!JSON.stringify(ready).includes("MARK-PAY-EXTRA"));
});

test("예약·취소·찾아간 뒤에는 guide·doorCode·pay가 없다", () => {
  const token = makeToken();
  const at = new Date(T0).toISOString();
  const cases = {
    booked: copyRow(token, { stage: "booked" }),
    canceled: copyRow(token, { stage: "ready", canceled_at: at }),
    closed: copyRow(token, { stage: "ready", closed_at: at }),
  };
  for (const [label, row] of Object.entries(cases)) {
    const view = publicView(row);
    assert.equal(view.state, label);
    assert.equal(view.guide, "", label);
    assert.equal(view.doorCode, "", label);
    assert.equal(view.pay, null, label);
    for (const secret of ["주차는", "1234", "000-0000-0000"]) assert.ok(!JSON.stringify(view).includes(secret), `${label}: ${secret}`);
  }
});

test("사본 칸이 비어 있으면 빈 글자·null", () => {
  const view = publicView({ ...leakyRow(makeToken()), stage: "ready" });
  assert.equal(view.guide, "");
  assert.equal(view.doorCode, "");
  assert.equal(view.pay, null);
});

/* ───────── 오시는 길(mapUrl) — shops.mjs ───────── */

test("shopMapUrl: https 주소만, 없거나 이상하면 빈 글자", () => {
  assert.equal(shopMapUrl("geumi", { geumi: "https://map.example.test/x" }), "https://map.example.test/x");
  assert.equal(shopMapUrl("mokgam", { geumi: "https://map.example.test/x" }), "");
  assert.equal(shopMapUrl("geumi"), "");
  for (const bad of ["http://map.example.test/", "javascript:alert(1)", "data:text/html,x", "지도", 123, null, `https://map.example.test/${"a".repeat(600)}`]) {
    assert.equal(shopMapUrl("geumi", { geumi: bad }), "", String(bad));
  }
});

test("publicView의 가게 정보는 그대로(오시는 길은 handler가 설정 있을 때만 붙인다)", () => {
  const view = publicView(leakyRow(makeToken()), { geumi: "031-000-0000" });
  assert.equal(Object.hasOwn(view.shop, "mapUrl"), false);
});

/* ───────── 가게 주소·리뷰 주소 — shops.mjs ───────── */

test("shopAddress: 앞뒤 빈칸을 떼고 줄바꿈·겹친 빈칸을 한 칸으로 만든 글자만 돌려준다", () => {
  assert.equal(shopAddress("geumi", { geumi: "  경기 시흥시   예시로 1\n2층 " }), "경기 시흥시 예시로 1 2층");
  assert.equal(shopAddress("mokgam", { geumi: "경기 시흥시 예시로 1" }), "");
  assert.equal(shopAddress("geumi"), "");
});

test("shopAddress: 글자가 아니거나 비었거나 한도보다 길면 빈 글자", () => {
  for (const bad of [123, null, undefined, "", "   ", "가".repeat(ADDRESS_MAX + 1)]) {
    assert.equal(shopAddress("geumi", { geumi: bad }), "", String(bad));
  }
  assert.equal(shopAddress("geumi", { geumi: "가".repeat(ADDRESS_MAX) }).length, ADDRESS_MAX);
});

test("shopMapUrl: 지도 주소가 없고 가게 주소만 있으면 네이버 지도 검색 링크를 만든다", () => {
  const address = "경기 시흥시 예시로 1";
  const expected = `https://map.naver.com/p/search/${encodeURIComponent(address)}`;
  assert.equal(shopMapUrl("geumi", {}, { geumi: address }), expected);
  assert.equal(shopMapUrl("geumi", { geumi: "http://map.example.test/" }, { geumi: address }), expected, "지도 주소가 잘못되면 주소로 만든다");
});

test("shopMapUrl: 지도 주소가 https로 설정돼 있으면 가게 주소보다 지도 주소가 먼저다", () => {
  assert.equal(shopMapUrl("geumi", { geumi: "https://map.example.test/x" }, { geumi: "경기 시흥시 예시로 1" }), "https://map.example.test/x");
  assert.equal(shopMapUrl("mokgam", {}, { geumi: "경기 시흥시 예시로 1" }), "", "다른 가게 주소는 안 쓴다");
});

test("shopReviewUrl: 지도 주소와 같은 규칙(https만, 한도 안)으로만 받는다", () => {
  assert.equal(shopReviewUrl("mokgam", { mokgam: " https://review.example.test/m " }), "https://review.example.test/m");
  assert.equal(shopReviewUrl("geumi", { mokgam: "https://review.example.test/m" }), "");
  assert.equal(shopReviewUrl("geumi"), "");
  for (const bad of ["http://review.example.test/", "javascript:alert(1)", "리뷰", 123, null, `https://review.example.test/${"a".repeat(600)}`]) {
    assert.equal(shopReviewUrl("geumi", { geumi: bad }), "", String(bad));
  }
});

test("publicView는 가게 주소·리뷰 주소를 싣지 않는다(handler가 설정 있을 때만 붙인다)", () => {
  const view = publicView(leakyRow(makeToken()), { geumi: "031-000-0000" });
  assert.equal(Object.hasOwn(view.shop, "address"), false);
  assert.equal(Object.hasOwn(view.shop, "reviewUrl"), false);
});
