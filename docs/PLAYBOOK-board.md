# 플레이북 · 오늘 칠판(디지털 쌍둥이) — 2026-11-30

**목감점 = 세차장(id `geumi`), 금이점 = 정비소(id `mokgam`) (2026-12-01 대표 재정정 — id는 저장된 데이터 때문에 그대로, 보이는 이름만 바꿈)**

뇌(계획·검토)가 바뀌어도 이어서 만들 수 있게 적은 문서야. 손(구현 에이전트)에게는 8장의 브리프를 그대로 붙여 주면 돼.
**시안 2판(2026-11-30 대표 승인, "시작")**: 화면 모양의 기준은 `/Users/jm/Desktop/Projects/katori-staff-track/_dev/mock-board.html`(폰 화면 9장)이야. 2판에서 더해진 것(가격표·오전/오후·되돌리기·게임 장치·가게 태블릿·앱 받기)은 **11장**에 있고, 앞 장과 다르면 11장이 이겨. 앞쪽 일(A1·A2·A3·B2·B3·B6)에 미리 접어 넣은 것은 그 일의 "【2판】" 줄에 적었어.
이 레포는 공개야. 이 문서에도 진짜 이름·전화번호·금액·키는 없어. 전화번호 예시는 전부 `010-0000-0000` 꼴(테스트 `tests/config.test.mjs`가 문서까지 검사해).

두 레포:

| 무엇 | 어디 | 브랜치 |
|---|---|---|
| 손님앱(규칙 원본·표 주인) | `/Users/jm/Desktop/Projects/katori-app` | `feat/progress-tracker` |
| 직원 앱(쓰는 쪽·알림) | `/Users/jm/Desktop/Projects/katori-staff-track` | `feat/customer-track` |
| **건드리면 안 되는 곳** | `/Users/jm/Desktop/Projects/katori-staff` (다른 세션이 씀), 브랜드 사이트, 금전출납부 | — |

---

## 1. 무엇을 만드나 (대표와 정한 것)

가게는 지금처럼 **화이트보드와 단톡을 그대로 쓴다.** 우리는 그 옆에 "디지털 쌍둥이"를 둔다. 직원은 칠판에 쓰던 그 한 줄을 그대로 넣고, 대표와 손님은 폰으로 본다.

| 번호 | 정한 것 |
|---|---|
| 1 | **한 줄 입력**: 칠판·단톡에 쓰던 줄을 붙여 넣기 → 풀이(parser) → "이렇게 넣을까요?" 미리보기(칸마다 고칠 수 있음) → 저장 → "단톡에 공유" 버튼 |
| 2 | **오늘 칠판 화면**(직원·대표, 폰 먼저): 시각순 줄. 시각 · 차 · 일/레벨 · 금액(만) 또는 공장차 · 상태. 줄을 누르면 다음 단계 큰 버튼 하나. 한 번 더 들어가면 취소(줄 긋기, 지우지 않음)/되살리기, 시각·금액·레벨·메모·전화번호, 손님 링크 |
| 3 | **단계**: 모든 종류 앞에 `예약` 단계가 생김. 세차는 예약 → 입고 → 작업 중 → 다 됐어요 → (찾아감) |
| 4 | **손님 화면**: 예약 화면("예약됐어요" + 날짜·시각 + 전화·오시는 길) → 지금의 진행 화면. 금액은 절대 안 보임. 공장차는 손님 링크 없음. 취소되면 "예약이 취소됐어요", 되살리면 다시 정상 |
| 5 | **직원·대표 카톡 알림**: 직원 앱에 이미 있는 알림톡 틀을 그대로 씀. 새 종류: 새 예약, 작업 시작, 다 됨, 취소/되살림, 늦어짐, 대표용 하루 마감 요약 |
| 6 | **손님 전화번호 저장 + 손님 카톡**(2026-11-30 대표 결정으로 이번에 포함): 번호를 저장하고, 손님에게 예약·작업 시작·늦어짐·다 됨·취소/되살림 카톡을 보냄. 번호는 화면에 끝 4자리만, 닫힌 뒤 30일에 자동으로 지움 |
| 7 | **번호 넣기 쉽게**: 한 줄에 번호가 섞여 있으면 풀이가 전화 칸으로 빼냄. 미리보기에 전화 칸(숫자 자판·자동 하이픈). 통화 기록에서 복사한 번호(+82, 빈칸)도 받음. 나중에 줄 상세에서 넣거나 고칠 수 있고, 나중에 넣으면 "예약 확인 카톡 보내기"를 **한 번 물어봄**(몰래 자동으로 안 보냄) |
| 8 | **가격표**(2판): 대표가 지점마다 항목(버튼 6개까지)과 추가 옵션을 정함. 직원은 넣기 창에서 버튼을 누르면 합계가 금액으로 들어감 → 11-1 |
| 9 | **오전/오후**(2판): 칠판을 오전·오후로 묶고 시각마다 작은 오전/오후. 넣기 창은 오전\|오후 큰 버튼 + 시·분 칩 + "→ 오전 11:00 에 와요". 예약 시각이 10분 지났는데 안 온 줄은 빨간 테두리 "아직 안 옴" → 11-2 |
| 10 | **취소·되돌리기**(2판): 상태를 바꿀 때마다 몇 초 "되돌리기", 줄 창에 "한 칸 뒤로", 취소는 이유 칩을 고르고, 취소 줄엔 "↺ 되살리기" → 11-3 |
| 11 | **게임 장치**(2판): 팀이 먼저. 오늘 팀 목표 막대, "다 됐어요" 축하 화면, 우리 팀 탭(이번 달 팀 보상·이번 주 기록·배지·칭찬). 점수는 약속 지킴·다시 작업 0·칭찬으로만, 속도 점수와 사람끼리 순위는 처음부터 꺼짐 → 11-4 |
| 12 | **가게 태블릿 모드**(뒤 물결): 칠판 옆 벽 태블릿. 출퇴근 기계 연결을 그대로 써서 로그인 없이 칠판이 뜸 → 11-5 |
| 13 | **앱 받기**(뒤 물결): 손님앱 `/app` 똑똑한 링크와 진행 화면의 작은 "앱으로 받기" 띠 → 11-6 |
| 14 | **줄 표시·칠판 메모·달력·공장차 대기·가게 안내**(칠판 사진에서 나온 것): 직원차·AS·서비스·현금 표시(11-7), 칠판 메모(11-8), 달력과 휴무일(11-10), 공장차 대기(11-11), 손님 화면의 가게 이용 안내·입금 계좌(11-12) |
| 15 | **누가 쓰나**: 대표 + 세차장 매니저 + 실장(이름은 어디에도 안 적음). 권한은 지금 규칙 그대로(`features.tracks`) |

### 이번에 안 하는 것

| 안 하는 것 | 왜 |
|---|---|
| 대기실 TV | 뒤 단계(10장에 윤곽만). 벽 태블릿은 11-5, 월 달력은 11-10으로 들어옴 |
| 여러 줄 한꺼번에 붙여 넣기 | 풀이는 한 줄만. 뒤 단계 |
| 손님이 직접 예약·결제 | 범위 밖 |
| 금액을 장부(금전출납부)로 넘기기 | 범위 밖. 그 레포는 안 건드림 |
| 손님에게 광고성 문자 | 정보성 알림톡만 |
| push·배포·커밋 | 대표가 함 |

---

## 2. 데이터 바꾸기 (`katori-app/supabase.sql`, 표 `app_tracks`)

### 2-1. 새 칸

| 칸 | 모양·검사 | 손님에게 |
|---|---|---|
| `scheduled_at` | `timestamptz` (null 허용). 예약 시각. 새 건은 늘 값이 있음(바로 입고한 차는 만든 시각) | **나감** (`scheduledAt`) |
| `canceled_at` | `timestamptz`. 값이 있으면 취소(줄 긋기). 되살리면 null | **나감** (`canceledAt`) |
| `price_won` | `integer`, null 또는 0~100,000,000. 칠판의 "13"은 130000으로 저장 | 안 나감 |
| `factory` | `boolean not null default false`. 공장차 | 안 나감 (그 줄은 함수가 아예 안 돌려줌) |
| `level` | `smallint`, null 또는 1~9. "레벨2" | 안 나감 |
| `job` | `text not null default ''`, 40자까지. "세차 랩핑" | 안 나감 |
| `customer_phone` | `text`, null 또는 `^01[016789][0-9]{7,8}$` (숫자만, 휴대폰만) | **절대 안 나감** |
| `phone_erased_at` | `timestamptz`. 번호를 자동으로 지운 시각(지웠다는 사실만 남김) | 안 나감 |
| `cust_msgs` | `jsonb not null default '{}'`, object. 손님에게 보낸 카톡 기록 `{ "booked": "<ISO>", … }` | 안 나감 |
| `items` | 【2판】 `jsonb not null default '[]'`, array. 그때 고른 가격표 항목 사본 `[{ id, name, priceWon, addon }]`(최대 12개). 나중에 가격표를 고쳐도 옛 줄은 안 바뀜 | 안 나감 |
| `cancel_reason` | 【2판】 `text not null default ''`, 40자까지. "비 와서" 같은 취소 이유(긴 숫자 막기 적용) | 안 나감 |
| `acts` | 【2판】 `jsonb not null default '[]'`, array. 누가 언제 무엇을 눌렀나 `[{ what, stage?, by, at, via? }]`(최근 80개). 게임 숫자와 줄 창의 기록이 여기서 나옴 | **안 나감** |
| `tags` | 【2판】 `jsonb not null default '[]'`, array. 줄 표시 `staff`·`as`·`free`·`cash`(11-7). 공장차는 `factory` 칸 그대로 | 안 나감 |
| `cust_guide` | 【2판】 `text not null default ''`, 300자. 가게 이용 안내 사본(11-12) | **나감** (입고 뒤) |
| `cust_door` | 【2판】 `text not null default ''`, 8자. 문 번호 — 대표가 손님 공개를 켰을 때만 채워짐 | **나감** (있을 때만) |
| `cust_pay` | 【2판】 `jsonb`, null 또는 object `{ bank, holder, number }`. 입금 계좌 사본 — 대표가 켰을 때만, `ready` 동안만 | **나감** (있을 때만) |

왜 `price_won`(원, 정수)인가: 칠판은 만 단위지만 "5.5" 같은 소수가 나와. 원으로 저장하면 합계가 정수 덧셈이라 틀릴 일이 없어. 화면에서만 만으로 바꿔 보여 줘.

### 2-2. SQL (여러 번 돌려도 안전하게)

```sql
-- create table 문 안에도 같은 칸을 더한다(새로 만드는 곳용). 아래는 이미 있는 표용.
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
-- 【2판】 가격표 사본 · 취소 이유 · 누가 눌렀나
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
```

### 2-3. 손님용 함수 `app_track_by_hash`

| 바꾸는 것 | 내용 |
|---|---|
| 돌려주는 칸 | 지금 14칸 + `scheduled_at`, `canceled_at` = 16칸. 순서는 `closed_at` 뒤에 둘을 붙임. 【2판】 그 뒤에 `cust_guide`, `cust_door`, `cust_pay` = **19칸** |
| 조건 | `where t.token_hash = p_hash and t.hidden_at is null and t.factory = false` (공장차는 링크가 새도 404). 【2판】 끝에 `and not (t.tags ? 'staff')`(직원차도 404) |
| **절대 안 돌려주는 칸** | `id, org, token_hash, memo, staff_id, rev, hidden_at` + `price_won, factory, level, job, customer_phone, phone_erased_at, cust_msgs, items, cancel_reason, acts, tags` |

- 돌려주는 칸이 바뀌면 `create or replace`가 실패해. 파일 주석에 이미 적힌 대로 **대표가 SQL Editor에서 손으로** `drop function public.app_track_by_hash(text);` 한 줄을 먼저 돌리고 파일 전체를 다시 돌려. 파일 코드에는 `drop`을 넣지 않아(테스트가 막고 있고, 그 규칙을 유지해).
- 새 함수는 옛 칸을 다 포함하니까 **SQL → 앱 배포** 순서면 옛 손님앱 코드도 그대로 돌아.
- `tests/supabase-sql.test.mjs`: `CUSTOMER_COLUMNS`에 2칸 추가, `SECRET_COLUMNS`에 11칸 추가(【2판】 `items`·`cancel_reason`·`acts`·`tags` 포함). 【2판】 돌려주는 칸은 `cust_guide`·`cust_door`·`cust_pay`까지 19칸, where 끝에 `and not (t.tags ? 'staff')`, where 절 검사에 `t.factory = false` 추가, 새 칸마다 `add column if not exists` 검사, backfill·색인 검사.

### 2-4. 그 밖

| 주제 | 정한 것 |
|---|---|
| `rev` | 새 쓰기(취소·되살리기·시각/금액 고치기·번호 넣기)는 전부 지금처럼 `updateTrackWhen(id, rev, patch)` → rev+1, 어긋나면 409 `stale` |
| `rev` 예외 2개 | ① 번호 자동 지우기(한꺼번에 PATCH) ② 카톡 보냄 기록 `cust_msgs` — 둘 다 rev를 안 올림. 올리면 직원 화면이 이유 없이 `stale`이 돼서. 둘 다 `updated_at`도 안 건드림(손님 화면과 무관) |
| `updated_at` | 손님에게 보이는 것(`scheduled_at`, `canceled_at`, 단계…)이 바뀔 때만. 금액·레벨·일·메모·번호만 고치면 그대로 |
| `org` | 이미 있음. 이번에도 코드는 안 쓰고 DB 기본값(`katori`)에 맡김 |
| 【2판】 왜 `acts`를 따로 두나 | 단계 기록 `events`는 손님용 함수가 그대로 돌려주는 칸이라 직원 번호를 넣으면 손님앱 서버까지 나가. 그래서 "누가 눌렀나"는 함수가 안 돌려주는 `acts`에만 적는다. `events` 모양은 그대로(`{ stage, at }`) |
| 공장차와 번호 | "공장차면 번호 없음"은 코드 규칙(`track.mjs`)이 지킴. DB 제약은 안 건다(다시 돌려도 안전한 문장으로 쓰기 번거로워서) |
| delete 권한 | 지금처럼 없음. 번호 지우기는 `update`로 그 칸만 null |

---

## 3. 단계 모델 바꾸기 (`katori-app/netlify/lib/stages.mjs`, `track.mjs`)

### 3-1. 단계 묶음

| kind | 새 단계 (id 이름) |
|---|---|
| `repair` | `booked` 예약 · `in` 입고 · `check` 점검 · `body` 수리 · `paint` 도장 · `finish` 마무리 · `ready` 준비 끝 |
| `wash` | `booked` 예약 · `in` 입고 · `work` 작업 중 · `ready` 다 됐어요 |
| `wrap` | `booked` 예약 · `in` 입고 · `prep` 준비 · `apply` 시공 · `finish` 마무리 · `ready` 준비 끝 |

- 새 단계 글: `booked` = `{ name: "예약", now: "예약됐어요" }`, `work` = `{ name: "작업 중", now: "지금 작업하고 있어요" }`, 세차의 `ready` = `{ name: "다 됐어요", now: "다 됐어요. 찾으러 오시면 돼요" }`.
- **옛 줄을 안 깨는 방법**: 세차의 옛 단계 `inside`·`outside`·`finish`는 `STAGE_SETS.wash.legacy`에 남겨 둔다. `findStep(kind, id)`는 `steps` → `legacy` 순으로 찾고, `pickSteps`(새로 만들 때)는 `steps`만 쓴다. 그래서 옛 세차 줄(`in, inside, outside, finish, ready`)도 그대로 그려져. 데이터 옮기기 없음.
- **`booked`는 줄마다 있을 수도 없을 수도 있다.** 예약으로 만든 줄은 `steps[0] = "booked"`, 차가 바로 들어온 줄(옛 방식, `arrived: true`)은 `steps[0] = "in"`. 옛 줄은 전부 뒤쪽이라 그대로 맞아.
- 못 빼는 단계: `booked`·`in`·`ready`. `pickSteps(kind, skip, { booked })` — `booked: false`면 예약 단계를 뺀 목록.
- `FIRST_STEP`("in")은 "차가 들어온 첫 단계"라는 뜻으로 남기고, `BOOKED_STEP = "booked"`를 새로 내보낸다. `newTrack`은 `stage = steps[0]`으로 시작.

### 3-2. `track.mjs` 규칙 (전부 순수 함수)

| 함수 | 바뀌는 것 |
|---|---|
| `LIMITS` | `job: 40` 추가 |
| `checkPhone(value)` | 새로. 빈 값 → null. 빈칸·`-`·`.`·괄호를 떼고, 앞의 `+82`/`82`는 `0`으로. `^01[016789]\d{7,8}$`가 아니면 `InputError("phone")`. **이 칸은 긴 숫자 막기(checkText)를 안 탄다** — 전화 칸이니까 |
| `checkText` | 그대로. `car`·`note`·`delay_note`·`memo`·**`job`**에는 계속 긴 숫자를 막는다 |
| `newTrack(input, made)` | `input`에 `scheduledAt`, `arrived`, `priceWon`, `factory`, `level`, `job`, `phone` 추가. `arrived !== false`이고 `scheduledAt`이 없으면 옛 동작(입고부터, `scheduled_at = 지금`). `scheduledAt`이 있고 `arrived`가 아니면 `booked`부터. `factory`인데 `phone`이 있으면 `InputError("phone", "factory")` |
| `cancelTrack(row, now)` | 새로. 닫힌 건은 `closed`, 이미 취소면 `canceled`. → `{ canceled_at, updated_at }` |
| `restoreTrack(row, now)` | 새로. 취소가 아니면 `not_canceled`. → `{ canceled_at: null, updated_at }` |
| `mustBeOpen` | 닫힘 → `closed`, 취소 → `canceled`. 취소된 줄은 되살리기·숨기기·번호 지우기 말고는 못 고침 |
| `setSchedule(row, at, now)` | 새로. `{ scheduled_at, updated_at }` |
| `setBoardFields(row, fields)` | 새로. `priceWon`·`level`·`job`·`factory` 검사 → patch(`updated_at` 없음). `factory: true`로 바꾸는데 번호가 있으면 `InputError("factory", "has_phone")` |
| `setPhone(row, phone)` | 새로. 공장차면 `factory`, 닫힌 건이면 `closed`. → `{ customer_phone, phone_erased_at: null }` |
| `phoneTail(row, now)` | 새로. 끝 4자리 또는 `""`. `phoneExpired`면 `""` |
| `phoneExpired(row, now)` | 새로. `closed_at`에서 30일이 지났거나, 취소 상태로 `canceled_at`에서 30일이 지났으면 true |
| `stateOf(row)` | `canceled`(취소) → `closed` → `booked`(지금 단계가 booked) → `ready` → `working` 순으로 판정 |
| `isGone(row, now)` | 닫힌 지 30일 + **취소된 채 30일**도 gone |
| 【2판】 `cancelTrack(row, now, reason)` | `reason`(40자, `checkText`로 긴 숫자 막기) → patch에 `cancel_reason`. `restoreTrack`은 `cancel_reason`을 `""`로 |
| 【2판】 `undoPickUp(row, now)` | 새로. 찾아감을 잘못 눌렀을 때. `closed_at`에서 `UNDO_PICKUP_MS`(10분) 안이면 `{ closed_at: null, updated_at }`, 지났으면 `too_late`, 닫힌 건이 아니면 `not_closed` |
| 【2판】 `redoTrack(row, now)` | 새로. "다시 작업". `ready` 단계면 한 칸 뒤로(`previousStage`와 같은 patch) , 닫힌 건(30일 안)이면 patch 없이 기록만(`{}`). 그 밖엔 `not_ready` |
| 【2판】 `addAct(row, act)` | 새로. `{ what, stage?, by, at, via? }`를 검사해 `acts` 배열(최근 80개)을 돌려줌. `what`: `create`·`move`·`back`·`pickup`·`unpick`·`cancel`·`restore`·`redo`·`delay`. 부르는 쪽(handler·dev-api)이 patch에 `acts`로 합친다 |
| 【2판】 `checkItems(items)` | 새로. 배열·12개까지·`name` 12자(긴 숫자 막기)·`className` 12자·`priceWon` 0~1억·`addon` 불리언. `itemsTotal(items)` = 합계 |
| 【2판】 `checkTags(tags)`, `noCustomer(row)` | 새로(11-7). 공장차·직원차면 번호·손님 카톡·링크 없음. `setBoardFields`가 `tags`를 받음 |
| 【2판】 `publicView` | `guide`(입고 뒤~찾아가기 전만), `doorCode`, `pay`(`ready`일 때만)를 더함 — 값이 비면 `""`/`null`. `tags`·`items`·`acts`는 안 읽음 |
| `publicView` | `scheduledAt`, `canceledAt` 추가. state에 `booked`·`canceled`. 금액·공장차·레벨·일·번호·`cust_msgs`는 **읽지도 않는다** |

### 3-3. 이 변화가 건드리는 곳

| 곳 | 영향 |
|---|---|
| `katori-app/tests/stages.test.mjs` | "API.md 3절과 같은 단계 순서" 표 갱신, 세차 3단계, 옛 세차 단계 `findStep` |
| `katori-app/tests/track.test.mjs`, `public-view.test.mjs`, `handler.test.mjs`, `store-supabase.test.mjs`, `dev-api.test.mjs`, `edge.test.mjs` | 옛 동작(바로 입고)은 기본값이라 대부분 그대로. 세차 단계 수를 세는 곳만 고침 |
| `katori-app/_dev/dev-api.mjs` `seedPractice` | 세차 연습 건의 `moves` 수 |
| `katori-app/docs/API.md` 2·3·4절, `README.md` | 8장 A1에 목록 |
| 직원 앱 사본 `app-stages.mjs`·`app-track.mjs` | 통째로 다시 옮김(B1). `handler-tracks.mjs`의 `KIND_LIST.canSkip`은 `booked`도 false |
| 직원 앱 `tests/handler-tracks.test.mjs`, `tests/ui-tracks.test.mjs` | 세차 단계·`state` 값이 늘어난 곳 |
| 손님 폰에 저장된 옛 화면 코드 | `state`가 모르는 값이면 `working`으로 보고 `now` 글("예약됐어요")을 큰 줄로 그림 → 깨지지 않음 |

---

## 4. 한 줄 풀이(parser)

### 4-1. 어디에, 어떤 모양으로

| 항목 | 내용 |
|---|---|
| 원본 | `katori-app/netlify/lib/board-line.mjs` — import 0개인 순수 모듈 |
| 사본 | `katori-staff-track/public/js/shared/board-line.js` (브라우저와 서버가 같이 씀). 머리말 한 줄 + 원본 그대로. `tests/app-track-copy.test.mjs`가 지킴 |
| 함수 1 | `parseBoardLine(text, { today, shop })` → 아래 모양. `today`는 `"YYYY-MM-DD"`(한국 날짜), `shop`은 `geumi`/`mokgam`. `Date.now()`를 안 부름 |
| 함수 2 | `toCreateInput(parsed, shop)` → `{ shop, kind, car, plate, job, level, priceWon, factory, phone, scheduledAt }`. `scheduledAt = "<date>T<time>:00+09:00"`을 ISO로 |
| 함수 3 | `toBoardLine(fields, { today })` → 칠판 꼴 한 줄(단톡 공유용). **전화번호·번호판은 절대 안 넣음** |
| 함수 4 | `formatPhone(digits)` → `010-0000-0000` 꼴(입력 칸 자동 하이픈용) |

```js
parsed = {
  ok,            // 시각·차 둘 다 읽혔고 warnings에 막는 것이 없을 때만 true
  date,          // "2026-11-30"
  time,          // "17:30" (24시간) 또는 null
  car, plate, job,             // 글 ("" 가능)
  level,         // 1~9 또는 null
  priceMan,      // 만 단위 숫자 또는 null (13, 5.5)
  factory,       // true/false
  phone,         // "01000000000"(숫자만) 또는 null
  kind,          // "wash" | "repair" | "wrap"
  conf: { date, time, car, job, level, price, factory, phone, kind },  // 칸마다 "sure" | "guess" | "none"
  leftover: [],  // 어디에도 못 넣은 조각 (미리보기에 "이건 못 읽었어요"로 보여 줌)
  warnings: [],  // "empty" | "no_time" | "bad_time" | "no_car" | "too_long" | "long_number" | "extra_number" | "factory_phone"
}
```

### 4-2. 읽는 순서 (구현과 테스트가 같은 규칙을 보게)

