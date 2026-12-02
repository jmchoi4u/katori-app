/* 연습용 직원 API(_dev/dev-api.mjs) 테스트 — 흉내 화면에서 바꾼 것이 손님 track_get에 그대로 보이는지. */

import { test } from "node:test";
import assert from "node:assert/strict";
import { createHandler } from "../netlify/lib/handler.mjs";
import { createMemoryStore } from "../netlify/lib/store-memory.mjs";
import { createDevApi, seedBoard, seedPractice } from "../_dev/dev-api.mjs";
import { HOUR, MIN, T0 } from "./helpers.mjs";

function makeDev() {
  const clock = { now: T0 };
  const now = () => clock.now;
  const store = createMemoryStore({ now });
  const devApi = createDevApi({ store, now, baseUrl: "http://127.0.0.1:8795" });
  const handle = createHandler({ store, now });
  async function trackGet(token) {
    const request = new Request("http://127.0.0.1:8795/api/app", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ op: "track_get", token }),
    });
    const response = await handle(request, { ip: "127.0.0.1" });
    return { status: response.status, body: await response.json() };
  }
  return { clock, store, devApi, trackGet };
}

test("건 만들기 → 링크 → 단계 넘기기가 손님 화면에 보인다", async () => {
  const dev = makeDev();
  const created = await dev.devApi.run({ op: "create", shop: "geumi", kind: "repair", car: "현대 쏘나타", plate: "12가3456" });
  assert.equal(created.status, 200);
  const { item, token } = created.data;
  assert.equal(item.link, `http://127.0.0.1:8795/t/#${token}`);

  assert.equal((await dev.trackGet(token)).body.track.current, "in");
  dev.clock.now += 10 * MIN;
  await dev.devApi.run({ op: "next", id: item.id });
  assert.equal((await dev.trackGet(token)).body.track.current, "check");
  await dev.devApi.run({ op: "back", id: item.id });
  assert.equal((await dev.trackGet(token)).body.track.current, "in");
});

test("예상 시각·늦어짐·한마디·찾아감", async () => {
  const dev = makeDev();
  const { item, token } = (await dev.devApi.run({ op: "create", shop: "mokgam", kind: "wash", car: "기아 쏘렌토" })).data;
  await dev.devApi.run({ op: "eta", id: item.id, eta: new Date(T0 + 2 * HOUR).toISOString() });
  await dev.devApi.run({ op: "delay", id: item.id, note: "손님이 많아 조금 늦어요" });
  await dev.devApi.run({ op: "note", id: item.id, note: "실내 매트도 빨았어요" });
  for (let i = 0; i < 4; i += 1) await dev.devApi.run({ op: "next", id: item.id });
  const ready = (await dev.trackGet(token)).body.track;
  assert.equal(ready.state, "ready");
  assert.equal(ready.eta, new Date(T0 + 2 * HOUR).toISOString());
  assert.equal(ready.delay.note, "손님이 많아 조금 늦어요");
  assert.equal(ready.note, "실내 매트도 빨았어요");

  await dev.devApi.run({ op: "pickup", id: item.id });
  assert.equal((await dev.trackGet(token)).body.track.state, "closed");
});

test("틀린 입력·모르는 op·없는 id는 400", async () => {
  const dev = makeDev();
  assert.equal((await dev.devApi.run({ op: "create", shop: "nope", kind: "wash" })).status, 400);
  assert.equal((await dev.devApi.run({ op: "create", shop: "geumi", kind: "wash", note: "010-0000-0000" })).data.field, "note");
  assert.equal((await dev.devApi.run({ op: "drop_table" })).status, 400);
  assert.equal((await dev.devApi.run({ op: "next", id: "missing" })).status, 400);
  const { item } = (await dev.devApi.run({ op: "create", shop: "geumi", kind: "wash" })).data;
  const back = await dev.devApi.run({ op: "back", id: item.id });
  assert.equal(back.status, 400);
  assert.equal(back.data.error, "cannot_move");
});

test("연습 건 넣기: 넣은 건이 모두 손님 화면에서 200", async () => {
  const dev = makeDev();
  const made = await seedPractice(dev.devApi, T0);
  assert.ok(made.length >= 3 && made.length <= 4);
  for (const { link } of made) {
    const token = link.split("#")[1];
    const res = await dev.trackGet(token);
    assert.equal(res.status, 200, link);
  }
  const list = (await dev.devApi.run({ op: "list" })).data.items;
  assert.equal(list.length, made.length);
});

