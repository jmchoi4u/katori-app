/* supabase.sql 정적 검사 — SQL을 실제로 돌리지는 않는다(진짜 DB 없음).
 * 대신 "꼭 있어야 할 문장"과 "있으면 안 되는 문장"을 글자로 찾는다.
 * 주석(-- …)에는 "delete 없음" 같은 말이 섞여 있어서, 주석을 지운 뒤에 검사한다. */

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const RAW_SQL = await readFile(new URL("../supabase.sql", import.meta.url), "utf8");

// 줄 끝까지의 -- 주석을 지우고, 소문자로, 빈칸을 하나로 모은다
function codeOnly(sql) {
  return sql
    .split("\n")
    .map((line) => line.replace(/--.*$/, ""))
    .join("\n")
    .toLowerCase()
    .replace(/\s+/g, " ");
}

const SQL = codeOnly(RAW_SQL);

// 함수 app_track_by_hash 부분만 (create … 부터 $$; 까지)
function functionPart() {
  const start = SQL.indexOf("create or replace function public.app_track_by_hash");
  assert.ok(start >= 0, "함수가 있다");
  const end = SQL.indexOf("$$;", start);
  return SQL.slice(start, end + 3);
}

// returns table ( … ) 안의 칸 이름들
function returnedColumns() {
  const match = functionPart().match(/returns table \((.*?)\) language/);
  assert.ok(match, "returns table (…)가 있다");
  return match[1].split(",").map((part) => part.trim().split(" ")[0]);
}

// 함수 본문 select … from 사이의 칸 이름들 (t.shop → shop)
function selectedColumns() {
  const match = functionPart().match(/\$\$ select (.*?) from public\.app_tracks/);
  assert.ok(match, "본문이 public.app_tracks에서 고른다");
  return match[1].split(",").map((part) => part.trim().replace(/^t\./, ""));
}

// create table ( … ); 부분만
function createTablePart() {
  const start = SQL.indexOf("create table if not exists public.app_tracks (");
  assert.ok(start >= 0, "create table이 있다");
  const end = SQL.indexOf(");", start);
  return SQL.slice(start, end + 2);
}

// 앞의 14칸 순서 그대로, 그 뒤에 칠판 판 2칸, 그 뒤에 【2판】 손님 사본 3칸 = 19칸
const CUSTOMER_COLUMNS = [
  "shop", "kind", "car", "plate", "steps", "stage", "events", "eta",
  "delay_note", "delay_at", "note", "created_at", "updated_at", "closed_at",
  "scheduled_at", "canceled_at",
  "cust_guide", "cust_door", "cust_pay",
];
const SECRET_COLUMNS = [
  "id", "org", "token_hash", "memo", "staff_id", "rev", "hidden_at",
  "price_won", "factory", "level", "job", "customer_phone", "phone_erased_at", "cust_msgs",
  "items", "cancel_reason", "acts", "tags",
];

// 칠판 판(2-2)의 새 칸 — 이름 → 정의 (codeOnly로 빈칸을 모은 모양)
const NEW_COLUMNS = {
  scheduled_at: "scheduled_at timestamptz",
  canceled_at: "canceled_at timestamptz",
  price_won: "price_won integer check (price_won is null or (price_won >= 0 and price_won <= 100000000))",
  factory: "factory boolean not null default false",
  level: "level smallint check (level is null or (level between 1 and 9))",
  job: "job text not null default '' check (char_length(job) <= 40)",
  customer_phone: "customer_phone text check (customer_phone is null or customer_phone ~ '^01[016789][0-9]{7,8}$')",
  phone_erased_at: "phone_erased_at timestamptz",
  cust_msgs: "cust_msgs jsonb not null default '{}'::jsonb check (jsonb_typeof(cust_msgs) = 'object')",
  items: "items jsonb not null default '[]'::jsonb check (jsonb_typeof(items) = 'array')",
  cancel_reason: "cancel_reason text not null default '' check (char_length(cancel_reason) <= 40)",
  acts: "acts jsonb not null default '[]'::jsonb check (jsonb_typeof(acts) = 'array')",
  tags: "tags jsonb not null default '[]'::jsonb check (jsonb_typeof(tags) = 'array')",
  cust_guide: "cust_guide text not null default '' check (char_length(cust_guide) <= 300)",
  cust_door: "cust_door text not null default '' check (char_length(cust_door) <= 8)",
  cust_pay: "cust_pay jsonb check (cust_pay is null or jsonb_typeof(cust_pay) = 'object')",
};

// 손님 함수의 where 절 전체 (주석을 지우고 빈칸을 모은 모양)
const CUSTOMER_WHERE =
  "where t.token_hash = p_hash and t.hidden_at is null and t.factory = false and not (t.tags ? 'staff') limit 1;";

