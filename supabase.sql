-- ═══════════════════════════════════════════════════════════════
--  카토리 손님앱 — Supabase 준비 (2단계)
--
--  무엇을 만드나
--    1) 표 app_tracks        : 차 한 대의 진행 건 한 줄. 쓰는 쪽은 직원 앱(secret key)뿐.
--    2) 함수 app_track_by_hash: 손님앱(publishable key)이 부를 수 있는 단 하나. 토큰 해시가 맞는
--                              한 줄에서 손님에게 보여도 되는 칸만 돌려준다.
--  어디에 붙여 실행하나
--    직원 앱·장부와 "같은" Supabase 프로젝트 → 왼쪽 메뉴 SQL Editor → 이 파일 전체 붙여넣고 Run.
--    여러 번 돌려도 안전합니다 (if not exists / create or replace).
--
--  ★ 이미 이 표·함수를 만든 적이 있으면 (2026-11-30 칠판 판부터)
--    손님용 함수가 돌려주는 칸이 14칸 → 19칸으로 바뀌었습니다. 그대로 Run 하면
--    create or replace function 이 "cannot change return type" 오류로 멈춥니다.
--    그래서 먼저 SQL Editor에서 아래 한 줄만 손으로 실행하고, 그다음 이 파일 전체를 Run 하세요.
--      drop function public.app_track_by_hash(text);
--    (이 파일의 코드에는 지우는 문장을 넣지 않습니다. 처음 만드는 곳이면 이 단계는 건너뜁니다.)
--
--  실행 뒤 확인 (SQL Editor에서. 셋 다 오류 없이 끝나면 됩니다)
--    select count(*) from public.app_tracks;
--    select * from public.app_track_by_hash(repeat('0', 64));          -- 0줄, 칸 19개
--    select count(*) from public.app_tracks where scheduled_at is null; -- 0
--  그다음 손님앱 폴더에서: npm run check:supabase  (README "2단계: Supabase 붙이기")
--
--  칸 설명은 docs/API.md 4절과 같습니다. 칸을 바꾸면 문서를 먼저 고치세요.
-- ═══════════════════════════════════════════════════════════════

-- ── 표 ────────────────────────────────────────────────────────
create table if not exists public.app_tracks (
  id          uuid         primary key,                         -- 내부 번호 (손님에게 안 나감)
  org         text         not null default 'katori'            -- 사업장(이 앱을 쓰는 회사) id. 나중에 다른 가게에 팔 때 줄을 나누는 칸
              check (org ~ '^[a-z0-9-]{2,40}$'),                --   영문 소문자·숫자·- 만. 지금은 전부 'katori'
  token_hash  text         not null unique                      -- 토큰의 SHA-256. 토큰 원문은 저장하지 않음
              check (token_hash ~ '^[0-9a-f]{64}$'),             --   소문자 hex 64자만 (handler의 hashToken과 같은 모양)
  shop        text         not null,                            -- geumi · mokgam (목록은 shops.mjs가 지킴)
  kind        text         not null,                            -- repair · wash · wrap (목록은 stages.mjs가 지킴)
  car         text         not null default '' check (char_length(car) <= 40),    -- 차종
  plate       text         not null default '' check (char_length(plate) <= 12),  -- 번호판 (손님에겐 끝 4자리만)
  steps       jsonb        not null check (jsonb_typeof(steps) = 'array'),        -- 단계 id 배열
  stage       text         not null,                            -- 지금 단계 id
  events      jsonb        not null default '[]'::jsonb         -- [{ stage, at }] 단계에 들어간 기록
              check (jsonb_typeof(events) = 'array'),
  eta         timestamptz,                                      -- 끝날 것으로 보는 시각 (안 정했으면 null)
  delay_note  text         not null default '' check (char_length(delay_note) <= 80),  -- 늦어지는 이유 한 줄
  delay_at    timestamptz,                                      -- 늦어짐을 알린 시각
  note        text         not null default '' check (char_length(note) <= 200),   -- 손님에게 남긴 한마디
  memo        text         not null default '' check (char_length(memo) <= 500),   -- 내부 메모 (손님에게 안 나감)
  staff_id    text,                                             -- 만든 직원. 직원 앱 표와 외래키로 묶지 않음(레포가 달라서)
  rev         int          not null default 0 check (rev >= 0), -- 고친 횟수. 직원 앱이 "읽은 rev와 같을 때만" 고친다
  created_at  timestamptz  not null,                            -- 입고 시각 (손님에겐 startedAt)
  updated_at  timestamptz  not null,                            -- 손님 화면에 보이는 게 바뀐 마지막 시각
  closed_at   timestamptz,                                      -- 손님이 찾아간 시각
  hidden_at   timestamptz,                                      -- 값이 있으면 숨김 (지우지 않고 숨긴다)
  -- 칠판 판 (2026-11-30). 아래 alter 문과 같은 칸 — 둘을 같이 고친다
  scheduled_at    timestamptz,                                  -- 예약 시각 (손님에겐 scheduledAt). 새 건은 늘 값이 있음
  canceled_at     timestamptz,                                  -- 값이 있으면 취소 (손님에겐 canceledAt). 되살리면 null
  price_won       integer check (price_won is null or (price_won >= 0 and price_won <= 100000000)),  -- 금액(원). 손님에게 안 나감
  factory         boolean not null default false,               -- 공장차. 손님용 함수가 이 줄을 아예 안 돌려줌
  level           smallint check (level is null or (level between 1 and 9)),  -- 레벨 (손님에게 안 나감)
  job             text not null default '' check (char_length(job) <= 40),   -- 할 일 한 줄 (손님에게 안 나감)
  customer_phone  text check (customer_phone is null or customer_phone ~ '^01[016789][0-9]{7,8}$'),  -- 손님 휴대폰(숫자만). 절대 안 나감
  phone_erased_at timestamptz,                                  -- 번호를 자동으로 지운 시각 (지웠다는 사실만)
  cust_msgs       jsonb not null default '{}'::jsonb check (jsonb_typeof(cust_msgs) = 'object'),  -- 손님 카톡 보낸 기록
  items           jsonb not null default '[]'::jsonb check (jsonb_typeof(items) = 'array'),       -- 고른 가격표 항목 사본
  cancel_reason   text not null default '' check (char_length(cancel_reason) <= 40),              -- 취소 이유
  acts            jsonb not null default '[]'::jsonb check (jsonb_typeof(acts) = 'array'),        -- 누가 언제 무엇을 눌렀나 (직원 번호 → 손님에게 안 나감)
  tags            jsonb not null default '[]'::jsonb check (jsonb_typeof(tags) = 'array'),        -- 줄 표시 staff·as·free·cash
  cust_guide      text not null default '' check (char_length(cust_guide) <= 300),                -- 가게 이용 안내 사본 (손님에게 나감)
  cust_door       text not null default '' check (char_length(cust_door) <= 8),                   -- 문 번호 사본 (대표가 켰을 때만)
  cust_pay        jsonb check (cust_pay is null or jsonb_typeof(cust_pay) = 'object')             -- 입금 계좌 사본 { bank, holder, number } 또는 null
);

