import { test } from "node:test";
import assert from "node:assert/strict";
import { BOOKED_STEP, FIRST_STEP, LAST_STEP, STAGE_SETS, findStep, isKind, pickSteps } from "../netlify/lib/stages.mjs";
import { SHOPS } from "../netlify/lib/shops.mjs";

// 손님에게 나가는 글에 쓰면 안 되는 말(광고·약속처럼 보이는 말)
const BANNED_WORDS = [
  "최고", "최저가", "가장 싼", "전국에서 가장", "보장", "보상", "무제한", "모든 부담", "부담 ZERO",
  "책임집니다", "추가 비용 걱정 없이", "사고 걱정 없는", "면책금 0원",
];

// 옛 줄을 그릴 때도 손님에게 나가니 legacy 단계 글도 같이 본다
const allSteps = () => Object.values(STAGE_SETS).flatMap((set) => [...set.steps, ...(set.legacy || [])]);

test("API.md 3절과 같은 단계 순서", () => {
  const ids = (kind) => STAGE_SETS[kind].steps.map((step) => step.id);
  assert.deepEqual(ids("repair"), ["booked", "in", "check", "body", "paint", "finish", "ready"]);
  assert.deepEqual(ids("wash"), ["booked", "in", "work", "ready"]);
  assert.deepEqual(ids("wrap"), ["booked", "in", "prep", "apply", "finish", "ready"]);
  assert.equal(STAGE_SETS.repair.kindName, "사고수리·정비");
  assert.equal(STAGE_SETS.wash.kindName, "세차·디테일링");
  assert.equal(STAGE_SETS.wrap.kindName, "랩핑·PPF");
});

test("손님에게 나가는 설명(now)은 해요체로 끝난다", () => {
  for (const step of allSteps()) {
    assert.match(step.now, /요\.?$/, `${step.id}: ${step.now}`);
  }
});

test("손님에게 나가는 글에 금지어가 없다", () => {
  const texts = [
    ...allSteps().flatMap((step) => [step.name, step.now]),
    ...Object.values(STAGE_SETS).map((set) => set.kindName),
    ...Object.values(SHOPS).flatMap((shop) => [shop.name, shop.does]),
  ];
  for (const text of texts) {
    for (const word of BANNED_WORDS) assert.ok(!text.includes(word), `"${text}"에 "${word}"`);
  }
});

test("새 단계 글: 예약·작업 중·세차의 다 됐어요", () => {
  assert.deepEqual(findStep("repair", "booked"), { id: "booked", name: "예약", now: "예약됐어요" });
  assert.deepEqual(findStep("wash", "work"), { id: "work", name: "작업 중", now: "지금 작업하고 있어요" });
  assert.deepEqual(findStep("wash", "ready"), { id: "ready", name: "다 됐어요", now: "다 됐어요. 찾으러 오시면 돼요" });
  assert.equal(findStep("repair", "ready").name, "준비 끝");
  assert.equal(BOOKED_STEP, "booked");
  assert.equal(FIRST_STEP, "in");
  assert.equal(LAST_STEP, "ready");
});

test("단계 빼기: 중간 단계는 빠지고, 예약·입고·끝·없는 단계는 못 뺀다", () => {
  assert.deepEqual(pickSteps("repair", ["paint"]), ["booked", "in", "check", "body", "finish", "ready"]);
  assert.equal(pickSteps("repair", ["booked"]), null);
  assert.equal(pickSteps("repair", ["in"]), null);
  assert.equal(pickSteps("repair", ["ready"]), null);
  assert.equal(pickSteps("wash", ["paint"]), null); // 세차에는 도장이 없다
});

test("단계 빼기: booked: false면 예약 단계 없이 입고부터", () => {
  assert.deepEqual(pickSteps("wash", [], { booked: false }), ["in", "work", "ready"]);
  assert.deepEqual(pickSteps("repair", ["paint"], { booked: false }), ["in", "check", "body", "finish", "ready"]);
});

test("옛 세차 단계는 findStep으로 찾히지만 새로 만들 때는 못 고른다", () => {
  assert.equal(findStep("wash", "inside").name, "실내");
  assert.equal(findStep("wash", "outside").name, "외부");
  assert.equal(findStep("wash", "finish").name, "마무리");
  assert.equal(pickSteps("wash", ["inside"]), null);
  assert.ok(!pickSteps("wash").includes("inside"));
});

test("kind와 단계 찾기", () => {
  assert.ok(isKind("wash"));
  assert.equal(isKind("toString"), false); // 객체에 원래 있는 이름에 속지 않는다
  assert.equal(findStep("wrap", "apply").name, "시공");
  assert.equal(findStep("wrap", "paint"), null);
});
