/* board-line.mjs 한 줄 풀이 테스트 — docs/PLAYBOOK-board.md 4-3 표(1~52), 11-1 표(53~64), 11-7 표(65~75).
 * 금액은 전부 지어낸 값, 전화번호는 01000000000 꼴만. */

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  formatPhone, guessClasses, parseBoardLine, toBoardLine, toCreateInput,
} from "../netlify/lib/board-line.mjs";
import { hasLongNumber } from "../netlify/lib/track.mjs";

const TODAY = "2026-11-30";
const parse = (text, opts = {}) => parseBoardLine(text, { today: TODAY, shop: "geumi", ...opts });

// 표에 "안 적은 칸은 기본값"
const DEFAULTS = { job: "", level: null, priceMan: null, factory: false, phone: null, plate: "" };
function expectFields(result, expected) {
  for (const [key, value] of Object.entries({ ...DEFAULTS, ...expected })) {
    assert.deepEqual(result[key], value, `칸 ${key}`);
  }
}

// ── 4-3 표 1~48 ──
const ROWS = [
  [1, "5:30 니로", { ok: true, date: TODAY, time: "17:30", car: "니로", kind: "wash" }, { date: "none", kind: "guess" }],
  [2, "10:00 X6 세차 랩핑", { ok: true, time: "10:00", car: "X6", job: "세차 랩핑", kind: "wrap" }, { kind: "guess" }],
  [3, "11:00 카니발 13", { ok: true, time: "11:00", car: "카니발", priceMan: 13 }, { price: "sure" }],
  [4, "12:30 G90", { ok: true, time: "12:30", car: "G90" }],
  [5, "2:00 7시리즈 공", { ok: true, time: "14:00", car: "7시리즈", factory: true }],
  [6, "11.30 11시 카니발 레벨2", { ok: true, date: "2026-11-30", time: "11:00", car: "카니발", level: 2, kind: "wash" }, { date: "sure", kind: "sure" }],
  [7, "12.1 2시 반 쏘렌토 레벨3 15", { ok: true, date: "2026-12-01", time: "14:30", car: "쏘렌토", level: 3, priceMan: 15 }],
  [8, "오후 1시 K8 실내세차 8", { ok: true, time: "13:00", car: "K8", job: "실내세차", priceMan: 8 }],
  [9, "오전 7시 i7 광택", { ok: true, time: "07:00", car: "i7", job: "광택" }, { time: "sure" }],
  [10, "7:30 4시리즈", { ok: true, time: "19:30", car: "4시리즈" }, { time: "guess" }],
  [11, "8:00 GLE 세차 7", { ok: true, time: "08:00", car: "GLE", job: "세차", priceMan: 7 }, { time: "guess" }],
  [12, "12:00 모닝 5.5", { ok: true, time: "12:00", car: "모닝", priceMan: 5.5 }],
  [13, "14:20 스타리아 실내 크리닝 12", { ok: true, time: "14:20", car: "스타리아", job: "실내 크리닝", priceMan: 12 }],
  [14, "3시 아이오닉 5", { ok: true, time: "15:00", car: "아이오닉 5", priceMan: null }],
  [15, "3시 아이오닉 5 9", { ok: true, car: "아이오닉 5", priceMan: 9 }],
  [16, "10:30 BMW 520", { ok: true, car: "BMW 520", priceMan: null }],
  [17, "10:30 BMW 520 13", { ok: true, car: "BMW 520", priceMan: 13 }],
  [18, "1:00 카니발 PPF 350", { ok: true, time: "13:00", car: "카니발", job: "PPF", priceMan: 350, kind: "wrap" }, { price: "guess", kind: "sure" }],
  [19, "4:00 포터 2 공장", { ok: true, time: "16:00", car: "포터 2", factory: true, priceMan: null }],
  [20, "9:00 G80 13만", { ok: true, time: "09:00", car: "G80", priceMan: 13 }, { price: "sure" }],
  [21, "9:00 G80 130,000원", { ok: true, car: "G80", priceMan: 13 }, { price: "sure" }],
  [22, "내일 10시 GV70 레벨1", { ok: true, date: "2026-12-01", time: "10:00", car: "GV70", level: 1 }],
  [23, "1.3 10:00 쏘나타 세차", { ok: true, date: "2027-01-03", time: "10:00", car: "쏘나타", job: "세차" }],
  [24, "5.30 니로", { ok: true, date: TODAY, time: "17:30", car: "니로" }, { date: "none", time: "guess" }],
  [25, "11/30 오후 5시 30분 팰리세이드 유리막 25", { ok: true, time: "17:30", car: "팰리세이드", job: "유리막", priceMan: 25 }],
  [26, "10시30분 투싼 레벨 2 6", { ok: true, time: "10:30", car: "투싼", level: 2, priceMan: 6 }],
  [27, "19:00 K5 세차", { ok: true, time: "19:00", car: "K5", job: "세차" }, { time: "sure" }],
  [28, "오후 12시 반 레이", { ok: true, time: "12:30", car: "레이" }],
  [30, "10:00 12가3456 쏘렌토 레벨2", { ok: true, plate: "12가3456", car: "쏘렌토", level: 2 }],
  [31, "10:00 X6 13 세차", { ok: true, car: "X6", priceMan: 13, job: "세차" }],
  [32, "2:00 7시리즈 공 13", { ok: true, car: "7시리즈", factory: true, priceMan: 13 }],
  [33, "10:00 카니발 세차 13 15", { ok: true, car: "카니발", job: "세차", priceMan: 15, leftover: ["13"], warnings: ["extra_number"] }, { price: "guess" }],
  [34, "11:00 카니발 13 010-0000-0000", { ok: true, car: "카니발", priceMan: 13, phone: "01000000000" }, { phone: "sure" }],
  [35, "11:00 카니발 01000000000 레벨2", { ok: true, car: "카니발", phone: "01000000000", level: 2, priceMan: null }],
  [36, "11:00 카니발 010 0000 0000", { ok: true, car: "카니발", phone: "01000000000", priceMan: null, leftover: [] }],
  [37, "+82 10-0000-0000 11:00 카니발", { ok: true, phone: "01000000000", time: "11:00", car: "카니발" }],
  [38, "11시 카니발 +821000000000", { ok: true, car: "카니발", phone: "01000000000" }],
  [39, "2:00 7시리즈 공 010-0000-0000", { ok: true, factory: true, phone: "01000000000" }],
  [40, "10:00 카니발 031-000-0000", { ok: false, phone: null, warnings: ["long_number"] }],
  [41, "니로", { ok: false, time: null, car: "니로", warnings: ["no_time"] }],
  [42, "5:30", { ok: false, car: "", warnings: ["no_car"] }],
  [43, "   ", { ok: false, warnings: ["empty"] }],
  [44, "25:00 카니발", { ok: false, time: null, leftover: ["25:00"] }],
  [45, "G90 다시 오신다", { ok: false, warnings: ["no_time"] }],
  [46, "ㅋㅋㅋ 내일 봬요", { ok: false, warnings: ["no_time"] }],
];