| 차례 | 규칙 |
|---|---|
| 0 | 앞뒤 빈칸·앞의 `-`/`•`/`·` 떼기, 전각 숫자는 반각으로, 빈칸 여러 개는 하나로. 비면 `empty` |
| 1 | **전화번호 먼저 빼내기**: `(+82 또는 82)? 0?1[016789] (빈칸·-·. 선택) 3~4자리 (같은 구분) 4자리`. 찾으면 `phone`에 숫자만(`+82`→`0`) 넣고 줄에서 지운다. 그래야 번호가 차·일 글에 안 샌다. 휴대폰이 아닌 긴 숫자(7개 이상 이어짐)가 남아 있으면 `long_number` |
| 2 | **번호판**: `^\d{2,3}[가-힣]\d{4}$` 토큰 → `plate` |
| 3 | **날짜(줄 맨 앞에서만)**: `오늘`/`내일`/`모레`, `M.D`, `M/D`, `M월 D일`. 단 `M.D`는 **바로 뒤 토큰이 시각일 때만** 날짜로 본다(아니면 5차례에서 시각 `H.MM`으로). 없으면 `today`(conf `none`). 읽은 날짜가 `today`보다 60일 넘게 과거면 다음 해 |
| 4 | **시각**: `오전/오후` + (`H:MM` \| `H시` \| `H시 반` \| `H시 MM분` \| `H시MM분`). 24시간 `HH:MM`도 받음 |
| 5 | 4가 없고 맨 앞 토큰이 `H.MM`(MM 00~59)이면 시각으로(conf `guess`) |
| 6 | **오전/오후 추정**: `오전/오후`가 있으면 그대로. 없으면 13~23시는 그대로, 8~12시는 오전(12는 낮 12시), 1~7시는 오후(+12). 7시와 8시는 conf `guess`, 나머지는 `sure`. 0시·24 이상·분 60 이상은 `bad_time`(시각 null, 그 토큰은 `leftover`) |
| 7 | **공장차**: 홀로 선 토큰 `공`/`공장`/`공장차` → `factory: true` |
| 8 | **레벨**: `레벨N`, `레벨 N`, `N레벨`, `LvN`(1~9) → `level`, kind는 `wash`(sure) |
| 9 | **차와 일 나누기**: 남은 토큰에서 첫 "일 낱말" 앞까지가 차, 그 뒤 전부가 일. 일 낱말이 없으면 전부 차. 첫 토큰은 늘 차 |
| 10 | **금액**: 차의 첫 토큰 뒤에 나오는 **마지막 홀로 선 숫자** 토큰(`\d{1,3}(\.\d)?`, 뒤에 `만`/`만원` 가능) 또는 원 단위(`130,000원`, `130000원`). 아래 예외 표를 먼저 적용 |
| 11 | **종류(kind)**: 레벨 → wash. 일 낱말 → 그 종류. 여러 종류가 섞이면 wrap > repair > wash 순으로 고르고 conf `guess`. 아무것도 없으면 지점 기본값(`geumi` → wash, `mokgam` → repair, conf `guess`) |
| 12 | 차가 비면 `no_car`, 시각이 없으면 `no_time`, 차 40자·일 40자를 넘으면 `too_long`. 이 넷과 `empty`·`bad_time`·`long_number`가 있으면 `ok: false` |

금액 예외(10차례):

| 상황 | 판정 |
|---|---|
| `만`/`만원`/`원`이 붙음 | 금액, conf `sure` |
| 일 낱말이나 레벨 뒤에 있는 숫자 | 금액. 100 미만이면 `sure`, 100 이상이면 `guess` |
| 차 부분 안의 100 이상 숫자 (예: `BMW 520`) | 차 이름의 일부 |
| 차 부분 안의 100 미만 숫자인데 앞 토큰이 "숫자가 붙는 차" 목록(아이오닉·모델·포터·봉고·EV·SM·QM·K·G·GV·X) | 차 이름의 일부 |
| 그 밖의 100 미만 숫자 | 금액, conf `sure` |
| 금액 후보가 둘 이상 | 마지막 것이 금액, 나머지는 `leftover` + `extra_number`, conf `guess` |

일 낱말 목록(시작값, 파일 맨 위 상수):

| 종류 | 낱말 |
|---|---|
| wash | 세차, 실내, 실내세차, 외부, 디테일링, 광택, 유리막, 코팅, 왁스, 클리닝, 크리닝, 엔진룸 |
| wrap | 랩핑, PPF, 썬팅, 틴팅, 필름 |
| repair | 수리, 판금, 도장, 덴트, 정비, 점검, 범퍼, 휠, 복원, 보험, 사고 |

### 4-3. 테스트 표 (`katori-app/tests/board-line.test.mjs`)

기준: `today = "2026-11-30"`, `shop = "geumi"`(따로 적지 않으면). 안 적은 칸은 기본값(`job ""`, `level null`, `priceMan null`, `factory false`, `phone null`, `plate ""`).

| # | 넣는 줄 | 기대하는 결과 |
|---|---|---|
| 1 | `5:30 니로` | ok, date 2026-11-30(none), time 17:30, car 니로, kind wash(guess) |
| 2 | `10:00 X6 세차 랩핑` | ok, 10:00, car X6, job "세차 랩핑", kind wrap(guess) |
| 3 | `11:00 카니발 13` | ok, 11:00, car 카니발, priceMan 13(sure) |
| 4 | `12:30 G90` | ok, 12:30, car G90 |
| 5 | `2:00 7시리즈 공` | ok, 14:00, car 7시리즈, factory true |
| 6 | `11.30 11시 카니발 레벨2` | ok, date 2026-11-30(sure), 11:00, car 카니발, level 2, kind wash(sure) |
| 7 | `12.1 2시 반 쏘렌토 레벨3 15` | ok, date 2026-12-01, 14:30, level 3, priceMan 15 |
| 8 | `오후 1시 K8 실내세차 8` | ok, 13:00, car K8, job 실내세차, priceMan 8 |
| 9 | `오전 7시 i7 광택` | ok, 07:00(sure), car i7, job 광택 |
| 10 | `7:30 4시리즈` | ok, 19:30, conf.time guess, car 4시리즈 |
| 11 | `8:00 GLE 세차 7` | ok, 08:00(guess), car GLE, job 세차, priceMan 7 |
| 12 | `12:00 모닝 5.5` | ok, 12:00, priceMan 5.5 → `toCreateInput`의 priceWon 55000 |
| 13 | `14:20 스타리아 실내 크리닝 12` | ok, 14:20, car 스타리아, job "실내 크리닝", priceMan 12 |
| 14 | `3시 아이오닉 5` | ok, 15:00, car "아이오닉 5", priceMan null |
| 15 | `3시 아이오닉 5 9` | ok, car "아이오닉 5", priceMan 9 |
| 16 | `10:30 BMW 520` | ok, car "BMW 520", priceMan null |
| 17 | `10:30 BMW 520 13` | ok, car "BMW 520", priceMan 13 |
| 18 | `1:00 카니발 PPF 350` | ok, 13:00, job PPF, priceMan 350(guess), kind wrap(sure) |
| 19 | `4:00 포터 2 공장` | ok, 16:00, car "포터 2", factory true, priceMan null |
| 20 | `9:00 G80 13만` | ok, 09:00, priceMan 13(sure) |
| 21 | `9:00 G80 130,000원` | ok, priceMan 13(sure) |
| 22 | `내일 10시 GV70 레벨1` | ok, date 2026-12-01, 10:00, car GV70, level 1 |
| 23 | `1.3 10:00 쏘나타 세차` | ok, date **2027**-01-03 (60일 넘게 과거 → 다음 해) |
| 24 | `5.30 니로` | ok, date 2026-11-30(none), time 17:30(guess) — 뒤에 시각이 없어 날짜가 아님 |
| 25 | `11/30 오후 5시 30분 팰리세이드 유리막 25` | ok, 17:30, job 유리막, priceMan 25 |
| 26 | `10시30분 투싼 레벨 2 6` | ok, 10:30, car 투싼, level 2, priceMan 6 |
| 27 | `19:00 K5 세차` | ok, 19:00(sure, 24시간 표기) |
| 28 | `오후 12시 반 레이` | ok, 12:30 |
| 29 | `-  11:00   카니발   13 ` | 3번과 같은 결과(앞 기호·빈칸 정리) |
| 30 | `10:00 12가3456 쏘렌토 레벨2` | ok, plate "12가3456", car 쏘렌토, level 2 |
| 31 | `10:00 X6 13 세차` | ok, car X6, priceMan 13, job 세차 |
| 32 | `2:00 7시리즈 공 13` | ok, factory true, priceMan 13 (공장차 금액은 합계에서 따로 셈) |
| 33 | `10:00 카니발 세차 13 15` | ok, priceMan 15(guess), leftover ["13"], warnings ["extra_number"] |
| 34 | `11:00 카니발 13 010-0000-0000` | ok, car 카니발, priceMan 13, phone "01000000000"(sure). car·job·leftover 어디에도 숫자 0이 이어진 조각 없음 |
| 35 | `11:00 카니발 01000000000 레벨2` | ok, phone "01000000000", level 2, priceMan null (번호가 금액으로 안 읽힘) |
| 36 | `11:00 카니발 010 0000 0000` | ok, phone "01000000000", priceMan null, leftover [] |
| 37 | `+82 10-0000-0000 11:00 카니발` | ok, phone "01000000000", 11:00, car 카니발 (통화 기록에서 복사한 꼴) |
| 38 | `11시 카니발 +821000000000` | ok, phone "01000000000" |
| 39 | `2:00 7시리즈 공 010-0000-0000` | ok는 true지만 factory true + phone 있음 → `toCreateInput`이 phone을 null로 내고 `warnings`에 `factory_phone` (공장차는 번호 없음) |
| 40 | `10:00 카니발 031-000-0000` | ok false, phone null, warnings ["long_number"] (집 전화는 휴대폰이 아님 → 못 넣음) |
| 41 | `니로` | ok false, time null, car 니로, warnings ["no_time"] |
| 42 | `5:30` | ok false, car "", warnings ["no_car"] |
| 43 | `   ` (빈칸뿐) | ok false, warnings ["empty"] |
| 44 | `25:00 카니발` | ok false, time null, leftover ["25:00"], warnings에 "bad_time" |
| 45 | `G90 다시 오신다` | ok false, warnings ["no_time"] (단톡 말이지 예약 줄이 아님 → 되살리기는 버튼으로) |
| 46 | `ㅋㅋㅋ 내일 봬요` | ok false, warnings ["no_time"] ("내일"이 맨 앞이 아니라 날짜로 안 읽음) |
| 47 | 차 이름 41자 + 시각 | ok false, warnings ["too_long"] |
| 48 | `11:00 카니발 13`, shop `mokgam` | kind repair(guess) |
| 49 | `toBoardLine({ 오늘 11:00, 카니발, level 2, priceWon 130000 })` | `11:00 카니발 레벨2 13` |
| 50 | `toBoardLine({ 12월 1일 14:30, 쏘렌토, factory })` | `12.1 2:30 쏘렌토 공` — 번호·번호판이 있어도 결과에 없음 |
| 51 | `formatPhone("01000000000")`, `formatPhone("0100000")` | `010-0000-0000`, `010-0000`(치는 중에도 하이픈) |
| 52 | 1~40번 결과 전체 | car·job·leftover를 이어 붙인 글에 `hasLongNumber`가 참인 것이 없음(40번 제외) |

---

## 5. 직원 앱 API (`katori-staff-track`)

모두 `access: "member"` + `feature: "tracks"`(지금 track op와 같음). 설정 없으면 503 `not_configured`. 시각은 이 레포 규칙대로 **ms 숫자**.

### 5-1. `track` 모양에 더해지는 칸

| 칸 | 뜻 |
|---|---|
| `scheduledAt` | 예약 시각(ms) |
| `state` | `booked` · `working` · `ready` · `closed` · `canceled` |
| `canceledAt` | 취소한 시각(ms) 또는 null |
| `priceWon`, `level`, `job`, `factory` | 칠판 칸 |
| `phoneTail` | 번호 끝 4자리 또는 `""`. **전체 번호는 이 모양에 절대 없음** |
| `custMsgs` | `{ booked: ms, started: ms, … }` 손님에게 보낸 카톡 |
| `link` | 공장차는 `null` |
| 【2판】 `items`, `cancelReason`, `canceledBy` | 고른 가격표 항목 사본, 취소 이유, 취소한 사람 표시 이름 |
| 【2판】 `acts` | `[{ what, stage, byName, at, via }]` 최근 순 10개. `byName`은 지금 알림과 같은 이름 규칙(이름+직함). 직원 번호는 안 나감 |
| 【2판】 `tags`, `doorCode` | 줄 표시 합친 목록(`factory` 포함), 직원용 문 번호 |
| 【2판】 `late` | 예약 상태로 예약 시각이 10분 넘게 지났으면 지난 분(정수), 아니면 0 (11-2) |

### 5-2. op

| op | 본문 → 응답 | 메모 |
|---|---|---|
| `track_board` | `{ shop, date? }` → `{ date, today, shop, tracks, carry, totals, shops, kinds, manage, customerKakao }` | 아래 5-3 |
| `track_create` (넓힘) | 옛 칸 + `scheduledAt?`, `arrived?`, `priceWon?`, `factory?`, `level?`, `job?`, `phone?`, `notifyCustomer?` → `{ track, customer }` | 옛 본문 그대로면 옛 동작. `customer`는 5-4 |
| `track_set` (넓힘) | 옛 칸 + `scheduledAt?`, `priceWon?`, `level?`, `job?`, `car?`, `plate?`, `factory?` → `{ track }` | 보낸 칸만. 취소된 줄은 409 `canceled` |
| `track_cancel` | `{ id, rev, reason? }` → `{ track, customer }` (【2판】 이유 40자) | 줄 긋기. 닫힌 건 409 `closed`, 이미 취소 409 `canceled` |
| `track_restore` | `{ id, rev }` → `{ track, customer }` | 취소가 아니면 409 `not_canceled` |
| 【2판】 `track_unpick` | `{ id, rev }` → `{ track }` | 찾아감 되돌리기. 10분이 지났으면 409 `too_late` |
| 【2판】 `track_redo` | `{ id, rev }` → `{ track }` | 다시 작업(11-4). 손님 카톡 없음 |
| 【2판】 `price_list_get` / `price_list_save` | 11-1 | 대표만 |
| 【2판】 `team_view` / `team_game_save` / `team_goal_bump` / `game_rebuild` | 11-4 | 뒤 둘·셋은 대표만 |
| 【2판】 `board_memo_save` / `board_memo_hide` | 11-8 | 칠판을 쓰는 누구나 |
| 【2판】 `track_month` / `shop_days_save` | 11-10 | 뒤는 대표만 |
| 【2판】 `factory_queue_add` / `factory_queue_set` / `factory_queue_to_board` | 11-11 | 칠판을 쓰는 누구나 |
| 【2판】 `shop_info_get` / `shop_info_save` | 11-12 | 대표만 |
| 【2판】 `price_model_set` | 11-1 "이 차는 ○○으로 기억하기" | 칠판을 쓰는 누구나 |
| `track_move`, `track_pickup` | 그대로 + 응답에 `customer` | `booked → in`도 `dir: "next"` |
| `track_phone_set` | `{ id, rev, phone }` → `{ track, offerBooked }` | `phone: ""`이면 지움. 공장차 409 `factory`. `offerBooked` = 새로 넣었고 예약 카톡을 아직 안 보냈고 닫히지 않음 |
| `track_phone_reveal` | `{ id }` → `{ phone }` | 전체 번호. 번호가 없거나 지워졌으면 404. 10분에 30번(429 `locked`). **감사 기록 남김** |
| `track_msg_send` | `{ id, kind }` → `{ result, track }` | 손님 카톡을 직접 보냄(예약 확인 등). `result`는 5-4의 값 |
| `ui_pref_set` (넓힘) | `{ boardShop }`만 보내도 됨 | 마지막에 본 지점 기억. `me.uiPrefs.boardShop` |

새 오류 코드(전부 409): `canceled`, `not_canceled`, `factory`, `has_phone`, 【2판】 `too_late`, `not_closed`, `price_locked`, `closed_day`. → `docs/API.md` 1장 표와 `public/js/lib/messages.js`에 문장(`tests/ui-logic.test.mjs`가 둘이 맞는지 봄).

400 `field`: `scheduledAt`, `priceWon`(0~1억 정수), `level`(1~9), `job`(40자·긴 숫자), `phone`(휴대폰 모양), `factory`, `date`(`YYYY-MM-DD`, 오늘 ±400일), `shop`, `kind`(track_msg_send의 종류).

### 5-3. 칠판을 어떻게 찾나 (`track_board`)

| 항목 | 내용 |
|---|---|
| 날짜 범위 | `from = <date>T00:00:00+09:00`, `to = 다음 날 00:00`. `date`가 없으면 오늘(한국) |
| 저장소 함수 | `listBoardTracks({ shop, from, to })` — `shop = eq`, `scheduled_at >= from`, `< to`, `hidden_at is null`, `order = scheduled_at.asc, created_at.asc`. **취소·찾아간 줄도 포함**(칠판처럼 보여야 하니까) |
| `tracks` | 그날 줄 전부 |
| `carry` | `date`가 오늘일 때만: 그 지점의 열린 줄(`listOpenTracks()`에서 고름) 중 예약일이 오늘 전이고, 취소가 아니고, 단계가 `booked`가 아닌 것 = "어제부터 가게에 있는 차". 수리처럼 며칠 걸리는 차가 칠판에서 사라지지 않게 |
| `totals` | `{ cars, done, canceled, factoryCars, priceWon, factoryPriceWon, noPrice }`. `cars`·`priceWon`은 **취소와 공장차를 뺀** 값, 공장차는 따로. `noPrice` = 금액을 안 적은 대수. `carry`는 합계에 안 넣음 |
| `customerKakao` | `{ booked: true/false, … }` 종류마다 템플릿이 준비됐는지(화면이 "카톡 준비 전"을 미리 알게) |
| 지점 | 로그인한 누구나 두 지점을 볼 수 있다(지금도 아무 직원이나 어느 지점 건이든 만들 수 있음). 화면은 마지막에 본 지점을 기억. 직원에게 지점 바꾸기를 숨길지는 9장 질문 1 |
| 엣지 | 엣지 읽기 목록(`edge-ops.mjs`)에는 안 넣는다(서버 함수만) |

### 5-4. 손님 카톡과 `customer` 응답

상태를 바꾸는 op는 응답 뒤(`waitUntil`)에 카톡을 보낸다. 그래서 응답에는 결과가 아니라 **예상**을 넣는다.

```js
customer: { kind: "started", will: "send" | "send_sms" | "no_phone" | "no_template" | "off" | "factory" | "already" } | null
```

| 값 | 화면이 하는 말 |
|---|---|
| `send` | "손님에게 카톡을 보냈어요" |
| `no_template` | (2026-11-30 결정 뒤엔 거의 안 나옴) 카톡도 문자도 못 보낼 때만: "알림을 못 보냈어요" + (예약 확인일 때만) "문자로 보내기" 버튼 |
| `send_sms` | "카톡이 준비 전이라 문자로 보냈어요" |
| `no_phone` | (조용히) |
| `off` | 대표가 그 종류를 꺼 둠 (조용히) |
| `already` | 그 종류를 이미 보냄 (조용히) |

`track_msg_send`의 `result`는 실제 결과: `sent` · `sent_sms` · `no_phone` · `no_template` · `off` · `duplicate` · `daily_limit` · `factory` · `error`.

### 5-5. 감사 기록

| action | detail | 절대 안 남기는 것 |
|---|---|---|
| `track_create` | `{ shop, kind, car, stage, factory }` | 번호·금액·번호판 |
| `track_set` | + `fields`(바꾼 칸 **이름**만: `scheduledAt`, `priceWon` …) | 값 |
| `track_cancel`, `track_restore` | `{ shop, kind, car, stage }` | — |
| 【2판】 `track_cancel` | + `reason`(이유 글 — 직원이 고른 칩이라 남김) | — |
| 【2판】 `track_unpick`, `track_redo` | `{ shop, kind, car, stage }` | — |
| 【2판】 `price_list_save`, `team_game_save` | 바뀐 칸 **이름**만 | 금액 값 |
| 【2판】 태블릿에서 누른 것 | 위와 같은 action + `via: "kiosk"`, `siteId` | — |
| `track_phone_set` | + `what: "set" \| "clear"` | 번호(끝 4자리도 안 남김) |
| `track_phone_reveal` | `{ shop, car }` | 번호 |
| `track_msg_send` | + `msg: "booked"`, `result`, `auto: true/false` | 번호·글 내용 |
| `track_phone_erase`(예약 함수) | target 없음, `{ count }` | 번호·건 id |

`public/js/lib/audit-text.js`에 문장을 더한다("손님 번호를 봤어요: 카니발", "손님에게 카톡을 보냈어요(예약 확인): 카니발" 등).

### 5-6. 알림을 거는 자리

`handler-tracks.mjs`의 op 끝에서 새 파일 `netlify/lib/track-hooks.mjs`의 `afterTrackChange(ctx, { what, before, after })` 하나만 부른다. 이 함수가
1. 직원·대표 알림 사건을 `ctx.notify(...)`로 넣고(6-1),
2. 손님 카톡을 보낼지 판단해 `customer` 예상을 돌려주고, 보낼 일은 응답 뒤로 미룬다(6-3).

| `what` | 언제 |
|---|---|
| `booked` | `track_create`가 예약 단계로 만들었을 때 |
| `started` | `track_move`로 "작업을 시작하는 단계"에 들어갔을 때 = `in` 바로 다음 단계(세차 `work`, 수리 `check`, 랩핑 `prep`) |
| `ready` | `ready` 단계에 들어갔을 때 |
| `delayed` | `track_set`으로 `delayNote`가 빈 글 → 글로, 또는 다른 글로 바뀌었을 때 |
| `canceled`, `restored` | 취소·되살리기 |

---

## 6. 알림 설계

### 6-1. 직원·대표 알림 (지금 틀 그대로: `push.mjs` → `handler-push.mjs` `deliverEvents` → `kakao-notify.mjs`)

| 사건 `type` | 카톡 종류 키 | 알림 묶음(끄는 단위) | 처음 값 |
|---|---|---|---|
| `track_booked` | `track_booked` | `board_new` "새 예약" | 켜짐 |
| `track_started` | `track_started` | `board_work` "작업 시작" | **꺼짐** (하루에 너무 많이 울림) |
| `track_ready` | `track_ready` | `board_ready` "작업 끝" | 켜짐 |
| `track_canceled`, `track_restored` | `track_canceled`, `track_restored` | `board_cancel` "취소·되살림" | 켜짐 |
| `track_delayed` | `track_delayed` | `board_delay` "늦어짐" | 켜짐 |
| `board_summary` | `board_summary` | `board_summary` "하루 마감 요약" | 켜짐 |
| 【2판】 `team_goal_reached` | `team_goal` | `board_goal` "팀 목표 달성" | 켜짐 (대표만 받음) |

| 주제 | 정한 것 |
|---|---|
| 받는 사람 | 대표 전원 + `adminAccess.tracks`를 켠 관리자 + 설정 `boardNotifyTo`(직원 id 배열, 대표가 고름, 처음엔 빈 목록). 사건을 일으킨 본인은 뺌. `board_summary`는 대표만. `features.tracks`가 꺼져 있으면 안 보냄 |
| 종류별 끄기 | 지금 있는 "알림 종류별 끄기"(`notify_prefs`·`notify_pref_set`, `NOTIFY_GROUPS`)에 위 묶음 6개를 더한다. 대표는 자기 화면(전체 → 알림)에서 종류마다 끈다. 받는 사람이 아닌 직원에겐 이 묶음이 안 보임 |
| 처음부터 꺼진 묶음 | `notifyOff`는 "끈 것만" 적는 구조라, 처음부터 꺼진 묶음용으로 `notifyOn = { [id]: { board_work: true } }`를 하나 더 둔다. `dropOff`가 `DEFAULT_OFF_GROUPS`에 든 묶음은 `notifyOn`에 있을 때만 통과시킨다 |
| 글 규칙 | 지금과 같다: 금액·메모·늦어진 사유·전화번호는 알림 글에 안 넣는다(요약 카톡의 금액만 예외 — 대표 본인에게 가는 업무 요약, `weekly_report`와 같은 규칙). 앱 푸시 본문은 건수만 |
| 중복 막기 | `kakaoRef(event)` = `<건 id>` (요약은 날짜). 같은 사람·종류·건은 1분에 한 번(지금 규칙) |
| 승인 전 | 지금 코드 그대로: 템플릿 ID가 `STAFF_ALIMTALK_TEMPLATES`에 없으면 카톡은 `skipped: no_template`(문자로 안 바꿈), **앱 푸시만** 감 |

### 6-2. 하루 마감 요약 — 예약 함수로

| 고른 것 | 매시 정각에 이미 도는 예약 함수 `netlify/functions/auto-punch.mjs`에 한 줄 더한다. 한국 시간 **22시**에 `runBoardSummary(jobContext(...))` |
|---|---|
| 왜 "하루 첫 요청"이 아닌가 | 아무도 앱을 안 열면 안 가고, 가는 시각이 들쭉날쭉해. 예약 함수는 이미 금요일 알림(`weekly-remind.mjs`)에서 같은 방식으로 잘 돌고 있어서 새 기반이 필요 없어 |
| 한 번만 | 설정 키 `boardSummarySent = "YYYY-MM-DD"`를 **보내기 전에** 적는다(다시 돌아도 두 번 안 감) |
| 내용 | 지점마다 "들어온 차 ○대 · 끝 ○ · 취소 ○ · 공장차 ○ · 예상 ○만". 두 지점 모두 0대면 안 보냄 |
| 구조 | `netlify/lib/board-summary.mjs`: 순수 함수 `summaryEvent({ now, saved, members, rows })` + `runBoardSummary(ctx, { deliver })`(읽고·표시하고·보냄). `weekly-remind.mjs`와 같은 모양 |
| 같은 예약 함수에서 | **번호 자동 지우기**도 매시 한 번 돈다(6-4) |

### 6-3. 손님 카톡 (새 파일 `netlify/lib/customer-notify.mjs`)

