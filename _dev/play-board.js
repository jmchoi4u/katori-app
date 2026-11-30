/* 시험장 "오늘 칠판" 탭 — 직원 앱 칠판(7-1·7-2, 시안 2판 1~4번 화면)을 흉내 낸다.
 * 줄 목록(오전/오후) · 넣기 창(시각 칩 → 차 칩 → 가격표 버튼, 11-13) · 줄 창(큰 버튼·여덟 칸·기록) · 취소 이유 · 되돌리기 토스트.
 * 규칙은 전부 play-rules.mjs와 board-line.mjs(순수 함수)에 있고, 이 파일은 그리기와 누르기만 한다.
 * 사람이 적은 글(차·일·이유)은 textContent로만 넣는다. */

import {
  HOUR_CHIPS, MINUTE_CHIPS, UNDO_AFTER_KAKAO, UNDO_SHOW_MS, UNDO_PICKUP_MS, actLine, cancelReasons, dateTitle,
  groupByHalf, halfForHour, itemPrice, manText, neededClassSets, pickTime, priceFromList, readback, rowAction, rowMoney,
  rowPill, shiftDate, splitTime, timeLabel, totalsLine, undoFor, undoToast,
} from "/_dev/play-rules.mjs";
import { formatPhone, guessClasses } from "/_dev/lib/board-line.mjs";

const $ = (id) => document.getElementById(id);
const SHOP_NAMES = { geumi: "금이점", mokgam: "목감점" };
const EXAMPLE_LINES = ["10:00 X6 세차 랩핑", "11:00 카니발 레벨2 13", "12:30 G90", "2:00 7시리즈 공", "5:30 니로 010-0000-0000"];
const TAG_CHIPS = [["factory", "공장차"], ["staff", "직원차"], ["as", "AS"], ["free", "서비스"], ["cash", "현금"]];
const CAR_CHIPS_SHOWN = 8;
const REFRESH_MS = 60 * 1000; // 오늘 칠판은 60초마다 조용히 다시(창이 열려 있으면 안 함)
const CUSTOMER_WARN = "손님에게 카톡이 가요(시험장에선 미리보기만). 계속할까요?";
const PREVIEW_KIND = { booked: "booked", working: "started", ready: "done", closed: "done", canceled: "canceled" };

