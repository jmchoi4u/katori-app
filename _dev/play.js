/* 시험장 동작 — 왼쪽(직원)에서 누르면 POST /_dev/api → 오른쪽 손님 폰(iframe)을 다시 읽힌다.
 * 이 파일: 서버 부르기·데이터 길 불빛·손님 폰·카톡 미리보기(같이 쓰는 것) + 옛 탭 "지금 맡은 차".
 * "오늘 칠판" 탭은 play-board.js.
 * 사람이 적은 글은 textContent로만 넣는다(innerHTML 금지: 글 속 태그가 실행될 수 있다). */

import { DELAY_CHOICES, canGoBack, etaChoices, mainAction, smsText, statusPill } from "/_dev/play-rules.mjs";
import { startBoard } from "/_dev/play-board.js";

const $ = (id) => document.getElementById(id);
const state = { items: [], selectedId: null, kind: "repair", shop: "mokgam" }; // 사고수리 기본 → 정비소 금이점

/* ───── 서버 부르기 ───── */

async function callDevApi(body) {
  const response = await fetch("/_dev/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(errorText(data));
  return data;
}

const ERROR_TEXTS = {
  cannot_move: "더 넘길 단계가 없어요",
  not_ready: "아직 준비가 안 끝났어요",
  closed: "이미 찾아간 차예요",
  canceled: "취소된 예약이에요. 먼저 되살려 주세요",
  not_canceled: "취소된 예약이 아니에요",
  not_closed: "찾아간 차가 아니에요",
  too_late: "찾아간 지 10분이 지나서 되돌릴 수 없어요",
  factory: "공장차에는 손님 번호를 넣지 않아요",
  staff: "직원차에는 손님 번호를 넣지 않아요",
  has_phone: "손님 번호가 있는 줄이에요. 번호를 먼저 지워 주세요",
  no_customer: "공장차·직원차는 손님 카톡이 없어요",
};
const FIELD_TEXTS = {
  phone: "휴대폰 번호 모양이 아니에요 (예: 010-0000-0000)",
  classes: "차급을 골라 주세요 (그 칸 금액이 비어 있을 수도 있어요)",
  itemIds: "가격표 항목을 다시 골라 주세요",
  cancelReason: "이유는 40자까지, 긴 숫자 없이 적어 주세요",
  priceWon: "금액은 0~1억 원 사이로 적어 주세요",
  scheduledAt: "시각을 골라 주세요",
};

function errorText(data) {
  const textFields = ["note", "delayNote", "car", "plate", "job"];
  if (ERROR_TEXTS[data.error]) return ERROR_TEXTS[data.error];
  if (FIELD_TEXTS[data.field]) return FIELD_TEXTS[data.field];
  if (textFields.includes(data.field)) return "글이 너무 길거나, 긴 숫자(전화번호 같은 것)가 들어 있어요";
  return `안 됐어요 (${data.error}${data.field ? ` · ${data.field}` : ""})`;
}

/* ───── 데이터 길 불빛: 0 직원 버튼 · 1 풀이 · 2 직원 서버 · 3 저장소 · 4 손님 서버 · 5 손님 폰 ───── */

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const flowNodes = () => [...$("flow").children];
const FLOW_STEP_MS = 140;
const FLOW_CLEAR_MS = 1600;

async function lightFlow(indexes) {
  for (const i of indexes) {
    flowNodes()[i].classList.add("on");
    await sleep(FLOW_STEP_MS);
  }
}

function resetFlow() {
  for (const node of flowNodes()) node.classList.remove("on", "fail");
}

/* 버튼 하나가 하는 일: 불빛 → 보내기 → 화면 다시 그리기(after) → 손님 폰 다시 읽기.
 * parsed: 한 줄 풀이를 거친 일이면 "풀이" 칸에도 불을 켠다. 성공하면 응답, 실패하면 null. */
async function runAction(body, { message, after, parsed = false } = {}) {
  $("err").textContent = "";
  resetFlow();
  const lighting = lightFlow(parsed ? [0, 1, 2, 3] : [0, 2, 3]);
  try {
    const data = await callDevApi(body);
    await lighting;
    if (after) await after(data);
    reloadCustomer();
    await lightFlow([4, 5]);
    if (message) $("flow-msg").textContent = typeof message === "function" ? message(data) : message;
    return data;
  } catch (err) {
    await lighting;
    flowNodes()[2].classList.add("fail");
    $("flow-msg").textContent = "직원 서버가 막았어요 — 저장되지 않았어요";
    $("err").textContent = err.message;
    return null;
  } finally {
    setTimeout(resetFlow, FLOW_CLEAR_MS);
  }
}

/* ───── 손님 폰 · 카톡/문자 미리보기 ───── */

// 손님 폰에 이 줄의 손님 화면을 띄운다. 공장차·직원차는 링크가 없다.
function showCustomer(item) {
  const frame = $("cust-frame");
  if (!item.link) {
    $("cust-note").hidden = false;
    $("cust-note").textContent = `${item.car || "이 차"}는 공장차·직원차라 손님 링크가 없어요(주소를 알아도 404).`;
    $("sms").hidden = true;
    return;
  }
  $("cust-note").hidden = true;
  const hash = new URL(item.link).hash;
  if (new URL(frame.src).hash !== hash) frame.src = `/t/${hash}`;
  $("sms").hidden = false;
  $("sms-text").textContent = smsText(item.view, item.link);
  $("btn-open").href = item.link;
  $("btn-copy").dataset.link = item.link;
}

function reloadCustomer() {
  const frame = $("cust-frame");
  try { frame.contentWindow.location.reload(); } catch { frame.src = frame.src; }
}

// 손님 카톡 미리보기 말풍선(customer-msgs.mjs 글 그대로, 서버가 만든 것). 보내지 않는다.
function showKakao(preview) {
  $("kakao").hidden = !preview;
  if (!preview) return;
  $("kakao-title").textContent = `알림톡 · ${preview.name}`;
  $("kakao-text").textContent = preview.text;
  $("kakao-button").textContent = preview.button;
  if (preview.sms) {
    $("sms").hidden = false;
    $("sms-text").textContent = preview.sms;
  }
}

/* ───── 옛 탭 "지금 맡은 차": 목록 ───── */

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function selected() {
  return state.items.find((item) => item.id === state.selectedId) || null;
}

function carButton(item) {
  const { view } = item;
  const button = el("button", "car");
  button.type = "button";
  button.setAttribute("aria-pressed", String(item.id === state.selectedId));

  const top = el("div", "top");
  const pill = statusPill(view);
  top.append(el("span", "", view.car || "(차종 없음)"), el("span", `pill ${pill.tone}`, pill.text));

  const bar = el("div", "bar");
  view.steps.forEach((_, i) => {
    const tone = i < view.currentIndex || view.state !== "working" ? "done" : i === view.currentIndex ? "now" : "";
    bar.append(el("i", tone));
  });

  button.append(top, el("div", "meta", `${view.shop.name} · ${view.kindName} · ${item.plate || "번호판 없음"}`), bar);
  button.addEventListener("click", () => {
    state.selectedId = item.id;
    render();
    showCustomer(item);
    $("flow-msg").textContent = `${view.car || "이 차"}를 골랐어요. 오른쪽이 손님이 보는 화면이에요.`;
  });
  return button;
}

/* ───── 옛 탭: 조작판 ───── */

function chip(label, onClick, pressed = false) {
  const button = el("button", "", label);
  button.type = "button";
  button.setAttribute("aria-pressed", String(pressed));
  button.addEventListener("click", onClick);
  return button;
}

const act = (body, message) => runAction(body, { message, after: loadList });

function renderControl(item) {
  $("control").hidden = !item;
  if (!item) return;
  const { view, id } = item;
  const car = view.car || "이 차";
  $("ctl-title").textContent = `${car} · ${view.kindName}`;

  $("ctl-steps").replaceChildren(...view.steps.map((step, i) => {
    const tone = i < view.currentIndex || view.state !== "working" ? "done" : i === view.currentIndex ? "now" : "";
    return el("span", tone, step.name);
  }));

  const action = mainAction(view);
  const main = $("btn-main");
  main.textContent = action.label;
  main.className = `big ${action.tone === "done" ? "done" : ""}`;
  main.disabled = action.op === null;
  main.onclick = () => act({ op: action.op, id }, action.op === "pickup" ? "찾아감으로 바꿨어요. 손님 화면이 감사 인사로 바뀌어요." : `손님 폰에 "${action.label.replace(/^다음: | ▶$/g, "")}"이 떴어요.`);

  $("btn-back").hidden = !canGoBack(view);
  $("btn-back").onclick = () => act({ op: "back", id }, "한 칸 되돌렸어요.");

  const open = view.state !== "closed" && view.state !== "canceled";
  $("eta-chips").replaceChildren(...etaChoices(Date.now()).map((c) =>
    chip(c.label, () => act({ op: "eta", id, eta: c.value }, c.value ? `다 되는 시각을 "${c.label}"로 알렸어요.` : "예상 시각을 지웠어요."))));
  $("delay-chips").replaceChildren(...DELAY_CHOICES.map((c) =>
    chip(c.label, () => act({ op: "delay", id, note: c.value }, c.value ? "손님 화면이 \"예상 완료 시각\"과 \"찾으러 오시기 전에 전화\" 안내로 바뀌었어요(이유는 안 보여요)." : "늦어짐 알림을 지웠어요."),
      view.delay ? view.delay.note === c.value : false)));
  for (const box of [$("eta-chips"), $("delay-chips"), $("note-form")]) {
    for (const control of box.querySelectorAll("button, input")) control.disabled = !open;
  }

  const input = $("note-input");
  if (document.activeElement !== input) input.value = view.note || "";
}

function render() {
  const cars = $("cars");
  cars.replaceChildren(...state.items.map(carButton));
  if (state.items.length === 0) cars.append(el("p", "meta", "아직 차가 없어요."));
  renderControl(selected());
}

async function loadList() {
  const data = await callDevApi({ op: "list" });
  state.items = data.items;
  if (!selected() && state.items.length > 0) state.selectedId = state.items[0].id;
  render();
}

/* ───── 탭 ───── */

const board = startBoard({ callDevApi, runAction, showCustomer, showKakao, reloadCustomer, el });

function showTab(name) {
  $("tab-board").setAttribute("aria-selected", String(name === "board"));
  $("tab-list").setAttribute("aria-selected", String(name !== "board"));
  $("pane-board").hidden = name !== "board";
  $("pane-list").hidden = name !== "list";
  $("pane-new").hidden = name !== "new";
  $("phone-title").textContent = name === "board" ? "오늘 칠판" : "지금 맡은 차";
  if (name === "board") board.reload().catch((err) => { $("err").textContent = err.message; });
  else {
    board.closeSheets();
    loadList().catch((err) => { $("err").textContent = err.message; });
  }
}

function pickOne(boxId, attr, key) {
  $(boxId).addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    state[key] = button.dataset[attr];
    for (const other of $(boxId).querySelectorAll("button")) other.setAttribute("aria-pressed", String(other === button));
  });
}