-- 예전에 rev 없이 만든 표가 있어도 칸을 더해 준다 (이미 있으면 아무 일 없음)
alter table public.app_tracks add column if not exists rev int not null default 0;
alter table public.app_tracks add column if not exists org text not null default 'katori'
  check (org ~ '^[a-z0-9-]{2,40}$');

-- 직원 앱 목록은 "이 사업장의 아직 안 찾아간 건"을 자주 찾는다 → 그 순서로 색인
create index if not exists app_tracks_org_closed on public.app_tracks (org, closed_at);

-- 칠판 판 (2026-11-30): 이미 있는 표에 새 칸을 더한다 (이미 있으면 아무 일 없음).
-- 위 create table 안의 칸과 똑같이 적는다.
alter table public.app_tracks add column if not exists scheduled_at timestamptz;
alter table public.app_tracks add column if not exists canceled_at timestamptz;
alter table public.app_tracks add column if not exists price_won integer
  check (price_won is null or (price_won >= 0 and price_won <= 100000000));
alter table public.app_tracks add column if not exists factory boolean not null default false;
alter table public.app_tracks add column if not exists level smallint
  check (level is null or (level between 1 and 9));
alter table public.app_tracks add column if not exists job text not null default ''
  check (char_length(job) <= 40);
alter table public.app_tracks add column if not exists customer_phone text
  check (customer_phone is null or customer_phone ~ '^01[016789][0-9]{7,8}$');
alter table public.app_tracks add column if not exists phone_erased_at timestamptz;
alter table public.app_tracks add column if not exists cust_msgs jsonb not null default '{}'::jsonb
  check (jsonb_typeof(cust_msgs) = 'object');
-- 【2판】 가격표 사본 · 취소 이유 · 누가 눌렀나 · 줄 표시
alter table public.app_tracks add column if not exists items jsonb not null default '[]'::jsonb
  check (jsonb_typeof(items) = 'array');
alter table public.app_tracks add column if not exists cancel_reason text not null default ''
  check (char_length(cancel_reason) <= 40);
alter table public.app_tracks add column if not exists acts jsonb not null default '[]'::jsonb
  check (jsonb_typeof(acts) = 'array');
