/* 연습용 직원 API(POST /_dev/api) — 로컬 개발 서버에만 있다. 배포되지 않는다.
 * 운영에서는 직원 앱(katori-staff-track)이 이 일을 맡는다(track_board·track_create … 5장).
 *
 * 하는 일
 *   옛 화면(/_dev/desk, 시험장 "지금 맡은 차"): create, next, back, pickup, eta, delay, note, list
 *   칠판(시험장 "오늘 칠판"): parse, create(칠판 칸), board, cancel, restore, unpick, hide, phone, msg_preview
 * 규칙은 netlify/lib/의 순수 함수(track·board-line·customer-msgs)와 _dev/play-rules.mjs를 그대로 쓴다.
 * 여기서는 저장소에서 꺼내고 → 규칙 적용 → 다시 저장만 한다.
 *
 * 지키는 것
 * - 손님 번호 전체는 어떤 응답에도 안 나간다(끝 4자리 phoneTail만).
 * - 손님 카톡·문자는 절대 안 보낸다. 미리보기 글만 돌려준다.
 * - 금액은 화면이 보낸 itemIds·classes로 서버(여기)가 가격표에서 다시 계산한다.
 * - 운영에서는 토큰 원문을 어디에도 저장하지 않는다(해시만). 연습 화면에서 링크를 다시 보여 주려고,
 *   개발 서버 메모리(tokensById)에만 원문을 들고 있는다. 공장차·직원차 줄은 링크를 안 준다. */

import { randomUUID } from "node:crypto";
import { parseBoardLine, toBoardLine, toCreateInput } from "../netlify/lib/board-line.mjs";
import { CUSTOMER_KINDS, customerValues, renderCustomerSms, renderCustomerText } from "../netlify/lib/customer-msgs.mjs";
import { isShop } from "../netlify/lib/shops.mjs";
import { BOOKED_STEP } from "../netlify/lib/stages.mjs";
import { hashToken, makeToken } from "../netlify/lib/token.mjs";
import {
  InputError, addAct, cancelTrack, newTrack, nextStage, noCustomer, phoneTail, pickUp, previousStage,
  publicView, restoreTrack, setDelay, setEta, setNote, setPhone, stateOf, undoPickUp,
} from "../netlify/lib/track.mjs";
import { boardTotals, dayRange, isDateText, kstToday, lateMinutes, priceFromList, customerKindFor } from "./play-rules.mjs";

const ACT_BY = "연습 직원"; // 시험장에는 로그인이 없어서 누른 사람은 늘 이 이름
const ACTS_SHOWN = 10; // 줄 창 기록에 보이는 수(5-1)
const CAR_CHIPS_DAYS = 60; // 차 이름 칩: 최근 며칠 차를 세나(11-13)
const CAR_CHIPS_MAX = 20;
const DAY_MS = 24 * 60 * 60 * 1000;

/* 연습 가격표(11-1의 연습 표, 전부 지어낸 값). 진짜 금액은 이 레포 어디에도 없다.
 * 묶음 A "세차용"(세단 중형·세단 대형·SUV 승합), 묶음 B "실내용"(대형·특대형). */
const PRACTICE_SHOP_LIST = Object.freeze({
  classSets: [
    { id: "A", name: "세차용", classes: [{ id: "sedan_m", name: "세단 중형" }, { id: "sedan_l", name: "세단 대형" }, { id: "suv_van", name: "SUV 승합" }] },
    { id: "B", name: "실내용", classes: [{ id: "large", name: "대형" }, { id: "xlarge", name: "특대형" }] },
  ],
  main: [
    { id: "lv1", name: "레벨1", sub: "", kind: "wash", level: 1, classSet: "A", prices: { sedan_m: 20000, sedan_l: 30000, suv_van: 40000 } },
    { id: "lv2", name: "레벨2", sub: "", kind: "wash", level: 2, classSet: "A", prices: { sedan_m: 60000, sedan_l: 70000, suv_van: 80000 } },
    { id: "inside", name: "실내", sub: "", kind: "wash", classSet: "B", prices: { large: 50000, xlarge: 60000 } },
    { id: "glass", name: "유리막", sub: "", kind: "wash", classSet: "B", prices: { large: 100000 } },
  ],
  addons: [
    { id: "engine", name: "엔진룸", sub: "", priceWon: 10000 },
    { id: "seat", name: "시트 클리닝", sub: "", priceWon: 20000 },
  ],
  models: [
    { name: "카니발", classes: { A: "suv_van", B: "xlarge" } },
    { name: "G80", classes: { A: "sedan_l", B: "large" } },
    { name: "니로", classes: { A: "sedan_m", B: "large" } },
    { name: "K5", classes: { A: "sedan_m", B: "large" } },
  ],
  staffCanEditPrice: true,
});
// 세차 레벨 가격표라 세차장인 목감점에만 둔다(금이점은 정비소 — 2026-12-01 대표 재정정).
export const PRACTICE_PRICE_LIST = { shops: { geumi: PRACTICE_SHOP_LIST } };