test("supabase.sql: 사업장(org) 칸 — 기본값 katori, 모양 검사, 옛 표에도 더해 주고, 색인이 있다", () => {
  assert.match(SQL, /org text not null default 'katori' check \(org ~ '\^\[a-z0-9-\]\{2,40\}\$'\)/);
  assert.match(SQL, /alter table public\.app_tracks add column if not exists org text not null default 'katori'/);
  assert.match(SQL, /create index if not exists app_tracks_org_closed on public\.app_tracks \(org, closed_at\)/);
});

test("supabase.sql: org 모양 규칙 — 기본값은 통과하고 이상한 값은 막힌다", () => {
  const rule = /^[a-z0-9-]{2,40}$/; // SQL의 check와 같은 식
  for (const ok of ["katori", "wash-pro", "shop2"]) assert.match(ok, rule);
  for (const bad of ["", "k", "Katori", "카토리", "a b", "x".repeat(41)]) assert.doesNotMatch(bad, rule);
});

test("supabase.sql: 표 app_tracks를 if not exists로 만들고 rev 칸이 있다", () => {
  assert.match(SQL, /create table if not exists public\.app_tracks/);
  assert.match(SQL, /rev int not null default 0/);
  assert.match(SQL, /token_hash text not null unique check \(token_hash ~ '\^\[0-9a-f\]\{64\}\$'\)/);
});

test("supabase.sql: 글 길이 check가 API.md 4절과 같다", () => {
  const limits = {
    car: 40, plate: 12, note: 200, delay_note: 80, memo: 500,
    job: 40, cancel_reason: 40, cust_guide: 300, cust_door: 8,
  };
  for (const [column, max] of Object.entries(limits)) {
    assert.ok(SQL.includes(`check (char_length(${column}) <= ${max})`), `${column} ${max}자`);
  }
});

test("supabase.sql: RLS를 켜고 정책은 0개", () => {
  assert.match(SQL, /alter table public\.app_tracks enable row level security/);
  assert.doesNotMatch(SQL, /create policy/);
});

test("supabase.sql: anon·authenticated는 표 권한을 전부 걷는다", () => {
  assert.match(SQL, /revoke all on table public\.app_tracks from anon, authenticated/);
  // 표에 대한 grant가 anon·authenticated에게 가는 문장이 없다
  const grants = SQL.match(/grant [^;]* on table public\.app_tracks to [^;]*;/g) || [];
  for (const grant of grants) {
    assert.doesNotMatch(grant, /\b(anon|authenticated|public)\b(?!\.)/, grant);
  }
});

test("supabase.sql: service_role에는 select·insert·update만, delete는 없다", () => {
  assert.match(SQL, /grant select, insert, update on table public\.app_tracks to service_role/);
  const grants = SQL.match(/grant [^;]*;/g) || [];
  for (const grant of grants) {
    assert.doesNotMatch(grant, /\b(delete|truncate|all)\b/, grant);
  }
});

test("supabase.sql: 함수는 security definer + search_path = '' + 표 이름을 다 적는다", () => {
  const fn = functionPart();
  assert.match(fn, /security definer/);
  assert.match(fn, /set search_path = ''/);
  assert.match(fn, /from public\.app_tracks as t/);
  assert.match(fn, /where t\.token_hash = p_hash and t\.hidden_at is null/);
});

test("supabase.sql: 함수는 숨긴 줄·공장차·직원차를 안 돌려준다 (where 절 전체)", () => {
  const fn = functionPart();
  assert.ok(fn.includes(CUSTOMER_WHERE), `where 절이 "${CUSTOMER_WHERE}"와 같다`);
  assert.ok(fn.includes("and t.factory = false"), "공장차 제외");
  assert.ok(fn.includes("and not (t.tags ? 'staff')"), "직원차 제외");
});

test("supabase.sql: 함수가 돌려주는 칸은 손님에게 보여도 되는 19칸뿐이다", () => {
  assert.equal(CUSTOMER_COLUMNS.length, 19);
  assert.deepEqual(returnedColumns(), CUSTOMER_COLUMNS);
  assert.deepEqual(selectedColumns(), CUSTOMER_COLUMNS);
  for (const secret of SECRET_COLUMNS) {
    assert.ok(!returnedColumns().includes(secret), `돌려주는 칸에 ${secret} 없음`);
    assert.ok(!selectedColumns().includes(secret), `고르는 칸에 ${secret} 없음`);
  }
});

test("supabase.sql: 절대 안 돌려주는 칸 목록은 옛 7칸 + 새 11칸이고, 돌려주는 칸과 겹치지 않는다", () => {
  assert.equal(SECRET_COLUMNS.length, 18);
  for (const name of ["price_won", "factory", "level", "job", "customer_phone", "phone_erased_at",
    "cust_msgs", "items", "cancel_reason", "acts", "tags"]) {
    assert.ok(SECRET_COLUMNS.includes(name), `${name}은 숨기는 칸`);
  }
  for (const name of SECRET_COLUMNS) assert.ok(!CUSTOMER_COLUMNS.includes(name), `${name}은 손님 칸이 아님`);
  // 새 칸은 전부 둘 중 하나로 분류돼 있다 (빠뜨린 칸 없음)
  for (const name of Object.keys(NEW_COLUMNS)) {
    assert.ok(CUSTOMER_COLUMNS.includes(name) || SECRET_COLUMNS.includes(name), `${name} 분류됨`);
  }
});