for (const [no, line, expected, conf = {}] of ROWS) {
  test(`${no}번: "${line}"을 표대로 읽는다`, () => {
    const result = parse(line);
    expectFields(result, expected);
    for (const [key, value] of Object.entries(conf)) assert.equal(result.conf[key], value, `conf.${key}`);
  });
}

test("12번: 5.5만 원은 toCreateInput에서 priceWon 55000이 된다", () => {
  assert.equal(toCreateInput(parse("12:00 모닝 5.5"), "geumi").priceWon, 55000);
});

test("29번: 앞 기호와 빈칸이 많아도 3번과 같은 결과다", () => {
  assert.deepEqual(parse("-  11:00   카니발   13 "), parse("11:00 카니발 13"));
});

test("34번: 번호를 뺀 뒤 차·일·남은 조각에 0이 이어진 조각이 없다", () => {
  const result = parse("11:00 카니발 13 010-0000-0000");
  assert.doesNotMatch([result.car, result.job, ...result.leftover].join(" "), /00/);
});

test("39번: 공장차에 번호가 있으면 toCreateInput이 번호를 빼고 factory_phone을 알린다", () => {
  const result = parse("2:00 7시리즈 공 010-0000-0000");
  assert.equal(result.ok, true);
  assert.ok(result.warnings.includes("factory_phone"));
  assert.equal(toCreateInput(result, "geumi").phone, null);
});