alter table public.app_tracks add column if not exists tags jsonb not null default '[]'::jsonb
  check (jsonb_typeof(tags) = 'array');
-- 【2판】 손님 화면에 보여 줄 사본 (가게 이용 안내 · 문 번호 · 입금 계좌) — 직원 앱이 단계가 바뀔 때 채우고 비운다
alter table public.app_tracks add column if not exists cust_guide text not null default ''
  check (char_length(cust_guide) <= 300);
alter table public.app_tracks add column if not exists cust_door text not null default ''
  check (char_length(cust_door) <= 8);
alter table public.app_tracks add column if not exists cust_pay jsonb
  check (cust_pay is null or jsonb_typeof(cust_pay) = 'object');

-- 옛 줄: 예약 시각이 없으면 만든 시각으로 (다시 돌려도 바뀌는 줄 없음)
update public.app_tracks set scheduled_at = created_at where scheduled_at is null;

-- 칠판은 "이 지점의 이 날짜"로 찾는다
create index if not exists app_tracks_board on public.app_tracks (shop, scheduled_at);

-- ── 잠금: RLS 를 켜고 정책은 하나도 만들지 않는다 ──────────────
-- 정책이 0개면 anon·authenticated는 표의 어떤 줄도 직접 볼 수 없다.
alter table public.app_tracks enable row level security;
-- Supabase는 새 표에 anon·authenticated 권한을 기본으로 준다. 전부 걷는다.
revoke all on table public.app_tracks from anon, authenticated;

-- 서버(직원 앱, secret key = service_role)에는 필요한 만큼만 다시 준다.
-- 기록은 지우지 않고 hidden_at으로 숨기므로 delete는 주지 않는다.
revoke all on table public.app_tracks from service_role;
grant usage on schema public to service_role;
grant select, insert, update on table public.app_tracks to service_role;

-- ── 손님앱이 부르는 함수 ──────────────────────────────────────
-- security definer : 부른 사람(anon)이 아니라 이 함수를 만든 사람 권한으로 표를 읽는다.
--                    그래서 anon은 표를 직접 못 읽어도 이 함수로 "한 줄의 보여도 되는 칸"만 받는다.
-- set search_path = '' : 누가 같은 이름의 가짜 표를 다른 스키마에 만들어 끼워 넣지 못하게.
--                    대신 표 이름을 public.app_tracks 로 다 적는다.
-- 돌려주는 칸에 id·org·token_hash·memo·staff_id·rev·hidden_at,
--   price_won·factory·level·job·customer_phone·phone_erased_at·cust_msgs·items·cancel_reason·acts·tags는
--   없다 (tests/supabase-sql.test.mjs가 지킨다).
-- 공장차·직원차 줄은 아예 안 돌려준다 (링크가 새도 손님앱은 404).
-- 주의: 돌려주는 칸을 바꾸면 create or replace가 실패한다. 그땐 먼저 SQL Editor에서 손으로
--       drop function public.app_track_by_hash(text); 를 실행하고 이 파일을 다시 돌린다 (파일 머리 ★ 참고).
create or replace function public.app_track_by_hash(p_hash text)
returns table (
  shop        text,
  kind        text,
  car         text,
  plate       text,
  steps       jsonb,
  stage       text,
  events      jsonb,
  eta         timestamptz,
  delay_note  text,
  delay_at    timestamptz,
  note        text,
  created_at  timestamptz,
  updated_at  timestamptz,
  closed_at   timestamptz,
  scheduled_at timestamptz,
  canceled_at timestamptz,
  cust_guide  text,
  cust_door   text,
  cust_pay    jsonb
)
language sql
stable                    -- 읽기만 한다
security definer
set search_path = ''
as $$
  select t.shop, t.kind, t.car, t.plate, t.steps, t.stage, t.events, t.eta,
         t.delay_note, t.delay_at, t.note, t.created_at, t.updated_at, t.closed_at,
         t.scheduled_at, t.canceled_at, t.cust_guide, t.cust_door, t.cust_pay
  from public.app_tracks as t
  where t.token_hash = p_hash      -- 해시가 정확히 같은 줄만 (비슷한 것·앞부분 일치 없음)
    and t.hidden_at is null        -- 숨긴 건은 없는 것과 똑같이 (손님앱은 404)
    and t.factory = false          -- 공장차는 손님이 없다 (링크가 새도 404)
    and not (t.tags ? 'staff')     -- 직원차도 손님이 없다 (링크가 새도 404)
  limit 1;
$$;

-- 함수는 기본으로 누구나(public) 부를 수 있다. 걷고 꼭 필요한 쪽에만 준다.
revoke all on function public.app_track_by_hash(text) from public, anon, authenticated;
grant execute on function public.app_track_by_hash(text) to anon, service_role;
