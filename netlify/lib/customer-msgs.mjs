/* 손님에게 가는 카톡(알림톡) 문구 — 원본은 이 표 하나(docs/PLAYBOOK-board.md 6-5 손님 표).
 * 직원 앱 사본: katori-staff-track/netlify/lib/app-customer-msgs.mjs. 시험장 미리보기도 이 표로 그린다.
 *
 * 지키는 것
 * - 순수 함수만. import 0개, 보내는 코드(fetch) 없음, "지금 시각"을 읽지 않음.
 * - 변수 값은 publicView(row) 결과에서만 만든다. 줄 원본(row)을 받지 않으니 금액·전화번호·직원 이름이 들어갈 길이 없다.
 * - 변수 한 칸은 40글자까지(넘으면 39글자 + "…"), 긴 숫자(7자리 이상)는 지운다.
 * - 글자 하나라도 바뀌면 알림톡이 거절되니, 솔라피에 등록할 글은 customerTemplateMarkdown()으로 뽑아 복사한다. */

export const CUSTOMER_BRAND = "[카토리] ";

// 키 = 솔라피 템플릿 이름 = STAFF_ALIMTALK_TEMPLATES 의 키. 정보성 글만, 버튼은 웹 링크 1개(모두 같은 손님 링크).
export const CUSTOMER_KINDS = Object.freeze({
  cust_booked: Object.freeze({
    name: "예약 안내",
    lines: Object.freeze(["예약 안내", "#{지점}에 예약이 잡혔어요", "예약 시각: #{일시}", "차: #{차종}", "아래 버튼에서 진행 상황과 오시는 길을 볼 수 있어요"]),
    button: "예약 확인하기",
  }),
  cust_started: Object.freeze({
    name: "작업 시작 안내",
    lines: Object.freeze(["작업 시작 안내", "맡기신 #{차종} 작업을 시작했어요", "지점: #{지점}", "진행 상황은 아래 버튼에서 볼 수 있어요"]),
    button: "진행 상황 보기",
  }),
  cust_delayed: Object.freeze({
    name: "작업 지연 안내",
    lines: Object.freeze(["작업 지연 안내", "맡기신 #{차종} 작업이 예상보다 늦어지고 있어요", "사유: #{사유}", "바뀐 예상 시각은 아래 버튼에서 볼 수 있어요"]),
    button: "진행 상황 보기",
  }),
  cust_done: Object.freeze({
    name: "작업 완료 안내",
    lines: Object.freeze(["작업 완료 안내", "맡기신 #{차종} 작업이 끝났어요", "#{지점}에서 찾아가시면 돼요", "오시는 길은 아래 버튼에서 볼 수 있어요"]),
    button: "오시는 길 보기",
  }),
  cust_canceled: Object.freeze({
    name: "예약 취소 안내",
    lines: Object.freeze(["예약 취소 안내", "#{지점} #{일시} 예약이 취소됐어요", "다시 예약하시려면 가게로 연락해 주세요"]),
    button: "예약 확인하기",
  }),
  cust_restored: Object.freeze({
    name: "예약 확정 안내",
    lines: Object.freeze(["예약 확정 안내", "취소됐던 #{지점} #{일시} 예약이 다시 잡혔어요", "차: #{차종}"]),
    button: "예약 확인하기",
  }),
  // 찾아갔어요를 누르면 가는 감사 인사. 버튼은 다른 종류와 같은 손님 링크(찾아간 뒤 화면에 리뷰 버튼이 있다).
  cust_picked: Object.freeze({
    name: "찾아가심 감사",
    lines: Object.freeze([
      "감사합니다 😊",
      "소중한 #{차종} 차주님! 카토리에 믿고 맡겨 주셔서 진심으로 감사드립니다 🙏",
      "오늘도 정말 좋은 하루 되세요 ☀️",
      "짧은 리뷰를 남겨 주시면 저희에게 큰 힘이 됩니다 💛",
      "아래 버튼에서 남겨 주실 수 있어요",
    ]),
    button: "리뷰 남기기",
  }),
  // 예약 전날 저녁에 가는 확인 안내(직원 앱 15분 작업이 보냄). 노쇼를 줄이되 손님을 재촉하지 않는 말투.
  // 시간 모름 예약은 #{일시}가 날짜만 나온다. 2026-12-02 대표 승인: 주소와 지도 버튼으로 길 찾기 쉽게(솔라피 새 템플릿).
  cust_remind: Object.freeze({
    name: "내일 예약 안내",
    lines: Object.freeze([
      "내일 예약 안내 🚗",
      "#{지점} 내일 예약을 알려 드려요",
      "📅 #{일시}",
      "📍 #{주소}",
      "🚙 #{차종}",
      "오시는 길은 아래 버튼을 누르면 지도로 볼 수 있어요",
      "내일 정성껏 준비해 두고 기다릴게요 😊", // 12/2 대표: 취소·변경을 쉽게 권하지 않기 (솔라피 cust_remind_v3)
    ]),
    button: "예약 확인·지도 보기",
  }),
});

export const CUSTOMER_VAR_MAX = 40; // 변수 한 칸 최대 글자 수(솔라피 변수 규칙과 같은 선)
const EMPTY_VALUE = "—";
const PLACEHOLDER = /#\{([^}]{1,20})\}/g;
const LONG_NUMBER = /\d(?:[\s.-]?\d){6,}/g; // track.mjs 의 긴 숫자 막기와 같은 꼴(7자리 이상)
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
const KST_OFFSET_MS = 9 * 60 * 60 * 1000; // 한국은 일광 절약 시간이 없어 늘 +9시간
const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