test("44번: 25시는 bad_time이다", () => {
  assert.ok(parse("25:00 카니발").warnings.includes("bad_time"));
});

test("47번: 차 이름이 41자면 too_long이다", () => {
  const result = parse(`10:00 ${"가".repeat(41)}`);
  assert.equal(result.ok, false);
  assert.deepEqual(result.warnings, ["too_long"]);
});

test("48번: 목감 지점(정비소)에서 일 낱말이 없으면 종류는 repair(guess)다", () => {
  const result = parse("11:00 카니발 13", { shop: "mokgam" });
  assert.equal(result.kind, "repair");
  assert.equal(result.conf.kind, "guess");
});

test("49번: toBoardLine은 오늘 줄을 날짜 없이 칠판 꼴로 쓴다", () => {
  const line = toBoardLine({ date: TODAY, time: "11:00", car: "카니발", level: 2, priceWon: 130000 }, { today: TODAY });
  assert.equal(line, "11:00 카니발 레벨2 13");
});

test("50번: toBoardLine은 다른 날 줄에 M.D를 붙이고 번호·번호판은 안 쓴다", () => {
  const fields = { date: "2026-12-01", time: "14:30", car: "쏘렌토", factory: true, phone: "01000000000", plate: "12가3456" };
  const line = toBoardLine(fields, { today: TODAY });
  assert.equal(line, "12.1 2:30 쏘렌토 공");
  assert.equal(hasLongNumber(line), false);
  assert.doesNotMatch(line, /3456/);
});

test("50번: toBoardLine은 scheduledAt(ISO)도 한국 시각으로 읽는다", () => {
  const line = toBoardLine({ scheduledAt: "2026-12-01T05:30:00.000Z", car: "쏘렌토", factory: true }, { today: TODAY });
  assert.equal(line, "12.1 2:30 쏘렌토 공");
});

test("51번: formatPhone은 치는 중에도 하이픈을 넣는다", () => {
  assert.equal(formatPhone("01000000000"), "010-0000-0000");
  assert.equal(formatPhone("0100000"), "010-0000");
});

test("52번: 1~40번 결과의 차·일·남은 조각에 긴 숫자가 없다(40번 제외)", () => {
  const lines = ROWS.filter(([no]) => no <= 39).map(([, line]) => line);
  lines.push("-  11:00   카니발   13 ", "12:00 모닝 5.5");
  for (const line of lines) {
    const r = parse(line);
    assert.equal(hasLongNumber([r.car, r.job, ...r.leftover].join(" ")), false, line);
  }
});