export function startBoard({ callDevApi, runAction, showCustomer, showKakao, el }) {
  const st = { shop: "geumi", date: null, data: null, selId: null, sheet: null, draft: null, undo: null, toastTimer: null, reason: null };

  const button = (className, text, onClick) => {
    const node = el("button", className, text);
    node.type = "button";
    if (onClick) node.addEventListener("click", onClick);
    return node;
  };
  const pressed = (node, on) => { node.setAttribute("aria-pressed", String(Boolean(on))); return node; };
  const allItems = () => (st.data ? [...st.data.tracks, ...st.data.carry] : []);
  const findItem = (id) => allItems().find((item) => item.id === id) || null;
  const isToday = () => st.data && st.data.date === st.data.today;

  /* ───────── 칠판 읽기·그리기 ───────── */

  async function reload() {
    st.data = await callDevApi({ op: "board", shop: st.shop, date: st.date });
    st.date = st.data.date;
    renderBoard();
    if (st.sheet === "row") renderRow();
    if (st.sheet === "add") renderAdd();
  }

  function renderBoard() {
    const { data } = st;
    $("day-title").textContent = dateTitle(data.date);
    $("day-today-mark").hidden = !isToday();
    $("day-today").hidden = isToday();
    for (const chip of $("board-shops").querySelectorAll("[data-shop]")) pressed(chip, chip.dataset.shop === st.shop);
    const noPrice = data.totals.noPrice > 0 ? ` · 금액 없는 차 ${data.totals.noPrice}대` : "";
    $("board-totals").textContent = `${totalsLine(data.totals)}${noPrice}`;

    const rows = [];
    for (const group of groupByHalf(data.tracks)) {
      rows.push(el("p", `ampm${group.half === "오후" ? " pm" : ""}`, group.half));
      for (const item of group.items) rows.push(rowNode(item, false));
    }
    if (rows.length === 0) rows.push(el("p", "empty", "이 날은 아직 줄이 없어요. 위에 한 줄 넣어 보세요."));
    $("board-rows").replaceChildren(...rows);
    $("carry-box").hidden = data.carry.length === 0;
    $("carry-rows").replaceChildren(...data.carry.map((item) => rowNode(item, true)));
  }

  // 줄 아래 작은 글: 취소 이유 / 아직 안 옴 / 일·레벨·번호 끝 4자리
  function subText(item) {
    if (item.state === "canceled") return item.cancelReason ? `${item.cancelReason} 취소` : "취소";
    if (item.late > 0) return `예약 시간 ${item.late}분 지남`;
    const parts = [];
    const names = item.items.map((it) => it.name).join(" + ");
    if (names) parts.push(names);
    else if (item.job) parts.push(item.job);
    if (item.level && !names) parts.push(`레벨${item.level}`);
    if (item.phoneTail) parts.push(`📞 ${item.phoneTail}`);
    return parts.join(" · ") || " ";
  }

  function timeNode(item, carry) {
    const tm = el("span", "tm");
    if (carry) {
      const day = new Date(item.scheduledAt + 9 * 3600 * 1000);
      tm.append(el("small", "", "들어온 날"), document.createTextNode(`${day.getUTCMonth() + 1}.${day.getUTCDate()}`));
      return tm;
    }
    const { half, clock } = timeLabel(item.scheduledAt);
    tm.append(el("small", half === "오후" ? "pm" : "", half), document.createTextNode(clock));
    return tm;
  }

  // 칠판 줄 하나. 줄 전체를 누르면 줄 창, 취소 줄의 "↺ 되살리기"는 줄을 안 열고 바로(11-3)
  function rowNode(item, carry) {
    const classes = ["brow"];
    if (item.id === st.selId) classes.push("sel");
    if (item.state === "canceled") classes.push("cx");
    if (item.late > 0) classes.push("late");
    const row = el("div", classes.join(" "));
    row.setAttribute("role", "button");
    row.tabIndex = 0;

    const mid = el("div");
    mid.append(el("div", "car", item.car || "(차 이름 없음)"), el("div", "sub", subText(item)));

    const right = el("div", "r");
    const money = rowMoney(item);
    if (money.badge) right.append(el("span", "pill p-tag", money.badge));
    else if (money.won) {
      const won = el("span", "won", money.won);
      if (money.cash) won.append(el("small", "", "현금"));
      right.append(won);
    }
    const pill = rowPill(item);
    right.append(el("span", `pill p-${pill.tone}`, pill.text));
    if (item.late > 0) right.append(el("span", "pill p-late", "아직 안 옴"));
    if (item.state === "canceled") {
      right.append(button("restore", "↺ 되살리기", (event) => {
        event.stopPropagation();
        rowOp("restore", item);
      }));
    }

    row.append(timeNode(item, carry), mid, right);
    const open = () => openRow(item.id);
    row.addEventListener("click", open);
    row.addEventListener("keydown", (event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); open(); } });
    return row;
  }

  /* ───────── 창 열고 닫기 ───────── */

  function setSheet(name) {
    st.sheet = name;
    $("sheet-add").hidden = name !== "add";
    $("sheet-row").hidden = name !== "row";
    $("dim").hidden = name === null;
  }

  function closeSheets() {
    setSheet(null);
    st.draft = null;
  }

  function openRow(id) {
    st.selId = id;
    st.draft = null;
    setSheet("row");
    $("row-offer").hidden = true;
    renderBoard();
    renderRow();
    const item = findItem(id);
    showCustomer(item);
    $("flow-msg").textContent = item.link
      ? `${item.car || "이 차"}를 골랐어요. 오른쪽이 손님이 보는 화면이에요.`
      : `${item.car || "이 차"}는 손님 링크가 없는 줄이에요.`;
  }

  /* ───────── 토스트(되돌리기, 11-3) ───────── */

  function toast(text, undo) {
    $("toast").hidden = false;
    $("toast-text").textContent = text;
    $("toast-undo").hidden = !undo;
    st.undo = undo;
    const bar = $("toast-bar");
    bar.classList.remove("run");
    void bar.offsetWidth; // 막대 줄어드는 움직임을 처음부터 다시
    bar.classList.add("run");
    clearTimeout(st.toastTimer);
    st.toastTimer = setTimeout(() => { $("toast").hidden = true; st.undo = null; }, UNDO_SHOW_MS);
  }

  async function undoLast() {
    const undo = st.undo;
    if (!undo) return;
    $("toast").hidden = true;
    st.undo = null;
    const data = await runAction({ op: undo.op, ...undo.body }, { message: "되돌렸어요.", after: reload });
    if (data) toast(undo.hadKakao ? UNDO_AFTER_KAKAO : "되돌렸어요", null);
  }

  /* ───────── 줄에 하는 일 ───────── */

  // op 하나를 보내고: 칠판 다시 → 손님 폰 다시 → 카톡 미리보기 → 되돌리기 토스트
  async function rowOp(op, before, extra = {}) {
    const data = await runAction({ op, id: before.id, ...extra }, {
      after: reload,
      message: (res) => (res.customer && res.customer.will === "preview"
        ? "손님 카톡은 오른쪽에 미리보기만 떴어요(실제로 안 나가요)."
        : `${before.car || "이 차"}: 저장했어요.`),
    });
    if (!data) return;
    const hadKakao = Boolean(data.customer && data.customer.will === "preview");
    if (data.customer) showKakao(hadKakao ? data.customer.preview : null);
    showCustomer(data.item);
    const undo = undoFor(op, before.id);
    const text = undoToast(op, before, data.customer);
    if (text) toast(text, undo && { ...undo, hadKakao });
  }

  function onMain() {
    const item = findItem(st.selId);
    const action = rowAction(item);
    if (!action.op) return;
    const next = item.steps[item.currentIndex + 1];
    const toReady = action.op === "next" && next && next.id === "ready";
    if (toReady && item.phoneTail && !window.confirm(CUSTOMER_WARN)) return;
    rowOp(action.op, item);
  }

  /* ───────── 줄 창 ───────── */

  function renderRow() {
    const item = findItem(st.selId);
    if (!item) { closeSheets(); return; }
    const when = timeLabel(item.scheduledAt);
    $("row-title").textContent = `${when.half} ${when.clock} ${item.car || "(차 이름 없음)"}`;
    const what = item.items.map((it) => it.name).join(" + ") || item.job || (item.level ? `레벨${item.level}` : "");
    const money = rowMoney(item);
    $("row-meta").textContent = [SHOP_NAMES[item.shop], item.kindName, what, money.won, money.badge].filter(Boolean).join(" · ");

    const doneAll = item.state === "closed" || item.state === "ready";
    $("row-steps").replaceChildren(...item.steps.map((_, i) => {
      const tone = i < item.currentIndex || doneAll ? "d" : i === item.currentIndex && item.state !== "canceled" ? "n" : "";
      return el("span", tone);
    }));
    $("row-stepnames").replaceChildren(...item.steps.map((step) => el("span", "", step.name)));

    const action = rowAction(item);
    $("row-main").textContent = action.op ? `${action.label} ▶` : action.label;
    $("row-main").disabled = action.op === null;

    const noCustomer = item.link === null;
    $("row-phone").textContent = noCustomer ? "공장차·직원차는 손님 번호를 안 넣어요"
      : item.phoneTail ? `📞 손님 ···-${item.phoneTail}` : "📞 손님 번호 없음";
    $("row-phone-form").hidden = noCustomer || item.state === "closed" || item.state === "canceled";

    const open = item.state !== "closed" && item.state !== "canceled";
    $("act-back").disabled = !open || item.currentIndex === 0;
    const cancelBtn = $("act-cancel");
    cancelBtn.replaceChildren(el("i", "", item.state === "canceled" ? "↺" : "✕"), document.createTextNode(item.state === "canceled" ? "되살리기" : "예약 취소"));
    cancelBtn.disabled = item.state === "closed";
    $("act-link").disabled = noCustomer;
    $("act-preview").disabled = noCustomer;
    $("act-delay").disabled = !(item.state === "working" || item.state === "ready");
    $("act-unpick").disabled = !(item.state === "closed" && Date.now() - item.closedAt <= UNDO_PICKUP_MS);
    $("act-phone-clear").disabled = !item.phoneTail;

    const stepName = (id) => (item.steps.find((step) => step.id === id) || {}).name || "";
    $("row-acts").replaceChildren(...item.acts.map((act) => el("div", "", actLine(act, act.what === "move" ? stepName(act.stage) : ""))));
  }

  async function onPhoneSave(event) {
    event.preventDefault();
    const item = findItem(st.selId);
    const data = await runAction({ op: "phone", id: item.id, phone: $("row-phone-input").value }, {
      after: reload, message: "번호를 저장했어요. 칠판·응답에는 끝 4자리만 보여요.",
    });
    if (!data) return;
    $("row-phone-input").value = "";
    $("row-offer").hidden = !data.offerBooked; // 나중에 번호를 넣으면 한 번만 묻는다(7-2)
  }

  async function showPreview(kind) {
    const item = findItem(st.selId);
    try {
      const data = await callDevApi({ op: "msg_preview", id: item.id, kind });
      showKakao(data.preview);
      $("flow-msg").textContent = data.hasPhone
        ? "손님 카톡 미리보기예요. 시험장에선 실제로 안 나가요."
        : "번호가 없어서 실제로는 안 갈 카톡이에요(미리보기만).";
    } catch (err) {
      $("err").textContent = err.message;
    }
  }

  async function onShare() {
    const item = findItem(st.selId);
    $("flow-msg").textContent = `단톡 공유 글(번호 없음): ${item.boardLine}`;
    try { await navigator.clipboard.writeText(item.boardLine); } catch { /* 복사가 막혀도 글은 위에 보인다 */ }
  }

  /* ───────── 취소 확인 창(이유 칩) ───────── */

  function openCancel(item) {
    st.reason = null;
    $("cancel-title").textContent = `${item.car || "이"} 예약을 취소할까요?`;
    $("cancel-text").textContent = `지우지 않고 줄만 그어요.${item.phoneTail ? " 손님에게 취소 카톡이 가요(시험장에선 미리보기만)." : ""}`;
    const chips = [...cancelReasons(), "직접 적기"].map((reason) => button("", reason, () => {
      st.reason = reason;
      for (const other of $("cancel-reasons").children) pressed(other, other.textContent === reason);
      $("cancel-own").hidden = reason !== "직접 적기";
      if (reason === "직접 적기") $("cancel-own").focus();
    }));
    $("cancel-reasons").replaceChildren(...chips.map((chip) => pressed(chip, false)));
    $("cancel-own").value = "";
    $("cancel-own").hidden = true;
    $("cancel-dlg").hidden = false;
  }

  function onCancelGo() {
    const item = findItem(st.selId);
    const reason = st.reason === "직접 적기" ? $("cancel-own").value : st.reason || "";
    $("cancel-dlg").hidden = true;
    rowOp("cancel", item, { reason });
  }

  /* ───────── 넣기 창(7-2 · 11-1 · 11-2 · 11-13) ───────── */

  // 풀이 결과(없으면 빈 줄) → 넣기 창이 고칠 초안
  function draftFrom(parsed) {
    const time = parsed && parsed.time ? splitTime(parsed.time) : { half: null, hour: null, minute: null };
    const tags = parsed ? [...(parsed.factory ? ["factory"] : []), ...parsed.tags] : [];
    return {
      date: (parsed && parsed.date) || st.data.date,
      ...time,
      timeGuess: Boolean(parsed && parsed.conf.time === "guess"),
      arrived: false,
      car: parsed ? parsed.car : "",
      plate: parsed ? parsed.plate : "",
      kind: parsed ? parsed.kind : st.shop === "mokgam" ? "repair" : "wash",
      job: parsed ? parsed.job : "",
      level: parsed ? parsed.level : null,
      itemIds: parsed ? [...parsed.itemIds] : [],
      classes: parsed ? { ...parsed.classes } : {},
      classGuess: Boolean(parsed && parsed.conf.class === "guess"),
      classPicked: false,
      manualMan: parsed && parsed.priceFrom !== "list" ? parsed.priceMan : null,
      manualOpen: Boolean(parsed && parsed.priceFrom !== "list" && parsed.priceMan !== null),
      tags,
      phone: parsed && parsed.phone && !tags.includes("factory") && !tags.includes("staff") ? formatPhone(parsed.phone) : "",
      notify: true,
      leftover: parsed ? parsed.leftover : [],
      warnings: parsed ? parsed.warnings : [],
    };
  }

  function openAdd(parsed) {
    st.draft = draftFrom(parsed);
    st.selId = null;
    setSheet("add");
    renderBoard();
    renderAdd();
  }

  const d = () => st.draft;
  const list = () => st.data.priceList;
  const draftTime = () => (d().hour === null ? null : pickTime({ half: d().half, hour: d().hour, minute: d().minute ?? 0 }));
  const draftNoCustomer = () => d().tags.includes("factory") || d().tags.includes("staff");
  const phoneDigits = () => d().phone.replace(/\D/g, "");
  const mainItemOf = () => list().main.find((item) => d().itemIds.includes(item.id)) || null;

  function change(fn) {
    fn(d());
    renderAdd();
  }

  // 합계 글과 "넣기"를 못 누르는 까닭
  function addStatus() {
    const priced = priceFromList(list(), d().itemIds, d().classes);
    const missingClass = neededClassSets(list(), d().itemIds).some((setId) => !d().classes[setId]);
    let total = "—";
    if (d().manualMan !== null && d().manualMan !== "") total = manText(Math.round(Number(d().manualMan) * 10000)) || "—";
    else if (priced.ok && priced.items.length > 0) total = manText(priced.total);
    else if (missingClass) total = "차급을 골라 주세요";
    else if (!priced.ok) total = "그 차급은 금액이 비어 있어요";
    let why = "";
    if (!d().car.trim()) why = "차 이름을 넣어 주세요";
    else if (!draftTime() && !d().arrived) why = "시각을 고르거나 '지금 들어왔어요'를 눌러 주세요";
    else if (missingClass) why = "차급을 골라 주세요";
    else if (!priced.ok) why = "그 차급은 가격표 금액이 비어 있어요. 다른 항목이나 직접 입력을 써 주세요";
    return { total, why };
  }

  function renderAdd() {
    const draft = d();
    if (!draft) return;
    const today = st.data.today;
    $("add-title").textContent = `${draft.car || "새 줄"} · ${dateTitle(draft.date)}`;
    const notes = [];
    if (draft.leftover.length) notes.push(`이건 못 읽었어요: ${draft.leftover.join(", ")}`);
    if (draft.warnings.includes("factory_phone") || draft.warnings.includes("no_customer_phone")) notes.push("공장차·직원차라 번호는 안 넣어요");
    $("add-leftover").hidden = notes.length === 0;
    $("add-leftover").textContent = notes.join(" · ");
    $("add-date").textContent = draft.date === today ? "오늘" : dateTitle(draft.date);

    for (const half of $("add-half").children) pressed(half, half.dataset.half === draft.half);
    $("add-hours").replaceChildren(...HOUR_CHIPS.map((hour) => pressed(button("", String(hour), () => change((x) => {
      x.hour = hour; x.half = halfForHour(hour); x.minute = x.minute ?? 0; x.arrived = false; x.timeGuess = false;
    })), draft.hour === hour)));
    $("add-mins").replaceChildren(...MINUTE_CHIPS.map((minute) => pressed(button("", `:${String(minute).padStart(2, "0")}`, () => change((x) => {
      x.minute = minute; x.timeGuess = false;
    })), draft.hour !== null && draft.minute === minute)));
    const time = draftTime();
    $("add-readback").textContent = time ? readback(draft.date, time, today) : draft.arrived ? "→ 지금 들어온 차로 넣어요" : "시각을 골라 주세요";
    $("add-readback").classList.toggle("guess", Boolean(time && draft.timeGuess));
    pressed($("add-now"), draft.arrived);

    const car = $("add-car");
    if (document.activeElement !== car) car.value = draft.car;
    car.classList.toggle("guess", false);
    $("add-car-chips").replaceChildren(...st.data.carChips.slice(0, CAR_CHIPS_SHOWN).map((name) =>
      pressed(button("", name, () => change((x) => setCar(x, name))), draft.car === name)));
    for (const kind of $("add-kind").children) pressed(kind, kind.dataset.kind === draft.kind);

    renderPrices();

    const job = $("add-job");
    if (document.activeElement !== job) job.value = draft.job;
    $("add-tags").replaceChildren(...TAG_CHIPS.map(([tag, name]) => pressed(button("", name, () => change((x) => {
      x.tags = x.tags.includes(tag) ? x.tags.filter((t) => t !== tag) : [...x.tags, tag];
    })), draft.tags.includes(tag))));

    $("add-phone-box").hidden = draftNoCustomer();
    const phone = $("add-phone");
    if (document.activeElement !== phone) phone.value = draft.phone;
    $("add-notify-row").hidden = !(phoneDigits().length >= 10 && time && !draft.arrived);
    $("add-notify").checked = draft.notify;

    const status = addStatus();
    $("add-total").textContent = status.total;
    $("add-why").hidden = !status.why;
    $("add-why").textContent = status.why;
    $("add-go").disabled = Boolean(status.why);
  }

  // 차 이름을 바꾸면, 직원이 차급을 직접 고르지 않았을 때만 차 이름 표로 다시 맞힌다(guessClasses, 11-1)
  function setCar(draft, name) {
    draft.car = name;
    if (draft.classPicked) return;
    draft.classes = guessClasses(name, list().models);
    draft.classGuess = Object.keys(draft.classes).length > 0;
  }

  function renderPrices() {
    const draft = d();
    const prices = list().main.map((item) => {
      const won = itemPrice(item, draft.classes);
      const label = won !== null ? manText(won) : item.classSet && !draft.classes[item.classSet] ? "차급 따라" : "금액 없음";
      const node = button("pr", "", () => change((x) => {
        const others = x.itemIds.filter((id) => !list().main.some((m) => m.id === id));
        x.itemIds = x.itemIds.includes(item.id) ? others : [item.id, ...others];
        if (x.itemIds.includes(item.id) && item.kind) x.kind = item.kind;
      }));
      node.append(el("b", "", item.name), el("span", "", label));
      return pressed(node, draft.itemIds.includes(item.id));
    });
    prices.push(pressed(button("pr add", "직접 입력", () => change((x) => {
      x.manualOpen = !x.manualOpen;
      if (!x.manualOpen) x.manualMan = null;
    })), draft.manualOpen));
    $("add-prices").replaceChildren(...prices);

    $("add-classes").replaceChildren(...neededClassSets(list(), draft.itemIds).map((setId) => {
      const set = list().classSets.find((candidate) => candidate.id === setId);
      const box = el("div", "class-row");
      const lab = el("p", "lab", `${set.name} 차급`);
      if (draft.classGuess && !draft.classPicked && draft.classes[setId]) lab.append(el("small", "", "맞는지 봐 주세요"));
      const chips = el("div", `opts${draft.classGuess && !draft.classPicked ? " guess" : ""}`);
      chips.append(...set.classes.map((cls) => pressed(button("", cls.name, () => change((x) => {
        x.classes = { ...x.classes, [setId]: cls.id };
        x.classPicked = true;
      })), draft.classes[setId] === cls.id)));
      box.append(lab, chips);
      return box;
    }));

    $("add-addons").replaceChildren(...list().addons.map((item) => pressed(button("", `＋ ${item.name} ${manText(item.priceWon)}`, () => change((x) => {
      x.itemIds = x.itemIds.includes(item.id) ? x.itemIds.filter((id) => id !== item.id) : [...x.itemIds, item.id];
    })), draft.itemIds.includes(item.id))));

    $("add-manual").hidden = !draft.manualOpen;
    const price = $("add-price");
    if (document.activeElement !== price) price.value = draft.manualMan ?? "";
  }

  // 넣기 → create. 금액은 itemIds·classes만 보내고(서버가 계산), 직접 입력했을 때만 priceWon을 보낸다.
  async function onAddGo() {
    const draft = d();
    const time = draftTime();
    const main = mainItemOf();
    const body = {
      op: "create", shop: st.shop, kind: draft.kind, car: draft.car.trim(), plate: draft.plate, job: draft.job.trim(),
      level: main && main.level ? main.level : draft.level,
      factory: draft.tags.includes("factory"),
      tags: draft.tags.filter((tag) => tag !== "factory"),
      itemIds: draft.itemIds,
      classes: Object.fromEntries(neededClassSets(list(), draft.itemIds).map((setId) => [setId, draft.classes[setId]])),
    };
    if (time && !draft.arrived) body.scheduledAt = new Date(`${draft.date}T${time}:00+09:00`).toISOString();
    else body.arrived = true;
    if (draft.manualMan !== null && draft.manualMan !== "") body.priceWon = Math.round(Number(draft.manualMan) * 10000);
    if (!draftNoCustomer() && phoneDigits()) {
      body.phone = phoneDigits();
      body.notifyCustomer = draft.notify;
    }
    const data = await runAction(body, {
      parsed: true,
      message: (res) => `넣었어요. 단톡 공유 글(번호 없음): ${res.item.boardLine}`,
    });
    if (!data) return;
    closeSheets();
    st.selId = data.item.id;
    if (draft.date !== st.date) st.date = draft.date;
    await reload();
    showCustomer(data.item);
    showKakao(data.customer && data.customer.will === "preview" ? data.customer.preview : null);
    const hadKakao = Boolean(data.customer && data.customer.will === "preview");
    toast(undoToast("create", data.item, data.customer), { ...undoFor("create", data.item.id), hadKakao });
  }

  // 한 줄 → 풀이(parse op) → 넣기 창. 빈 줄이면 톡톡 넣기(칩으로만)
  async function onLine(event) {
    event.preventDefault();
    const line = $("line-input").value.trim();
    if (!line) { openAdd(null); return; }
    $("err").textContent = "";
    try {
      const { parsed } = await callDevApi({ op: "parse", line, shop: st.shop });
      openAdd(parsed);
      $("flow-msg").textContent = parsed.ok ? "풀이가 칸을 나눴어요. 맞는지 보고 '넣기'를 누르세요." : "다 못 읽었어요. 빈 칸을 눌러서 채워 주세요.";
    } catch (err) {
      $("err").textContent = err.message;
    }
  }

  /* ───────── 이벤트 연결 ───────── */

  $("examples").append(...EXAMPLE_LINES.map((line) => button("", line, () => {
    $("line-input").value = line;
    $("line-input").focus();
  })));
  $("line-form").addEventListener("submit", onLine);
  $("board-shops").addEventListener("click", (event) => {
    const chip = event.target.closest("[data-shop]");
    if (!chip) return;
    st.shop = chip.dataset.shop;
    closeSheets();
    reload();
  });
  $("day-prev").addEventListener("click", () => { st.date = shiftDate(st.data.date, -1); closeSheets(); reload(); });
  $("day-next").addEventListener("click", () => { st.date = shiftDate(st.data.date, 1); closeSheets(); reload(); });
  $("day-today").addEventListener("click", () => { st.date = null; closeSheets(); reload(); });
  $("dim").addEventListener("click", closeSheets);
  $("toast-undo").addEventListener("click", undoLast);

  $("row-close").addEventListener("click", closeSheets);
  $("row-main").addEventListener("click", onMain);
  $("act-back").addEventListener("click", () => rowOp("back", findItem(st.selId)));
  $("act-cancel").addEventListener("click", () => {
    const item = findItem(st.selId);
    if (item.state === "canceled") rowOp("restore", item);
    else openCancel(item);
  });
  $("act-link").addEventListener("click", () => {
    showCustomer(findItem(st.selId));
    $("flow-msg").textContent = "오른쪽이 이 손님 링크 화면이에요.";
  });
  $("act-share").addEventListener("click", onShare);
  $("act-delay").addEventListener("click", () => {
    const item = findItem(st.selId);
    rowOp("delay", item, { note: item.view.delay ? "" : "작업이 생각보다 길어져요" });
  });
  $("act-preview").addEventListener("click", () => showPreview(PREVIEW_KIND[findItem(st.selId).state]));
  $("act-unpick").addEventListener("click", () => rowOp("unpick", findItem(st.selId)));
  $("act-phone-clear").addEventListener("click", () => runAction({ op: "phone", id: st.selId, phone: "" }, { after: reload, message: "번호를 지웠어요." }));
  $("row-phone-form").addEventListener("submit", onPhoneSave);
  $("row-phone-input").addEventListener("input", (event) => { event.target.value = formatPhone(event.target.value); });
  $("offer-yes").addEventListener("click", () => { $("row-offer").hidden = true; showPreview("booked"); });
  $("offer-no").addEventListener("click", () => { $("row-offer").hidden = true; });

  $("cancel-keep").addEventListener("click", () => { $("cancel-dlg").hidden = true; });
  $("cancel-go").addEventListener("click", onCancelGo);

  $("add-cancel").addEventListener("click", closeSheets);
  $("add-go").addEventListener("click", onAddGo);
  $("add-half").addEventListener("click", (event) => {
    const half = event.target.closest("[data-half]");
    if (half) change((x) => { x.half = half.dataset.half; if (x.hour === null) x.hour = half.dataset.half === "오전" ? 10 : 2; x.minute = x.minute ?? 0; x.arrived = false; x.timeGuess = false; });
  });
  $("add-now").addEventListener("click", () => change((x) => { x.arrived = !x.arrived; if (x.arrived) { x.hour = null; x.half = null; } }));
  $("add-kind").addEventListener("click", (event) => {
    const kind = event.target.closest("[data-kind]");
    if (kind) change((x) => { x.kind = kind.dataset.kind; });
  });
  $("add-car").addEventListener("input", (event) => change((x) => setCar(x, event.target.value)));
  $("add-job").addEventListener("input", (event) => change((x) => { x.job = event.target.value; }));
  $("add-price").addEventListener("input", (event) => change((x) => { x.manualMan = event.target.value.replace(/[^\d.]/g, ""); }));
  $("add-phone").addEventListener("input", (event) => change((x) => {
    // 붙여 넣은 +82·빈칸도 정리: 82로 시작하면 0으로 바꾼 뒤 하이픈
    const digits = event.target.value.replace(/\D/g, "");
    x.phone = formatPhone(digits.startsWith("82") ? `0${digits.slice(2)}` : digits);
    event.target.value = x.phone;
  }));
  $("add-notify").addEventListener("change", (event) => { d().notify = event.target.checked; });

  // 화면에 돌아오면 조용히 다시, 오늘이면 60초마다(창이 열려 있으면 안 함)
  document.addEventListener("visibilitychange", () => { if (!document.hidden && st.data && !st.sheet) reload().catch(() => {}); });
  setInterval(() => { if (!document.hidden && isToday() && !st.sheet && !$("pane-board").hidden) reload().catch(() => {}); }, REFRESH_MS);

  return { reload, closeSheets };
}
