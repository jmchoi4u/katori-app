/* 단계 묶음 — 일의 종류(kind)마다 차가 거치는 단계를 순서대로 적어 둔다.
 * 손님 화면에 그대로 나가는 글(name·now)이 여기 있으니, 쉬운 해요체로 쓴다.
 * 단계를 고치면 docs/API.md 3절도 같이 고친다(화면 쪽이 그 문서를 보고 만든다).
 *
 * booked(예약)는 줄마다 있을 수도 없을 수도 있다: 예약으로 만든 줄은 steps[0]이 "booked",
 * 차가 바로 들어온 줄(옛 방식)은 steps[0]이 "in"이다. */

const BOOKED_STEP = "booked";
const FIRST_STEP = "in"; // "차가 들어온 첫 단계"
const LAST_STEP = "ready";

// 뺄 수 없는 단계
const FIXED_STEPS = [BOOKED_STEP, FIRST_STEP, LAST_STEP];

// 모든 종류가 같은 단계는 한 번만 적는다
const BOOKED = { id: "booked", name: "예약", now: "예약됐어요" };
const IN_STEP = { id: "in", name: "입고", now: "차가 가게에 들어왔어요" };
const FINISH_STEP = { id: "finish", name: "마무리", now: "마무리하고 꼼꼼히 살펴보고 있어요" };
const READY_STEP = { id: "ready", name: "준비 끝", now: "다 됐어요. 찾으러 오시면 돼요" };

export const STAGE_SETS = {
  repair: {
    kindName: "사고수리·정비",
    steps: [
      BOOKED,
      IN_STEP,
      { id: "check", name: "점검", now: "어디를 고칠지 살펴보고 있어요" },
      { id: "body", name: "수리", now: "지금 수리하고 있어요" },
      { id: "paint", name: "도장", now: "지금 도장하고 있어요" },
      FINISH_STEP,
      READY_STEP,
    ],
  },
  wash: {
    kindName: "세차·디테일링",
    steps: [
      BOOKED,
      IN_STEP,
      { id: "work", name: "작업 중", now: "지금 작업하고 있어요" },
      { id: "ready", name: "다 됐어요", now: "다 됐어요. 찾으러 오시면 돼요" },
    ],
    // 옛 세차 줄(in, inside, outside, finish, ready)을 그리려고만 남겨 둔다. 새 줄에는 안 쓴다.
    legacy: [
      { id: "inside", name: "실내", now: "차 안을 닦고 있어요" },
      { id: "outside", name: "외부", now: "차 겉을 씻고 있어요" },
      FINISH_STEP,
    ],
  },
  wrap: {
    kindName: "랩핑·PPF",
    steps: [
      BOOKED,
      IN_STEP,
      { id: "prep", name: "준비", now: "필름 붙일 곳을 깨끗이 준비하고 있어요" },
      { id: "apply", name: "시공", now: "필름을 붙이고 있어요" },
      FINISH_STEP,
      READY_STEP,
    ],
  },
};

export function isKind(kind) {
  return typeof kind === "string" && Object.hasOwn(STAGE_SETS, kind);
}

export function kindName(kind) {
  return STAGE_SETS[kind].kindName;
}

// 단계 id 하나의 이름·설명. steps → legacy 순으로 찾고, 모르는 id면 null
export function findStep(kind, stepId) {
  const set = STAGE_SETS[kind];
  const found = set.steps.find((step) => step.id === stepId)
    || (set.legacy || []).find((step) => step.id === stepId);
  return found || null;
}

/* 건을 만들 때 쓸 단계 id 목록(legacy는 안 씀). skip에 적은 단계는 뺀다.
 * booked·in·ready는 뺄 수 없고, 그 kind에 없는 id를 적으면 null을 돌려준다(부른 쪽이 400으로).
 * booked: false면 예약 단계를 뺀 목록(차가 바로 들어온 줄). */
export function pickSteps(kind, skip = [], { booked = true } = {}) {
  const allIds = STAGE_SETS[kind].steps.map((step) => step.id);
  for (const id of skip) {
    if (!allIds.includes(id)) return null;
    if (FIXED_STEPS.includes(id)) return null;
  }
  return allIds.filter((id) => !skip.includes(id) && (booked || id !== BOOKED_STEP));
}

export { BOOKED_STEP, FIRST_STEP, LAST_STEP };