| 주제 | 정한 것 |
|---|---|
| 문구 원본 | `katori-app/netlify/lib/customer-msgs.mjs`(순수 표 + 변수 채우기). 직원 앱 사본 `netlify/lib/app-customer-msgs.mjs`. 시험장도 같은 표로 미리보기를 그림 |
| 보내는 길 | `kakao-notify.mjs`가 내보내는 `kakaoSettings`·`sendSolapi`·`appendKakaoLog`와 `notify-cost.mjs`의 `bumpNotifyCount`를 그대로 쓴다. 키·발신 번호·고정 IP 중계·하루 한도(`STAFF_KAKAO_DAILY_MAX`, 직원 알림과 같은 칸)도 공유 |
| 템플릿 ID | 같은 환경 변수 `STAFF_ALIMTALK_TEMPLATES`(JSON)에 `cust_booked` 등 키를 더한다. `kakaoSettings`가 모르는 키를 버리지 않게 손님 종류 키도 통과시킨다 |
| **승인 전·카톡 실패** | **(2026-11-30 대표 결정) 손님에게는 문자(LMS)로 자동으로 보낸다.** 템플릿 ID가 없으면 같은 글을 LMS로(`kakaoOptions` 없이), 템플릿이 있으면 알림톡에 `disableSms: false`로 실패 시 솔라피가 문자로 대신 보냄(`client-billing.mjs`와 같은 방식). 문자 글의 링크는 `<손님앱>/t/#<토큰>`(카톡 버튼이 아니라 글이라 `#`을 쓸 수 있어서 서버 기록에 토큰이 안 남음). 결과·기록은 `sent_sms`, 비용은 `notify-cost.mjs`의 LMS 단가로 잡음. 직원·대표 알림은 지금처럼 문자로 안 바꿈 |
| 대표가 끄기 | 설정 `customerNotify = { booked, started, delayed, done, canceled }`(전부 처음엔 true). 대표 설정 화면에 스위치 5개. `canceled`가 꺼지면 되살림 카톡도 안 감 |
| 언제 자동 | `started`·`delayed`·`done`(=`ready`)·`canceled`·`restored`는 상태가 바뀔 때 자동. `booked`는 **직원이 고른 때만**: 만들 때 미리보기의 "예약 확인 카톡 보내기" 체크(번호가 있으면 켜져 있음), 또는 나중에 번호를 넣었을 때 뜨는 물음 → `track_msg_send` |
| 한 건에 몇 번 | 종류마다 한 번(`cust_msgs`에 기록). 예외: `delayed`는 사유가 바뀔 때마다 최대 3번, `canceled`·`restored`는 각각 최대 2번. `track_msg_send`로 직접 다시 보내는 건 1분 중복 막기만 |
| 잘못 누름 대비 | 번호가 있는 줄에서 "다 됐어요"·"취소"를 누르면 확인 한 번("손님에게 카톡이 가요"). 되돌리기(prev)를 해도 이미 간 카톡은 못 물림 → 화면 글로 알림 |
| 공장차 | 번호도 없고 카톡도 없다(`factory`) |
| 기록 | `cust_msgs`(건마다) + 지금의 `kakaoLog`(대표가 보는 발송 기록: 종류·건수·결과만, `to`는 빈 배열 + `track: <건 id>`). 번호·글 내용은 어디에도 안 남김. 서버 로그도 종류·결과만 |
| 버튼 주소 | `<TRACK_APP_URL>/t/?k=#{토큰}`. 알림톡 버튼 변수는 `#` 뒤에 못 넣어서 `?k=`를 쓴다(손님앱이 이미 `?k=`를 받아 `#`로 바꿔 줌). 9장 위험 4 |

### 6-4. 번호 자동 지우기

| 주제 | 정한 것 |
|---|---|
| 언제 지우나 | 찾아간 지(`closed_at`) 30일이 지났거나, 취소된 채(`canceled_at`, 되살리지 않음) 30일이 지난 줄 |
| 어떻게 ① | 예약 함수가 매시 `store.eraseTrackPhones({ before: <30일 전 ISO>, now })` — 조건에 맞는 줄의 `customer_phone`만 null, `phone_erased_at = now`. 나머지 칸은 그대로(기록은 안 지움). 지운 건수만 로그·감사(`track_phone_erase { count }`) |
| 어떻게 ② (이중 안전) | 예약 함수가 멈춰도 새지 않게, `phoneExpired(row, now)`가 참이면 `trackOut`의 `phoneTail`은 `""`, `track_phone_reveal`은 404, 손님 카톡은 `no_phone` |
| Supabase 한 줄 | `PATCH app_tracks?customer_phone=not.is.null&or=(closed_at.lt.<t>,and(closed_at.is.null,canceled_at.lt.<t>))` 본문 `{ customer_phone: null, phone_erased_at: <now> }`, `Prefer: return=representation`으로 건수 셈 |
| 테스트 | 30일 직전은 남고 직후는 지워짐 / 취소 후 되살린 줄은 안 지워짐 / 지운 뒤에도 차·단계·금액은 그대로 / rev 그대로 / 예약 함수가 안 돌아도 31일째에 `phoneTail`이 `""` |

### 6-5. 템플릿 초안 (정보성, 버튼은 웹 링크 1개)

직원·대표용 — 머리말 `[카토리 직원] `이 지금처럼 자동으로 붙는다. 버튼 주소는 직원 앱.

| 키 | 본문 (`#{변수}`) | 버튼 |
|---|---|---|
| `track_booked` | 새 예약이 들어왔어요 / 지점: #{지점} / 예약: #{일시} / 차: #{차종} | 오늘 칠판 보기 → `/#/board` |
| `track_started` | 작업을 시작했어요 / 지점: #{지점} / 차: #{차종} / 시각: #{시각} | 오늘 칠판 보기 → `/#/board` |
| `track_ready` | 작업이 끝났어요 / 지점: #{지점} / 차: #{차종} / 시각: #{시각} | 오늘 칠판 보기 → `/#/board` |
| `track_canceled` | 예약이 취소됐어요 / 지점: #{지점} / 예약: #{일시} / 차: #{차종} / 누른 사람: #{직원} | 오늘 칠판 보기 → `/#/board` |
| `track_restored` | 취소한 예약을 되살렸어요 / 지점: #{지점} / 예약: #{일시} / 차: #{차종} / 누른 사람: #{직원} | 오늘 칠판 보기 → `/#/board` |
| `track_delayed` | 작업이 늦어지고 있어요 / 지점: #{지점} / 차: #{차종} / 자세한 내용은 앱에서 볼 수 있어요 | 오늘 칠판 보기 → `/#/board` |
| `board_summary` | 오늘 칠판 마감 안내 / 날짜: #{날짜} / 금이점: #{금이점} / 목감점: #{목감점} / 자세한 내용은 앱에서 볼 수 있어요 | 오늘 칠판 보기 → `/#/board` |
| 【2판】 `team_goal` | 팀 목표 달성 안내 / 오늘 팀 목표를 채웠어요 / 지점: #{지점} / 끝낸 차: #{대수} / 시간 약속: #{약속} | 칭찬 보내기 → 대표의 "빠른 기록 · 칭찬" 화면 |

(`/`는 줄바꿈. `#{금이점}` 값 예: "8대 · 끝 7 · 취소 1 · 공장차 2 · 96만" — 변수 한 칸 40자 규칙 안.)

손님용 — 머리말 `[카토리] `. 금액·전화번호·직원 이름 없음. 금지어 없음.

| 키 | 본문 (`#{변수}`) | 버튼 |
|---|---|---|
| `cust_booked` | 예약 안내 / #{지점}에 예약이 잡혔어요 / 예약 시각: #{일시} / 차: #{차종} / 아래 버튼에서 진행 상황과 오시는 길을 볼 수 있어요 | 예약 확인하기 → `<손님앱>/t/?k=#{토큰}` |
| `cust_started` | 작업 시작 안내 / 맡기신 #{차종} 작업을 시작했어요 / 지점: #{지점} / 진행 상황은 아래 버튼에서 볼 수 있어요 | 진행 상황 보기 → 같은 주소 |
| `cust_delayed` | 작업 지연 안내 / 맡기신 #{차종} 작업이 예상보다 늦어지고 있어요 / 사유: #{사유} / 바뀐 예상 시각은 아래 버튼에서 볼 수 있어요 | 진행 상황 보기 → 같은 주소 |
| `cust_done` | 작업 완료 안내 / 맡기신 #{차종} 작업이 끝났어요 / #{지점}에서 찾아가시면 돼요 / 오시는 길은 아래 버튼에서 볼 수 있어요 | 오시는 길 보기 → 같은 주소 |
| `cust_canceled` | 예약 취소 안내 / #{지점} #{일시} 예약이 취소됐어요 / 다시 예약하시려면 가게로 연락해 주세요 | 예약 확인하기 → 같은 주소 |
| `cust_restored` | 예약 확정 안내 / 취소됐던 #{지점} #{일시} 예약이 다시 잡혔어요 / 차: #{차종} | 예약 확인하기 → 같은 주소 |
| `cust_picked` | 감사합니다 😊 / 소중한 #{차종} 차주님! 카토리에 믿고 맡겨 주셔서 진심으로 감사드립니다 🙏 / 오늘도 정말 좋은 하루 되세요 ☀️ / 짧은 리뷰를 남겨 주시면 저희에게 큰 힘이 됩니다 💛 / 아래 버튼에서 남겨 주실 수 있어요 | 리뷰 남기기 → 같은 주소(찾아간 뒤 화면에 리뷰 버튼) |
| `cust_remind` | 내일 예약 안내 / 내일 #{지점} 예약을 알려 드려요 / 예약 시각: #{일시} / 차: #{차종} / 내일 뵙기를 기다리고 있을게요 😊 / 혹시 시간이 어려우시면 편하게 연락 주세요 / 시간 바꾸기도 쉽게 도와드려요 | 예약 확인하기 → 같은 주소. 예약 전날 18시에 직원 앱 15분 작업이 보냄(당일·저녁에 넣은 예약은 뺌, 직원 앱 API 0-89). 노쇼를 줄이되 손님을 재촉하지 않는 말투 |

- `#{일시}` 꼴: "11월 30일(월) 오전 11시". `#{사유}`는 직원이 적은 늦어짐 글(이미 손님 화면에 보이는 글, 40자에서 자름).
- 대표가 할 일: 이 14개(【2판】 `team_goal` 포함)를 솔라피에 등록·검수 요청 → 받은 템플릿 ID를 Netlify 환경 변수 `STAFF_ALIMTALK_TEMPLATES`에 더하기. 코드와 병렬로 진행 가능. 글자 하나까지 같아야 해서, 등록할 때는 이 표가 아니라 **B4·A5가 만든 코드에서 뽑은 문서**(`node _dev/make-alimtalk-doc.mjs`)를 복사해.

---

## 7. 화면

### 7-1. 직원 "오늘 칠판" (`#/board`, 폰)

```
┌────────────────────────────────────┐
│ ‹  11월 30일 (월) · 오늘  ›   [목감점✓|금이점] │
│ 예상 96만 · 8대 · 공장차 2 · 취소 1          │
├────────────────────────────────────┤
│ [ 칠판에 쓰듯 한 줄 넣기…            ] [넣기] │
├────────────────────────────────────┤
│ 10:00  X6        세차 랩핑    —    작업 중  │
│ 11:00  카니발     레벨2       13   예약     │
│ 12:30  G90 (줄 그음)                취소    │
│  2:00  7시리즈                공장차  입고   │
│  5:30  니로                   —    예약     │
├─ 어제부터 있는 차 ─────────────────────┤
│ 11.29  쏘렌토     세차               작업 중 │
└────────────────────────────────────┘
```

| 주제 | 정한 것 |
|---|---|
| 줄 | 시각(칠판처럼 12시간, 오전/오후 없이) · 차 · 일/레벨 · 금액(만) 또는 "공장차" · 상태 딱지. 취소는 줄 긋고 흐리게. 번호가 있으면 작은 전화 표시(끝 4자리는 상세에서만) |
| 줄 누르기 | 아래에서 올라오는 창 1단: 큰 버튼 하나(아래 표) + "더 보기" |
| 더 보기(2단) | 취소/되살리기 · 시각 바꾸기 · 금액 · 레벨 · 일 · 메모 · 전화번호(끝 4자리 + 전화 걸기·번호 보기·고치기·지우기) · 손님 링크 보내기 · 예약 확인 카톡 보내기 · 잘못 눌렀어요(한 칸 되돌리기) · 단톡에 공유 |
| 머리 | 날짜 ‹ › (오늘이 아니면 "오늘로" 버튼), 지점 고르기, 합계 줄(취소 제외, 공장차 따로). 금액을 안 적은 차가 있으면 "금액 없는 차 2대" |
| 새로 고침 | 화면에 돌아오면(`visibilitychange`) 조용히 다시 불러옴 + 오늘 날짜일 때 60초마다(창이 열려 있으면 안 함). 지금 `tracks.js`와 같은 방식 |
| 메뉴 | 홈·전체에 "오늘 칠판"을 "손님 진행" 위에 둔다(`showTracksMenu`와 같은 조건). 옛 `#/tracks` 화면은 그대로 둔다 |
| 【2판】 시안과 다른 곳 | 이 장의 그림·표보다 **시안 2판과 11장이 우선**: 줄은 오전/오후로 묶고 시각 앞에 작은 오전/오후(11-2), 넣기 창은 시각 칩 + 가격표 버튼(11-1·11-2), 줄 창은 시안 3번 화면 차례(11-3), 아래 탭에 "칠판"·"우리 팀"(11-4) |
| 대표가 다른 점 | 같은 화면. 추가로: 설정 화면에 손님 카톡 종류 스위치 5개와 칠판 알림 받을 직원 고르기, 알림 화면에 묶음 6개, 저녁 요약 카톡, 남의 줄 숨기기(지금 규칙 그대로) |

큰 버튼(`public/js/lib/board-rules.js`의 `rowAction(track)`):

| 상태 | 버튼 | 부르는 op |
|---|---|---|
| `booked` | 입고했어요 | `track_move next` |
| 입고(`in`) · 세차 | 작업 시작 | `track_move next` |
| 작업 중(`work`) · 세차 | 다 됐어요 | `track_move next` |
| 수리·랩핑 가운데 단계 | 다음: ○○ | `track_move next` |
| `ready` | 손님이 찾아갔어요 | `track_pickup` |
| `closed` | (없음) "찾아간 차예요" | — |
| `canceled` | 되살리기 | `track_restore` |

### 7-2. 넣기 흐름

1. 입력 칸에 한 줄을 치거나 붙여 넣고 "넣기" → `parseBoardLine`(브라우저에서 바로, 서버 안 감).
2. "이렇게 넣을까요?" 창: 날짜 · 시각 · 차 · 종류(칩 3개) · 일 · 레벨 · 금액(만) · 공장차 스위치 · **전화번호**(`inputmode="numeric"`, 치는 대로 하이픈, 붙여 넣으면 `+82`·빈칸 정리) · "예약 확인 카톡 보내기" 체크(번호가 있을 때만 보이고 켜져 있음. 카톡 준비 전이면 "카톡은 아직 준비 중이에요. 저장한 뒤 문자로 보낼 수 있어요").
   - conf가 `guess`인 칸은 노란 테두리 + "맞는지 봐 주세요". `leftover`가 있으면 "이건 못 읽었어요: ○○".
   - 공장차를 켜면 전화 칸·카톡 체크가 사라진다.
   - 시각이 없으면(`no_time`) 시각 칸이 비어 있고 "지금 들어왔어요" 버튼(= `arrived: true`).
3. "넣기" → `track_create`. 성공하면 줄이 칠판에 끼어들고, 아래에 "단톡에 공유" 버튼(`toBoardLine` 글을 `navigator.share`, 안 되면 복사). 공유 글에는 번호가 없다.
4. 풀이를 못 해도(garbage) 창은 뜬다 — 빈 칸을 손으로 채우면 됨.

나중에 번호 넣기: 줄 → 더 보기 → 전화번호 → 저장(`track_phone_set`) → 응답이 `offerBooked: true`면 "예약 확인 카톡을 보낼까요?"를 **한 번** 묻는다(예 → `track_msg_send { kind: "booked" }`).

번호 보기 규칙: 화면은 늘 끝 4자리. "전화 걸기"·"문자로 보내기"·"번호 보기"를 누를 때만 `track_phone_reveal`을 불러 전체 번호를 받아 `tel:`/`sms:`에 쓰고, 화면 상태에 저장해 두지 않는다(창을 닫으면 버림).

### 7-3. 손님 화면 (`katori-app/public/t/`)

| 상태 | 화면 |
|---|---|
| `booked` | 큰 줄 "예약됐어요". 그 아래 "예약 시각" + "11월 30일(월) 오전 11시". 단계 막대는 예약이 지금 단계. 작은 글 "시간에 맞춰 오시면 돼요". 아래 버튼: 가게에 전화하기 + 오시는 길(주소가 설정돼 있을 때만) |
| `working`·`ready`·`closed` | 지금과 같음(단계 막대 맨 앞에 "예약"이 지난 단계로 보일 수 있음) |
| `canceled` | 큰 줄 "예약이 취소됐어요". "다시 예약하시려면 가게로 전화해 주세요". 단계 막대·늦어짐·끝나는 시각은 숨김. 전화 버튼은 남김. 20초마다 계속 확인 → 되살리면 저절로 정상 화면 |
| 공장차 | 링크 자체가 없음. 주소를 알아도 404("링크를 찾을 수 없어요") |
| 내 차 목록(`/`) | 한 줄 상태 글에 "예약됨"·"예약 취소" |

- **금액·전화번호·레벨·일은 화면 어디에도 없다.** 번호를 저장한다는 말도 손님 화면에 쓰지 않는다.
- 오시는 길: `shops.mjs`의 `shopInfo`에 `mapUrl`을 더하고, 값은 환경 변수 `APP_SHOP_MAP_GEUMI`·`APP_SHOP_MAP_MOKGAM`(https 주소만). 없으면 버튼 숨김. `edge-entry.mjs`의 환경 변수 목록에도 더해야 함(`tests/edge.test.mjs`가 봄).

### 7-4. 시험장 (`katori-app/_dev/play`, 127.0.0.1:8795)

대표가 로컬에서 눌러 보는 곳. 왼쪽 직원 폰을 칠판으로 바꾼다.

| 바꾸는 것 | 내용 |
|---|---|
| 왼쪽(직원 폰) | 탭 "오늘 칠판"(기본) / "지금 맡은 차"(옛 목록). 한 줄 입력 → "이렇게 넣을까요?" → 넣기. 줄 누르면 큰 버튼, 취소/되살리기, 번호 넣기 |
| 오른쪽 아래 | "손님에게 가는 카톡" 말풍선 미리보기(`customer-msgs.mjs`로 그림. 실제로 보내지 않음 — "연습용: 카톡은 안 나가요") + 지금의 문자 미리보기 |
| 예시 버튼 | 입력 칸 아래에 칠판 예시 줄 5개(1장의 진짜 꼴)를 눌러 채우기 |
| `_dev/dev-api.mjs` 새 op | `parse { line, shop }`, `create`(새 칸 받음), `cancel`, `restore`, `board { shop, date }`, `phone { id, phone }`, `msg_preview { id, kind }`. 규칙은 전부 `netlify/lib/`의 순수 함수 |
| 연습 건 | 오늘 날짜로 칠판 줄 6개(예약 2, 작업 중 1, 다 됨 1, 취소 1, 공장차 1). 번호는 `01000000000`만 |
| 데이터 길 불빛 | "직원 버튼 → 풀이 → 직원 서버 → 저장소 → 손님 서버 → 손님 폰"으로 한 칸 추가 |
| 테스트 | `tests/dev-api.test.mjs`·`tests/dev-play.test.mjs`에 추가, 인라인 스크립트·스타일 없음(CSP) 검사 유지 |

---

## 8. 만드는 순서 (손 한 명이 한 일씩)

### 8-0. 모든 브리프 앞에 붙이는 공통 글

```
너는 구현 담당이야. 아래 "할 일" 하나만 해.
먼저 읽어: /Users/jm/Desktop/Projects/katori-app/docs/PLAYBOOK-board.md 에서 내가 적어 준 장.
규칙:
- 바닐라 JS ES 모듈, 의존성 0개, 빌드 없음. 테스트는 node --test.
- handler 는 store·시계·설정을 주입받는다. 순수 함수는 Date.now()를 안에서 부르지 않는다.
- 새 기능에는 테스트를 같이 쓴다. 테스트를 건너뛰거나(skip) 지워서 통과시키지 마. 깨진 옛 테스트는 "규칙이 바뀐 곳"만 고친다.
- 한 번에 한 변경 → 바로 npm test. 끝낼 때 npm test 전체가 통과해야 한다(결과 숫자를 보고해).
- 진짜 이름·전화번호·금액·키를 코드·테스트·문서에 넣지 마. 전화번호 예시는 01000000000 / 010-0000-0000 꼴만.
- 손님 화면 금지어: 최고, 최저가, 가장 싼, 전국에서 가장, 보장, 보상, 무제한, 모든 부담, 부담 ZERO, 책임집니다, 추가 비용 걱정 없이, 사고 걱정 없는, 면책금 0원.
- 직원 화면 글은 쉬운 해요체. 기록은 지우지 않고 숨긴다.
- CSP: 인라인 script/style 금지. 사람이 적은 글은 textContent 로만.
- /Users/jm/Desktop/Projects/katori-staff 는 절대 건드리지 마(다른 세션). 브랜드 사이트·금전출납부도.
- git commit·push·배포 하지 마. "할 일"에 없는 파일은 고치지 마(필요하면 고치지 말고 보고해).
코드 품질(대표 규칙):
- 버그를 만나면 먼저 그 버그를 재현하는 테스트를 써서 실패를 보고, 그다음 고쳐. 테스트가 틀린 게 아니면 테스트 말고 코드를 고쳐.
- 테스트 이름은 무엇을 확인하는지 문장으로(예: "번호가 없으면 카톡을 안 보낸다"). 안은 준비 → 실행 → 확인 순서.
- 새로 짜기 전에 레포에 이미 있는 함수·패턴부터 찾아 써. 쓰는 곳이 하나뿐인 추상화·설정·틀은 만들지 마.
- 고칠 땐 증상 난 곳만 막지 말고 같은 함수를 부르는 다른 곳도 봐. 공용 함수에서 고쳐.
- 입력은 들어오는 경계(API 본문·폼·외부 응답)에서 검사해. 화면이 보낸 금액·이름·직원 번호를 믿지 마.
- 뜻 있는 숫자(한도·기간·지연)는 이름 붙은 상수로. 함수 50줄·파일 800줄을 넘으면 나눌지 따져 봐.
- 오류를 조용히 삼키지 마. 화면엔 쉬운 말, 서버 로그엔 자세히(개인정보·키는 빼고).
- 로그인·권한·개인정보(전화번호)·돈(금액)·외부 API(솔라피)·DB 쿼리를 건드린 일은 끝내기 전에 보안 관점으로 한 번 더 훑고, 본 것을 보고에 적어(키 하드코딩, 권한 확인, 사람이 쓴 글을 HTML로 넣지 않기, 오류 글에 민감한 정보).
끝나면: 바꾼 파일 / 돌린 명령과 결과 / 남은 일·걸리는 점을 짧게 보고해.
```

### 8-1. 차례와 병렬

| 물결 | 같이 돌려도 되는 일 (서로 다른 파일) | 앞에 끝나 있어야 하는 것 |
|---|---|---|
| 1 | A1 · A2 · A3 · A5 | — |
| 2 | A4 · A6 (A6은 A4와 파일이 안 겹침) | A1, A2, A5 |
| 3 | B0 · B1 · B2 | A1, A2, A5 (B0·B2는 사실 물결 1과 같이 가능) |
| 4 | B3 · B6 | B0, B1, B2 |
| 5 | B4 · B5 · B7 | B3 |
| 5b | B8 → B9 (작은 일. 둘 다 `handler.mjs`·`handler-tracks.mjs`에 한 줄씩이라 하나씩) | B3, B5, B6 |
| 6 | C1 (뇌가 직접) — **칠판 핵심 끝** | 1~5b |
| 6b · 달력·공장차 대기 | M1 → M2 · M3 (M2와 M3는 `board.js`가 겹치니 하나씩이 안전) | C1 |
| 7 · 가격표 | D1 · D2 → D3 (D1과 D2는 같이, D3는 D2 뒤) · D4(손님앱 시험장, 언제든) | C1, M3(같은 파일) |
| 8 · 게임 장치 | F1 · F3 (같이) → F2 → F4 → F5 | D1(같은 파일 `handler-tracks.mjs`), B4 |
| 9 · 앱 받기 | G1 → G2 (손님앱만. 물결 7·8과 같이 돌려도 됨) | A4 |
| 10 · 가게 태블릿 | T1 → T2 · T3 (같이) → T4 · T5 · T6 (하나씩, 대표가 켠 것만) | F4, G1 |
| 11 | C2 (뇌가 직접) | 전부 |

E 물결(취소·되돌리기·오전/오후)은 따로 없어. 다시 만드는 일을 피하려고 **A1(규칙)·A3(칸)·B3(op)·B6(화면)에 접어 넣었어** — 각 일의 "【2판】 더하기" 줄을 봐.

물결마다 끝나면 뇌가 두 레포에서 `npm test`를 직접 돌려 보고 다음으로 넘어가. 대표가 병렬로 할 일: SQL 실행(A3 뒤), 템플릿 14개 검수 요청(A5·B4 뒤, `team_goal`은 F3 뒤).

### 8-2. 손님앱 (`cd /Users/jm/Desktop/Projects/katori-app && npm test`)

**A1 · 단계와 진행 규칙** — 읽을 장: 3, 2-1

