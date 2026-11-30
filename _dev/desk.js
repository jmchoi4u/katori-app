/* 직원 흉내 화면 동작 — 버튼을 누르면 POST /_dev/api 로 보내고, 목록을 다시 그린다.
 * 사람이 적은 글은 textContent로만 넣는다(innerHTML을 쓰면 글 속 태그가 실행될 수 있다). */

async function callDevApi(body) {
  const response = await fetch("/_dev/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(`${data.error}${data.field ? ` (${data.field})` : ""}`);
  return data;
}

function showMessage(text) {
  document.getElementById("message").textContent = text;
}

function makeButton(label, onClick) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = label;
  button.addEventListener("click", onClick);
  return button;
}

function makeLine(text, className) {
  const line = document.createElement("div");
  line.textContent = text;
  if (className) line.className = className;
  return line;
}

// 글 칸 하나 + 저장 버튼 한 줄
function makeInputRow(placeholder, value, buttonLabel, onSave) {
  const row = document.createElement("div");
  row.className = "row";
  const input = document.createElement("input");
  input.placeholder = placeholder;
  input.value = value;
  row.append(input, makeButton(buttonLabel, () => onSave(input.value)));
  return row;
}

// 버튼 하나가 하는 일: 보내기 → 성공하면 목록 다시 그리기, 실패하면 메시지
async function act(body) {
  try {
    await callDevApi(body);
    showMessage("");
    await loadList();
  } catch (err) {
    showMessage(`안 됐어요: ${err.message}`);
  }
}

function stateLabel(view) {
  if (view.state === "closed") return "찾아감";
  if (view.state === "ready") return "준비 끝";
  return "진행 중";
}

function makeCard(item) {
  const { id, view } = item;
  const card = document.createElement("div");
  card.className = "card";
  const current = view.steps[view.currentIndex];
  card.append(
    makeLine(`${view.shop.name} · ${view.kindName} · ${view.car || "(차종 없음)"} · ${item.plate}`, "title"),
    makeLine(`지금: ${current.name} (${view.currentIndex + 1}/${view.steps.length}) · ${stateLabel(view)}`),
  );

  const link = document.createElement("a");
  link.href = item.link;
  link.target = "_blank";
  link.textContent = item.link;
  card.append(link);

  const buttons = document.createElement("div");
  buttons.append(
    makeButton("◀ 이전 단계", () => act({ op: "back", id })),
    makeButton("다음 단계 ▶", () => act({ op: "next", id })),
    makeButton("찾아감", () => act({ op: "pickup", id })),
  );
  card.append(buttons);

  card.append(
    makeInputRow("예상 시각 (예: 2026-11-29T17:00+09:00)", view.eta || "", "예상 시각 저장", (eta) => act({ op: "eta", id, eta })),
    makeInputRow("늦어지는 이유 (비우면 지움)", view.delay ? view.delay.note : "", "늦어짐 알림", (note) => act({ op: "delay", id, note })),
    makeInputRow("손님에게 한마디", view.note, "한마디 저장", (note) => act({ op: "note", id, note })),
  );
  return card;
}

async function loadList() {
  const data = await callDevApi({ op: "list" });
  const list = document.getElementById("list");
  list.replaceChildren(...data.items.map(makeCard));
}

function readCreateForm(form) {
  const values = new FormData(form);
  const skipText = String(values.get("skip") || "");
  const skip = skipText.split(",").map((part) => part.trim()).filter((part) => part !== "");
  return {
    op: "create",
    shop: values.get("shop"),
    kind: values.get("kind"),
    car: values.get("car"),
    plate: values.get("plate"),
    note: values.get("note"),
    skip,
  };
}

async function onCreate(event) {
  event.preventDefault();
  try {
    const data = await callDevApi(readCreateForm(event.target));
    document.getElementById("created-link").textContent = `손님 링크: ${data.item.link}`;
    showMessage("");
    await loadList();
  } catch (err) {
    showMessage(`안 됐어요: ${err.message}`);
  }
}

document.getElementById("create-form").addEventListener("submit", onCreate);
document.getElementById("reload").addEventListener("click", () => loadList().catch((err) => showMessage(err.message)));
loadList().catch((err) => showMessage(err.message));
