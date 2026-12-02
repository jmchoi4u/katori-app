/* 손님 카톡 문구 표(netlify/lib/customer-msgs.mjs) — docs/PLAYBOOK-board.md 6-3·6-5 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  CUSTOMER_BRAND, CUSTOMER_KINDS, CUSTOMER_VAR_MAX, customerButtonUrl, customerCell, customerDateText,
  customerSmsLink, customerTemplateMarkdown, customerTemplateText, customerValues, customerVariableNames,
  renderCustomerSms, renderCustomerText,
} from "../netlify/lib/customer-msgs.mjs";
import { publicView } from "../netlify/lib/track.mjs";

const APP = "https://app.example.test";
const TOKEN = "A".repeat(43);

// 6-5 손님 표 그대로 ("/"는 줄바꿈)
const TABLE = {
  cust_booked: ["예약 안내 / #{지점}에 예약이 잡혔어요 / 예약 시각: #{일시} / 차: #{차종} / 아래 버튼에서 진행 상황과 오시는 길을 볼 수 있어요", "예약 확인하기"],
  cust_started: ["작업 시작 안내 / 맡기신 #{차종} 작업을 시작했어요 / 지점: #{지점} / 진행 상황은 아래 버튼에서 볼 수 있어요", "진행 상황 보기"],
  cust_delayed: ["작업 지연 안내 / 맡기신 #{차종} 작업이 예상보다 늦어지고 있어요 / 사유: #{사유} / 바뀐 예상 시각은 아래 버튼에서 볼 수 있어요", "진행 상황 보기"],
  cust_done: ["작업 완료 안내 / 맡기신 #{차종} 작업이 끝났어요 / #{지점}에서 찾아가시면 돼요 / 오시는 길은 아래 버튼에서 볼 수 있어요", "오시는 길 보기"],
  cust_canceled: ["예약 취소 안내 / #{지점} #{일시} 예약이 취소됐어요 / 다시 예약하시려면 가게로 연락해 주세요", "예약 확인하기"],
  cust_restored: ["예약 확정 안내 / 취소됐던 #{지점} #{일시} 예약이 다시 잡혔어요 / 차: #{차종}", "예약 확인하기"],
  cust_picked: ["감사합니다 😊 / 소중한 #{차종} 차주님! 카토리에 믿고 맡겨 주셔서 진심으로 감사드립니다 🙏 / 오늘도 정말 좋은 하루 되세요 ☀️ / 짧은 리뷰를 남겨 주시면 저희에게 큰 힘이 됩니다 💛 / 아래 버튼에서 남겨 주실 수 있어요", "리뷰 남기기"],
  cust_remind: ["내일 예약 안내 🚗 / #{지점} 내일 예약을 알려 드려요 / 📅 #{일시} / 📍 #{주소} / 🚙 #{차종} / 오시는 길은 아래 버튼을 누르면 지도로 볼 수 있어요 / 내일 정성껏 준비해 두고 기다릴게요 😊", "예약 확인·지도 보기"],
};

const BANNED = ["최고", "최저가", "가장 싼", "전국에서 가장", "보장", "보상", "무제한", "모든 부담", "부담 ZERO", "책임집니다",
  "추가 비용 걱정 없이", "사고 걱정 없는", "면책금 0원"];
const LONG_NUMBER = /\d(?:[\s.-]?\d){6,}/;

// 2026-11-30(월) 11:00 한국 시간 = 02:00Z
const AT_11 = "2026-11-30T02:00:00.000Z";

function sampleView(extra = {}) {
  return {
    shop: { id: "mokgam", name: "금이점", does: "사고수리", phone: "010-0000-0000" },
    kind: "repair",
    car: "현대 쏘나타",
    state: "booked",
    scheduledAt: AT_11,
    canceledAt: null,
    delay: { note: "부품이 늦게 와요", at: AT_11 },
    ...extra,
  };
}

test("손님 종류는 8개이고 6-5 표와 글자까지 같다", () => {
  assert.deepEqual(Object.keys(CUSTOMER_KINDS), Object.keys(TABLE));
  for (const [kind, [body, button]] of Object.entries(TABLE)) {
    const expected = `[카토리] ${body.split(" / ").join("\n")}`;
    assert.equal(customerTemplateText(kind), expected, kind);
    assert.equal(CUSTOMER_KINDS[kind].button, button, kind);
  }
  assert.equal(CUSTOMER_BRAND, "[카토리] ");
});

test("문구에는 금액·전화번호·직원 변수가 없다", () => {
  const allowed = new Set(["지점", "일시", "차종", "사유", "주소"]); // 주소 = 가게 주소 (손님 정보 아님, 12/2)
  for (const kind of Object.keys(CUSTOMER_KINDS)) {
    for (const name of customerVariableNames(kind)) assert.ok(allowed.has(name), `${kind}: ${name}`);
  }
});

test("모르는 종류는 오류를 낸다", () => {
  assert.throws(() => customerTemplateText("track_booked"), /unknown customer kind/);
  assert.throws(() => customerTemplateText("__proto__"), /unknown customer kind/);
});

test("일시 글은 한국 시간 '11월 30일(월) 오전 11시' 꼴이다", () => {
  assert.equal(customerDateText(AT_11), "11월 30일(월) 오전 11시");
  assert.equal(customerDateText("2026-11-30T05:30:00.000Z"), "11월 30일(월) 오후 2시 30분");
  assert.equal(customerDateText("2026-11-30T03:00:00.000Z"), "11월 30일(월) 오후 12시");
  // UTC로는 11월 30일 15시 30분이지만 한국은 12월 1일(화) 0시 30분
  assert.equal(customerDateText("2026-11-30T15:30:00.000Z"), "12월 1일(화) 오전 12시 30분");
  assert.equal(customerDateText(null), "");
  assert.equal(customerDateText("엉터리"), "");
});

test("한국 시간 0시 0분 0초 정각 예약은 시간 모름이라 날짜만 쓴다", () => {
  // 준비: 직원 앱은 "시간 모름" 예약을 그날 한국 0시 정각(UTC 전날 15시)으로 저장한다
  const timeUnknown = "2026-11-24T15:00:00.000Z"; // 한국 11월 25일(수) 0시
  // 실행·확인
  assert.equal(customerDateText(timeUnknown), "11월 25일(수)");
  assert.equal(customerValues("cust_booked", { ...sampleView(), scheduledAt: timeUnknown })["#{일시}"], "11월 25일(수)");
});

test("한국 0시라도 초나 밀리초가 있으면 시간 모름이 아니라 시각까지 쓴다", () => {
  assert.equal(customerDateText("2026-11-24T15:00:01.000Z"), "11월 25일(수) 오전 12시");
  assert.equal(customerDateText("2026-11-24T15:00:00.001Z"), "11월 25일(수) 오전 12시");
});

test("변수 값은 publicView 모양에서 만들고 문구에 있는 변수만 돌려준다", () => {
  const view = sampleView();
  assert.deepEqual(customerValues("cust_booked", view), { "#{지점}": "금이점", "#{일시}": "11월 30일(월) 오전 11시", "#{차종}": "현대 쏘나타" });
  assert.deepEqual(customerValues("cust_delayed", view), { "#{차종}": "현대 쏘나타", "#{사유}": "부품이 늦게 와요" });
  assert.deepEqual(customerValues("cust_delayed", view, { reason: "도장이 덜 말랐어요" })["#{사유}"], "도장이 덜 말랐어요");
});

test("채운 본문은 표 문구에 값을 넣은 글이다", () => {
  const text = renderCustomerText("cust_booked", customerValues("cust_booked", sampleView()));
  assert.equal(text, "[카토리] 예약 안내\n금이점에 예약이 잡혔어요\n예약 시각: 11월 30일(월) 오전 11시\n차: 현대 쏘나타\n아래 버튼에서 진행 상황과 오시는 길을 볼 수 있어요");
  assert.match(renderCustomerText("cust_started", {}), /맡기신 — 작업을/); // 빠진 값은 "—"
});

test("값이 비면 '—'이고 예약 시각이 없으면 일시도 '—'다", () => {
  const values = customerValues("cust_canceled", sampleView({ scheduledAt: null, shop: undefined }));
  assert.deepEqual(values, { "#{지점}": "—", "#{일시}": "—" });
});

test("변수 한 칸은 40글자에서 자른다", () => {
  const long = "가".repeat(60);
  const cell = customerCell(long);
  assert.equal([...cell].length, CUSTOMER_VAR_MAX);
  assert.ok(cell.endsWith("…"));
  assert.equal(customerCell("가".repeat(40)), "가".repeat(40));
  const values = customerValues("cust_delayed", sampleView({ car: long }), { reason: long });
  for (const v of Object.values(values)) assert.ok([...v].length <= 40);
});

test("값 속의 긴 숫자와 줄바꿈은 지운다", () => {
  assert.equal(customerCell("쏘나타 010-0000-0000"), "쏘나타");
  assert.equal(customerCell("부품\n늦음"), "부품 늦음");
  assert.equal(customerCell("12가3456 쏘나타"), "12가3456 쏘나타"); // 번호판 꼴은 긴 숫자가 아님
});

test("publicView 줄 원본의 금액·번호·직원 이름은 글에 안 들어간다", () => {
  const at = new Date(Date.parse(AT_11)).toISOString();
  const row = {
    id: "MARK-ID", shop: "geumi", kind: "repair", car: "현대 쏘나타 01000000000", plate: "12가3456",
    steps: ["in", "check", "body", "paint", "finish", "ready"], stage: "check", events: [],
    eta: null, delay_note: "부품이 늦어요 010-0000-0000", delay_at: at, note: "", memo: "MARK-MEMO",
    staff_id: "MARK-STAFF", created_at: at, updated_at: at, closed_at: null, hidden_at: null,
    scheduled_at: at, price_won: 990000, customer_phone: "01000000000", level: 2, job: "MARK-JOB",
    factory: false, staff_name: "MARK-STAFF-NAME", cust_msgs: { booked: at },
  };
  const view = publicView(row);
  for (const kind of Object.keys(CUSTOMER_KINDS)) {
    const text = renderCustomerText(kind, customerValues(kind, view));
    assert.doesNotMatch(text, /MARK-|990000|990,000|01000000000|0000-0000/, kind);
    assert.doesNotMatch(text, LONG_NUMBER, kind);
  }
});

test("모든 종류의 템플릿·채운 글·문자 글에 금지어가 없다", () => {
  for (const kind of Object.keys(CUSTOMER_KINDS)) {
    const values = customerValues(kind, sampleView());
    const texts = [customerTemplateText(kind), renderCustomerText(kind, values), CUSTOMER_KINDS[kind].button];
    for (const text of texts) for (const word of BANNED) assert.ok(!text.includes(word), `${kind}: ${word}`);
  }
});

test("알림톡 버튼 주소는 <손님앱>/t/?k=#{토큰} 이다", () => {
  assert.equal(customerButtonUrl(APP), `${APP}/t/?k=#{토큰}`);
  assert.equal(customerButtonUrl(`${APP}/`), `${APP}/t/?k=#{토큰}`);
});

test("문자 링크는 <손님앱>/t/#<토큰> 이고 이상한 토큰은 막는다", () => {
  assert.equal(customerSmsLink(`${APP}/`, TOKEN), `${APP}/t/#${TOKEN}`);
  assert.throws(() => customerSmsLink(APP, ""), /bad token/);
  assert.throws(() => customerSmsLink(APP, "a b"), /bad token/);
  assert.throws(() => customerSmsLink(APP, "x/../y"), /bad token/);
});

test("문자 글은 알림톡 본문 + 마지막 줄 '버튼 이름: 링크' 이다", () => {
  const values = customerValues("cust_done", sampleView());
  const sms = renderCustomerSms("cust_done", values, { appUrl: APP, token: TOKEN });
  assert.equal(sms, `${renderCustomerText("cust_done", values)}\n오시는 길 보기: ${APP}/t/#${TOKEN}`);
  assert.ok(!sms.includes("?k="));
});

test("검수 제출용 마크다운에 8개 종류의 본문·버튼이 글자 그대로 있다", () => {
  const md = customerTemplateMarkdown(APP);
  for (const [kind, spec] of Object.entries(CUSTOMER_KINDS)) {
    assert.ok(md.includes(`### \`${kind}\` — ${spec.name}`), kind);
    assert.ok(md.includes(`\`\`\`text\n${customerTemplateText(kind)}\n\`\`\``), kind);
    assert.ok(md.includes(`**${spec.button}** → \`${APP}/t/?k=#{토큰}\``), kind);
  }
  for (const word of BANNED) assert.ok(!md.includes(word), word);
});

test("모듈에는 import·fetch·지금 시각 읽기가 없다", () => {
  const source = readFileSync(new URL("../netlify/lib/customer-msgs.mjs", import.meta.url), "utf8");
  assert.doesNotMatch(source, /^\s*import\b/m);
  assert.doesNotMatch(source, /\bimport\s*\(/);
  assert.doesNotMatch(source, /\bfetch\s*\(/);
  assert.doesNotMatch(source, /Date\.now\(|new Date\(\s*\)/);
});

test("찾아가심 감사(cust_picked)는 이름이 '찾아가심 감사'이고 차종 변수만 쓴다 (대표 요청: 불편한 점 줄 뺌)", () => {
  assert.equal(CUSTOMER_KINDS.cust_picked.name, "찾아가심 감사");
  assert.deepEqual(customerVariableNames("cust_picked"), ["차종"]);
});

test("찾아가심 감사 문자는 다른 종류처럼 마지막 줄이 '리뷰 남기기: 손님 링크'이다", () => {
  const values = customerValues("cust_picked", sampleView());
  const sms = renderCustomerSms("cust_picked", values, { appUrl: APP, token: TOKEN });
  assert.ok(sms.startsWith("[카토리] 감사합니다 😊\n소중한 현대 쏘나타 차주님! 카토리에"));
  assert.ok(sms.includes("오늘도 정말 좋은 하루 되세요 ☀️"));
  assert.ok(!sms.includes("불편한 점"), "대표 요청으로 뺀 줄");
  assert.ok(sms.endsWith(`\n리뷰 남기기: ${APP}/t/#${TOKEN}`));
});

test("찾아가심 감사 문자는 LMS 한 통(2000바이트) 안에 넉넉히 든다", () => {
  const long = "가".repeat(100);
  const values = customerValues("cust_picked", sampleView({ car: long, shop: { name: long } }));
  const sms = renderCustomerSms("cust_picked", values, { appUrl: APP, token: TOKEN });
  assert.ok(Buffer.byteLength(sms, "utf8") < 1000, String(Buffer.byteLength(sms, "utf8")));
});

/* ── 전날 확인(cust_remind) — 노쇼 줄이기, 손님을 재촉하지 않는 말투 ── */