// create가 newTrack에 넘기는 칸(그 밖의 칸은 버린다)
const CREATE_FIELDS = ["shop", "kind", "car", "plate", "skip", "note", "memo", "eta", "scheduledAt", "arrived",
  "priceWon", "factory", "level", "job", "phone", "tags"];

const iso = (ms) => new Date(ms).toISOString();
const msOrNull = (value) => (value ? Date.parse(value) : null);

export function createDevApi({ store, now = Date.now, phones = {}, baseUrl = "http://127.0.0.1:8795", priceList = PRACTICE_PRICE_LIST }) {
  const tokensById = new Map();

  const linkFor = (id) => `${baseUrl}/t/#${tokensById.get(id)}`;
  const shopList = (shop) => priceList.shops[shop] || { classSets: [], main: [], addons: [], models: [] };

  /* 직원 화면에 보일 한 줄: 손님용 보기(view) + 칠판 칸. 번호는 끝 4자리만.
   * 공장차·직원차는 손님이 없으니 link가 null. */
  function boardItem(row) {
    const at = now();
    const view = publicView(row, phones);
    const item = {
      id: row.id,
      plate: row.plate,
      link: noCustomer(row) ? null : linkFor(row.id),
      view,
      shop: row.shop,
      kind: row.kind,
      kindName: view.kindName,
      car: row.car,
      stage: row.stage,
      steps: view.steps.map(({ id, name }) => ({ id, name })),
      currentIndex: view.currentIndex,
      state: view.state,
      scheduledAt: msOrNull(row.scheduled_at),
      canceledAt: msOrNull(row.canceled_at),
      closedAt: msOrNull(row.closed_at),
      priceWon: row.price_won ?? null,
      level: row.level ?? null,
      job: row.job || "",
      factory: row.factory === true,
      tags: [...(row.factory === true ? ["factory"] : []), ...(row.tags || [])],
      items: row.items || [],
      cancelReason: row.cancel_reason || "",
      phoneTail: phoneTail(row, at),
      custMsgs: Object.fromEntries(Object.entries(row.cust_msgs || {}).map(([kind, when]) => [kind, msOrNull(when)])),
      acts: (row.acts || []).slice(-ACTS_SHOWN).reverse()
        .map((act) => ({ what: act.what, stage: act.stage || "", byName: act.by, at: Date.parse(act.at) })),
      boardLine: toBoardLine({
        scheduledAt: row.scheduled_at, car: row.car, job: row.job, level: row.level,
        priceWon: row.price_won ?? undefined, factory: row.factory, tags: row.tags,
      }, { today: kstToday(at) }),
    };
    item.late = lateMinutes(item, at);
    return item;
  }

  // 손님 카톡 미리보기(보내지 않음). 글은 publicView에서만 만든다 → 금액·번호가 들어갈 길이 없다.
  function preview(row, kind) {
    const values = customerValues(kind, publicView(row, phones));
    const token = tokensById.get(row.id);
    return {
      kind,
      name: CUSTOMER_KINDS[kind].name,
      button: CUSTOMER_KINDS[kind].button,
      text: renderCustomerText(kind, values),
      sms: token ? renderCustomerSms(kind, values, { appUrl: baseUrl, token }) : "",
    };
  }

  // 손님 카톡 "예상"(5-4 모양 + 미리보기). 시험장은 보내지 않으니 send 대신 preview.
  function customerFor(kind, row) {
    if (!kind) return null;
    if (noCustomer(row)) return { kind, will: "factory" };
    if (!row.customer_phone) return { kind, will: "no_phone" };
    return { kind, will: "preview", preview: preview(row, kind) };
  }

  async function findById(id) {
    const rows = await store.listAll();
    const row = rows.find((candidate) => candidate.id === id);
    if (!row) throw new InputError("id", "not_found");
    return row;
  }

  // 건 하나를 꺼내 규칙(makePatch)을 적용하고 저장한다. what이 있으면 기록(acts)과 손님 카톡 예상을 붙인다.
  async function change(id, makePatch, what) {
    const row = await findById(id);
    const at = now();
    const patch = makePatch(row, at);
    if (what) {
      const stage = patch.stage || row.stage;
      patch.acts = addAct(row, { what, stage, by: ACT_BY, at: iso(at) });
    }
    const saved = await store.update(row.id, patch);
    const kind = customerKindFor(what, { stage: saved.stage, steps: saved.steps, delayNote: saved.delay_note });
    return { item: boardItem(saved), customer: customerFor(kind, saved) };
  }

  /* 새 건. 옛 화면 본문(shop·kind·car·plate)도 그대로 받는다.
   * itemIds가 오면 가격표에서 항목 사본·합계를 만든다(손으로 친 priceWon이 있으면 그게 이김).
   * notifyCustomer: 예약 카톡 미리보기를 띄울지(번호가 있고 예약으로 시작할 때만) */
  async function create(body) {
    const input = {};
    for (const field of CREATE_FIELDS) if (body[field] !== undefined) input[field] = body[field];
    if (body.itemIds !== undefined) {
      const priced = priceFromList(shopList(body.shop), body.itemIds, body.classes ?? {});
      if (!priced.ok) throw new InputError(priced.field);
      input.items = priced.items;
      if ((input.priceWon === undefined || input.priceWon === null) && priced.items.length > 0) input.priceWon = priced.total;
    }
    const at = now();
    const token = makeToken();
    const row = newTrack(input, { id: randomUUID(), tokenHash: hashToken(token), staffId: "dev-desk", now: at });
    row.acts = addAct(row, { what: "create", stage: row.stage, by: ACT_BY, at: iso(at) });
    const wantsBooked = body.notifyCustomer === true && stateOf(row) === "booked";
    if (wantsBooked && row.customer_phone) row.cust_msgs = { booked: iso(at) };
    await store.insert(row);
    tokensById.set(row.id, token);
    return { item: boardItem(row), token, customer: wantsBooked ? customerFor("cust_booked", row) : null };
  }

  async function list() {
    const rows = (await store.listAll()).filter((row) => !row.hidden_at);
    rows.sort((a, b) => b.created_at.localeCompare(a.created_at));
    return { items: rows.map(boardItem) };
  }

  // 한 줄 풀이(브라우저 대신 서버에서). today는 서버 시계의 한국 날짜.
  function parse({ line, shop }) {
    if (!isShop(shop)) throw new InputError("shop");
    if (typeof line !== "string" || line.length > 200) throw new InputError("line");
    const parsed = parseBoardLine(line, { today: kstToday(now()), shop, priceList: shopList(shop) });
    return { parsed, input: toCreateInput(parsed, shop) };
  }

  /* 오늘 칠판(5-3을 줄인 것): 그날 그 지점 줄(취소·찾아간 줄 포함, 숨긴 줄 제외) 시각순 + 어제부터 있는 차 + 합계 */
  async function board({ shop, date }) {
    if (!isShop(shop)) throw new InputError("shop");
    const at = now();
    const today = kstToday(at);
    const day = date === undefined || date === null || date === "" ? today : date;
    if (!isDateText(day)) throw new InputError("date");
    const { from, to } = dayRange(day);
    const rows = (await store.listAll()).filter((row) => row.shop === shop && !row.hidden_at);
    const when = (row) => Date.parse(row.scheduled_at);
    const tracks = rows.filter((row) => when(row) >= from && when(row) < to)
      .sort((a, b) => when(a) - when(b) || a.created_at.localeCompare(b.created_at))
      .map(boardItem);
    const carry = day !== today ? [] : rows
      .filter((row) => when(row) < from && !row.canceled_at && !row.closed_at && row.stage !== BOOKED_STEP)
      .sort((a, b) => when(a) - when(b))
      .map(boardItem);
    return {
      date: day, today, now: at, shop, tracks, carry,
      totals: boardTotals(tracks),
      priceList: shopList(shop),
      carChips: carChips(rows, at),
    };
  }

  /* 번호 넣기·바꾸기·지우기. offerBooked = 새로 넣었고, 예약 카톡을 아직 안 보냈고, 닫히지 않음(5-2) */
  async function phone(body) {
    const row = await findById(body.id);
    const patch = setPhone(row, body.phone);
    const saved = await store.update(row.id, patch);
    const offerBooked = patch.customer_phone !== null && !row.customer_phone
      && !(row.cust_msgs || {}).booked && !row.closed_at;
    return { item: boardItem(saved), offerBooked };
  }

  async function msgPreview(body) {
    const kind = String(body.kind || "").startsWith("cust_") ? body.kind : `cust_${body.kind}`;
    if (!Object.hasOwn(CUSTOMER_KINDS, kind)) throw new InputError("kind");
    const row = await findById(body.id);
    if (noCustomer(row)) throw new InputError("id", "no_customer");
    return { preview: preview(row, kind), hasPhone: Boolean(row.customer_phone) };
  }

  const ops = {
    create: (body) => create(body),
    next: (body) => change(body.id, nextStage, "move"),
    back: (body) => change(body.id, previousStage, "back"),
    pickup: (body) => change(body.id, pickUp, "pickup"),
    unpick: (body) => change(body.id, undoPickUp, "unpick"),
    cancel: (body) => change(body.id, (row, at) => cancelTrack(row, at, body.reason), "cancel"),
    restore: (body) => change(body.id, restoreTrack, "restore"),
    // 넣기 되돌리기(11-3): 지우지 않고 숨긴다
    hide: (body) => change(body.id, (row, at) => ({ hidden_at: iso(at), updated_at: iso(at) })),
    eta: (body) => change(body.id, (row, at) => setEta(row, body.eta, at)),
    delay: (body) => change(body.id, (row, at) => setDelay(row, body.note, at), "delay"),
    note: (body) => change(body.id, (row, at) => setNote(row, body.note, at)),
    list: () => list(),
    parse: (body) => parse(body),
    board: (body) => board(body),
    phone: (body) => phone(body),
    msg_preview: (body) => msgPreview(body),
  };

  // body = { op, ... } → { status, data }
  async function run(body) {
    const opName = body && body.op;
    const isKnownOp = typeof opName === "string" && Object.hasOwn(ops, opName);
    if (!isKnownOp) return { status: 400, data: { error: "bad_request", field: "op" } };
    try {
      const result = await ops[opName](body);
      return { status: 200, data: { ok: true, ...result } };
    } catch (err) {
      if (err instanceof InputError) return { status: 400, data: { error: err.code, field: err.field } };
      throw err;
    }
  }

  return { run, create, linkFor };
}