test("supabase.sql: 함수가 돌려주는 새 칸의 모양이 표 칸과 같다", () => {
  const fn = functionPart();
  for (const piece of [
    "scheduled_at timestamptz", "canceled_at timestamptz",
    "cust_guide text", "cust_door text", "cust_pay jsonb",
  ]) {
    assert.ok(fn.includes(piece), piece);
  }
});

test("supabase.sql: 새 칸마다 create table 안에도, 옛 표용 add column if not exists에도 같은 정의가 있다", () => {
  const table = createTablePart();
  for (const [name, def] of Object.entries(NEW_COLUMNS)) {
    assert.ok(table.includes(`${def},`) || table.includes(`${def} )`), `create table 안에 ${name}`);
    assert.ok(SQL.includes(`alter table public.app_tracks add column if not exists ${def};`), `add column ${name}`);
  }
});

test("supabase.sql: 옛 줄의 예약 시각을 만든 시각으로 채운다 — 칸을 더한 뒤, 빈 줄만", () => {
  const backfill = "update public.app_tracks set scheduled_at = created_at where scheduled_at is null;";
  const at = SQL.indexOf(backfill);
  assert.ok(at >= 0, "backfill 문장이 있다");
  assert.ok(at > SQL.indexOf("add column if not exists scheduled_at"), "칸을 더한 뒤에 채운다");
  // update는 이 한 줄뿐이고 where 없는 update는 없다
  const updates = SQL.match(/\bupdate (?!on )[^;]*;/g) || []; // grant select, insert, update on … 는 빼고
  assert.deepEqual(updates, [backfill]);
});

test("supabase.sql: 칠판 색인 (shop, scheduled_at)이 있다", () => {
  assert.ok(SQL.includes("create index if not exists app_tracks_board on public.app_tracks (shop, scheduled_at);"));
  assert.ok(SQL.indexOf("app_tracks_board") > SQL.indexOf("add column if not exists scheduled_at"), "칸을 더한 뒤 색인");
});

test("supabase.sql: 여러 번 돌려도 안전한 문장만 쓴다", () => {
  const creates = SQL.match(/\bcreate (?!or replace )\w+ [^(;]*/g) || [];
  for (const create of creates) assert.match(create, /if not exists/, create);
  const adds = SQL.match(/\badd column [^;]*/g) || [];
  assert.ok(adds.length >= Object.keys(NEW_COLUMNS).length);
  for (const add of adds) assert.match(add, /^add column if not exists /, add);
  assert.match(SQL, /create or replace function public\.app_track_by_hash/);
  // 함수가 쓰는 칸(factory·tags)은 함수보다 먼저 더해진다
  const fnAt = SQL.indexOf("create or replace function");
  for (const name of ["factory", "tags", "scheduled_at", "canceled_at", "cust_guide", "cust_door", "cust_pay"]) {
    assert.ok(SQL.indexOf(`add column if not exists ${name} `) < fnAt, `${name}은 함수보다 먼저`);
  }
});

test("supabase.sql: 파일 머리 주석에 손으로 drop 한 줄 안내와 실행 뒤 확인 select가 있다 (코드에는 없음)", () => {
  const head = RAW_SQL.slice(0, RAW_SQL.indexOf("create table"));
  const commentLines = head.split("\n").filter((line) => line.trim().startsWith("--"));
  assert.ok(commentLines.some((line) => line.includes("drop function public.app_track_by_hash(text);")), "drop 안내");
  assert.ok(commentLines.some((line) => line.includes("select * from public.app_track_by_hash(repeat('0', 64));")), "확인 select");
  assert.ok(commentLines.some((line) => line.includes("where scheduled_at is null")), "backfill 확인 select");
  assert.ok(!SQL.includes("drop function"), "코드에는 drop이 없다");
});

test("supabase.sql: 함수 실행 권한은 public에서 걷고 anon·service_role에만 준다", () => {
  assert.match(SQL, /revoke all on function public\.app_track_by_hash\(text\) from public, anon, authenticated/);
  assert.match(SQL, /grant execute on function public\.app_track_by_hash\(text\) to anon, service_role;/);
  const fnGrants = SQL.match(/grant [^;]* on function [^;]*;/g) || [];
  assert.equal(fnGrants.length, 1, "함수 grant는 한 줄뿐");
});

test("supabase.sql: 지우는 문장(drop·delete·truncate)이 코드에 없다", () => {
  assert.doesNotMatch(SQL, /\b(drop|truncate)\b/);
  assert.doesNotMatch(SQL, /\bdelete from\b/);
});