/* ───────── 오늘 칠판(7-4) ───────── */

// T0 = 2026-11-28 09:00 KST → 칠판 날짜 "2026-11-28"
const EXAMPLE_LINES = ["10:00 X6 세차 랩핑", "11:00 카니발 레벨2 13", "12:30 G90", "2:00 7시리즈 공", "5:30 니로"];

async function addLine(dev, line, extra = {}) {
  const parsed = (await dev.devApi.run({ op: "parse", line, shop: "geumi" })).data;
  const created = await dev.devApi.run({ op: "create", ...parsed.input, ...extra });
  assert.equal(created.status, 200, `${line}: ${JSON.stringify(created.data)}`);
  return created.data;
}

const board = async (dev, date) => (await dev.devApi.run({ op: "board", shop: "geumi", date })).data;

test("parse op는 parseBoardLine 결과와 만들기 본문을 돌려준다", async () => {
  const dev = makeDev();
  const res = await dev.devApi.run({ op: "parse", line: "11:00 카니발 레벨2 13", shop: "geumi" });
  assert.equal(res.status, 200);
  assert.equal(res.data.parsed.ok, true);
  assert.equal(res.data.parsed.date, "2026-11-28");
  assert.equal(res.data.parsed.time, "11:00");
  assert.equal(res.data.parsed.car, "카니발");
  assert.equal(res.data.parsed.priceMan, 13);
  assert.deepEqual(res.data.parsed.itemIds, ["lv2"]); // 연습 가격표의 레벨2
  assert.equal(res.data.input.priceWon, 130000);
  assert.equal(res.data.input.scheduledAt, "2026-11-28T02:00:00.000Z");
});

test("예시 줄 5개를 넣으면 칠판에 시각순으로, 오전/오후가 맞게 보인다", async () => {
  const dev = makeDev();
  for (const line of [...EXAMPLE_LINES].reverse()) await addLine(dev, line);
  const data = await board(dev);
  assert.equal(data.date, "2026-11-28");
  assert.deepEqual(data.tracks.map((t) => t.car), ["X6", "카니발", "G90", "7시리즈", "니로"]);
  assert.ok(data.tracks.every((t) => t.state === "booked"));
  const times = data.tracks.map((t) => t.scheduledAt);
  assert.deepEqual(times, [...times].sort((a, b) => a - b));
  assert.equal(data.tracks[3].factory, true);
  assert.deepEqual(data.tracks[3].tags, ["factory"]);
  // 합계: 취소·공장차 제외, 카니발 13만만 금액이 있음
  assert.equal(data.totals.cars, 4);
  assert.equal(data.totals.factoryCars, 1);
  assert.equal(data.totals.priceWon, 130000);
  assert.equal(data.totals.noPrice, 3);
  assert.equal((await board(dev, "2026-11-29")).tracks.length, 0);
});

test("가격표 버튼으로 넣으면 서버가 금액을 다시 계산한다(화면 금액을 안 믿음)", async () => {
  const dev = makeDev();
  const { input } = (await dev.devApi.run({ op: "parse", line: "11:00 카니발", shop: "geumi" })).data;
  const made = await dev.devApi.run({ op: "create", ...input, itemIds: ["lv2", "engine"], classes: { A: "suv_van" } });
  assert.equal(made.data.item.priceWon, 90000);
  assert.deepEqual(made.data.item.items.map((i) => [i.name, i.className, i.priceWon]), [["레벨2", "SUV 승합", 80000], ["엔진룸", "", 10000]]);
  const noClass = await dev.devApi.run({ op: "create", ...input, itemIds: ["lv2"], classes: {} });
  assert.equal(noClass.status, 400);
  assert.equal(noClass.data.field, "classes");
  const unknown = await dev.devApi.run({ op: "create", ...input, itemIds: ["nope"] });
  assert.equal(unknown.data.field, "itemIds");
});