| 항목 | 내용 |
|---|---|
| 파일 | `netlify/lib/stages.mjs`, `netlify/lib/track.mjs`, `tests/stages.test.mjs`, `tests/track.test.mjs`, `tests/public-view.test.mjs`, `docs/API.md`(2·3·4절), `README.md` |
| 통과 조건 | ① 세 종류 단계가 3-1 표와 같다 ② 옛 세차 줄(`in,inside,outside,finish,ready`)도 `publicView`가 그린다 ③ `scheduledAt`이 있으면 `booked`에서 시작, 없으면 옛 동작 ④ `booked`·`in`·`ready`는 못 뺌 ⑤ 취소/되살리기와 `canceled`·`not_canceled`·`closed` 오류 ⑥ 취소된 줄은 단계·예상 시각·한마디를 못 고침 ⑦ `stateOf` 다섯 값 ⑧ 취소된 채 30일이면 `isGone` ⑨ `checkPhone`: `010-0000-0000`·`010 0000 0000`·`+82 10-0000-0000`·`821000000000` → `01000000000`, `031-000-0000`·글자·짧은 숫자는 `InputError("phone")` ⑩ 공장차 + 번호는 오류 ⑪ `job`에 긴 숫자는 막힘, 전화 칸은 안 막힘 ⑫ `phoneTail`·`phoneExpired` 경계(딱 30일은 남음) ⑬ `publicView` 결과를 글자열로 바꿨을 때 `price`·`factory`·`level`·`job`·`phone`·`cust_msgs`·번호 숫자가 없다 ⑭ 새 단계 글이 해요체·금지어 없음 |
| 문서 고치기 | `docs/API.md` 0절 "손님 이름·전화번호는 받지도 저장하지도 않는다" → "이름은 안 받는다. 전화번호는 직원이 넣을 수 있고 손님 화면·응답에는 절대 안 나간다, 닫힌 뒤 30일에 지운다". 2절 응답 예시·칸 표에 `scheduledAt`·`canceledAt`·`state` 다섯 값. 3절 단계 표. 4절 저장 모양에 새 9칸과 "긴 숫자 막기는 `car·note·delay_note·memo·job`, 전화 칸은 예외" 문장. "절대 나가지 않는 칸" 목록에 금액·공장차·레벨·일·전화번호. `README.md`의 "읽기만 한다/전화번호" 설명과 단계 설명 |
| 【2판】 더하기 | 3-2의 【2판】 다섯 줄(`cancelTrack` 이유, `undoPickUp`, `redoTrack`, `addAct`, `checkItems`·`itemsTotal`)과 `newTrack`·`setBoardFields`가 `items`를 받는 것. 테스트: 이유 40자·긴 숫자 막힘 / 되살리면 이유가 지워짐 / 찾아감 10분 경계 / 다시 작업은 `ready`면 한 칸 뒤로, 닫힌 건이면 기록만 / `acts` 80개에서 자름 / `items` 합계 / `publicView` 글자열에 `items`·`cancel_reason`·`acts`·`tags`·직원 번호가 없다. `docs/API.md` 4절에 새 칸. **줄 표시(11-7)**: `checkTags`·`noCustomer`, 직원차 + 번호는 오류. **손님 사본(11-12)**: `publicView`의 `guide`·`doorCode`·`pay`가 상태에 따라 보이고 숨는 것(예약·취소·찾아간 뒤엔 없음, `pay`는 `ready`만) |
| 하지 말 것 | `handler.mjs`·`public/`·`_dev/`·`supabase.sql` 고치기(다른 일). 옛 줄을 옮기는 코드 쓰기 |

**A2 · 한 줄 풀이** — 읽을 장: 4

| 항목 | 내용 |
|---|---|
| 파일 | 새 `netlify/lib/board-line.mjs`, 새 `tests/board-line.test.mjs` |
| 통과 조건 | 4-3 표 1~52번이 전부 테스트로 있고 통과. 파일에 `import`가 한 줄도 없다(테스트로 확인). `Date`를 "지금"으로 쓰지 않는다 |
| 【2판】 더하기 | `parseBoardLine(text, { today, shop, priceList })` — `priceList`가 오면 11-1의 맞추기 규칙. 결과에 `itemIds`, `classes`, `priceFrom`, `tags`. 순수 함수 `guessClasses`도 이 파일에. 11-1 테스트 표 53~64번, **줄 표시 토큰**(11-7) 65~75번 |
| 하지 말 것 | 다른 파일 고치기. 표에 없는 똑똑한 추측 더하기(애매하면 `guess`·`leftover`로) |

**A3 · SQL** — 읽을 장: 2

| 항목 | 내용 |
|---|---|
| 파일 | `supabase.sql`, `tests/supabase-sql.test.mjs` |
| 통과 조건 | 2-2의 문장이 전부 있다(`create table` 안과 `add column if not exists` 둘 다). 함수가 돌려주는 칸 = 16칸, where에 `t.factory = false`. `SECRET_COLUMNS`에 7칸이 더해져 검사된다. `drop`·`truncate`·`delete from`이 코드에 없다(테스트 유지). 파일 머리 주석에 "함수 칸이 바뀌었으니 먼저 손으로 drop 한 줄" 안내와 실행 뒤 확인 `select` |
| 【2판】 더하기 | `items`·`cancel_reason`·`acts`·`tags`와 손님 사본 `cust_guide`·`cust_door`·`cust_pay`(2-2). 함수가 돌려주는 칸은 19칸, 숨기는 칸 검사는 11칸, where에 직원차 제외. 함수 칸이 바뀌는 건 이번 한 번으로 끝나게 전부 여기서 넣는다(대표가 손으로 drop 하는 일을 두 번 시키지 않기) |
| 하지 말 것 | 진짜 DB에 실행하기. 정책(policy) 만들기. `delete` 권한 주기 |

**A4 · 손님 화면** — 읽을 장: 7-3, 3-2

| 항목 | 내용 |
|---|---|
| 파일 | `netlify/lib/handler.mjs`(공장차 줄은 404), `netlify/lib/shops.mjs`(`mapUrl`), `netlify/functions/app.mjs`·`netlify/lib/edge-entry.mjs`(환경 변수 2개), `public/assets/track-view.mjs`, `public/assets/track-page.mjs`, `public/assets/home-page.mjs`, `public/assets/saved.mjs`, `public/t/index.html`, `public/assets/app.css`, `tests/handler.test.mjs`, `tests/ui-track-view.test.mjs`, `tests/ui-static.test.mjs`, `tests/edge.test.mjs`, `tests/public-view.test.mjs`(mapUrl), `docs/API.md`(2·6절) |
| 통과 조건 | ① `buildTrackView`: `booked` → headline "예약됐어요", 예약 시각 글 "11월 30일(월) 오전 11시" 꼴(오늘이면 "오늘 오전 11시") ② `canceled` → "예약이 취소됐어요", 단계·늦어짐 숨김 플래그 ③ `nextCheckDelay`: 취소여도 계속 확인 ④ 메모리 저장소의 공장차 줄 토큰 → 404 ⑤ `mapUrl`은 https만, 없으면 "" ⑥ 새 글에 금지어·"전화번호 저장" 같은 말 없음 ⑦ 인라인 스크립트·스타일 없음 ⑧ 375·560·1280px에서 직접 열어 보고 스크린샷 대신 본 것을 글로 보고 |
| 【2판】 더하기 | 11-12: `track.guide`가 있으면 "가게 이용 안내" 카드(문 번호는 있을 때만), `track.pay`가 있으면 "입금 계좌" 카드 + "계좌번호 복사" 버튼(복사 실패 시 쉬운 말). 둘 다 없으면 카드 없음. 예약·취소·찾아간 뒤 화면에는 없음. 값은 `textContent`로만. 이 폰에 저장하는 저장본(`saved.mjs`)에는 `guide`·`doorCode`·`pay`를 **빼고** 저장(폰에 계좌·문 번호를 남기지 않음) — 테스트로 확인 |
| 하지 말 것 | 금액·레벨·일을 화면에 그리기. 번호 관련 글 쓰기. `_dev/` 고치기 |

**A5 · 손님 카톡 문구 표** — 읽을 장: 6-3, 6-5

| 항목 | 내용 |
|---|---|
| 파일 | 새 `netlify/lib/customer-msgs.mjs`, 새 `tests/customer-msgs.test.mjs` |
| 내용 | `CUSTOMER_KINDS`(8개: 키·이름·줄 배열·버튼 이름 — 8번째 `cust_remind` 전날 확인), `CUSTOMER_BRAND = "[카토리] "`, `customerTemplateText(kind)`, `customerValues(kind, publicView결과, { reason })` → 변수 값, `renderCustomerText(kind, values)`, `customerButtonUrl(appUrl)` → `<appUrl>/t/?k=#{토큰}`, `customerTemplateMarkdown(appUrl)`(검수 제출용 표). import는 0개 |
| 통과 조건 | 6-5 손님 표와 글자가 같다. 변수 값은 `publicView` 결과에서만 만든다(줄 원본을 안 받음 → 금액·번호가 들어갈 길이 없음). 금지어 없음. 긴 숫자 없음. 변수 한 칸 40자에서 자름 |
| 하지 말 것 | 보내는 코드(fetch) 넣기. 금액·직원 이름·번호 변수 만들기 |

**A6 · 시험장** — 읽을 장: 7-4, 7-1, 7-2

| 항목 | 내용 |
|---|---|
| 파일 | `_dev/dev-api.mjs`, `_dev/play.html`, `_dev/play.js`, `_dev/play.css`, `_dev/play-rules.mjs`, `_dev/server.mjs`(연습 건·새 파일 길만), `tests/dev-api.test.mjs`, `tests/dev-play.test.mjs`, `docs/API.md`(5절), `README.md`(로컬 실행) |
| 통과 조건 | ① `parse` op가 `parseBoardLine` 결과를 돌려줌 ② 한 줄 → 만들기 → `board`에 시각순으로 보임 ③ 취소하면 손님 `track_get`이 `state: "canceled"`, 되살리면 `booked` ④ 공장차 줄은 `link`가 null이고 그 토큰은 404 ⑤ `phone` op 뒤 목록 응답에는 끝 4자리만 ⑥ `msg_preview`가 6-5 글로 나오고 금액·번호 없음 ⑦ `rowAction`·합계(`boardTotals`: 취소·공장차 제외) 순수 함수 테스트 ⑧ `npm start` 후 `/_dev/play`에서 예시 줄 5개를 직접 넣어 보고 결과 보고 |
| 하지 말 것 | `netlify/lib/`의 규칙 고치기(틀리면 보고). `public/` 고치기. 실제로 카톡·문자 보내기 |

### 8-3. 직원 앱 (`cd /Users/jm/Desktop/Projects/katori-staff-track && npm test`)

**B0 · 계약 문서 먼저** — 읽을 장: 5, 6

| 항목 | 내용 |
|---|---|
| 파일 | `docs/API.md`만 |
| 내용 | 맨 위에 `## 0-55. 오늘 칠판·손님 카톡` 요약, 4-2장에 5장 전체(새 칸·op·오류·감사·`customer` 응답), 1장 오류 표에 새 코드 4개, 알림 장에 6-1~6-4. **고칠 옛 문장**: 4-2 "화면이 알아야 할 것"의 "문자는 서버가 보내지 않는다 … 손님 전화번호는 받지도 저장하지도 않는다(그래서 글 칸에 긴 숫자를 막는다)" → "번호는 전화 칸에만 저장하고 화면엔 끝 4자리, 닫힌 뒤 30일에 지운다. 글 칸(`car·note·delayNote·memo·job`)의 긴 숫자 막기는 그대로". "글 칸 규칙"에 `job`·`phone`. 손님 템플릿 6개 표(6-5 그대로) |
| 통과 조건 | `npm test` 통과(문서와 코드를 맞춰 보는 테스트가 깨지면 그 사실을 보고 — 1장 표의 새 코드 문장은 B6이 채움. 그 테스트만 B6 전까지 깨질 수 있으니 **1장 표에 코드를 넣는 일은 B6에게 넘기고** 여기선 4-2장에만 적는다) |
| 하지 말 것 | 코드 고치기. `<!-- alimtalk:start -->` 블록 손으로 고치기(B4가 만든다) |

**B1 · 사본 옮기기** — 읽을 장: 3, 4-1

| 항목 | 내용 |
|---|---|
| 파일 | `netlify/lib/app-stages.mjs`, `app-track.mjs`, `app-shops.mjs`, `app-token.mjs`(바뀐 것만), 새 `netlify/lib/app-customer-msgs.mjs`, 새 `public/js/shared/board-line.js`, `tests/app-track-copy.test.mjs`, `netlify/lib/handler-tracks.mjs`(`KIND_LIST.canSkip`에 `booked` 한 줄만), `tests/handler-tracks.test.mjs`·`tests/ui-tracks.test.mjs`(단계가 바뀐 곳만), `public/sw.js`(새 shared 파일 등록 + VERSION 올림) |
| 통과 조건 | 사본 테스트가 6쌍을 본다(원본 → 사본 경로를 쌍마다 적게 고침. `board-line.mjs` → `public/js/shared/board-line.js`). 머리말 한 줄 + 나머지 줄이 원본과 같다. 옛 track 테스트가 새 단계로 통과 |
| 하지 말 것 | 사본 안에서 규칙 고치기(원본이 틀리면 보고). katori-app 파일 고치기 |

**B2 · 저장소** — 읽을 장: 5-3, 6-4, 2-4

| 항목 | 내용 |
|---|---|
| 파일 | `netlify/lib/store-memory.mjs`, `netlify/lib/store-supabase.mjs`, 새 `tests/store-board.test.mjs` |
| 내용 | `listBoardTracks({ shop, from, to })`, `eraseTrackPhones({ before, now })` → 지운 건수, `markTrackMsg(id, kind, at)`(rev 안 올림) |
| 통과 조건 | 메모리: 범위 경계(from 포함, to 제외), 숨긴 줄 제외, 취소·닫힌 줄 포함, 시각순. Supabase(가짜 fetch): 주소·조건 글자가 5-3·6-4와 같다. 지우기: 30일 경계, 되살린 줄 제외, 다른 칸·rev 그대로 |
| 【2판】 더하기 | `listTracksBetween({ from, to })`(두 지점 다, 숨긴 줄 제외 — 이번 주 기록·다시 세기용). 테스트: 경계·정렬 |
| 하지 말 것 | 지우는 함수(delete) 만들기. `supabase.sql`(이 레포 것) 고치기 |

**B3 · 서버 op** — 읽을 장: 5, 6-3의 `customer` 예상, 6-4 ②

| 항목 | 내용 |
|---|---|
| 파일 | `netlify/lib/handler-tracks.mjs`, 새 `netlify/lib/track-hooks.mjs`(직원 사건 넣기 + 손님 카톡 **예상**만. 실제 보내기 자리는 빈 함수로 두고 B5가 채움), `netlify/lib/settings.mjs`(`customerNotify`·`boardNotifyTo` 키와 검사), `netlify/lib/ui-prefs.mjs`(`boardShop`), 새 `tests/handler-board.test.mjs`, `tests/handler-tracks.test.mjs`(옛 것 유지) |
| 통과 조건 | ① `track_board`: 날짜·지점별, `carry`, `totals`(취소·공장차 제외, 공장차 따로, `noPrice`) ② `track_create` 옛 본문 = 옛 결과, 새 본문 = `booked` ③ 취소·되살리기와 오류 4개 ④ `track_set` 새 칸: 금액만 고치면 `updatedAt` 그대로, 시각을 고치면 바뀜 ⑤ 응답 어디에도 전체 번호가 없다(응답 글자열에 `01000000000`이 없음) — `track_phone_reveal`만 예외 ⑥ reveal: 감사 기록 1줄, 번호가 감사에 없음, 횟수 제한, 31일 지난 줄은 404 ⑦ 공장차: 번호 409, `link` null ⑧ `offerBooked` 참/거짓 ⑨ 감사 기록 detail이 5-5 표와 같고 번호·금액 값이 없다 ⑩ rev 충돌 409 `stale` ⑪ 기능 꺼짐·로그인 없음·`viewAs`·`must_change_pin`은 새 op도 지금 규칙대로 ⑫ `ctx.notify`로 6-1의 사건이 쌓인다(모양만 확인) |
| 【2판】 더하기 | ① 모든 상태 바꾸기 op가 `addAct`로 누른 사람(`ctx.me.id`)을 `acts`에 적는다 ② `track_cancel`의 `reason`, `track_unpick`, `trackOut`의 `items`·`cancelReason`·`canceledBy`·`acts`(이름으로)·`late` ③ `track_board` 응답에 `now`(서버 시각). 테스트: 되돌리기 짝(next↔prev, cancel↔restore, pickup↔unpick, create↔hide)이 전부 원래 상태로 / 응답 `acts`에 직원 번호가 없다 / 10분 지난 unpick은 409 `too_late`. ④ **줄 표시와 합계(11-7)**: `track_create`·`track_set`이 `tags`를 받고, `totals`가 매출·`cars`·`factoryCars`·`staffCars`·`asCars`·`freeCars`·`noPrice`를 11-7 규칙대로, `cashWon`은 대표 응답에만(직원 응답 글자열에 `cashWon`이 없다는 테스트), 직원차는 번호 409·`link` null·손님 카톡 `factory`와 같은 취급. `track_redo`·가격표·게임은 여기서 안 함(D1·F2) |
| 하지 말 것 | 화면 파일·`push.mjs`·`kakao-notify.mjs` 고치기. 실제로 바깥에 보내기 |

**B4 · 직원·대표 알림 + 예약 함수** — 읽을 장: 6-1, 6-2, 6-4 ①, 6-5 직원 표

| 항목 | 내용 |
|---|---|
| 파일 | `netlify/lib/push.mjs`(`pushTargets`·`pushMessage`), `netlify/lib/kakao-notify.mjs`(`ALIMTALK_KINDS` 7개, `kakaoKindOf`·`kakaoRef`·`kakaoValues`, 손님 키 통과), `netlify/lib/notify-prefs.mjs`(묶음 6개, `notifyOn`, `DEFAULT_OFF_GROUPS`), 새 `netlify/lib/board-summary.mjs`, 새 `netlify/lib/track-privacy.mjs`(`runPhoneErase(ctx)`), `netlify/functions/auto-punch.mjs`(두 줄: 22시 요약, 매시 번호 지우기 — 실패해도 다른 일은 그대로), `docs/API.md`의 alimtalk 블록(`node _dev/make-alimtalk-doc.mjs`로 다시 만듦), 새 `tests/board-notify.test.mjs`, `tests/kakao-notify.test.mjs`·`tests/notify-prefs.test.mjs`(늘어난 곳만) |
| 통과 조건 | ① 받는 사람: 대표 + 구역 켠 관리자 + `boardNotifyTo`, 본인 제외, 기능 꺼지면 0명 ② `board_work`는 켜야만 감, 나머지는 끄면 안 감 ③ 템플릿 없으면 카톡 `no_template`이고 푸시는 감 ④ 알림 글에 금액·사유·번호 없음(요약 카톡의 금액만 예외) ⑤ 요약: 22시에만, 하루 한 번, 0대면 안 감, 숫자가 `totals`와 같음 ⑥ 번호 지우기: 건수만 로그, 감사 `track_phone_erase { count }` ⑦ 문서 블록 = 코드(지금 있는 테스트) |
| 하지 말 것 | `handler-tracks.mjs`·`track-hooks.mjs`·화면 고치기. 새 예약 함수 파일 만들기(있는 것에 더함) |

**B5 · 손님 카톡 보내기** — 읽을 장: 6-3, 5-4, 5-5

| 항목 | 내용 |
|---|---|
| 파일 | 새 `netlify/lib/customer-notify.mjs`, `netlify/lib/track-hooks.mjs`(빈 자리 채우기), 새 `netlify/lib/handler-track-msgs.mjs`(`track_msg_send`), `netlify/lib/handler.mjs`(OPS에 한 줄), 새 `tests/customer-notify.test.mjs` |
| 통과 조건(가짜 fetch) | ① 템플릿·번호·스위치가 다 있으면 솔라피 본문의 `to`가 그 번호, 글이 `app-customer-msgs`와 같음, 버튼 변수에 토큰 ② 템플릿 없으면 알림톡 대신 LMS 요청 1번(`kakaoOptions` 없음, 글 = 문구 + `/t/#<토큰>` 링크) + `sent_sms`, 템플릿이 있으면 `disableSms: false` ③ 공장차·번호 없음·만료된 번호·대표가 끔 → 요청 0번 ④ 종류마다 한 번(두 번째는 `already`), `delayed` 3번까지 ⑤ 보낸 뒤 `cust_msgs`에 시각, rev 그대로 ⑥ 하루 한도·1분 중복 ⑦ 로그·`kakaoLog`·감사에 번호와 글 내용이 없다(가짜 로그를 모아 글자열 검사) ⑧ `booked`는 자동으로 안 가고 `notifyCustomer: true`나 `track_msg_send`로만 ⑨ 솔라피가 실패해도 op 응답은 200 |
| 하지 말 것 | 직원·대표 알림을 문자로 바꾸기(손님 것만 LMS 대체). `kakao-notify.mjs`의 직원 알림 동작 바꾸기. 진짜 키로 보내 보기 |

**B6 · 칠판 화면** — 읽을 장: 7-1, 7-2, 5

| 항목 | 내용 |
|---|---|
| 파일 | 새 `public/js/board.js`, 새 `public/js/lib/board-rules.js`, `public/js/app.js`(길 `#/board`·메뉴 줄), `public/js/lib/messages.js`(새 코드 4개·칸 문장), `public/js/lib/audit-text.js`, `public/css/app.css`, `public/icons/ui.svg`(필요하면), `public/sw.js`(파일 등록 + VERSION), `docs/API.md` 1장 오류 표(새 코드 4개), 새 `tests/ui-board.test.mjs`, `tests/ui-logic.test.mjs`·`tests/ui-sw.test.mjs`(늘어난 곳만) |
| 통과 조건 | ① `board-rules.js` 순수 함수: `rowAction`(7-1 표), `rowTimeText`(칠판 꼴 12시간), `priceManText`(130000 → "13", 55000 → "5.5"), `totalsText`, `previewFromParsed`(guess 칸 표시), `createBodyFromPreview`, `phoneInputValue`(자동 하이픈·`+82` 정리), `shareText`(= `toBoardLine`, 번호 없음), `customerToast(customer)`(5-4 표) ② 새 오류 코드마다 문장 ③ 서비스워커 목록에 새 파일 ④ 개발 서버(8790)에서 대표 계정으로 기능을 켜고 375·560·1280px로 직접 눌러 봄: 한 줄 넣기 → 큰 버튼 4번 → 취소·되살리기 → 번호 넣기 → "예약 확인 카톡" 물음 → 단톡 공유 ⑤ 전체 번호가 DOM에 남지 않는다(reveal 뒤 창을 닫으면 사라짐) |
| 【2판】 더하기 | 시안 1~4번 화면대로: 오전/오후 묶음과 작은 오전/오후, "아직 안 옴" 줄, 넣기 창의 오전\|오후 + 시·분 칩 + 읽어 주기 줄, 되돌리기 토스트, 줄 창 차례(큰 버튼 → 손님 번호 → 여덟 칸 → 기록), 취소 확인 창과 이유 칩, "↺ 되살리기", 아래 탭 "칠판". 규칙·테스트는 11-2·11-3. **가격표 버튼·팀 목표 막대·축하 화면은 여기서 안 만든다**(D2·F4) — 금액은 숫자 칸 하나로 둠. **줄 표시(11-7)**: 넣기 창·줄 창의 표시 칩 다섯 개, 줄의 딱지, 머리 합계 줄(0인 것은 숨김, 현금 합계는 대표만). 줄 창의 메모 칸 이름은 "메모·견적"이고 긴 숫자로 막히면 "숫자 사이에 쉼표나 '만'을 넣어 주세요"(11-9) |
| 하지 말 것 | 서버 파일 고치기. `tracks.js` 구조 바꾸기(내보낸 `sendSheet`만 빌려 씀). 기기 저장소(localStorage)에 번호·건 저장 |

**B7 · 대표 설정 화면** — 읽을 장: 6-1, 6-3

| 항목 | 내용 |
|---|---|
| 파일 | `public/js/owner.js`(손님 카톡 스위치 5개, 칠판 알림 받을 직원 고르기), `tests/owner-only.test.mjs`·관련 UI 테스트(늘어난 곳만) |
| 통과 조건 | 스위치가 `settings_save`로 `customerNotify`를 저장. 직원 고르기가 `boardNotifyTo`를 저장. 대표가 아니면 안 보임. 새 CSS 없이 있는 부품(`switchField` 등)만 |
| 하지 말 것 | `app.css`·`board.js` 고치기(B6과 겹침) |

### 8-4. C1 · 맞물려 보기 (뇌가 직접, 손에게 안 맡김)

| 차례 | 확인 |
|---|---|
| 1 | 두 레포에서 `npm test` — 전체 통과, 건너뛴 테스트가 늘지 않았는지(사본 비교 테스트는 옆 폴더가 있으니 실제로 돌아야 함) |
| 2 | 손님앱 `npm start`(8795) + 직원 앱 `npm run dev`(8790, `TRACK_APP_URL` 기본값이 8795) |
| 3 | 직원 앱에서 `11:00 카니발 레벨2 13 010-0000-0000` 넣기 → 손님 링크를 열면 "예약됐어요", 금액·번호 없음 |
| 4 | 입고 → 작업 시작 → 다 됐어요 → 찾아감. 손님 화면이 따라옴 |
| 5 | 다른 줄을 취소 → 손님 "예약이 취소됐어요" → 되살리기 → 정상 |
| 6 | `2:00 7시리즈 공` → 링크 없음, 합계에서 공장차 따로 |
| 7 | 브라우저 네트워크 탭: `track_board` 응답에 전체 번호 없음. `track_phone_reveal` 뒤 감사 기록(대표 "바뀐 기록")에 한 줄, 번호 없음 |
| 8 | 템플릿 없이 돌린 상태에서 화면이 "카톡은 아직 준비 중이에요"를 말하는지 |
| 9 | `git diff`로 키·진짜 번호·`.env`가 없는지 본 뒤 대표에게 커밋을 넘김 |

### 8-4a. 칠판 핵심에 붙는 작은 일 (B8 · B9) — `katori-staff-track`, 물결 5 뒤·C1 앞

**B8 · 칠판 메모** — 읽을 장: 11-8, 11-9

| 항목 | 내용 |
|---|---|
| 파일 | 새 `netlify/lib/board-memos.mjs`(검사·op 둘·`memosFor(saved, shop)`), `netlify/lib/handler.mjs`(OPS 한 줄), `netlify/lib/handler-tracks.mjs`(`track_board` 응답에 `memos` 한 줄), `public/js/board.js`·`public/js/lib/board-rules.js`(메모 칸), `public/js/lib/messages.js`·`audit-text.js`, `docs/API.md`, 새 `tests/board-memos.test.mjs`, `tests/ui-board.test.mjs` |
| 통과 조건 | ① 더하기·고치기·숨기기·고정, 고정이 위·그다음 최근 순 ② 숨긴 메모는 목록에 없고 설정에는 남아 있음 ③ 지점마다 따로 ④ 201자·빈 글·긴 숫자는 400, 긴 숫자일 때 화면 글이 "손님 번호는 차 줄에, 거래처 번호는 업무 탭의 거래처에 넣어 주세요" ⑤ 51번째는 쉬운 말로 거절 ⑥ 감사에 글 내용 없음(글자 수만) ⑦ 기능 꺼짐·로그인 없음은 지금 규칙 ⑧ 손님 `track_get` 응답·`kiosk_*` 응답에 메모가 없다(태블릿 일에서 다시 확인) |
| 하지 말 것 | 새 DB 표. 지우는 op. 메모를 알림·카톡에 싣기 |