test("전날 확인(cust_remind)은 이름이 '내일 예약 안내'이고 지점·일시·주소·차종 변수를 쓴다 (12/2 주소·지도 추가)", () => {
  assert.equal(CUSTOMER_KINDS.cust_remind.name, "내일 예약 안내");
  assert.deepEqual(customerVariableNames("cust_remind"), ["지점", "일시", "주소", "차종"]);
});

test("전날 확인의 주소는 가게 주소, 없으면 지점 이름으로 채운다 (빈 칸 '—' 없음)", () => {
  const withAddr = customerValues("cust_remind", sampleView({ shop: { id: "mokgam", name: "금이점", address: "경기 시흥시 시험길 1" } }));
  assert.equal(withAddr["#{주소}"], "경기 시흥시 시험길 1");
  assert.equal(customerValues("cust_remind", sampleView())["#{주소}"], "금이점");
});

test("전날 확인 문자는 시각·주소·차를 알려 주고 마지막 줄이 '예약 확인·지도 보기: 손님 링크'이다", () => {
  // 준비
  const values = customerValues("cust_remind", sampleView());
  // 실행
  const sms = renderCustomerSms("cust_remind", values, { appUrl: APP, token: TOKEN });
  // 확인
  assert.ok(sms.startsWith("[카토리] 내일 예약 안내 🚗\n금이점 내일 예약을 알려 드려요\n📅 11월 30일(월) 오전 11시\n📍 금이점\n🚙 현대 쏘나타"), sms);
  assert.ok(sms.includes("내일 정성껏 준비해 두고 기다릴게요"));
  assert.ok(!sms.includes("바꿀 수 있어요"), "취소·변경을 권하지 않음 (12/2)");
  assert.ok(sms.endsWith(`\n예약 확인·지도 보기: ${APP}/t/#${TOKEN}`));
});

test("전날 확인 글에 손님을 탓하거나 재촉하는 말이 없다", () => {
  const text = customerTemplateText("cust_remind");
  for (const word of ["노쇼", "꼭", "반드시", "위약", "불이익", "취소됩니다", "늦지"]) assert.ok(!text.includes(word), word);
});

test("시간 모름 예약의 전날 확인은 예약 시각 칸에 날짜만 쓴다", () => {
  // 준비: 한국 11월 25일(수) 0시 정각 = 시간 모름
  const values = customerValues("cust_remind", sampleView({ scheduledAt: "2026-11-24T15:00:00.000Z" }));
  // 실행
  const text = renderCustomerText("cust_remind", values);
  // 확인
  assert.ok(text.includes("\n📅 11월 25일(수)\n"), text);
});