test("파일에 import가 한 줄도 없고 지금 시각을 읽지 않는다", () => {
  const source = readFileSync(new URL("../netlify/lib/board-line.mjs", import.meta.url), "utf8");
  assert.doesNotMatch(source, /^\s*import[\s{*"']/m);
  assert.doesNotMatch(source, /\bimport\s*\(/);
  assert.doesNotMatch(source, /Date\.now|new Date\(\s*\)|performance\.now/);
});

test("toCreateInput은 날짜·시각을 +09:00 ISO로 바꾼다", () => {
  const input = toCreateInput(parse("내일 10시 GV70 레벨1"), "geumi");
  assert.equal(input.scheduledAt, "2026-12-01T01:00:00.000Z");
  assert.equal(input.shop, "geumi");
  assert.equal(input.kind, "wash");
});

// ── 11-1: 연습 가격표(전부 지어낸 값) ──
const MODELS = [
  { name: "카니발", classes: { A: "a_van", B: "b_xl" } },
  { name: "G80", classes: { A: "a_large", B: "b_large" } },
];
const PRICE_LIST = {
  classSets: [
    { id: "A", name: "세차용", classes: [{ id: "a_mid", name: "세단 중형" }, { id: "a_large", name: "세단 대형" }, { id: "a_van", name: "SUV 승합" }] },
    { id: "B", name: "실내용", classes: [{ id: "b_large", name: "대형" }, { id: "b_xl", name: "특대형" }] },
  ],
  main: [
    { id: "lv1", name: "레벨1", level: 1, classSet: "A", prices: { a_mid: 20000, a_large: 30000, a_van: 40000 } },
    { id: "lv2", name: "레벨2", level: 2, classSet: "A", prices: { a_mid: 60000, a_large: 70000, a_van: 80000 } },
    { id: "inside", name: "실내", classSet: "B", prices: { b_large: 50000, b_xl: 60000 } },
    { id: "glass", name: "유리막", classSet: "B", prices: { b_large: 100000 } },
  ],
  addons: [
    { id: "engine", name: "엔진룸", priceWon: 10000 },
    { id: "seat", name: "시트 클리닝", priceWon: 20000 },
  ],
  models: MODELS,
};
const parseList = (text, opts = {}) => parse(text, { priceList: PRICE_LIST, ...opts });

test("53번: 레벨2는 가격표 항목이 되고 차급을 맞혀 합계가 금액이 된다", () => {
  const r = parseList("11시 카니발 레벨2");
  assert.deepEqual(r.itemIds, ["lv2"]);
  assert.deepEqual(r.classes, { A: "a_van", B: "b_xl" }); // classes는 늘 guessClasses 결과 전체
  assert.equal(r.conf.class, "guess");
  assert.equal(r.priceMan, 8);
  assert.equal(r.priceFrom, "list");
});

test("54번: 친 숫자가 가격표 합계를 이긴다", () => {
  const r = parseList("11시 카니발 레벨2 15");
  assert.deepEqual(r.itemIds, ["lv2"]);
  assert.equal(r.priceMan, 15);
  assert.equal(r.priceFrom, "typed");
});

test("55번: 추가 항목 금액이 합계에 더해진다", () => {
  const r = parseList("11시 카니발 레벨2 엔진룸");
  assert.deepEqual(r.itemIds, ["lv2", "engine"]);
  assert.equal(r.priceMan, 9);
});

test("56번: 이름이 같은 항목을 고르고 묶음 B 차급 금액을 쓴다", () => {
  const r = parseList("2시 G80 유리막");
  assert.deepEqual(r.itemIds, ["glass"]);
  assert.deepEqual(r.classes, { A: "a_large", B: "b_large" });
  assert.equal(r.priceMan, 10);
});

test("57번: 두 낱말 이름(시트 클리닝)도 맞춘다", () => {
  const r = parseList("2시 G80 실내 시트 클리닝");
  assert.deepEqual(r.itemIds, ["inside", "seat"]);
  assert.equal(r.priceMan, 7);
});

test("58번: 그 차급 칸이 비어 있으면 금액은 null이다", () => {
  const r = parseList("11시 카니발 유리막");
  assert.deepEqual(r.itemIds, ["glass"]);
  assert.equal(r.priceMan, null);
});

test("59번: 가격표가 없으면 2판 전 동작 그대로다", () => {
  const r = parse("11시 카니발 레벨2");
  assert.deepEqual(r.itemIds, []);
  assert.equal(r.priceMan, null);
});

test("60번: 표에 없는 차는 차급을 못 맞혀 금액이 null이다", () => {
  const r = parseList("2:00 7시리즈 공 레벨1");
  assert.equal(r.factory, true);
  assert.deepEqual(r.itemIds, ["lv1"]);
  assert.deepEqual(r.classes, {});
  assert.equal(r.conf.class, "none");
  assert.equal(r.priceMan, null);
});

test("61번: 차 글 안에 이름이 들어 있으면 차급을 맞힌다", () => {
  const r = parseList("11시 흰색 카니발 하이리무진 레벨1");
  assert.deepEqual(r.classes, { A: "a_van", B: "b_xl" }); // 53번처럼 결과 전체
  assert.equal(r.priceMan, 4);
});

test("62번: 버튼 항목이 둘이면 뒤의 것은 남은 조각 + extra_item", () => {
  const r = parseList("11시 카니발 레벨2 레벨1");
  assert.deepEqual(r.itemIds, ["lv2"]);
  assert.deepEqual(r.leftover, ["레벨1"]);
  assert.deepEqual(r.warnings, ["extra_item"]);
});

test("63번: 가격표에 없는 레벨은 항목이 안 되고 레벨 칸만 남는다", () => {
  const r = parseList("11시 카니발 레벨4");
  assert.deepEqual(r.itemIds, []);
  assert.equal(r.level, 4);
  assert.equal(r.priceMan, null);
});

test("64번: guessClasses는 빈칸·대소문자를 무시하고 못 맞히면 빈 객체다", () => {
  assert.deepEqual(guessClasses("g 80", MODELS), MODELS[1].classes);
  assert.deepEqual(guessClasses("쏘나타", MODELS), {});
});

// ── 11-7: 줄 표시 ──
const TAG_ROWS = [
  [65, "2:00 쏘렌토 AS", { ok: true, time: "14:00", car: "쏘렌토", tags: ["as"], priceMan: null }],
  [66, "3시 K5 레벨1 현금", { ok: true, time: "15:00", car: "K5", level: 1, tags: ["cash"] }],
  [67, "10시 모닝 써", { ok: true, time: "10:00", car: "모닝", tags: ["free"] }],
  [68, "4시 스타렉스 직원", { ok: true, time: "16:00", car: "스타렉스", tags: ["staff"] }],
  [70, "2:00 쏘렌토 as 엔진룸 2", { tags: ["as"], job: "엔진룸", priceMan: 2 }],
  [71, "5시 레이 에이에스 현금", { tags: ["as", "cash"] }],
  [72, "1시 그랜저 서비스", { tags: ["free"], job: "" }],
  [73, "11시 AS", { ok: false, warnings: ["no_car"] }],
  [74, "3시 직원차 아반떼 세차 공", { factory: true, tags: ["staff"], car: "아반떼", job: "세차" }],
];

for (const [no, line, expected] of TAG_ROWS) {
  test(`${no}번: "${line}"의 줄 표시를 읽는다`, () => {
    const r = parse(line);
    for (const [key, value] of Object.entries(expected)) assert.deepEqual(r[key], value, `칸 ${key}`);
  });
}

test("69번: 직원차에 번호가 있으면 toCreateInput이 번호를 빼고 no_customer_phone을 알린다", () => {
  const r = parse("4시 스타렉스 직원 010-0000-0000");
  assert.deepEqual(r.tags, ["staff"]);
  assert.ok(r.warnings.includes("no_customer_phone"));
  assert.equal(toCreateInput(r, "geumi").phone, null);
});

test("75번: toBoardLine은 줄 표시를 칠판 글자로 쓴다", () => {
  assert.equal(toBoardLine({ date: TODAY, time: "14:00", car: "쏘렌토", tags: ["as", "cash"] }, { today: TODAY }), "2:00 쏘렌토 AS 현금");
});

// ── 11-13 말로 넣기(A2b): 받아쓰기의 한글 숫자 ──
const SPOKEN_ROWS = [
  ["열한 시 카니발 레벨 이", { ok: true, time: "11:00", car: "카니발", level: 2 }],
  ["한 시 니로", { ok: true, time: "13:00", car: "니로" }],
  ["한시 니로", { ok: true, time: "13:00", car: "니로" }],
  ["열두 시 모닝", { ok: true, time: "12:00", car: "모닝" }],
  ["열한시 반 투싼", { ok: true, time: "11:30", car: "투싼" }],
  ["오후 세 시 K5 세차", { ok: true, time: "15:00", car: "K5", job: "세차" }],
  ["두 시 30분 레이", { ok: true, time: "14:30", car: "레이" }],
  ["10시 쏘렌토 레벨일", { ok: true, car: "쏘렌토", level: 1 }],
  ["10시 쏘렌토 레벨 구", { ok: true, car: "쏘렌토", level: 9 }],
  ["11시 카니발 십삼만", { ok: true, car: "카니발", priceMan: 13 }],
  ["11시 카니발 오만", { ok: true, car: "카니발", priceMan: 5 }],
  ["11시 카니발 유리막 이십만", { ok: true, car: "카니발", job: "유리막", priceMan: 20 }],
  ["11시 카니발 삼십오만 원", { ok: true, car: "카니발", priceMan: 35, leftover: [] }],
  // 바꾸면 안 되는 것: 차 이름·낱말 속 한글 숫자
  ["열한 시 오피러스 구형 세차 레벨 이", { ok: true, time: "11:00", car: "오피러스 구형", job: "세차", level: 2 }],
  ["두 시 이클래스 일산 이천", { ok: true, time: "14:00", car: "이클래스 일산 이천", priceMan: null }],
  ["세 시 삼성 SM6 한 시간", { ok: true, time: "15:00", car: "삼성 SM6 한 시간" }],
  ["10시 쏘렌토 레벨 이클래스", { ok: true, car: "쏘렌토 레벨 이클래스", level: null }],
  ["10시 쏘렌토 만", { ok: true, car: "쏘렌토 만", priceMan: null }],
  ["네 시리즈", { ok: false, time: null, car: "네 시리즈", warnings: ["no_time"] }],
];

for (const [line, expected] of SPOKEN_ROWS) {
  test(`말로 넣기: "${line}"의 한글 숫자를 필요한 곳만 읽는다`, () => {
    const r = parse(line);
    for (const [key, value] of Object.entries(expected)) assert.deepEqual(r[key], value, `칸 ${key}`);
  });
}

// ── 오전 12시: 가게 시간(09~19)에 0시는 없으니 낮 12시로 보고 guess ──
test("오전 12시는 낮 12:00(guess)로 읽는다", () => {
  const r = parse("오전 12시 카니발");
  assert.equal(r.time, "12:00");
  assert.equal(r.conf.time, "guess");
});

test("오전 12:30은 12:30(guess)로 읽는다", () => {
  const r = parse("오전 12:30 카니발");
  assert.equal(r.time, "12:30");
  assert.equal(r.conf.time, "guess");
});

test("오후 12시는 12:00(sure) 그대로다", () => {
  const r = parse("오후 12시 카니발");
  assert.equal(r.time, "12:00");
  assert.equal(r.conf.time, "sure");
});

test("0:30과 24:00은 그대로 bad_time이다", () => {
  for (const line of ["0:30 카니발", "24:00 카니발"]) {
    const r = parse(line);
    assert.equal(r.time, null, line);
    assert.ok(r.warnings.includes("bad_time"), line);
  }
});

// ── 해 넘김: 60일 넘게 과거 → 다음 해, 300일 넘게 미래 → 지난해(guess) ──
test("1월 2일에 12.30을 치면 지난해 12월 30일(guess)이다", () => {
  const r = parse("12.30 10:00 카니발", { today: "2027-01-02" });
  assert.equal(r.date, "2026-12-30");
  assert.equal(r.conf.date, "guess");
});

test("딱 300일 뒤는 올해 그대로(sure), 301일 뒤는 지난해(guess)다", () => {
  const at300 = parse("10.29 10:00 카니발", { today: "2027-01-02" });
  assert.equal(at300.date, "2027-10-29");
  assert.equal(at300.conf.date, "sure");
  const at301 = parse("10.30 10:00 카니발", { today: "2027-01-02" });
  assert.equal(at301.date, "2026-10-30");
  assert.equal(at301.conf.date, "guess");
});

test("딱 60일 전은 올해 그대로, 61일 전은 다음 해(sure)다", () => {
  const at60 = parse("10.1 10:00 카니발");
  assert.equal(at60.date, "2026-10-01");
  assert.equal(at60.conf.date, "sure");
  const at61 = parse("9.30 10:00 카니발");
  assert.equal(at61.date, "2027-09-30");
  assert.equal(at61.conf.date, "sure");
});