function specOf(kind) {
  if (!Object.hasOwn(CUSTOMER_KINDS, kind)) throw new Error(`unknown customer kind: ${kind}`);
  return CUSTOMER_KINDS[kind];
}

// 종류의 변수 이름 목록 (문구에 나오는 순서, 중복 없음)
export function customerVariableNames(kind) {
  const names = specOf(kind).lines.flatMap((line) => [...line.matchAll(PLACEHOLDER)].map((m) => m[1]));
  return [...new Set(names)];
}

// 솔라피에 등록할 본문 (변수 그대로)
export function customerTemplateText(kind) {
  return `${CUSTOMER_BRAND}${specOf(kind).lines.join("\n")}`;
}

// 변수 칸 값: 긴 숫자 지움 → 줄바꿈·겹친 빈칸 정리 → 40글자에서 자름. 비면 "—"
export function customerCell(value) {
  const text = String(value ?? "").replace(LONG_NUMBER, " ").replace(/\s+/g, " ").trim();
  const chars = [...text];
  if (chars.length === 0) return EMPTY_VALUE;
  return chars.length > CUSTOMER_VAR_MAX ? `${chars.slice(0, CUSTOMER_VAR_MAX - 1).join("")}…` : text;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/* 직원 앱은 "시간 모름" 예약을 그날 한국 0시 0분 0초 정각(밀리초도 0)으로 저장한다.
 * ms = Date.parse 결과(유한한 수). */
function isTimeUnknownMs(ms) {
  return (ms + KST_OFFSET_MS) % DAY_MS === 0;
}

/* ISO 시각 → "11월 30일(월) 오전 11시" / "11월 30일(월) 오후 2시 30분" (한국 시간).
 * 시간 모름(한국 0시 정각)이면 날짜만 "11월 25일(수)". 잘못된 값이면 "" */
export function customerDateText(isoText) {
  const ms = Date.parse(isoText ?? "");
  if (!Number.isFinite(ms)) return "";
  const d = new Date(ms + KST_OFFSET_MS);
  const date = `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일(${WEEKDAYS[d.getUTCDay()]})`;
  if (isTimeUnknownMs(ms)) return date;
  const hour = d.getUTCHours();
  const minute = d.getUTCMinutes();
  const half = hour < 12 ? "오전" : "오후";
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  const time = minute === 0 ? `${half} ${hour12}시` : `${half} ${hour12}시 ${minute}분`;
  return `${date} ${time}`;
}

/* publicView 결과 → { "#{지점}": "금이점", … } (그 종류 문구에 있는 변수만).
 * view 에서 읽는 칸: shop.name, car, scheduledAt, delay.note — 그 밖은 안 읽는다.
 * options.reason 이 있으면 늦어진 사유로 그걸 쓴다(없으면 view.delay.note). */
export function customerValues(kind, view, { reason } = {}) {
  const source = {
    지점: view?.shop?.name,
    차종: view?.car,
    일시: customerDateText(view?.scheduledAt),
    사유: reason ?? view?.delay?.note,
    주소: view?.shop?.address || view?.shop?.name, // 가게 주소, 없으면 지점 이름 (전날 확인, 12/2)
  };
  return Object.fromEntries(customerVariableNames(kind).map((name) => [`#{${name}}`, customerCell(source[name])]));
}

// 알림톡 본문 (템플릿에 변수를 채운 글). 빠진 변수는 "—"
export function renderCustomerText(kind, values = {}) {
  return customerTemplateText(kind).replace(PLACEHOLDER, (whole) => values[whole] ?? EMPTY_VALUE);
}

const trimSlash = (url) => String(url ?? "").replace(/\/+$/, "");

// 알림톡 버튼 주소(솔라피 등록용). 버튼 변수는 # 뒤에 못 넣어서 ?k= 를 쓴다(손님앱이 #로 바꿔 줌)
export function customerButtonUrl(appUrl) {
  return `${trimSlash(appUrl)}/t/?k=#{토큰}`;
}

// 문자(LMS)용 손님 링크 — 글 속 링크라 # 를 쓸 수 있어 서버 기록에 토큰이 안 남는다
export function customerSmsLink(appUrl, token) {
  if (typeof token !== "string" || !TOKEN_PATTERN.test(token)) throw new Error("bad token");
  return `${trimSlash(appUrl)}/t/#${token}`;
}

/* 템플릿이 없거나 카톡이 실패했을 때 보내는 문자(LMS) 글:
 * 알림톡과 같은 본문 + 마지막 줄에 "버튼 이름: 링크". */
export function renderCustomerSms(kind, values, { appUrl, token }) {
  return `${renderCustomerText(kind, values)}\n${specOf(kind).button}: ${customerSmsLink(appUrl, token)}`;
}

/* 검수 제출용 문서(마크다운): 종류마다 키·이름·버튼·변수·본문.
 * 대표가 솔라피에 등록할 때 이 글을 그대로 복사한다. */
export function customerTemplateMarkdown(appUrl) {
  const out = [];
  for (const [key, spec] of Object.entries(CUSTOMER_KINDS)) {
    const vars = customerVariableNames(key).map((n) => `\`#{${n}}\``).join(", ") || "없음";
    out.push(`### \`${key}\` — ${spec.name}`, "",
      `- 버튼(웹 링크): **${spec.button}** → \`${customerButtonUrl(appUrl)}\``,
      `- 변수: ${vars}, 버튼 \`#{토큰}\``, "",
      "```text", customerTemplateText(key), "```", "");
  }
  return out.join("\n").trimEnd();
}