**B9 · 가게 이용 안내 · 입금 계좌** — 읽을 장: 11-12

| 항목 | 내용 |
|---|---|
| 파일 | 새 `netlify/lib/shop-info.mjs`(검사·op 둘·`custInfoPatch(saved, row, what)`), `netlify/lib/handler.mjs`(OPS), `netlify/lib/track-hooks.mjs` 또는 `handler-tracks.mjs`(입고·`ready`·찾아감·취소 때 patch에 합치기 — 저장 한 번에 같이), 새 `public/js/owner-shop-info.js`·`public/js/app.js`(길)·`public/js/owner.js`(들어가는 줄)·`public/sw.js`, `docs/API.md`, 새 `tests/shop-info.test.mjs` |
| 통과 조건 | ① 대표만 저장·읽기 ② 입고 때 안내 글이 줄에 복사, 문 번호는 스위치가 켜졌을 때만 ③ `ready` 때 계좌는 스위치가 켜졌을 때만 ④ 찾아감·취소 때 셋 다 비워짐, 되살리면 다시 안 채움(다음 단계 때 채움) ⑤ 공장차·직원차 줄에는 안 적힘 ⑥ 감사·로그·알림 글·`kakaoLog`에 안내 글·문 번호·계좌 값이 없다(가짜 로그 글자열 검사) ⑦ 문 번호 9자·계좌번호에 글자는 400 ⑧ 직원 `track` 모양에 `doorCode`(직원용, 늘) |
| 하지 말 것 | 값을 코드·테스트·문서에 진짜처럼 적기(테스트 값은 "0000" 같은 지어낸 것). 카톡 템플릿에 넣기 |

### 8-4b. 물결 6b · 달력 · 휴무 · 공장차 대기 (M) — `katori-staff-track`, C1 뒤

**M1 · 달력·휴무 서버** — 읽을 장: 11-10

| 항목 | 내용 |
|---|---|
| 파일 | 새 `netlify/lib/board-month.mjs`(`track_month`, `shop_days_save`, 순수 `isOffDay(shopDays, shop, date)`·`monthDays(rows, month)`), `netlify/lib/handler.mjs`(OPS), `netlify/lib/handler-tracks.mjs`(`track_create`·`track_set`의 `closed_day`와 `force`), `docs/API.md`, 새 `tests/board-month.test.mjs` |
| 통과 조건 | ① 한 달 날짜 수만큼 `days`, 한국 날짜 경계(월말 23:59·다음 달 00:00) ② 날짜별 합계가 그날 `track_board.totals`와 같다(같은 함수) ③ 매주 쉬는 요일·하루 휴무가 `off: true` + 이유 ④ 쉬는 날 예약은 409 `closed_day`, `force: true`면 됨, 시각만 바꿔 쉬는 날로 옮겨도 같은 규칙 ⑤ `shop_days_save`는 대표만 ⑥ 저장소 읽기는 한 번 |
| 하지 말 것 | 쉬는 날 예약을 아예 못 하게 막기(물어보고 넣을 수 있어야 함) |

**M2 · 달력 화면** — 읽을 장: 11-10

| 항목 | 내용 |
|---|---|
| 파일 | 새 `public/js/board-month.js`, `public/js/board.js`(머리의 날짜를 누르면 달력으로, `closed_day` 물음), `public/js/lib/board-rules.js`, `public/js/app.js`(길), `public/js/owner.js` 또는 새 작은 화면(휴무일 설정), `public/css/app.css`, `public/sw.js`, 새 `tests/ui-board-month.test.mjs` |
| 통과 조건 | 순수 함수: `monthGrid(month)`(주 시작 일요일, 앞뒤 빈칸), `dayCellText(day)`(대수·만), 쉬는 날 표시. 날을 누르면 `#/board?date=…`. 375·560·1280px에서 격자가 안 깨짐. `closed_day` → 물음 → `force` |
| 하지 말 것 | 달력 라이브러리. 달력에서 바로 고치기(보는 화면만) |

**M3 · 공장차 대기** — 읽을 장: 11-11

| 항목 | 내용 |
|---|---|
| 파일 | 새 `netlify/lib/factory-queue.mjs`(op 셋 + `queueFor(saved, shop)`), `netlify/lib/handler.mjs`(OPS), `netlify/lib/handler-tracks.mjs`(`track_board` 응답에 한 줄, 줄 만들기 함수를 같이 씀), `public/js/board.js`·`board-rules.js`(접히는 칸, 여러 줄 → 배열 `splitCars(text)`), `docs/API.md`, 새 `tests/factory-queue.test.mjs` |
| 통과 조건 | ① 여러 줄 붙여 넣기 → 빈 줄·앞뒤 빈칸·같은 이름 중복 정리, 41줄은 거절 ② 체크·숨기기(지우지 않음) ③ "칠판에 올리기" → 공장차 줄이 생기고 `link` null, 대기 줄이 체크됨, 두 번째는 409 ④ 긴 숫자 막힘 ⑤ 감사 기록 ⑥ M1과 같은 파일(`handler.mjs`·`handler-tracks.mjs`)을 만지니 **M1 뒤에** |
| 하지 말 것 | 새 DB 표. 손님 번호 칸 |

### 8-5. 물결 7 · 가격표 (D) — 직원 앱은 `katori-staff-track`, D4만 `katori-app`

화면 일(D2·D3)은 시안 2번·7번 화면을 먼저 열어 봐: `_dev/mock-board.html`.

**D1 · 가격표 서버** — 읽을 장: 11-1, 5

| 항목 | 내용 |
|---|---|
| 파일 | 새 `netlify/lib/price-list.mjs`(검사·사본 만들기·합계·op 둘), `netlify/lib/handler.mjs`(OPS 한 줄), `netlify/lib/handler-tracks.mjs`(`track_board`가 그 지점 가격표를 같이 줌, `track_create`·`track_set`이 `itemIds`를 받음, 금액 잠금), `docs/API.md`(계약을 **먼저** 적고 코드), 새 `tests/price-list.test.mjs` |
| 통과 조건 | ① 대표만 `price_list_save`(직원·관리자 403) ② 항목 6개·추가 8개·차급 묶음 3개·묶음마다 차급 10개·차 이름 표 300줄·이름 12자·설명 20자·금액 0~1억을 넘으면 400 `field`. 항목이 없는 묶음·차급을 가리키면 400 ③ "두 지점 같게"로 저장하면 두 지점이 같은 목록 ④ `itemIds` + `classes`로 만들면 줄의 `items`(이름·차급 이름·금액)가 **서버 가격표에서** 채워지고 `priceWon` = 합계(화면이 보낸 이름·금액은 안 씀). 차급이 필요한 항목인데 `classes`가 빠졌거나 그 칸 금액이 비어 있으면 400. 고정 금액 항목은 `classes` 없이 됨. AS·서비스 줄은 항목 0개도 됨 ⑤ `priceWon`을 같이 보내면 그 값이 이김(잠금이 꺼져 있을 때) ⑥ 잠금("직원이 금액을 직접 바꿀 수 있게"가 꺼짐)이면 직원의 손 금액은 409 `price_locked`, 대표·손님 진행 관리자는 됨 ⑦ 가격표를 고친 뒤에도 옛 줄의 `items`·`priceWon`은 그대로 ⑧ 없는 `itemIds`는 400 ⑨ 감사 기록에 금액 값이 없다 ⑩ `factorySeparate`가 꺼지면 `totals`가 공장차를 합쳐 셈 ⑪ `price_model_set { shop, name, classes }`(칠판을 쓰는 누구나 — "이 차는 ○○으로 기억하기"): 있으면 고치고 없으면 더함, 감사 `price_model_set`, 300줄을 넘으면 409 ⑫ `guessClasses`는 사본 `board-line.js`의 것을 그대로 씀(따로 안 짬) ⑬ 테스트·연습 데이터의 금액은 전부 지어낸 값 |
| 하지 말 것 | 새 DB 표 만들기(설정 키로 충분). 손님앱 파일 고치기. 화면 파일 고치기 |

**D2 · 넣기 창의 가격표 버튼** — 읽을 장: 11-1, 시안 2번

| 항목 | 내용 |
|---|---|
| 파일 | `public/js/board.js`, `public/js/lib/board-rules.js`, `public/css/app.css`, `public/sw.js`(VERSION), `tests/ui-board.test.mjs` |
| 통과 조건 | 순수 함수 테스트: `pickedTotal(list, picked, classes, typed)`(항목 하나 + 추가 여러 개 합계, 차급을 아직 안 골랐으면 null, 손으로 친 값이 있으면 그 값), `neededSets(list, picked)`(보여 줄 차급 칩 줄), 차급을 맞혔으면 눌린 채 노란 표시·못 맞혔으면 넣기 버튼이 잠김, 차급을 손으로 고른 뒤 "이 차는 ○○으로 기억하기" 한 번 누르면 `price_model_set`, `applyParsedItems(parsed, list)`(풀이의 `itemIds`가 미리 눌려 있음), `priceButtons(list, { locked, canEdit })`("직접 입력"은 잠겼으면 직원에게 안 보임), `createBodyFromPreview`가 `itemIds`를 보냄. 가격표가 비어 있으면 금액 숫자 칸만 보임(B6 그대로). 375·560·1280px에서 직접 눌러 본 것 보고 |
| 하지 말 것 | 화면에서 계산한 합계를 서버에 "정답"으로 보내기(서버가 다시 계산). 서버 파일 고치기 |

**D3 · 대표 가격표 설정 화면** — 읽을 장: 11-1, 시안 7번

| 항목 | 내용 |
|---|---|
| 파일 | 새 `public/js/owner-prices.js`, `public/js/app.js`(길 한 줄, 처음 열 때만 불러옴), `public/js/owner.js`(들어가는 줄 하나), `public/sw.js`, 새 `tests/ui-owner-prices.test.mjs` |
| 통과 조건 | 지점 고르기·"두 지점 같게"·차급 묶음과 차급 이름·항목마다 "고정 금액 / 차급별 금액" 고르기와 칸 채우기(시안 7번을 표 꼴로 넓힘)·차 이름 → 차급 표(찾기·고치기·빼기)·스위치 둘이 `price_list_save` 한 번으로 저장. 6개를 넘겨 더하려 하면 쉬운 말로 막음. 대표가 아니면 길이 안 열림. 금액은 만 단위로 치고 원으로 보냄(13 → 130000, 5.5 → 55000) |
| 하지 말 것 | `board.js` 고치기. 새 CSS 틀 만들기(있는 부품 재사용) |

**D4 · 시험장 가격표** — `katori-app`, 읽을 장: 11-1, 7-4

| 항목 | 내용 |
|---|---|
| 파일 | `_dev/dev-api.mjs`(연습용 가격표 한 벌 + `parse`가 그것을 넘김), `_dev/play.js`, `_dev/play.html`, `_dev/play.css`, `_dev/play-rules.mjs`, `tests/dev-api.test.mjs`, `tests/dev-play.test.mjs` |
| 통과 조건 | 시험장에서 `11시 카니발 레벨2`를 넣으면 레벨2 버튼과 차급 칩이 눌린 채 합계가 보임. 만든 줄의 `items`가 손님 `track_get` 응답에 없다 |
| 하지 말 것 | 진짜 가격을 적기(연습 값은 11-1의 지어낸 표 그대로). `netlify/lib/` 규칙 고치기 |

### 8-6. 물결 8 · 게임 장치 (F) — `katori-staff-track`

**F1 · 게임 규칙(순수 함수)** — 읽을 장: 11-4

| 항목 | 내용 |
|---|---|
| 파일 | 새 `public/js/shared/game-rules.js`(브라우저·서버가 같이 씀, import는 `shared/` 안의 것만), `public/sw.js`, 새 `tests/game-rules.test.mjs` |
| 내용 | `finisherOf(row)`, `isOnTime(row)`, `workMinutes(row)`, `applyFinish(stats, row)`·`applyRedo(stats, row)`(연속·최고·대수·평소 시간 갱신), `weekStats(rows, range)`, `teamToday(rows, goal)`, `BADGES`(20개 표)·`badgesFor(stats)`, `cheerFor({ stats, row, todayRows, goal })` |
| 통과 조건 | 11-4의 정의 표와 배지 표를 그대로 테스트로: 약속 지킴 경계(예상 시각 + 5분) / 늦어짐을 한 번이라도 알렸으면 못 지킴 / 다시 작업은 **끝낸 사람**의 연속을 0으로 / 취소 줄은 안 셈 / 속도는 어떤 배지·점수에도 안 들어감(표에 시간으로 따는 배지가 없다는 테스트) / 같은 줄을 두 번 끝내도(되돌렸다 다시) 한 번만 셈 |
| 하지 말 것 | 저장소·시계 부르기. 사람끼리 비교하는 함수를 기본 경로에 넣기 |

**F2 · 게임 서버** — 읽을 장: 11-4, 5

| 항목 | 내용 |
|---|---|
| 파일 | 새 `netlify/lib/team-game.mjs`(설정 키 `teamGame`·`gameStats`, op `team_view`·`team_game_save`·`team_goal_bump`·`game_rebuild`), `netlify/lib/handler.mjs`(OPS 한 줄), `netlify/lib/handler-tracks.mjs`(`track_redo`, `track_move`가 `ready`에 들어갈 때 응답 `cheer`, `track_board` 응답 `team`), `netlify/lib/track-hooks.mjs`(끝냄·다시 작업 때 `gameStats` 갱신, 목표를 처음 채운 순간 사건 `team_goal_reached`), `docs/API.md`(계약 먼저), 새 `tests/team-game.test.mjs` |
| 통과 조건 | ① 축하가 켜져 있으면 `cheer`가 11-4 모양, 꺼져 있으면 `null` ② `gameStats`는 `game_rebuild`(줄의 `acts`에서 처음부터 다시 셈)와 같은 값 ③ 목표 달성 사건은 지점·날짜마다 한 번 ④ `team_view`에 **남의 개인 숫자가 없다**(순위표 스위치가 꺼져 있을 때 응답 글자열에 다른 직원 id·이름별 숫자 없음), 켜면 표가 옴 ⑤ `team_game_save`·`team_goal_bump`는 대표만 ⑥ 이번 달 숫자는 달이 바뀌면 0부터 ⑦ 받은 칭찬 수는 지금 있는 칭찬(`listNotes` kind `praise`, 보이기)에서 셈 ⑧ `track_redo`: `ready`면 한 칸 뒤로 + 기록, 닫힌 건이면 기록만, 손님 카톡 없음 ⑨ 기능 꺼짐·로그인 없음은 지금 규칙대로 |
| 하지 말 것 | 새 DB 표. `kpi_targets_save`·`reward_*`를 고쳐 쓰기(11-4에 이유). 화면 파일 |

**F3 · "팀 목표 달성" 알림** — 읽을 장: 6-1, 6-5, 11-4

| 항목 | 내용 |
|---|---|
| 파일 | `netlify/lib/push.mjs`, `netlify/lib/kakao-notify.mjs`(`team_goal`), `netlify/lib/notify-prefs.mjs`(묶음 `board_goal`), `docs/API.md` alimtalk 블록(다시 만듦), `tests/board-notify.test.mjs` |
| 통과 조건 | 사건 `team_goal_reached { shop, date, done, goal, onTime }` → 대표에게만, 끄면 안 감, 글에 금액·이름 없음, 버튼 주소가 대표의 빠른 기록(칭찬) 화면, 템플릿 없으면 푸시만 |
| 하지 말 것 | `track-hooks.mjs`·`handler-tracks.mjs` 고치기(F2 몫) |

**F4 · 팀 목표 막대 · 축하 화면 · 우리 팀 탭** — 읽을 장: 11-4, 시안 1·5·6번

| 항목 | 내용 |
|---|---|
| 파일 | `public/js/board.js`(목표 막대, 축하 화면, 줄 창의 "다시 작업"), `public/js/lib/board-rules.js`, 새 `public/js/team.js`, `public/js/lib/nav.js`·`public/js/app.js`(탭 "우리 팀", 길 `#/team`), `public/css/app.css`, `public/sw.js`, 새 `tests/ui-team.test.mjs`, `tests/ui-board.test.mjs` |
| 통과 조건 | 순수 함수 테스트: `goalBarText(team)`("2대 남았어요 · 시간 약속 5/5"), `cheerLines(cheer)`(속도 문장은 "평소보다 8분 빨라요"처럼 **알려 주기만**, 느릴 땐 그 줄을 안 보임), `badgeGrid(badges)`(못 딴 배지는 흐리게 + 따는 법 한 줄), `weekCards(week)`. 축하 화면은 1.5초 뒤 저절로 닫히고 "다음 차"·"칠판으로" 버튼, `prefers-reduced-motion`이면 움직임 없이. 스위치가 꺼진 것은 화면에서 사라짐. 직접 눌러 본 것 보고 |
| 하지 말 것 | 남의 개인 숫자 그리기(순위표가 켜졌을 때만 표). 소리 넣기. 서버 파일 |

**F5 · 대표 "팀 목표와 보상" 설정** — 읽을 장: 11-4, 시안 8번

| 항목 | 내용 |
|---|---|
| 파일 | 새 `public/js/owner-team.js`, `public/js/app.js`(길 한 줄), `public/js/owner.js`(들어가는 줄), `public/sw.js`, 새 `tests/ui-owner-team.test.mjs` |
| 통과 조건 | 지점별 하루 목표, 이번 달 목표 글·숫자·보상 글, 스위치 다섯(축하·연속과 배지·칭찬은 켜짐, 순위표·속도 점수는 **꺼짐**)이 `team_game_save`로 저장. 꺼 둔 둘 아래에 시안의 설명 글. 이번 달 숫자 ＋1(`team_goal_bump`) |
| 하지 말 것 | 순위표·속도 점수의 기본값을 켜기 |

### 8-7. 물결 9 · 앱 받기 (G) — `katori-app`

**G1 · `/app` 똑똑한 링크** — 읽을 장: 11-6

| 항목 | 내용 |
|---|---|
| 파일 | 새 `netlify/lib/app-link.mjs`(순수: `storeTarget(userAgent, config)`, `storeConfigFromEnv(env)`), 새 `netlify/functions/get-app.mjs`(`/app` → 가게 주소가 있으면 302, 없으면 안내 화면으로 302), `netlify.toml`(길), 새 `public/get/index.html`·`public/assets/get-page.mjs`, `public/assets/app.css`, `_dev/server.mjs`(같은 길), `netlify/lib/edge-entry.mjs`(환경 변수 이름 목록에 필요하면), `docs/API.md`·`README.md`, 새 `tests/app-link.test.mjs`, `tests/ui-static.test.mjs`·`tests/config.test.mjs`(늘어난 곳만) |
| 통과 조건 | ① iPhone·iPad UA + iOS 주소 → 그 주소, Android UA + 안드로이드 주소 → 그 주소, PC·모르는 UA·주소 없음 → 안내 화면 ② 주소는 `https://`만(http·`javascript:`·빈 값은 없는 것으로) ③ 안내 화면: 하는 일 세 줄(진행 상황·예약 확인·다 되면 알림), 아이폰/안드로이드 "홈 화면에 추가" 순서, 이 폰에 저장된 차가 있으면 "내 차 보기" 링크(폰 안 목록에서 — 주소에 토큰을 안 싣는다) ④ 바깥 스크립트·분석 도구 0개, 인라인 스크립트·스타일 없음(지금 CSP 그대로) ⑤ 글에 금지어 없음 ⑥ 응답에 `Cache-Control: no-store` |
| 하지 말 것 | 연 횟수 세기(9장 질문 16). 가게 주소를 코드에 적기(환경 변수 `APP_STORE_URL_IOS`·`APP_STORE_URL_ANDROID`). 알림톡 문구에 앱 홍보 넣기 |

**G2 · 진행 화면의 "앱으로 받기" 띠** — 읽을 장: 11-6

| 항목 | 내용 |
|---|---|
| 파일 | `public/t/index.html`, `public/assets/track-page.mjs`, `public/assets/track-view.mjs`, `public/assets/app.css`, `tests/ui-track-view.test.mjs`, `tests/ui-static.test.mjs` |
| 통과 조건 | 띠 글 "홈 화면에 두면 다음에 바로 열려요" + "앱으로 받기"(→ `/app`). 이미 홈 화면 앱으로 열었으면(`display-mode: standalone`) 안 보임. 닫으면 그 폰에서는 다시 안 보임. 취소·오류 화면에는 안 보임. 띠가 진행 상황보다 아래. 금지어 없음 |
| 하지 말 것 | 화면을 덮는 창(팝업)으로 만들기. 토큰을 `/app` 주소에 붙이기 |

### 8-8. 물결 10 · 가게 태블릿 모드 (T) — `katori-staff-track`

막지 않는 뒤 물결이야. T1~T3이 핵심이고 T4~T6은 대표가 켠 것만 하나씩.

**T1 · 태블릿 서버** — 읽을 장: 11-5

| 항목 | 내용 |
|---|---|
| 파일 | 새 `netlify/lib/handler-kiosk-board.mjs`(`kiosk_board`, `kiosk_act`, `kiosk_board_idle`), `netlify/lib/handler.mjs`(OPS), `netlify/lib/settings.mjs` 또는 설정 키(`boardSites`, `kioskBoard`), `netlify/lib/handler-tracks.mjs`에서 **규칙 함수만 꺼내 같이 씀**(같은 일을 두 번 짜지 않기), `docs/API.md`(계약 먼저), 새 `tests/kiosk-board.test.mjs` |
| 통과 조건 | ① 증명(지금 출퇴근 QR이 쓰는 30초 코드 검증을 그대로) 없거나 틀리면 401, 열쇠 판(`keyVersion`)이 바뀌면 401 ② 그 현장에 묶인 지점 칠판만 — 다른 지점을 달라고 해도 자기 지점 ③ 응답 글자열에 전체 번호 없음, `track_phone_reveal`·`track_hide`·가격표/설정 op는 태블릿 증명으로 못 부름 ④ 오늘과 앞으로 7일만(지난 날은 400) ⑤ `kiosk_act`: 고른 직원이 **오늘 그 현장에 출근한 재직자**가 아니면 403, 맞으면 `acts`에 `by` = 그 직원, `via: "kiosk"`, 감사 기록에도 ⑥ 번호 넣기는 되지만(쓰기만) 읽기는 끝 4자리 ⑦ 대표가 4자리 번호를 켰으면 틀린 번호 403 + 횟수 제한 ⑧ `rev` 충돌·취소·되돌리기는 폰과 같은 결과 ⑨ `kiosk_board_idle`: 팀 목표·다음 차 3대(차종·시각만)·오늘 칭찬(대표가 팀에 보이기로 한 것만, 없으면 빈 목록) |
| 하지 말 것 | 새 로그인 방식 만들기. 사람 쿠키를 태블릿에 심기. 출퇴근 op 동작 바꾸기 |

**T2 · 태블릿 화면** — 읽을 장: 11-5, 시안 1·3·4·5번(가로로 크게)

| 항목 | 내용 |
|---|---|
| 파일 | `public/kiosk.html`, `public/js/kiosk.js`(위쪽 "출퇴근 \| 칠판" 전환만), 새 `public/js/kiosk-board.js`, `public/js/lib/board-rules.js`(같이 씀), `public/css/app.css`, `public/sw.js`, 새 `tests/ui-kiosk-board.test.mjs` |
| 통과 조건 | 연결된 태블릿을 켜면 바로 그 지점 칠판(가로). 상태를 바꾸기 전에 이름 칸 줄(오늘 출근한 사람, 머리글자·사진) → 한 번 누르고 큰 버튼. 되돌리기·취소 이유·되살리기는 폰과 같은 흐름. 전화·문자 버튼과 번호 보기가 **DOM에 없다**(테스트). 누르는 곳은 56px 이상. N분(기본 3) 안 만지면 쉬는 화면(팀 목표·오늘 칭찬·다음 차 3대, 큰 글씨), 만지면 돌아옴. 화면 꺼짐 막기(`wakeLock`)는 되면 쓰고 안 되면 조용히 넘어감. 출퇴근 QR 화면은 그대로 동작 |
| 하지 말 것 | 다른 지점 금액·지난 날 보여 주기. localStorage에 연결 정보 네 가지 말고 더 저장하기 |

**T3 · 대표: 태블릿 연결·스위치** — 읽을 장: 11-5

| 항목 | 내용 |
|---|---|
| 파일 | 현장(일하는 곳) 설정 화면이 있는 파일(먼저 찾아: `site_pair_start`를 부르는 곳), 새 테스트 |
| 통과 조건 | 현장마다 "이 태블릿은 어느 지점 칠판?"(없음/금이점/목감점) 저장. 스위치: 4자리 번호 묻기(꺼짐), 쉬는 화면 분, 진행 보기 QR·사진·리뷰 QR·앱 받기 QR(전부 꺼짐). 대표만 |
| 하지 말 것 | 연결 코드 흐름 바꾸기 |

**T4 · 맡길 때 QR 한 개(진행 보기 + 앱)** — 읽을 장: 11-5, 11-6

| 항목 | 내용 |
|---|---|
| 통과 조건 | 줄 창에서 "손님에게 QR 보여 주기" → 그 차 링크(`track.link`)의 QR을 60초만 크게, 닫으면 사라짐. 공장차는 버튼 없음. QR은 **하나**(진행 화면 안의 띠가 앱을 권함). QR 그리기는 지금 출퇴근 QR 코드를 그대로 씀. 쉬는 화면에는 차 링크 QR이 절대 안 뜸(앱 받기 QR 카드만, 스위치) |
| 하지 말 것 | 새 QR 라이브러리. 링크를 태블릿에 저장 |