test("next 세 번: 입고 → 작업 중 → 다 됐어요, 손님 track_get도 같이 바뀐다", async () => {
  const dev = makeDev();
  const { item, token } = await addLine(dev, "11:00 카니발 레벨2 13");
  const states = [];
  for (let i = 0; i < 3; i += 1) {
    const res = await dev.devApi.run({ op: "next", id: item.id });
    states.push(res.data.item.stage);
  }
  assert.deepEqual(states, ["in", "work", "ready"]);
  assert.equal((await dev.trackGet(token)).body.track.state, "ready");
  const acts = (await board(dev)).tracks[0].acts;
  assert.equal(acts[0].what, "move");
  assert.equal(acts.at(-1).what, "create");
  assert.equal(acts[0].byName, "연습 직원");
});

test("취소하면 손님 track_get이 canceled, 되살리면 booked로 돌아온다", async () => {
  const dev = makeDev();
  const { item, token } = await addLine(dev, "12:30 G90");
  const canceled = await dev.devApi.run({ op: "cancel", id: item.id, reason: "비 와서" });
  assert.equal(canceled.status, 200);
  assert.equal(canceled.data.item.cancelReason, "비 와서");
  assert.equal(canceled.data.customer.kind, "cust_canceled");
  assert.equal(canceled.data.customer.will, "no_phone");
  assert.equal((await dev.trackGet(token)).body.track.state, "canceled");
  assert.equal((await board(dev)).totals.canceled, 1);

  const restored = await dev.devApi.run({ op: "restore", id: item.id });
  assert.equal(restored.data.item.cancelReason, "");
  assert.equal((await dev.trackGet(token)).body.track.state, "booked");
  assert.equal((await dev.devApi.run({ op: "restore", id: item.id })).data.error, "not_canceled");
});

test("취소 이유 41자·긴 숫자는 막힌다", async () => {
  const dev = makeDev();
  const { item } = await addLine(dev, "12:30 G90");
  assert.equal((await dev.devApi.run({ op: "cancel", id: item.id, reason: "가".repeat(41) })).data.field, "cancelReason");
  assert.equal((await dev.devApi.run({ op: "cancel", id: item.id, reason: "010-0000-0000 손님" })).data.field, "cancelReason");
});

test("되돌리기 짝: 찾아감 → unpick, 넣기 → hide(칠판에서 사라짐)", async () => {
  const dev = makeDev();
  const { item } = await addLine(dev, "10:00 X6 세차");
  for (let i = 0; i < 3; i += 1) await dev.devApi.run({ op: "next", id: item.id });
  await dev.devApi.run({ op: "pickup", id: item.id });
  assert.equal((await dev.devApi.run({ op: "unpick", id: item.id })).data.item.state, "ready");
  await dev.devApi.run({ op: "hide", id: item.id });
  assert.equal((await board(dev)).tracks.length, 0);
});

test("공장차 줄은 link가 null이고 그 토큰은 손님 쪽에서 404", async () => {
  const dev = makeDev();
  const { item, token } = await addLine(dev, "2:00 7시리즈 공");
  assert.equal(item.link, null);
  assert.equal((await board(dev)).tracks[0].link, null);
  assert.equal((await dev.trackGet(token)).status, 404);
  assert.equal((await dev.devApi.run({ op: "msg_preview", id: item.id, kind: "booked" })).data.error, "no_customer", "번호 없는 공장차");
  // 번호를 넣으면 손님 차처럼 (12/2)
  const phone = await dev.devApi.run({ op: "phone", id: item.id, phone: "010-0000-0000" });
  assert.equal(phone.status, 200, JSON.stringify(phone.data));
  assert.notEqual((await dev.devApi.run({ op: "msg_preview", id: item.id, kind: "booked" })).data.error, "no_customer");
});

test("번호를 넣은 뒤 목록 응답에는 끝 4자리만 있다", async () => {
  const dev = makeDev();
  const { item } = await addLine(dev, "5:30 니로");
  const set = await dev.devApi.run({ op: "phone", id: item.id, phone: "+82 10-0000-0000" });
  assert.equal(set.status, 200);
  assert.equal(set.data.offerBooked, true);
  assert.equal(set.data.item.phoneTail, "0000");
  for (const data of [set.data, await board(dev), (await dev.devApi.run({ op: "list" })).data]) {
    const text = JSON.stringify(data);
    assert.doesNotMatch(text, /01000000000|010-0000-0000|customer_phone/);
  }
  // 두 번째로 넣을 땐 다시 묻지 않는다
  assert.equal((await dev.devApi.run({ op: "phone", id: item.id, phone: "01000000000" })).data.offerBooked, false);
  assert.equal((await dev.devApi.run({ op: "phone", id: item.id, phone: "031-000-0000" })).data.field, "phone");
});