async function onCreate(event) {
  event.preventDefault();
  const form = event.target;
  const values = new FormData(form);
  const data = await runAction(
    { op: "create", shop: state.shop, kind: state.kind, car: values.get("car"), plate: values.get("plate") },
    { message: "링크가 만들어졌어요. 오른쪽 아래 문자 미리보기를 보세요." },
  );
  if (!data) return;
  form.reset();
  state.selectedId = data.item.id;
  showTab("list");
  showCustomer(data.item);
}

$("tab-board").addEventListener("click", () => showTab("board"));
$("tab-list").addEventListener("click", () => showTab("list"));
$("tab-new").addEventListener("click", () => showTab("new"));
pickOne("kinds", "kind", "kind");
pickOne("shops", "shop", "shop");
$("pane-new").addEventListener("submit", onCreate);
$("note-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const item = selected();
  if (item) act({ op: "note", id: item.id, note: $("note-input").value }, "손님 화면에 '가게가 남긴 말'이 바뀌었어요.");
});
$("btn-copy").addEventListener("click", async () => {
  const link = $("btn-copy").dataset.link;
  if (!link) return;
  try { await navigator.clipboard.writeText(link); $("flow-msg").textContent = "링크를 복사했어요."; }
  catch { $("flow-msg").textContent = "복사가 막혔어요. '새 창으로 열기'를 쓰세요."; }
});

showTab("board");