**T5 · 도착·완료 사진(4방향)** — 읽을 장: 11-5

| 항목 | 내용 |
|---|---|
| 통과 조건 | 먼저 조사해서 보고: 지금 작업 사진(`job_photo_add`, 사진 저장소)이 **작업 기록(`jobId`)에 묶여** 있어서 그대로는 손님 차 줄에 못 붙임 → 같은 사진 저장소와 검사(`cleanPhoto`)를 쓰고, 경로만 줄에 적는 방법(새 칸 `photos` jsonb: 경로·라벨·시각, 8장까지 — A3 방식으로 SQL 추가)을 계획으로 내고 뇌의 OK를 받은 뒤 구현. 사진은 손님 함수가 안 돌려줌. 숨기기는 되고 지우기는 없음 |
| 하지 말 것 | 손님 카톡·손님 화면에 사진 붙이기(9장 질문 17이 정해질 때까지). OK 없이 SQL 고치기 |

**T6 · 찾아갈 때 "리뷰 남기기" QR** — 읽을 장: 11-5, 11-4

| 항목 | 내용 |
|---|---|
| 통과 조건 | 지점마다 리뷰 주소(대표가 설정, `https://`만). "찾아갔어요" 뒤 축하 화면 자리에 QR 카드(스위치). 숫자는 안 셈 — 팀 보상 숫자는 대표가 손으로 올림(9장 질문 10·16이 바뀌면 그때 셈) |
| 하지 말 것 | 리뷰를 쓰면 무엇을 준다는 글(대가성 문구). 바깥 스크립트 |

### 8-9. C2 · 2판 맞물려 보기 (뇌가 직접)

| 차례 | 확인 |
|---|---|
| 1 | 두 레포 `npm test` 전체 통과, 사본 비교 테스트가 실제로 돎 |
| 2 | 대표로 가격표를 만들고 → 직원으로 `11시 카니발 레벨2` → 레벨2가 눌린 채 합계 → 저장 → 가격표를 고쳐도 그 줄 금액 그대로 |
| 3 | 넣기 창: 오전\|오후·시·분을 눌러 "→ 오전 11:00 에 와요"가 맞는지. 지난 시각 예약이 "아직 안 옴"으로 보이는지 |
| 4 | 입고 → 되돌리기 토스트 → 원래대로. 취소(이유 칩) → 줄에 이유 → ↺ 되살리기. 찾아감 → 되돌리기 |
| 5 | "다 됐어요" → 축하 화면 숫자가 칠판과 같은지. 목표를 채우면 대표 알림 한 번. 다시 작업 → 연속 기록이 0 |
| 6 | 우리 팀 탭에 남의 개인 숫자가 없는지(직원 계정으로 네트워크 응답 확인) |
| 7 | 손님 링크 응답에 `items`·`acts`·`cancel_reason`·금액·번호가 없는지 |
| 8 | (태블릿을 만들었으면) 증명 없이 `kiosk_board` 401, 태블릿 화면 DOM에 전화 버튼 없음 |
| 9 | `/app`: 폰 UA·PC UA로 열어 보고, 페이지 소스에 바깥 스크립트 없음 |

---

## 9. 위험과 대표에게 물을 것

### 위험

| # | 위험 | 줄이는 방법 |
|---|---|---|
| 1 | **잘못 눌러서 손님에게 카톡이 감**(되돌려도 못 물림) | 번호 있는 줄의 "다 됐어요"·"취소"는 확인 한 번. 종류마다 한 번만. 대표 스위치 |
| 2 | **개인정보(전화번호) 보관** | 끝 4자리만 보임, 볼 때마다 감사 기록, 30일 뒤 자동 삭제(예약 함수 + 만료 계산 이중), 응답·로그·감사·공유 글에 번호 없음(테스트). 공개 레포라 fixture는 `01000000000`만 |
| 3 | **SQL과 배포 순서** | SQL(손으로 drop 한 줄 → 파일 전체) → 직원 앱·손님앱 배포. 거꾸로 하면 직원 앱의 새 쓰기가 500 |
| 4 | **알림톡 버튼 주소에 토큰이 `?k=`로 들어감**(서버 기록에 남을 수 있음. 지금 설계는 `#` 뒤에 둬서 안 남김) | 손님앱이 열자마자 `#`로 바꿈(이미 있음). 솔라피가 버튼 변수를 주소 중간에 허용하는지는 등록할 때 확인 필요 |
| 5 | **풀이가 틀림**(특히 금액 ↔ 차 이름 숫자, 오전/오후) | 저장 전 미리보기가 꼭 뜨고 추측 칸은 노란 표시. 테스트 표 52개. 틀린 줄이 나오면 표에 한 줄 더하고 고침 |
| 6 | **안 온 예약(노쇼)이 열린 채 남음** | 칠판은 날짜별이라 안 쌓임. 옛 "지금 맡은 차" 목록에는 남으니 취소를 눌러야 함(자동 정리는 안 만듦) |
| 7 | **하루 한도(기본 300건)를 직원 알림과 같이 씀** | 손님 카톡이 늘면 `STAFF_KAKAO_DAILY_MAX`를 올림. 비용은 지금 "알림 비용" 카드에 같이 잡힘(건당 약 14원 추정) |
| 8 | 두 레포 사본이 어긋남 | 사본 비교 테스트(옆 폴더가 있을 때만 돎 — CI에서는 건너뜀이라 로컬에서 꼭 돌림) |
| 9 | 다른 세션이 같은 워크트리를 고침 | 손을 돌리기 전에 두 레포의 `git status`·브랜치를 확인 |
| 10 | 【2판】 **게임 장치가 감시·경쟁으로 느껴짐** | 팀 숫자가 먼저, 남의 개인 숫자는 안 보임, 속도 점수·순위표는 꺼진 채 시작, 벌점·"늦은 사람" 표시 없음 |
| 11 | 【2판】 **가격표를 고치면 옛 금액이 바뀜** | 줄마다 그때 항목 사본(`items`)을 둠. 화면이 보낸 금액은 안 믿고 서버가 가격표에서 다시 계산 |
| 12 | 【2판】 **벽 태블릿은 누구나 만질 수 있음** | 번호 전체 보기·숨기기·설정·다른 지점·지난 날은 태블릿에서 안 됨. 연결 열쇠를 바꾸면(지금 있는 `site_rotate_key`) 바로 끊김 |
| 13 | 【2판】 되돌려도 이미 간 손님 카톡은 못 물림 | 토스트가 그 사실을 말함("이미 보낸 카톡은 못 물려요"). 취소를 되돌리면 "다시 잡혔어요"가 자동으로 감 |

### 대표에게 물을 것 (진짜로 정해야 하는 것만)

| # | 질문 | 내가 깔아 둔 기본값 |
|---|---|---|
| 1 | 직원이 다른 지점 칠판도 봐도 되나, 자기 지점만 보나? (직원이 어느 지점 사람인지는 지금 앱에 없음) | **정함(11-30): 두 지점 다 봄**, 마지막에 본 지점을 기억 |
| 2 | 직원에게 금액이 보여도 되나? | **정함(11-30): 보임**. 감사 기록·알림 글에는 금액 없음 |
| 3 | 카톡 템플릿 승인 전(또는 카톡 실패 시)에 손님에게 **문자(LMS, 건당 약 50원)를 자동으로** 보낼까? | **정함(11-30): 보냄** |
| 4 | 손님 번호를 받을 때 "카톡으로 진행 상황을 알려 드려요, 30일 뒤 지워요"를 어떻게 알릴까(말로? 예약 카톡에 한 줄?). 개인정보 수집 고지가 어디까지 필요한지는 전문가 확인이 필요 | 화면·카톡에는 안 넣음(대표 결정 대기) |
| 5 | "작업 시작" 카톡을 손님에게도 보낼까, 예약·다 됨·늦어짐·취소만 보낼까? | **정함(11-30): 보냄**(대표 스위치로 끌 수 있음) |
| 6 | 하루 마감 요약 시각 | **정함(11-30): 밤 10시(22시)** |
| 7 | 칠판 알림을 받을 직원 | 대표 + 손님 진행을 켠 관리자. 직원은 대표가 고른 사람만 |
| 8 | 손님 화면에 레벨("레벨 2")을 보여 줄까? | **정함(11-30): 안 보임** |
| 9 | 오시는 길 주소(지점마다 지도 링크)를 줄 수 있나? | 없으면 버튼 숨김 |
| 10 | 【2판】 이번 달 팀 보상의 숫자를 무엇으로 셀까? 손님 리뷰 수는 앱이 알 방법이 없음(리뷰 사이트와 연결 없음) | 대표가 손으로 올리는 숫자(＋1 버튼). 태블릿의 "리뷰 남기기" QR을 켜면 QR을 연 횟수를 따로 보여 주되 "리뷰 수"라고 부르지 않음 |
| 11 | 【2판】 내가 받은 칭찬을 팀 전체에게도 보여도 되나?(지금은 본인만 봄) | 본인 것만 보임. 팀 소식에는 "목표 달성"·"배지" 같은 것만 |
| 12 | 【2판】 순위표를 꺼 둔 동안 대표는 사람별 숫자를 볼까? | 대표도 팀 숫자만 |
| 13 | 【2판】 팀 보상으로 돈을 걸 건가? 건다면 기준을 글로 미리 적고 노무 쪽 확인이 필요 | 앱은 글(예: "팀 회식")만 적음. 지급 기록은 지금 있는 보상 기록(`reward_save`)에 대표가 손으로 |
| 14 | 【2판】 직원이 금액을 직접 바꿀 수 있게 할까? | 켜짐(칠판에 지금도 손으로 적으니까) |
| 15 | 【2판】 태블릿에서 사람마다 4자리 번호를 물을까? | 안 물음(이름 칸 한 번 누르기) |
| 16 | 【2판】 "앱 받기"·리뷰 QR을 연 횟수를 셀까?(개인 정보 없이 서버에서 숫자만) | 안 셈. 세려면 말해 줘 |
| 17 | 【2판】 도착·완료 사진을 손님 "다 됐어요" 카톡·화면에 붙일까?(사진이 든 알림톡은 다른 종류의 템플릿 검수가 필요) | 안 붙임. 사진은 직원 쪽 기록으로만 |
| 18 | 【2판】 AS·서비스 줄에 돈 받는 추가 항목을 붙이면 그 금액은 오늘 매출에 넣을까? | 넣음(AS 자체는 0원) |
| 19 | 【2판】 직원이 "이 차는 ○○으로 기억하기"로 차 이름 표를 고쳐도 되나, 대표만 고치나? | 직원도 됨(맞힌 차급은 늘 "맞는지 봐 주세요"로 뜨고 기록이 남음) |

---

## 10. 뒤 단계 (윤곽만)

| 단계 | 한 줄 |
|---|---|
| 벽 태블릿 큰 화면 | → 11-5 "가게 태블릿 모드"로 옮김(물결 10) |
| 대기실 TV | 로그인 없는 새 읽기 주소(지점마다 긴 비밀 주소). 번호판 끝 4자리 + 상태만. 금액·전화·공장차·차종 없음, 30초마다 새로 고침. 새 DB 함수(`security definer`, 안전한 칸만)가 필요 |
| 월 달력 | → 11-10으로 옮김(물결 6b) |
| 여러 줄 붙여 넣기 | `parseBoardText`(줄마다 `parseBoardLine`) + 한꺼번에 저장 op |
| 장부 연결 | 닫힌 건의 금액을 금전출납부 수입 후보로(그 레포는 별도 결정) |

---

## 11. 시안 2판 추가분 (2026-11-30 대표 승인)

화면 기준: `/Users/jm/Desktop/Projects/katori-staff-track/_dev/mock-board.html`. 시안 속 숫자·글은 지어낸 값이고 "모양"만 기준이야.

| 시안 화면 | 무엇 | 만드는 일 |
|---|---|---|
| 1 오늘 칠판 | 팀 목표 막대, 오전/오후 묶음, 아직 안 옴, 아래 탭 | B6(묶음·탭), F4(막대) |
| 2 넣기 | 오전\|오후 큰 버튼, 시·분 칩, 가격표 버튼, 합계 | B6(시각), D2(가격표) |
| 3 줄 누르기 | 되돌리기 토스트, 큰 버튼, 여덟 칸, 기록 | B6 |
| 4 예약 취소 | 이유 칩, ↺ 되살리기 | B6 (+A1·B3) |
| 5 "다 됐어요" 축하 | 1.5초 축하 | F4 (+F1·F2) |
| 6 우리 팀 탭 | 이번 달 팀 목표, 이번 주, 배지, 칭찬 | F4 |
| 7 가격표 설정 | 대표만 | D3 |
| 8 팀 목표·보상 설정 | 대표만 | F5 |
| 9 대표가 받는 카톡 | 새 예약·취소·팀 목표 달성·오늘 마감 | B4, F3 |

누가 쓰나: 대표 + 세차장 매니저 + 실장. 따로 권한을 만들지 않고 지금 규칙(`features.tracks`가 켜지면 로그인한 직원 누구나, 대표 전용 설정은 대표만)을 그대로 써. 문서·코드·테스트에 사람 이름은 안 적어(직함만).

### 11-1. 가격표 — 항목 × 차급 표

금액은 **차 크기(차급)**에 따라 달라. 그래서 가격표는 "항목마다 금액 하나"가 아니라 "항목 × 차급" 표야. 어떤 항목은 차급과 상관없이 금액이 하나(고정)고, 항목마다 쓰는 차급 묶음이 다를 수 있어(예: 세차는 세단/SUV × 크기 8칸, 실내·유리막은 크기 5칸).
**진짜 금액은 이 공개 레포 어디에도 적지 않아.** 대표가 앱에서 넣고, 연습 데이터·테스트는 1만·2만 같은 지어낸 값만 써.

| 주제 | 정한 것 |
|---|---|
| 어디에 저장 | **직원 앱 설정(`staff_settings`)의 새 키 `priceList`.** 새 DB 표는 안 만듦 — 지점 둘 × 항목 열몇 개 × 차급 몇 칸이라 작고, 대표만 고치고, 설정 저장 틀(검사·감사)이 이미 있어서. `settings_get`으로는 안 나가고 전용 op로만 |
| 모양 | `{ shops: { mokgam: shopList, geumi: shopList }, same: false, staffCanEditPrice: true, factorySeparate: true }` |
| `shopList` | `{ classSets: [classSet], main: [item], addons: [item], models: [model] }` |
| `classSet`(차급 묶음) | `{ id, name, classes: [{ id, name }] }`. 묶음 3개까지, 묶음마다 차급 10개까지. 예: "세차용" = 세단 소형·중형·대형·스포츠카, SUV 소형·중형·대형·스포츠카/승합 / "실내용" = 소형·중형·대형·SUV·특대형 |
| `item` | `{ id, name(1~12자), sub(0~20자), kind?(wash·wrap·repair), level?(1~9), classSet?: 묶음 id, prices: { [차급 id]: 원 }, priceWon? }`. `classSet`이 없으면 고정 금액 `priceWon`, 있으면 차급마다 `prices`(비워 둔 칸은 "금액 없음"). 금액은 0~1억. 이름·설명에는 긴 숫자 막기 |
| `model`(차 이름 → 차급) | `{ name(1~20자), classes: { [묶음 id]: 차급 id } }`, 300개까지. 예: 큰 승합차 이름 → 세차용 "SUV 스포츠카/승합", 실내용 "특대형". **대표가 고칠 수 있는 표**이고 처음엔 비어 있음(대표가 넣거나, 연습 데이터에만 흔한 차 몇 개) |
| 개수 | 버튼 항목(`main`) 6개까지, 추가 옵션(`addons`) 8개까지. "직접 입력" 버튼은 목록과 따로 늘 끝에 붙음 |
| 두 지점 같게 | `same: true`로 저장하면 서버가 한 지점 목록을 다른 지점에 그대로 복사해 둠 |
| op | `price_list_get {}` → `{ priceList }` (대표만) · `price_list_save { priceList }` → `{ priceList }` (대표만, 감사 `price_list_save`에 바뀐 칸 이름만 — 금액 값 없음) |
| 직원이 받는 곳 | `track_board` 응답의 `priceList: { classSets, main, addons, models, staffCanEditPrice }` — **그 지점 것만** |
| 차급 맞히기 | 순수 함수 `guessClasses(car, models)` → `{ [묶음 id]: 차급 id }`. 차 글에서 빈칸을 떼고 대소문자를 무시한 뒤 표의 이름 중 **가장 긴 것**이 들어 있으면 그 줄. 없으면 빈 객체(직원이 고름). 풀이(`board-line.mjs`)와 넣기 창이 같은 함수를 씀 |
| 넣기 창 | ① 항목 버튼 하나 + 추가 여러 개 ② 고른 항목이 차급 묶음을 쓰면 그 묶음의 **차급 큰 칩**(맞힌 것이 눌려 있고 노란 "맞는지 봐 주세요", 못 맞혔으면 아무것도 안 눌림 → 골라야 넣기가 됨) ③ 합계가 바로 보임. 묶음이 둘 필요하면(세차 + 실내) 칩 줄이 둘 |
| 화면을 안 믿기 | 화면은 `itemIds`와 `classes: { [묶음 id]: 차급 id }`만 보낸다. 서버가 지금 가격표에서 이름·금액을 찾아 사본을 만들고 합계를 계산. 없는 id·필요한 차급이 빠짐·그 칸 금액이 비어 있음은 400 `field` |
| 줄에 남는 것 | `items` = 그때 고른 것의 사본 `[{ id, name, className, priceWon, addon }]`, `price_won` = 합계 또는 손으로 친 값. 나중에 가격표를 고쳐도 옛 줄은 그대로. 손님에게 절대 안 나감 |
| 금액 직접 바꾸기 | `staffCanEditPrice`(기본 켜짐). 꺼지면 직원은 "직접 입력"이 안 보이고, 손 금액을 보내면 409 `price_locked`. 대표·손님 진행 관리자는 언제나 됨 |
| 공장차는 합계에서 따로 | `factorySeparate`(기본 켜짐). 11-7의 합계 규칙 |
| AS·서비스 줄 | 항목을 안 골라도 됨(0원). 돈 받는 추가 항목을 같이 고르면 그 금액만 줄 금액이 됨(11-7) |

풀이와 가격표(A2에 접음): `parseBoardLine(text, { today, shop, priceList })`의 `priceList`는 그 지점의 `{ classSets, main, addons, models }`. 안 주면 예전과 똑같이 동작.

| 규칙 | 내용 |
|---|---|
| 레벨 맞추기 | 줄에 `레벨N`이 있고 `main`에 `level === N`인 항목이 있으면 `itemIds`에 넣음 |
| 이름 맞추기 | 일 글(여러 낱말 포함)이 항목·추가의 `name`과 같으면 넣음. `main`은 하나만(먼저 나온 것), 두 번째는 `leftover` + `extra_item` |
| 차급 | `guessClasses(car, models)` 결과를 `classes`에. 맞혔으면 `conf.class: "guess"`, 못 맞혔으면 `"none"` |
| 금액 | 줄에 숫자를 쳤으면 그 값(`priceFrom: "typed"`). 아니면 고른 항목이 전부 금액이 정해질 때만 합계(`priceFrom: "list"`). 차급을 못 맞혀 금액을 모르면 `priceMan: null`(넣기 창에서 차급을 고르면 채워짐) |

테스트(4-3 표에 이어서). **연습 가격표(전부 지어낸 값)**: 묶음 A "세차용"(세단 중형·세단 대형·SUV 승합), 묶음 B "실내용"(대형·특대형). 레벨1(level 1, A): 2만·3만·4만 / 레벨2(level 2, A): 6만·7만·8만 / 실내(B): 5만·6만 / 유리막(B): 대형 10만, 특대형은 비움 / 추가(고정): 엔진룸 1만 · 시트 클리닝 2만. 차 이름 표: 카니발 → A SUV 승합, B 특대형 / G80 → A 세단 대형, B 대형.

| # | 넣는 줄 | 기대하는 결과 |
|---|---|---|
| 53 | `11시 카니발 레벨2` | itemIds [레벨2], classes { A: SUV 승합 }(guess), priceMan 8, priceFrom list |
| 54 | `11시 카니발 레벨2 15` | itemIds [레벨2], priceMan 15, priceFrom typed (친 숫자가 이김) |
| 55 | `11시 카니발 레벨2 엔진룸` | itemIds [레벨2, 엔진룸], priceMan 9 |
| 56 | `2시 G80 유리막` | itemIds [유리막], classes { A: 세단 대형, B: 대형 }, priceMan 10 |
| 57 | `2시 G80 실내 시트 클리닝` | itemIds [실내, 시트 클리닝], priceMan 7 (두 낱말 이름) |
| 58 | `11시 카니발 유리막` | itemIds [유리막], priceMan null (그 차급 칸이 비어 있음) |
| 59 | `11시 카니발 레벨2`, priceList 없음 | itemIds [], priceMan null — 2판 전 동작 그대로 |
| 60 | `2:00 7시리즈 공 레벨1` | factory true, itemIds [레벨1], classes {}, conf.class none, priceMan null (표에 없는 차 → 직원이 차급을 고름) |
| 61 | `11시 흰색 카니발 하이리무진 레벨1` | classes { A: SUV 승합 } (차 글 안에 이름이 들어 있으면 맞힘), priceMan 4 |
| 62 | `11시 카니발 레벨2 레벨1` | itemIds [레벨2], leftover ["레벨1"], warnings ["extra_item"] |
| 63 | `11시 카니발 레벨4` | itemIds [], level 4, priceMan null (가격표에 없는 레벨) |
| 64 | `guessClasses("g 80", models)` · `guessClasses("쏘나타", models)` | G80 줄 · `{}` |

### 11-2. 오전/오후 · 늦은 줄 (B6에 접음)

| 주제 | 정한 것 |
|---|---|
| 묶기 | 칠판 줄을 "오전"(12시 전)·"오후"(12시부터) 머리 아래로. 빈 묶음은 머리도 안 그림. `groupByHalf(tracks)` |
| 시각 글 | 줄마다 작은 "오전"/"오후" + `11:00`(12시간). `timeLabel(ms)` → `{ half, clock }`. 단톡 공유 글은 칠판 꼴 그대로(오전/오후 없음) |
| 넣기 창 시각 | 큰 버튼 `오전 \| 오후` + 시 칩 `8 9 10 11 12 1 2 3 4 5 6 7`(가게 시간 순서) + 분 칩 `:00 :10 :20 :30 :40 :50`. 시를 누르면 오전/오후가 가게 규칙대로 따라 바뀌고(8~11 오전, 12~7 오후), 큰 버튼으로 뒤집을 수 있음 |
| 읽어 주기 | 칩 아래 한 줄 "→ 오전 11:00 에 와요". 풀이가 추측한 시각(`conf.time: guess`)이면 이 줄이 노란색 |
| 순수 함수 | `halfForHour(h)`, `pickTime({ half, hour, minute })` → `"HH:MM"`, `readback(date, time, today)` |
| 아직 안 옴 | 상태가 `booked`이고 지금이 예약 시각보다 `LATE_AFTER_MS`(10분) 이상 지난 줄: 빨간 왼쪽 테두리 + 딱지 "아직 안 옴" + 작은 글 "예약 시간 10분 지남". 공장차도 같음. 판단은 서버가 준 `late`(분)와 `track_board`의 `now`로(폰 시계를 안 믿음) |
| 벌점 없음 | "아직 안 옴"은 손님이 안 온 것이라 직원 숫자(약속 지킴)에 안 들어감 |

테스트(`tests/ui-board.test.mjs`): 11:59는 오전·12:00은 오후 / 시 칩 12는 오후 12시, 7은 오후 7시, 8은 오전 8시 / 오전으로 뒤집은 7은 07:00 / 읽어 주기 글 / 9분 지남은 보통 줄, 10분은 "아직 안 옴" / 입고한 줄은 지나도 아님 / 취소 줄은 아님.

### 11-3. 취소 · 되돌리기 (A1·B3·B6에 접음)

| 누른 것 | 토스트 글(몇 초, `UNDO_SHOW_MS` 6초) | "되돌리기"가 부르는 op |
|---|---|---|
| 큰 버튼(다음 단계) | "입고했어요" / "작업을 시작했어요" / "다 됐어요" (+ 카톡이 갔으면 "· 손님에게 카톡 보냈어요") | `track_move { dir: "prev" }` |
| 손님이 찾아갔어요 | "찾아갔어요" | `track_unpick` (10분 안) |
| 예약 취소 | "취소했어요" | `track_restore` |
| ↺ 되살리기 | "되살렸어요" | `track_cancel`(이유 없이) |
| 넣기(새 줄) | "넣었어요" + "단톡에 공유" | `track_hide`(만든 본인, 지금 규칙) |
| 한 칸 뒤로 | "한 칸 뒤로 갔어요" | `track_move { dir: "next" }` |

| 주제 | 정한 것 |
|---|---|
| 되돌려도 못 되돌리는 것 | 이미 간 손님 카톡. 그래서 카톡이 간 뒤에 되돌리면 토스트가 "되돌렸어요. 이미 보낸 카톡은 못 물려요 — 필요하면 손님에게 전화해 주세요"로 바뀜. 취소를 되돌리면(되살리기) 손님에게 "다시 잡혔어요"(`cust_restored`)가 자동으로 감 |
| 미리 막기 | 번호가 있는 줄의 "다 됐어요"·"예약 취소"는 지금처럼 확인 한 번(6-3) |
| 한 칸 뒤로 | 줄 창 여덟 칸 중 하나(시안 3번). 첫 단계·닫힌 줄·취소 줄에서는 흐리게 |
| 취소 확인 창 | "○○ 예약을 취소할까요? 지우지 않고 줄만 그어요." + (번호가 있으면) "손님에게 취소 카톡이 가요" + 이유 칩 `비 와서 · 손님 사정 · 안 오심 · 날짜 바꿈 · 직접 적기` + [그만두기] [취소하기] |
| 이유 | 칩 글 또는 직접 적은 글 40자까지, 긴 숫자 막기. 안 골라도 취소는 됨. `cancel_reason`에 저장, 되살리면 지움. 손님·알림 글에는 안 나감(직원 칠판 줄에만 "비 와서 취소 · 실장") |
| 취소 줄 | 줄 긋고 흐리게 + 오른쪽 "↺ 되살리기" 버튼(줄을 안 열고 바로) |
| 줄 창 기록 | 아래에 `acts` 최근 순: "매니저 · 오전 10:58 입고했어요", "실장 · 오전 9:12 예약 넣음 · 예약 카톡 보냄"(`custMsgs`와 합쳐 글로) |
| 순수 함수 | `undoFor(action, before, after)` → `{ op, body } \| null`, `undoToast(action, customer)`, `cancelReasons()`, `actLine(act)` |