test("줄에 섞인 번호는 풀이가 빼내고, 예약 카톡 미리보기가 같이 온다(보내지 않음)", async () => {
  const dev = makeDev();
  const made = await addLine(dev, "11:00 카니발 레벨2 13 010-0000-0000", { notifyCustomer: true });
  assert.equal(made.item.phoneTail, "0000");
  assert.equal(made.customer.kind, "cust_booked");
  assert.equal(made.customer.will, "preview");
  assert.match(made.customer.preview.text, /^\[카토리\] 예약 안내\n목감점에 예약이 잡혔어요\n예약 시각: 11월 28일\(토\) 오전 11시\n차: 카니발/);
  assert.doesNotMatch(JSON.stringify(made), /01000000000|010-0000-0000/);
});

test("msg_preview는 6-5 글로 나오고 금액·번호·레벨이 없다", async () => {
  const dev = makeDev();
  const { item, token } = await addLine(dev, "11:00 카니발 레벨2 13 010-0000-0000");
  for (const kind of ["booked", "started", "done", "canceled", "restored", "cust_delayed"]) {
    const res = await dev.devApi.run({ op: "msg_preview", id: item.id, kind });
    assert.equal(res.status, 200, kind);
    const { text, sms } = res.data.preview;
    assert.ok(text.startsWith("[카토리] "), kind);
    assert.doesNotMatch(text, /13만|130000|레벨|0000|01000000000/, kind);
    assert.ok(sms.endsWith(`/t/#${token}`), kind);
  }
  assert.equal((await dev.devApi.run({ op: "msg_preview", id: item.id, kind: "spam" })).data.field, "kind");
});

test("상태가 바뀌면 손님 카톡 종류 예상이 붙는다: 작업 시작·다 됨", async () => {
  const dev = makeDev();
  const { item } = await addLine(dev, "11:00 카니발 010-0000-0000");
  const kinds = [];
  for (let i = 0; i < 3; i += 1) kinds.push((await dev.devApi.run({ op: "next", id: item.id })).data.customer?.kind ?? null);
  assert.deepEqual(kinds, [null, "cust_started", "cust_done"]);
});

test("어제부터 있는 차(carry)는 오늘 칠판에만, 합계에는 안 들어간다", async () => {
  const dev = makeDev();
  await seedPractice(dev.devApi, T0);
  const today = await board(dev);
  assert.equal(today.tracks.length, 0);
  assert.deepEqual(today.carry.map((t) => t.car).sort(), ["BMW 520i", "기아 쏘렌토"]);
  assert.equal(today.totals.cars, 0);
  assert.equal((await board(dev, "2026-11-29")).carry.length, 0);
});

test("칠판 연습 줄 6개: 예약 2·작업 중 1·다 됨 1·취소 1·공장차 1", async () => {
  const dev = makeDev();
  const made = await seedBoard(dev.devApi);
  assert.equal(made.length, 6);
  const data = await board(dev);
  const count = (pick) => data.tracks.filter(pick).length;
  assert.equal(count((t) => t.state === "booked" && !t.factory), 2);
  assert.equal(count((t) => t.state === "working"), 1);
  assert.equal(count((t) => t.state === "ready"), 1);
  assert.equal(count((t) => t.state === "canceled"), 1);
  assert.equal(count((t) => t.factory), 1);
  assert.deepEqual(data.carChips.slice(0, 2).length, 2);
  assert.doesNotMatch(JSON.stringify(data), /01000000000|010-0000-0000/);
});

test("board op: 모르는 지점·틀린 날짜는 400", async () => {
  const dev = makeDev();
  assert.equal((await dev.devApi.run({ op: "board", shop: "nope" })).data.field, "shop");
  assert.equal((await dev.devApi.run({ op: "board", shop: "mokgam", date: "2026-02-30" })).data.field, "date");
  assert.equal((await dev.devApi.run({ op: "parse", shop: "mokgam", line: 3 })).data.field, "line");
});