// 차 이름 칩(11-13): 최근 60일 그 지점 차 이름을 많이 온 순으로 20개
function carChips(rows, now) {
  const counts = new Map();
  for (const row of rows) {
    if (!row.car || now - Date.parse(row.created_at) > CAR_CHIPS_DAYS * DAY_MS) continue;
    counts.set(row.car, (counts.get(row.car) || 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "ko"))
    .slice(0, CAR_CHIPS_MAX).map(([car]) => car);
}

/* 서버를 켤 때 넣는 연습 건(옛 화면용). 어제 들어와서 아직 가게에 있는 차라, 칠판에서는 "어제부터 있는 차"로 보인다.
 * 차종은 흔한 차, 번호판은 지어낸 값. */
export async function seedPractice(devApi, now) {
  const HOUR = 60 * 60 * 1000;
  const yesterday = new Date(now - 26 * HOUR).toISOString();
  const samples = [
    { input: { shop: "mokgam", kind: "repair", car: "현대 쏘나타", plate: "99하0101", note: "범퍼 안쪽도 같이 보고 있어요.", eta: new Date(now + 26 * HOUR).toISOString() }, moves: 2 },
    { input: { shop: "geumi", kind: "wash", car: "기아 쏘렌토", plate: "98하0202", eta: new Date(now + 2 * HOUR).toISOString() }, moves: 1 },
    { input: { shop: "geumi", kind: "wrap", car: "BMW 520i", plate: "97하0303" }, moves: 4 },
    { input: { shop: "mokgam", kind: "repair", car: "현대 아반떼", plate: "96하0404", skip: ["paint"] }, moves: 1, delay: "부품이 하루 늦게 와요" },
  ];
  const made = [];
  for (const sample of samples) {
    const { item } = await devApi.create({ ...sample.input, scheduledAt: yesterday, arrived: true });
    for (let i = 0; i < sample.moves; i += 1) await devApi.run({ op: "next", id: item.id });
    if (sample.delay) await devApi.run({ op: "delay", id: item.id, note: sample.delay });
    made.push({ car: sample.input.car, link: devApi.linkFor(item.id) });
  }
  return made;
}

/* 오늘 칠판 연습 줄 6개(목감점 — 세차장): 예약 2, 작업 중 1, 다 됨 1, 취소 1, 공장차 1(7-4).
 * 칠판에 쓰던 한 줄을 풀이(parse) → 만들기(create)로 넣는다 — 직원이 넣는 길과 같다. 번호는 01000000000만. */
export const BOARD_SEED = [
  { line: "10:00 X6 세차 3", moves: 3 },
  { line: "11:00 카니발 레벨2 010-0000-0000", moves: 2 },
  { line: "12:30 G90 세차 5", cancel: "비 와서" },
  { line: "2:00 7시리즈 공 13" },
  { line: "5:30 니로 레벨1 01000000000" },
  { line: "6:30 K5 세차 4" },
];

export async function seedBoard(devApi, shop = "geumi") {
  const made = [];
  for (const sample of BOARD_SEED) {
    const { data } = await devApi.run({ op: "parse", line: sample.line, shop });
    const created = await devApi.run({ op: "create", ...data.input });
    if (created.status !== 200) throw new Error(`연습 줄을 못 넣었어요: ${sample.line} (${created.data.error})`);
    const { id } = created.data.item;
    for (let i = 0; i < (sample.moves || 0); i += 1) await devApi.run({ op: "next", id });
    if (sample.cancel) await devApi.run({ op: "cancel", id, reason: sample.cancel });
    made.push({ car: created.data.item.car, id });
  }
  return made;
}