테스트: 위 표의 짝마다 되돌린 뒤 `track`이 누르기 전과 같은 단계·상태(B3) / 카톡이 간 경우의 토스트 글 / 이유 41자·긴 숫자는 막힘(A1) / 닫힌 지 10분 지난 줄은 되돌리기 버튼이 없고 서버도 409.

### 11-4. 게임 장치 — 팀이 먼저

있는 것부터 봤어(직원 앱):

| 이미 있는 것 | 쓸까 | 이유 |
|---|---|---|
| 칭찬(`note_save` kind `praise` + 보이기, `my_praise`, 알림 `praise`, 대표 "빠른 기록") | **쓴다** | "손님 칭찬·대표 칭찬" 숫자와 칭찬 보내기 버튼을 새로 안 만듦 |
| 보상 기록(`reward_save`·`reward_list`) | 지급 기록으로만 | 사람 한 명에게 준 보상을 적는 표라 "팀이 함께 채우는 목표"를 담을 칸이 없음. 목표를 채운 뒤 대표가 지급을 적을 때 그대로 씀 |
| 성과 목표(`kpi_targets_save`) | 안 쓴다 | 사람별 월 목표(근무일·작업 수·입금·지각)이고 대표만 봄. 지점의 하루 목표와 뜻이 달라서 섞으면 기존 성과 화면 숫자가 흐려짐 |
| 출퇴근(근무 기록) | 태블릿의 "오늘 출근한 사람"에만 | 게임 숫자에는 안 씀(출퇴근으로 점수를 주지 않음) |
| 공지 | 안 쓴다 | — |

정의(전부 줄의 `acts`에서 계산 — 누가 언제 눌렀나):

| 낱말 | 정의 |
|---|---|
| 끝낸 차 | 줄이 `ready`에 들어간 것(되돌렸다 다시 들어가도 한 번). 취소 줄 제외, 공장차 포함 |
| 끝낸 사람 | 마지막으로 `ready`에 넣은 `acts`의 `by` |
| 약속 지킴 | ① 예상 시각(`eta`)이 있으면 `ready` 시각이 `eta` + 5분 안 ② 그리고 늦어짐을 알린 적(`acts`의 `delay`)이 없음. 예상 시각이 없으면 ②만 |
| 다시 작업 | 줄 창의 "다시 작업" 버튼(`track_redo`) — `ready` 줄이나 찾아간 줄(30일 안)에서. `ready`면 작업 단계로 돌아가고, 찾아간 줄이면 기록만(다시 온 차는 새 줄로 받음). 그 줄을 **끝낸 사람**의 기록에 잡힘. "한 칸 뒤로"(잘못 누름 고치기)와는 다른 버튼 |
| 걸린 시간 | `in`에 들어간 때 → `ready`. 축하 화면에서 "평소보다 ○분 빨라요"로 **알려 주기만**(본인 평균과 비교, 느리면 안 보임). 점수·배지·순위에 절대 안 들어감 |
| 연속 기록 | 그 사람이 끝낸 차가 약속 지킴으로 이어진 수. 못 지킨 차나 다시 작업이 생기면 0. 최고 기록을 같이 둠 |
| 칭찬 | 대표가 "보이기"로 남긴 칭찬 수(지금 기능) |
| 점수를 주는 것 | 약속 지킴 · 다시 작업 0 · 칭찬. 이 셋뿐 |

| 주제 | 정한 것 |
|---|---|
| 설정 `teamGame`(대표) | `{ daily: { mokgam: 7, geumi: 6 }, month: { label: "손님 리뷰", target: 30, reward: "팀 회식" }, on: { cheer: true, streak: true, praise: true, leaderboard: false, speed: false } }`. op `team_game_save`(대표만) |
| 이번 달 숫자 | `monthCount = { "YYYY-MM": n }`. **손님 리뷰 수는 앱이 알 길이 없어서** 대표가 `team_goal_bump { delta }`로 올림(＋1/−1). 숫자를 자동으로 세고 싶으면 목표를 "끝낸 차"·"칭찬"으로 바꾸는 선택지를 둠(`month.metric`: `manual`·`cars`·`praise`) |
| 숫자 보관 | 진짜 원본은 줄의 `acts`. 빨리 보여 주려고 설정 키 `gameStats = { [직원id]: { done, streak, best, redo, mins: { n, sum }, badges: { id: 딴 날 }, … } }`에 끝낼 때마다 더해 둠. 어긋나면 대표가 `game_rebuild`로 처음부터 다시 셈 |
| 오늘 팀 목표 막대 | `track_board` 응답 `team: { goal, done, onTime: [지킨 수, 끝낸 수] }`. 글 "2대 남았어요 · 시간 약속 5/5". 목표가 0이면 막대 없음 |
| 축하 화면 | `track_move`가 `ready`에 넣을 때 응답 `cheer: { car, nthToday, onTime, minutes, fasterBy, streak, best, toBest, team: { done, goal }, next: { car, scheduledAt } \| null, newBadges, customerSent }`. 화면은 1.5초(시안 5번), "다음 차"·"칠판으로" |
| 우리 팀 탭 `team_view` | `{ month: { label, target, count, reward, daysLeft }, week: { from, to, done, onTimePct, redo, praise, goalPct }, me: { streak, best, badges: [{ id, name, icon, rule, gotAt }] }, feed, on }` — **남의 개인 숫자는 없음** |
| 칭찬 도착 | 내가 받은 칭찬(지금 `my_praise`) + 팀 소식("오늘 목표를 채웠어요", "○○ 배지를 땄어요"는 본인 것만). 남이 받은 칭찬은 안 보임(9장 질문 11) |
| 순위표·속도 점수 | 꺼진 채 시작하고, 대표가 켜기 전에는 응답에도 안 실림. 켜면: 순위표 = 우리 팀 탭에 사람별 "끝낸 차·시간 약속 %" 표, 속도 점수 = 그 표에 평균 걸린 시간 칸이 더해짐(배지는 여전히 속도로 안 줌). 설정 화면에 시안 8번의 설명 글을 그대로 둠 |
| 대표 카톡 | 그날 지점 목표를 처음 채운 순간 `team_goal`(6-5). 버튼 "칭찬 보내기" → 대표의 빠른 기록(칭찬) 화면. 지점·날짜마다 한 번(`teamGoalSent`) |
| 하지 않는 것 | 벌점, 늦은 사람 공개, 사람끼리 비교 글("○○보다"), 소리, 현금 계산 |

배지 20개(전부 `BADGES` 표 한 곳, 속도 배지 없음):

| id | 이름 | 따는 법 |
|---|---|---|
| `car_1` · `car_10` · `car_50` · `car_100` · `car_300` · `car_500` · `car_1000` | 첫 차 · 10대 · 50대 · 100대 · 300대 · 500대 · 1000대 | 끝낸 차 누적 |
| `streak_5` · `streak_12` · `streak_30` · `streak_50` | 5연속 · 12연속 · 30연속 · 50연속 | 약속 지킴 연속(최고 기록 기준) |
| `clean_week` | 깔끔한 한 주 | 그 주에 10대 이상 끝내고 다시 작업 0 |
| `clean_month` | 깔끔한 한 달 | 그 달에 40대 이상 끝내고 다시 작업 0 |
| `praise_1` · `praise_5` · `praise_10` | 첫 칭찬 · 칭찬 5 · 칭찬 10 | 받은 칭찬 누적 |
| `rain_day` | 비 오는 날 | 그 지점에 "비 와서" 취소가 있던 날 3대 이상 끝냄 |
| `glass_10` | 유리막 장인 | 항목·일에 "유리막"이 든 차 10대 |
| `wrap_1` | 첫 랩핑·PPF | 종류가 랩핑·PPF인 차 1대 |
| `goal_5` | 목표 다섯 번 | 팀 목표를 채운 날(그날 1대 이상 끝냄) 5번 |

### 11-5. 가게 태블릿 모드 (뒤 물결 T — 앞 물결을 막지 않음)

있는 것을 그대로 쓴다: 직원 앱에는 이미 **연결된 기계**(`public/kiosk.html`, `public/js/kiosk.js`, op `kiosk_pair { code }`·`kiosk_check`, 현장마다 열쇠와 열쇠 판 번호)가 출퇴근 QR용으로 있어. 새 로그인을 만들지 않고 이 연결을 쓴다.

| 주제 | 정한 것 |
|---|---|
| 연결 | 대표(관리자)가 지금처럼 현장 연결 코드를 만들고 태블릿에 한 번 넣음. 그 현장이 어느 지점 칠판인지는 설정 `boardSites = { [현장id]: "mokgam" }`(대표가 고름) |
| 켜면 | 로그인 없이 바로 그 지점 "칠판"(가로). 위쪽에 `출퇴근 \| 칠판` 전환 — 같은 태블릿 하나로 둘 다. 현장이 QR 출퇴근을 안 쓰면 출퇴근 칸은 숨김 |
| 요청 증명 | 태블릿 요청마다 `{ siteId, keyVersion, proof }`. `proof`는 지금 출퇴근 QR이 만드는 30초 코드(`shared/kiosk-code.js`)이고 서버가 현장 열쇠로 같은 검증을 함. 열쇠는 요청에 안 실림 |
| 누가 눌렀나 | 상태를 바꾸기 전에 이름 칸 줄: 오늘 그 현장에 출근한 사람(근무 기록에서), 머리글자나 프로필 사진. 한 번 눌러 고르고 큰 버튼. 서버는 그 사람이 오늘 그 현장에 출근한 재직자인지 확인하고 `acts`·감사 기록에 그 직원 + `via: "kiosk"`. 대표가 켜면 사람마다 4자리 번호(기본 꺼짐) |
| 흐름 | 큰 버튼·되돌리기·취소 이유·되살리기·넣기 창은 폰과 같은 규칙 함수(`board-rules.js`), 누르는 곳만 크게(56px 이상) |
| 쉬는 화면 | N분(기본 3) 안 만지면: 팀 목표 막대 + 오늘 칭찬 + 다음 차 3대(차종·시각만), 큰 글씨. 대표가 켜면 "앱 받기" QR 카드가 번갈아 뜸 |
| 손님용 덤(스위치마다, 뒤 일) | T4 맡길 때 "내 차 진행 보기" QR(번호를 안 불러도 됨) · T5 도착/완료 사진 4방향 · T6 찾아갈 때 "리뷰 남기기" QR |

태블릿이 **절대 못 하는 것**(서버가 막고 테스트로 지킴):

| 못 하는 것 | 이유 |
|---|---|
| 손님 번호 전체 보기, 전화·문자 버튼 | 누구나 지나가며 보는 화면. 끝 4자리만. 번호 넣기(쓰기)는 됨 |
| 다른 지점 칠판·금액 | 연결된 현장의 지점만 |
| 지난 날 보기 | 오늘과 앞으로 7일만 |
| 줄 숨기기, 가격표·팀 설정·직원 정보·급여 등 다른 op | 태블릿 증명은 `kiosk_board*`·`kiosk_act` 세 op에만 통함 |
| 손님 링크를 쉬는 화면에 띄우기 | 차 링크 QR은 직원이 누른 뒤 60초만 |
| 사람 로그인 쿠키 | 태블릿에는 연결 정보 네 가지(현장 id·이름·열쇠·판 번호)만 저장(지금과 같음) |

- 태블릿을 잃어버리거나 사람이 바뀌면: 지금 있는 "열쇠 바꾸기"(`site_rotate_key`)로 바로 끊김.
- 사진(T5): 지금 작업 사진 op(`job_photo_add`·`job_photo_hide`)는 작업 기록(`jobId`)에 묶여 있어 그대로는 손님 차 줄에 못 붙여. 사진 저장소와 사진 검사 코드는 같이 쓰고, 줄에는 경로만 적는 쪽(새 칸 `photos`)을 T5가 계획으로 먼저 내. 손님 쪽에 사진을 보여 주는 건 9장 질문 17이 정해진 뒤.
- 리뷰 QR(T6): 리뷰를 실제로 썼는지는 알 수 없어. 그래서 팀 보상 숫자는 대표가 손으로 올리는 것이 기본(9장 질문 10).

### 11-6. 앱 받기 (뒤 물결 G — 손님앱)

가게 앱(스토어)은 아직 없어(Capacitor·심사는 뒤 단계). 그래서 지금은 "홈 화면에 추가"를 안내하고, 나중에 스토어 주소가 생기면 설정만 넣으면 그쪽으로 가게 만든다.

| 주제 | 정한 것 |
|---|---|
| 주소 | 손님앱 `/app` |
| 동작 | 환경 변수 `APP_STORE_URL_IOS`·`APP_STORE_URL_ANDROID`(`https://`만)가 있고 폰 종류가 맞으면 그 주소로 302. 아니면 안내 화면(`/get/`)으로 |
| 순수 함수 | `storeTarget(userAgent, { ios, android })` → 주소 또는 null. `storeConfigFromEnv(env)` → https가 아니면 버림 |
| 안내 화면 | 하는 일 세 줄(내 차 진행 상황 · 예약 확인 · 다 되면 알림), 아이폰/안드로이드 "홈 화면에 추가" 순서(이미 `manifest.webmanifest`가 있음), 이 폰에 저장된 차가 있으면 "내 차 보기" |
| QR은 하나 | 맡길 때 보여 주는 QR은 그 차 진행 화면(`/t/#토큰`) 하나. 그 화면 아래에 작은 띠 "앱으로 받기"(→ `/app`). 손님에게 QR 두 개를 보여 주지 않음 |
| 태블릿 쉬는 화면 | "앱 받기" QR 카드(→ `<손님앱>/app`)를 번갈아 띄움 — 대표 스위치, 기본 꺼짐 |
| 세지 않음 | 분석 도구·바깥 스크립트·추적 없음. 연 횟수도 안 셈. 세고 싶으면 서버에서 개인 정보 없이 숫자만(9장 질문 16) |
| 글 | 홍보 글은 이 화면과 띠에만. **알림톡에는 안 넣음**(정보성만). 금지어 없음 |

테스트(G1·G2): UA별 이동(아이폰·아이패드·안드로이드·PC·빈 값) / `http://`·`javascript:` 주소는 없는 것으로 / 주소가 없으면 늘 안내 화면 / 띠 글과 숨는 조건(홈 화면 앱으로 열었을 때, 닫았을 때, 취소·오류 화면) / 새 화면에 바깥 스크립트·인라인 스크립트가 없음(지금 있는 정적 검사에 파일 추가) / 금지어 없음.

### 11-7. 줄 표시(칠판의 동그라미 글자) — 칠판 핵심에 접음 (A1·A2·A3·B3·B6)

칠판에는 줄 옆에 작은 표시를 적어. 한 줄에 여러 개가 붙을 수 있어.

| 표시 `tag` | 칠판 글자 | 뜻 | 풀이가 읽는 홀로 선 토큰 |
|---|---|---|---|
| `factory` | 공 | 공장차 | `공` `공장` `공장차` (이미 있음, 칸은 `factory` 그대로) |
| `staff` | 직원 | 직원차(직원 본인 차) | `직원` `직원차` |
| `as` | AS | 무료 다시 작업(0원). 돈 받는 추가 항목을 붙일 수 있음 | `AS` `as` `에이에스` |
| `free` | 써 | 서비스(무료) | `써` `서비스` |
| `cash` | 현금 | 현금으로 받음(결제 방법) | `현금` |

| 주제 | 정한 것 |
|---|---|
| 저장 | 새 칸 `tags jsonb not null default '[]'`(array) — `staff`·`as`·`free`·`cash`만 담음. 공장차는 이미 정한 `factory` 불리언 그대로(손님용 함수 조건에 쓰여서). 직원에게 나가는 `track.tags`는 둘을 합친 목록(`["factory","cash"]`) |
| 규칙(`track.mjs`) | `checkTags(tags)`(목록 밖 값·중복은 오류), `noCustomer(row)` = 공장차이거나 직원차 → 번호 못 넣음·손님 카톡 없음·`link` null. `setBoardFields`가 `tags`를 받음(직원차로 바꾸는데 번호가 있으면 `has_phone`) |
| 손님용 함수 | where에 `and not (t.tags ? 'staff')` 추가 — 직원차도 링크가 새도 404. `tags`는 돌려주지 않는 칸 |
| 합계(`track_board.totals`) | **매출** `priceWon` = 취소·공장차·직원차를 뺀 줄의 금액 합. AS·서비스 줄은 본래 0원이라 안 더해지고, 그 줄에 돈 받는 추가 항목을 붙였으면 그 금액만 더해짐. `cars`(매출 대수)는 취소·공장차·직원차·AS·서비스를 뺀 수. 따로 세는 것: `factoryCars`, `staffCars`, `asCars`, `freeCars`. `noPrice`(금액 안 적은 차)는 AS·서비스·공장차·직원차를 빼고 셈 |
| 현금 | `cashWon` = 현금 표시가 붙은 매출 줄의 금액 합. **대표에게만** 응답에 실림(현금 맞춰 보기용). 직원 응답에는 칸 자체가 없음 |
| 하루 마감 요약 | 지점 줄에 "AS ○ · 서비스 ○"를 더함. 현금 합계는 요약 카톡에만(대표 본인) |
| 화면 | 줄 오른쪽 금액 자리에 표시 딱지("공장차"·"직원차"·"AS"·"서비스"), 현금은 금액 옆 작은 "현금". 넣기 창과 줄 창에 표시 칩 다섯 개(여러 개 고름). 공장차·직원차를 켜면 전화 칸·카톡 체크가 사라짐. 머리 합계 줄: "예상 52만 · 8대 · 공장차 2 · AS 1" (0인 것은 안 보임) |
| 게임 숫자 | AS 줄은 이번 주 "다시 작업" 수에 **팀 숫자로만** 더함(누구 탓인지 모르니 사람 기록·연속 기록에는 안 넣음) |

풀이 테스트(4-3·11-1 표에 이어서):

| # | 넣는 줄 | 기대하는 결과 |
|---|---|---|
| 65 | `2:00 쏘렌토 AS` | ok, 14:00, car 쏘렌토, tags ["as"], priceMan null |
| 66 | `3시 K5 레벨1 현금` | ok, 15:00, car K5, level 1, tags ["cash"] |
| 67 | `10시 모닝 써` | ok, 10:00, car 모닝, tags ["free"] |
| 68 | `4시 스타렉스 직원` | ok, 16:00, tags ["staff"] |
| 69 | `4시 스타렉스 직원 010-0000-0000` | tags ["staff"], `toCreateInput`의 phone null + warnings `no_customer_phone` (직원차는 번호 없음. 39번의 공장차와 같은 규칙) |
| 70 | `2:00 쏘렌토 as 엔진룸 2` | tags ["as"], job 엔진룸, priceMan 2 (AS 줄에 돈 받는 추가) |
| 71 | `5시 레이 에이에스 현금` | tags ["as", "cash"] |
| 72 | `1시 그랜저 서비스` | tags ["free"], job "" (표시 낱말은 일 글에 안 남음) |
| 73 | `11시 AS` | ok false, warnings ["no_car"] (표시만 있고 차가 없음) |
| 74 | `3시 직원차 아반떼 세차 공` | factory true, tags ["staff"], car 아반떼, job 세차 |
| 75 | `toBoardLine({ 14:00, 쏘렌토, tags: ["as","cash"] })` | `2:00 쏘렌토 AS 현금` |

### 11-8. 칠판 메모(칠판 아래 "메모" 칸) — 작은 일 B8

칠판 아래쪽에는 자유롭게 적는 칸이 있어(차 목록, 챙길 일 등). 그 자리를 화면에도 둔다.

| 주제 | 정한 것 |
|---|---|
| 어디에 | 칠판 화면 맨 아래 "칠판 메모"(지점마다 따로, 날짜와 상관없이 늘 보임). 고정한 메모가 맨 위 |
| 누가 | 직원만(칠판을 쓰는 사람 누구나 더하기·고치기·숨기기). **손님 화면·태블릿 쉬는 화면·대기실 TV에는 절대 안 나옴.** 태블릿 칠판에도 안 보여 줌(지나가는 사람이 볼 수 있어서) |
| 모양 | `memo { id, text(1~200자), pinned, by(이름 표시), at, editedAt }`. 숨긴 것은 목록에 없음(지우지 않고 `hiddenAt`) |
| 저장 | 직원 앱 설정 키 `boardMemos = { [지점]: [ { id, text, by, at, editedAt, pinned, hiddenAt } ] }`, 지점마다 보이는 메모 50개까지(넘으면 "메모가 너무 많아요. 지난 메모를 숨겨 주세요"). 새 DB 표 없음 |
| op | `board_memo_save { shop, id?, text, pinned? }` → `{ memos }` · `board_memo_hide { shop, id }` → `{ memos }` · 읽기는 `track_board` 응답의 `memos` |
| 번호 막기 | `text`에 긴 숫자(7개 이상 이어짐)가 있으면 400 `field: "text"`. 화면 글: **"손님 번호는 차 줄에 넣어 주세요"** |
| 감사 | `board_memo_save`(글자 수만), `board_memo_hide`. 글 내용은 안 남김 |

### 11-9. 칠판 전체 사진에서 나온 것 — 어디로 가나

가게 칠판은 한 달 달력(일요일마다 "정기휴무일")과 아래쪽 메모 칸으로 돼 있어. 메모 칸에 적혀 있던 것들을 기능으로 옮기면 이래(진짜 값은 레포에 없음).

| 칠판에 있던 것 | 어디로 | 만드는 일 |
|---|---|---|
| 한 달 달력 + 정기휴무일 | 달력 화면·휴무일 (11-10) | M1·M2 |
| 공장차 대기 목록(차 이름만 스무 개쯤) | 공장차 대기 (11-11) | M3 |
| "히터 확인" 같은 챙길 일 | 칠판 메모를 고정 (11-8) | B8 |
| "○○ → 대형" 같은 차 크기 적어 둔 것 | 가격표의 차 이름 → 차급 표. 줄에서 한 번에 "이 차는 중형으로 기억하기" (11-1) | D1·D2 |
| 견적 적어 둔 것("판금 얼마, 풀 얼마 + 유리막 얼마") | 줄의 직원 메모(`memo`, 500자, 손님에게 안 나감)를 줄 창에서 "메모·견적"으로 부름 + 가격표의 "직접 입력". 새 기능 없음. 주의: 메모에는 긴 숫자 막기가 그대로라 숫자를 빈칸으로만 이어 쓰면 막힘 → 화면 글 "숫자 사이에 쉼표나 '만'을 넣어 주세요" | B6 |
| 손님 전화번호 | 그 줄의 전화 칸 (이미 정함) | B3·B6 |
| 거래처·업체 연락처 | 직원 앱에 이미 있는 **거래처**(업무 탭 "거래처 입금 요청"의 자주 보내는 거래처: 이름·번호, 대표와 대표가 정한 관리자만 씀)에 넣음. 칠판 메모에는 번호를 못 적음 → 막을 때 글: "손님 번호는 차 줄에, 거래처 번호는 업무 탭의 거래처에 넣어 주세요" | B8 |
| 화장실 안내 + 문 번호 | 가게 이용 안내 (11-12) | B9·A4 |
| 입금 계좌 안내판 | 입금 계좌 (11-12) | B9·A4 |

### 11-10. 달력 화면 · 휴무일 (물결 M — 칠판 핵심 바로 뒤)

| 주제 | 정한 것 |
|---|---|
| 달력 | `#/board/month` — 한 달 격자. 날마다 대수와 예상 금액(만), 취소 수는 작게. 날을 누르면 그날 칠판. 지점 고르기는 칠판과 같음 |
| op | `track_month { shop, month: "YYYY-MM" }` → `{ month, days: [{ date, cars, priceWon, canceled, off, offWhy }], shopDays }`. 한 달 치를 `listBoardTracks` 한 번으로 읽고 날짜별로 셈(합계 규칙은 11-7과 같은 함수) |
| 휴무일 | 설정 키 `shopDays = { [지점]: { weekly: [0], off: [{ date, why }] } }` — `weekly`는 쉬는 요일(0 = 일요일), `off`는 하루짜리 휴무(이유 20자). op `shop_days_save`(대표만) |
| 달력 표시 | 쉬는 날 칸은 흐리게 + "정기휴무" 또는 이유 |
| 실수 막기 | 쉬는 날로 예약을 넣으면 서버가 409 `closed_day`. 화면이 "이날은 쉬는 날이에요. 그래도 넣을까요?"를 묻고, "넣기"를 누르면 `force: true`로 다시 보냄(넣을 수는 있음). 넣기 창의 읽어 주기 줄에도 "쉬는 날" 표시 |
| 태블릿 | 달력은 안 보여 줌(오늘과 앞으로 7일 규칙 그대로) |

### 11-11. 공장차 대기 (물결 M)

| 주제 | 정한 것 |
|---|---|
| 무엇 | 지점마다 "씻을 차례를 기다리는 공장차" 체크 목록. 차 이름만 |
| 저장 | 직원 앱 설정 키 `factoryQueue = { [지점]: [{ id, car, by, at, doneAt, hiddenAt, trackId }] }`, 보이는 것 100개까지. 새 DB 표 없음 |
| 더하기 | 여러 줄 붙여 넣기 됨(한 줄에 한 대, 한 번에 40줄까지, 차 이름 40자, 긴 숫자 막기). op `factory_queue_add { shop, cars: [..] }` |
| 체크·숨기기 | `factory_queue_set { shop, id, done?, hidden? }`. 지우지 않고 숨김 |
| 칠판에 올리기 | `factory_queue_to_board { shop, id, scheduledAt? }` → 공장차 표시가 붙은 칠판 줄을 만들고(시각을 안 주면 지금 들어온 차로) 대기 줄에 `trackId`를 적어 체크됨. 같은 줄을 두 번 올리면 409 |
| 화면 | 칠판 화면의 접히는 칸 "공장차 대기 (○대)" — 메모 칸 위. 읽기는 `track_board` 응답의 `factoryQueue` |
| 손님 | 공장차라 링크·카톡 없음(이미 있는 규칙) |

### 11-12. 가게 이용 안내 · 입금 계좌 (B9 + A1·A3·A4에 접음)

손님 화면은 손님앱이 그리는데, 손님앱은 직원 앱 설정을 못 읽어(약한 열쇠로 함수 하나만 부름). 그래서 **줄에 사본을 적어 두는** 방식으로 해: 링크(토큰)가 있는 사람만 보게 되고, 새 읽기 길이 필요 없어.

| 주제 | 정한 것 |
|---|---|
| 설정(대표) | 직원 앱 설정 키 `shopInfo = { [지점]: { guide(300자), doorCode(8자), doorForCustomer: false, pay: { bank(20자), holder(20자), number(숫자·- 20자) }, payForCustomer: false } }`. op `shop_info_get`·`shop_info_save`(대표만). 값은 설정에만 있고 레포·로그·감사·카톡 템플릿에는 절대 없음(감사에는 바뀐 칸 이름만) |
| 줄의 새 칸 | `cust_guide text`(300자) · `cust_door text`(8자) · `cust_pay jsonb`(`{ bank, holder, number }` 또는 null) — 손님용 함수가 **돌려주는** 칸(그래서 함수는 16 + 3 = 19칸). 값이 없으면 손님 화면에 아무것도 안 보임 |
| 언제 적나 | 입고 단계에 들어갈 때 `cust_guide`(안내 글이 있으면)와 `cust_door`(대표가 "손님에게도 보이기"를 켰을 때만)를 그때 설정에서 복사. `ready`에 들어갈 때 `cust_pay`(대표가 켰을 때만). 찾아감·취소 때 셋 다 비움. 공장차·직원차 줄에는 안 적음 |
| 손님 화면 | 입고 뒤: "가게 이용 안내" 카드(안내 글, 문 번호는 있을 때만). 다 됐어요: "입금 계좌" 카드 + "계좌번호 복사" 버튼. 예약·취소·찾아간 뒤 화면에는 없음 |
| 직원·태블릿 | 문 번호는 직원 줄 창과 태블릿에는 늘 보임(손님에게 말로 알려 주게) |
| 검사 | 안내 글은 긴 숫자 막기 적용(전화번호 못 적음). 문 번호는 8자까지·긴 숫자 막기 안 탐(짧은 번호 칸). 계좌번호는 숫자와 `-`만 |
| 기본값 | 문 번호 손님 공개·입금 계좌 손님 공개 둘 다 **꺼짐** |

### 11-13. 넣기를 더 쉽게 — 보드마카로 쓰고 바로 넣기 (2026-11-30 대표 요청, B6·T 물결에 접음)

원칙: 직원은 칠판에 보드마카로 먼저 쓴다. 앱에 넣는 건 **그 뒤 5초 안**에 끝나야 한다. 글자를 치는 건 마지막 수단이다.

| 방법 | 어떻게 | 어느 일에 |
|---|---|---|
| 톡톡 넣기(안 치고 넣기) | 넣기 창에서 ① 오전/오후·시 ② 차 이름 칩(자주 온 차·최근 차·공장차 대기 목록에서, 지점마다 많이 쓴 순) ③ 가격표 버튼. 세 번 누르면 "넣기"가 켜진다. 차 이름이 칩에 없을 때만 자판 | B6 (칩 목록은 `track_board` 응답의 `carChips`: 최근 60일 그 지점 차 이름 빈도순 20개, B3) |
| 손글씨로 쓰기 | 한 줄 칸은 보통 글 칸(`<input type="text">`)으로 둔다. 그러면 태블릿 펜·손가락 손글씨 자판(갤럭시 "손글씨로 입력", 아이패드 "손글씨 입력")으로 칠판에 쓰듯 쓰면 글자로 바뀐다. 우리가 글씨 인식을 만들지 않는다. 칸 높이를 태블릿에서 64px 이상으로, `autocapitalize="off"`, `autocomplete="off"`, `spellcheck="false"` | B6, T2 |
| 말로 넣기 | 자판의 마이크(받아쓰기)를 쓴다. "열한 시 카니발 레벨 이"처럼 한글 숫자가 와도 풀이가 읽게 한다: `한 시`~`열두 시`, `레벨 일/이/삼`, `십삼만` (A2 뒤 작은 일 A2b: 풀이 앞단에 한글 숫자 → 숫자 바꾸기 + 테스트 10줄) | A2b (물결 2와 같이) |
| 같은 차 다시 | 줄 상세의 "같은 걸로 다시 예약" — 차·종류·항목·번호를 그대로 두고 날짜·시각만 고른다 | B6 |
| 여러 줄 한꺼번에 | 아침에 칠판 한 칸을 통째로 옮길 때: 여러 줄 붙여 넣기(10장에 있던 것을 M 물결 뒤로 당김) | M 뒤 |

태블릿 화면(T2)에서 지킬 것: 가로 화면은 왼쪽 칠판 줄 · 오른쪽 넣기 창을 **나란히** 둔다(창이 칠판을 가리지 않게). 누르는 것은 전부 56px 이상, 줄 높이 64px 이상, 장갑·젖은 손을 생각해 버튼 사이 8px 이상. 폰 화면(B6)은 지금처럼 아래에서 올라오는 창.

안 하는 것(지금): 칠판 사진을 AI로 읽기 — 사진에 손님 번호·문 번호가 같이 찍혀 밖으로 나가므로 대표 결정 전에는 만들지 않는다.

### 11-14. 태블릿 전용 계정 · "누가 적나요?" 고르기 (2026-11-30 대표 요청, 11-5를 더 또렷하게 — T1·T2에 접음)

| 주제 | 정한 것 |
|---|---|
| 태블릿 전용 계정 | 사람 계정이 아니라 **기기 계정**이다. 대표가 설정 → "가게 태블릿"에서 이름을 붙여 만든다(예: "목감점 칠판 태블릿"). 연결 코드를 태블릿에 한 번 넣으면 끝(있는 `kiosk_pair` 그대로). 대표 화면에 연결된 태블릿 목록·마지막 접속 시각·"연결 끊기"가 있다. 끊으면 그 태블릿은 바로 못 쓴다 |
| 태블릿이 갈 수 있는 곳 | **업무 칸만**: 오늘 칠판, 칠판 메모, 공장차 대기, (같이 쓰면) 출퇴근. 급여·정산·직원 정보·설정·다른 지점·지난 달은 서버가 막는다(화면만 숨기는 게 아님). 손님 전체 번호 보기 없음 |
| "누가 적나요?" 화면 | 넷플릭스 프로필 고르기처럼: 큰 동그라미(사진 또는 이름 첫 글자 + 이름) 격자. **오늘 출근한 사람이 앞**, 나머지는 "다른 사람"에 접어 둠. 한 번 누르면 그 사람으로 적힌다 |
| 고른 뒤 | 화면 위 구석에 지금 사람 동그라미가 계속 보인다. 누르면 바로 바꾸기. **3분 동안 안 만지면 풀려서** 다시 "누가 적나요?"(남이 내 이름으로 적는 걸 막음). 버튼을 누르는 순간 사람이 안 골라져 있으면 그 자리에서 작은 고르기 창이 뜬다 |
| 기록 | `acts`·감사 기록에 그 사람 id + `via: "tablet"` + 태블릿 id. 게임 장치 숫자(연속 기록·배지)도 그 사람 것으로 센다 |
| 비밀번호 | 기본은 안 물음(쉬움이 먼저). 대표가 켜면 사람마다 4자리(9장 질문) |
| 직원 앱(폰) | 폰은 지금처럼 자기 계정으로 로그인해 있으니 고르기가 없다. 같은 화면·같은 기록 |

통과 조건에 더할 것(T1·T2): 태블릿 열쇠로 막힌 op를 부르면 403 / 연결을 끊으면 다음 요청부터 401 / 사람을 안 고르고 상태를 바꾸는 요청은 400 `field: "actor"` / 고른 사람이 그 지점 재직자가 아니면 403 / 3분 뒤 풀림(순수 함수 `actorExpired(pickedAt, now)`) / 고르기 화면 순서(출근한 사람 먼저) 순수 함수.

- **프로필 사진 연동(11-14에 더함)**: "누가 적나요?" 동그라미는 직원 앱에 이미 있는 프로필 사진(`photo_set`·`photo_clear`로 올린 것)을 그대로 쓴다. 사진이 없으면 이름 첫 글자. 태블릿에는 그 지점 재직자의 이름·사진 주소만 내려준다(전화번호·급여 등은 없음). 카메라로 얼굴을 알아보는 자동 인식은 만들지 않는다 — 얼굴 정보는 민감한 생체 정보라 동의·보관 문제가 크다(대표가 원하면 따로 결정).

### 11-15. 뇌가 정한 것 (2026-11-30, 손들이 찾은 어긋남 — 이 절이 앞 장보다 우선)

| # | 어긋난 곳 | 정함 |
|---|---|---|
| 1 | 새 오류 코드 수 | 8개 전부(`canceled`·`not_canceled`·`factory`·`has_phone`·`too_late`·`not_closed`·`price_locked`·`closed_day`). B6이 1장 표와 `messages.js`에 8개 다 넣는다 |
| 2 | `has_phone` | 409 (`track_set`에서 공장차·직원차로 바꾸려는데 번호가 있을 때) |
| 3 | 공장차·직원차 + 번호 | 만들 때(`track_create`)는 400 `field: "phone"`, 나중에 넣을 때(`track_phone_set`)는 409 `factory`/`staff`. 의도한 것 |
| 4 | "아직 안 옴" 경계 | 예약 시각에서 **10분 이상**(11-2). 9분은 보통 |
| 5 | `items` 모양 | `[{ id, name, className, priceWon, addon }]` |
| 6 | 태블릿 `via` 값 | `"tablet"`. A1의 `addAct`가 지금 `kiosk`만 받으면 T1에서 `tablet`도 받게 고친다(원본 → 사본) |
| 7 | 하루 마감 카톡 | 짧게 유지: 지점마다 "○대 · 끝 ○ · 취소 ○ · 공장차 ○ · ○만". AS·서비스·현금 합계는 카톡에 안 넣고 앱 화면에서만 |
| 8 | `totals` 칸 | 합집합: `cars, done, canceled, factoryCars, staffCars, asCars, freeCars, priceWon, factoryPriceWon, cashWon, noPrice` |
| 9 | `track_board` 응답 | `date, today, now, shop, tracks, carry, totals, shops, kinds, manage, customerKakao, carChips`(B3). `priceList`(D)·`memos`(B8)·`factoryQueue`(M)·`team`(F)은 그 물결에서 더한다. B3 통과 조건에 `carChips`(최근 60일 그 지점 차 이름 빈도순 20개, 취소·숨김 제외) 추가 |
| 10 | 안 정해진 본문 | `track_create`·`track_set`의 `force: true`는 휴무일 경고를 넘기는 값(M 물결, 그 전엔 무시). `price_model_set { model, classes }` → `{ models }`(D 물결). `track_msg_send`의 `kind`는 손님 종류 6개 전부 허용(다시 보내기), 1분 중복 막기만 |
| 11 | 되살리기를 되돌릴 때 | 화면이 되살리기 전 이유를 들고 있다가 `track_cancel { reason }`에 다시 넣는다 |
| 12 | `ready` ↔ `done` 이름 | 그대로 두고 문서의 대응표를 따른다 |
| 13 | 알림 묶음 수 | 7개(`board_goal` 포함, `board_goal`은 F 물결에서 더함) |
| 14 | `acts` | B3이 상태를 바꾸는 모든 op에서 적는다: 만들기·단계 앞뒤·찾아감·찾아감 되돌리기·취소·되살리기·늦어짐·다시 작업 |
| 15 | 찾아간 뒤 금액 고치기 | 됨(A1 구현 그대로). 취소된 줄만 막는다 |
| 16 | 풀이 4-2 표에 없는 새 규칙 | `오전 12시` → 12:00(guess) / 300일 넘게 미래면 지난해(guess, 60일 규칙이 안 걸렸을 때만) / 말로 넣기 한글 숫자(시·레벨·만). 구현(A2b)이 기준 |
| 17 | `cust_msgs` 겹쳐 쓰기 | 같은 순간 두 종류가 겹치면 기록 하나가 빠질 수 있음(B2 보고). 지금은 둔다 |

### 11-16. 가격 자유롭게 고치기 · 아래 탭 줄이기 · 자주 쓰는 것 먼저 (2026-11-30 대표 요청)

**가격 (D 물결에 접음)**
| 주제 | 정한 것 |
|---|---|
| 줄마다 | 금액 칸은 언제든 직접 고칠 수 있다(가격표 금액은 "기본값"일 뿐). 고친 줄엔 작은 "직접" 표시. 찾아간 뒤에도 됨(11-15 #15) |
| 가격표(고정 가격) | 대표: 넣기 창의 가격 버튼을 **길게 누르면 그 자리에서** 금액·이름 고치기(설정 화면까지 안 가도 됨). 설정 → 가격표에서는 항목 더하기·숨기기·순서 바꾸기·차급별 금액. 지우지 않고 숨김. 바꾼 기록은 감사에 이름만 |
| 자주 쓰는 순 | 가격 버튼·추가 항목·차 이름 칩은 그 지점에서 최근 60일 많이 쓴 순으로 앞에 온다. 대표가 "고정"한 것은 늘 맨 앞 |

**아래 탭 · 자주 쓰는 것 (새 물결 S — 칠판 핵심 C1 뒤, `app.js`를 고치므로 B6·M과 겹치지 않게 혼자 돌린다)**
| 주제 | 정한 것 |
|---|---|
| 탭 수 | 지금 6개(홈·근무·상신·작업·업무·전체) → **4개**: 홈 · [내 자리 1] · [내 자리 2] · 전체. 가운데 두 자리는 사람마다 다르다 |
| 내 자리 | 그 사람이 최근 14일 가장 많이 연 화면 두 개가 들어간다(칠판을 많이 쓰면 "칠판"이 올라옴). 하루에 한 번만 바뀌고(쓰는 중에 자리 안 바뀜), 바뀔 땐 작은 점으로 알림 |
| 고정 | 탭을 길게 누르면 "이 자리에 고정 / 풀기 / 바꾸기". 고정하면 자동으로 안 바뀐다. 기본값은 자동 |
| 홈 "자주 쓰는 것" | 홈 맨 위에 큰 바로가기 4~6개: 많이 쓴 순 + 지금 시간대에 자주 쓴 것(아침엔 출근·칠판, 저녁엔 마감). 맨 끝에 "전체 보기" |
| 전체 | 모든 화면이 여기 있다(검색 칸 + 묶음). 탭에서 빠져도 여기서 늘 찾을 수 있음 |
| 빨간 숫자 | 탭에 안 보이는 화면에 할 일이 생기면(상신 3건 등) "전체" 탭과 홈 바로가기에 숫자가 뜬다 — 숨어서 놓치지 않게 |
| 저장 | 연 횟수는 서버 `ui_pref`에 화면 이름별 하루 묶음으로(`navUse: { "board": { "2026-11-30": 7 } }`, 30일 지난 날은 버림). 기기 저장소는 안 씀(이 앱 규칙). 내용·누구와 무엇을 했는지는 안 남기고 화면 이름과 횟수만 |
| 대표 | 설정에서 "직원 탭 자동 정리" 끄기 가능(끄면 지금처럼 고정 탭). 새 직원 첫 2주는 역할별 기본 탭 |
| 순수 함수 | `pickTabs(navUse, pins, role, today)` · `homeShortcuts(navUse, hour, role)` — 테스트: 동점 처리, 14일 창, 하루 한 번만 바뀜, 고정 우선, 권한 없는 화면은 안 나옴 |

### 11-17. 과정마다 대표에게 · 순간순간 재미 (2026-11-30 대표 요청, F 물결에 접음 — 대표 흐름 화면은 F1 앞에 새 일 F0)

**대표에게 가는 피드백**
| 주제 | 정한 것 |
|---|---|
| 실시간 흐름(F0) | 대표 홈에 "지금 가게" 카드: 방금 일어난 일이 시간순으로 한 줄씩(`acts`에서) — "오전 10:58 매니저 · 카니발 입고", "11:40 실장 · X6 다 됐어요(52분)". 지점 고르기, 오늘만. 새 줄은 위에서 살짝 내려온다. 60초마다·화면에 돌아올 때 새로 읽음 |
| 한 번 눌러 칭찬 | 흐름의 줄마다 👍 한 번 = 그 일을 한 직원에게 칭찬(있는 칭찬 기능을 씀, 글 없이도 됨. 길게 누르면 한마디). 직원 폰에는 "대표님이 👍 했어요 · 카니발" 토스트 + 우리 팀 탭 칭찬 줄 |
| 카톡은 고르게 | 과정마다 카톡이 다 가면 하루 수십 통이라 금방 끈다. 기본: 새 예약·다 됨·취소·늦어짐·팀 목표 달성·밤 10시 마감은 카톡, **입고·작업 시작은 앱 흐름에만**(대표가 켜면 카톡도). 6-1의 처음 값 그대로 |
| 놓친 것 묶음 | 대표가 한동안 안 봤으면 앱을 열 때 "그동안: 3대 끝 · 1대 취소 · 약속 3/3" 한 줄 요약 |

**순간순간 재미(작은 장치 — 전부 0.3~1.5초, 일을 막지 않음, 대표가 끌 수 있음)**
| 순간 | 장치 |
|---|---|
| 줄 넣기 | 줄이 칠판에 "착" 끼어드는 움직임 + 짧은 진동(지원하는 폰) |
| 입고·작업 시작 | 버튼이 눌리며 단계 막대 한 칸이 차오름. "시작! 평소 이 차는 50분쯤 걸려요"(내 평균, 재촉 아님) |
| 다 됐어요 | 축하 화면(11-4) — 연속 기록·팀 목표 한 칸 |
| 연달아 | 그날 약속을 연달아 지키면 "2연속 → 3연속 🔥" 작은 숫자가 버튼 옆에 |
| 팀 목표 | 막대가 찰 때마다 한 칸씩 빛남. 마지막 한 대 남으면 "한 대만 더!" |
| 첫 일·기록 | "오늘 첫 차 🌅", "이번 주 최고 기록", 새 배지는 카드가 뒤집히며 등장 |
| 대표 👍 | 받는 순간 화면 위에서 톡 내려옴 |
| 빈 칠판 | 다 끝난 날: "오늘 칠판 깨끗! 수고했어요" |

지킬 것: 소리는 기본 꺼짐. 움직임 줄이기 설정(`prefers-reduced-motion`)이면 움직임 없이 글만. 늦은 사람·못한 것을 드러내는 장치는 없음. 속도 숫자는 "내 평균과 비교"만 보여 주고 점수·순위에 안 씀.

### 11-18. 태블릿 알림 소리 — 배달 주문 들어올 때처럼 (2026-11-30 대표 요청, T 물결에 접음: 새 일 T7)

| 주제 | 정한 것 |
|---|---|
| 언제 울리나 | 가게 태블릿에서만 기본 켜짐(폰은 기본 꺼짐 — 11-17 그대로). ① 새 예약 들어옴 ② 예약 10분 전 "곧 와요" ③ 예약 시간 10분 지남 "아직 안 옴" ④ 다 됨 ⑤ 취소·되살림 ⑥ 팀 목표 달성 ⑦ 대표 👍 |
| 소리 | 종류마다 다른 짧은 소리(0.5~1.5초). 새 예약은 밝게 "딩동~", 다 됨은 올라가는 3음, 목표 달성은 팡파르, 안 옴은 낮은 2음. **녹음 파일 없이 Web Audio로 만든다**(파일·저작권·용량 없음, 오프라인에서도 남). 순수 함수 `chimeFor(kind)` → 음 높이·길이 표 |
| 화면 | 소리와 함께 큰 카드가 위에서 내려옴: "새 예약! 오전 11:00 카니발 레벨2" + [확인]. 안 누르면 30초마다 한 번씩 최대 3번 다시 울림(배달 주문처럼). 확인을 누른 사람이 기록됨 |
| 말로 읽어 주기 | 선택: 브라우저 음성(`speechSynthesis`, 기기 안에서 처리·밖으로 안 나감)으로 "열한 시 카니발 예약이 들어왔어요". 대표가 켬 |
| 브라우저 규칙 | 소리는 화면을 한 번 눌러야 켜진다 → 아침에 "누가 적나요?"를 처음 누를 때 소리가 풀린다. 화면이 꺼지면 못 울리므로 화면 켜짐 유지(Wake Lock)를 건다 |
| 대표 설정 | 소리 켜기/끄기, 크기 3단계, 종류별 켜기, 조용한 시간(예: 점심·영업 끝난 뒤), 손님이 있을 때 "작게" |
| 새 일을 어떻게 아나 | 태블릿이 15초마다 `track_board`를 다시 읽고 앞 응답과 비교(순수 함수 `boardDiff(prev, next)` → 새 줄·상태 바뀜·취소). 내가 방금 누른 것은 안 울림 |
| 테스트 | `chimeFor` 표, `boardDiff`(새 줄 1개 → 사건 1개, 내 변경 제외, 같은 사건 두 번 안 냄), 다시 울림 횟수, 조용한 시간, 움직임 줄이기·소리 꺼짐일 때 카드만 |

### 11-19. 칠판 권한 — 누가 보고 누가 쓰나 (2026-11-30 대표 요청, 새 일 P1 — B9 뒤·C1 앞, `katori-staff-track`)

| 주제 | 정한 것 |
|---|---|
| 단계 | 사람마다 지점별로 셋 중 하나: **없음 / 보기 / 쓰기**. 보기 = 칠판·메모를 읽기만(버튼 없음, 금액은 대표 스위치에 따름). 쓰기 = 넣기·단계·취소·번호 넣기 |
| 따로 켜는 것 | "손님 번호 전체 보기", "금액 보기", "가격표 고치기", "칠판 알림 받기"(= `boardNotifyTo`) — 사람마다 스위치. 대표는 전부 켜짐 고정 |
| 기본값 | 대표·칠판 구역을 켠 관리자 = 쓰기(두 지점). 그 밖 직원 = 없음. 지금 `features.tracks`만 켜면 직원 누구나 쓰는 동작은 "모두 쓰기" 빠른 설정으로 남긴다(옮길 때 지금 쓰던 사람이 막히지 않게 처음 값은 지금 동작 그대로) |
| 대표 화면 | 설정 → "칠판 권한": 사람 한 줄 = 이름·직함 + 금이점[없음·보기·쓰기] + 목감점[없음·보기·쓰기] 세 칸 단추 + 펼치면 스위치 4개. 위에 빠른 설정 "모두 보기 / 세차팀 쓰기 / 처음으로". 바꾸면 바로 저장·되돌리기 토스트. 태블릿(기기 계정)도 같은 표에 한 줄 |
| 저장 | 설정 키 `boardAccess = { [staffId]: { geumi: "write", mokgam: "read", phone: true, price: true, priceList: false } }`. 없는 사람은 기본값 규칙 |
| 서버 | 화면만 숨기지 않는다. `track_board`는 권한 없는 지점이면 403, 보기 권한이면 쓰기 op 403 `forbidden`, 번호 스위치가 꺼졌으면 `track_phone_reveal` 403, 금액 스위치가 꺼졌으면 응답에서 `priceWon`·`totals` 금액 칸을 뺀다. 순수 함수 `boardAccessOf(saved, me, shop)` 하나로 판단 |
| 감사 | `board_access_set { staffId, fields: [바뀐 칸 이름] }` |
| 테스트 | 기본값(옮기기 전 동작과 같음) / 보기만인 사람의 쓰기 403 / 다른 지점 403 / 금액 숨김 응답에 숫자 없음 / 번호 스위치 / 대표는 못 끔 / 퇴사자는 표에서 빠짐 |

### 11-20. 권한 단순화 + 가게 태블릿 먼저 (2026-11-30 대표 결정 — 11-19·11-14보다 우선)

| 주제 | 정함 |
|---|---|
| 읽기 | **직원 누구나** 앱·폰에서 칠판과 메모를 볼 수 있다(기능 스위치가 켜져 있을 때). 금액도 보임(9장 2번 그대로) |
| 쓰기 | **대표가 허용한 사람만**. 처음 값 = 대표 전원 + 관리자. 대표 설정 → "칠판 쓰기 허용"에서 사람마다 스위치. 쓰기 권한이 없으면 칠판에 넣기 칸·큰 버튼·취소·메모 쓰기가 안 보이고, 서버도 403 `forbidden` |
| 손님 번호 전체 보기 | 쓰기 권한이 있는 사람만 |
| 태블릿 | 사람이 아닌 **가게 태블릿 계정**(지점 하나에 묶임). 대표가 설정에서 만들고 연결 코드를 태블릿에 한 번 넣음. 그 뒤엔 로그인 없이 그 지점 칠판이 열림 |
| 태블릿에서 누가 누르나 | 넷플릭스 프로필처럼 얼굴(프로필 사진·없으면 첫 글자) 고르기. 목록은 **쓰기 허용된 재직자**만(오늘 출근한 사람 먼저). 고르면 3분 동안 그 사람으로 기록, 안 만지면 풀림. 기록 `via: "tablet"` |
| 태블릿이 못 하는 것 | 손님 번호 전체 보기, 설정, 다른 지점, 급여·직원 정보 등 칠판 밖 화면 — 서버가 막음 |
