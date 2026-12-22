# 카토리 앱(손님용) API 약속 · 1단계

서버와 화면은 이 문서만 보고 따로 만든다. 문서와 코드가 다르면 문서를 먼저 고친다.

## 0. 큰 그림

```
손님 폰 화면 (public/)
   │  POST /api/app  { op: "track_get", token }
   ▼
Netlify 함수 (netlify/functions/app.mjs → netlify/lib/handler.mjs)
   │  토큰을 해시로 바꿔 한 건을 찾고, 손님에게 보여도 되는 칸만 골라서 돌려줌
   ▼
저장소 (1단계: 메모리 저장소 / 2단계: Supabase 표 app_tracks)
```

- **진행 건(track)** = 차 한 대가 가게에 한 번 들어왔다 나가는 일 하나.
- 손님은 로그인하지 않는다. 가게가 문자로 보낸 **링크 안의 토큰**이 열쇠다.
- 손님 이름은 안 받는다. 전화번호는 직원이 넣을 수 있고 손님 화면·응답에는 절대 안 나간다. 닫힌 뒤(또는 취소된 채) 30일에 지운다.
- 단계를 바꾸는 쪽(직원)은 2단계에서 직원 앱이 맡는다. 1단계에서는 로컬 개발 서버의 연습용 화면(`_dev/`)만 단계를 바꾼다. 운영에 배포되는 함수에는 **쓰는 op가 없다.**

## 1. 공통

- 주소: `POST /api/app`, 본문은 JSON `{ "op": "...", ... }`, 최대 8KB.
- 성공: `200 { "ok": true, ... }`
- 실패: `{ "error": "<코드>" }` + 아래 상태 코드. 화면은 코드만 보고 문구를 고른다(서버 문구를 그대로 보여 주지 않는다).

| 상태 | 코드 | 언제 |
|---|---|---|
| 400 | `bad_request` | JSON이 아님, op 없음, 모르는 op, 칸 모양이 틀림 |
| 403 | `bad_origin` | `Origin` 머리말이 있는데 허용 목록에 없음 |
| 404 | `not_found` | 그런 토큰이 없음(숨긴 건 포함) |
| 405 | `method` | POST가 아님 |
| 410 | `gone` | 출고한 지 30일이 지난 건 |
| 413 | `too_large` | 본문이 8KB를 넘음 |
| 429 | `rate_limited` | 같은 IP에서 1분에 60번을 넘김. `{ error, retryAfter: 초 }` |
| 500 | `server` | 그 밖의 서버 오류(자세한 내용은 내보내지 않음) |

- 응답 머리말: `Cache-Control: no-store`, `Referrer-Policy: no-referrer`, `X-Robots-Tag: noindex`, `Content-Type: application/json; charset=utf-8`.
- 엣지: 운영에서는 엣지 함수(`netlify/edge-functions/app-edge.js`)가 먼저 받아 **같은 handler**로 답한다(응답에 `x-app-runtime: edge`가 더 붙는 것만 다르다). 엣지가 500 이상이거나 멈추면 지금의 서버 함수가 답한다. 끄기: 환경 변수 `APP_EDGE_OFF=1` 후 다시 배포.
- 허용 출처: 요청 주소와 같은 출처 + 환경 변수 `APP_ALLOWED_ORIGINS`(쉼표로 나눔, 3단계의 앱 껍데기용). `Origin` 머리말이 없으면 통과.

## 2. op `track_get` — 내 차 진행상황 보기

요청

```json
{ "op": "track_get", "token": "<토큰>", "since": "<전에 받은 updatedAt, 없어도 됨>" }
```

- `token`: 글자 43개, `A-Z a-z 0-9 _ -`만(32바이트 무작위 값의 base64url). 또는 글자 그대로 `"sample"`(견본, 저장소를 안 읽음).
- 모양이 틀리면 `400 bad_request`, 모양은 맞는데 없으면 `404 not_found`.
- 공장차·직원차 줄(손님이 없는 줄)은 링크가 없다: 토큰을 알아도 없는 토큰과 똑같이 `404 not_found`.
- `since`가 지금 건의 `updatedAt`과 같으면 `200 { "ok": true, "unchanged": true }`만 돌려준다(화면이 20초마다 물어볼 때 가볍게 하려고).

응답

```json
{
  "ok": true,
  "track": {
    "sample": false,
    "shop": { "id": "mokgam", "name": "금이점", "does": "사고수리·보험수리·정비", "phone": "031-000-0000" },
    "kind": "repair",
    "kindName": "사고수리·정비",
    "car": "BMW 520i",
    "plateTail": "4567",
    "steps": [
      { "id": "in",      "name": "입고",       "now": "차가 가게에 들어왔어요",      "doneAt": "2026-11-28T00:10:00.000Z" },
      { "id": "check",   "name": "점검",       "now": "어디를 고칠지 살펴보고 있어요", "doneAt": "2026-11-28T01:00:00.000Z" },
      { "id": "body",    "name": "수리",       "now": "지금 수리하고 있어요",        "doneAt": "2026-11-28T02:30:00.000Z" },
      { "id": "paint",   "name": "도장",       "now": "지금 도장하고 있어요",        "doneAt": null },
      { "id": "finish",  "name": "마무리",     "now": "마무리하고 꼼꼼히 살펴보고 있어요", "doneAt": null },
      { "id": "ready",   "name": "준비 끝",    "now": "다 됐어요. 찾으러 오시면 돼요", "doneAt": null }
    ],
    "current": "body",
    "currentIndex": 2,
    "state": "working",
    "eta": "2026-11-29T08:00:00.000Z",
    "delay": null,
    "note": "범퍼 안쪽도 같이 보고 있어요.",
    "startedAt": "2026-11-28T00:10:00.000Z",
    "updatedAt": "2026-11-28T02:30:00.000Z",
    "closedAt": null,
    "scheduledAt": "2026-11-28T00:00:00.000Z",
    "canceledAt": null,
    "guide": "",
    "doorCode": "",
    "pay": null
  }
}
```

칸 설명

| 칸 | 뜻 |
|---|---|
| `steps[]` | 이 건이 거치는 단계, 순서대로. `doneAt`은 그 단계에 **들어간** 시각(아직이면 `null`). 지금 단계와 그 앞 단계는 모두 값이 있다 |
| `current`, `currentIndex` | 지금 단계의 `id`와 `steps` 안 순서(0부터) |
| `updatedAt` | 단계뿐 아니라 예상 시각·늦어짐·한마디가 바뀔 때도 새로 찍힌다. 그래서 `since`가 같으면 화면에 보이는 게 하나도 안 바뀐 것이다 |
| `state` | 다섯 값. `booked`(예약. 직원이 아직 작업 단계로 안 넘김. 예약에서 바로 "다 됐어요"로 넘기는 가게는 차가 이미 와 있을 수도 있다) · `working`(진행 중) · `ready`(마지막 단계, 찾아가기를 기다림) · `closed`(손님이 찾아감) · `canceled`(예약 취소, 줄을 그음). 판정 순서는 `canceled` → `closed` → `booked` → `ready` → `working`. 모르는 값을 받은 옛 화면은 `working`으로 보고 `now` 글을 그린다 |
| `scheduledAt` | 예약 시각(ISO, UTC). 바로 입고한 차는 만든 시각. 옛 줄은 `null`일 수 있다 |
| `canceledAt` | 취소한 시각. 취소가 아니면 `null`(되살리면 다시 `null`) |
| `guide`, `doorCode` | 가게 이용 안내 글·문 번호 사본. 입고 뒤~찾아가기 전(`working`·`ready`)에만 값이 있고, 그 밖(예약·취소·찾아간 뒤)이나 비었으면 `""` |
| `pay` | 입금 계좌 사본 `{ "bank", "holder", "number" }`. `ready`일 때만, 대표가 켰을 때만. 아니면 `null` |
| `eta` | 끝날 것으로 보는 시각(ISO, UTC). 안 정했으면 `null` |
| `delay` | 늦어질 때만 `{ "note": "부품이 하루 늦게 와요", "at": "<알린 시각>" }`, 아니면 `null` |
| `note` | 가게가 손님에게 남긴 한마디. 없으면 `""` |
| `plateTail` | 번호판 끝 숫자 4자리만. 번호판이 없으면 `""` |
| `shop.phone` | 가게 대표 번호. 설정이 없으면 `""`(화면은 전화 버튼을 숨김) |
| `shop.mapUrl` | 오시는 길(지도) 주소. 환경 변수 `APP_SHOP_MAP_GEUMI`·`APP_SHOP_MAP_MOKGAM`이 **https 주소일 때만** 이 칸이 있다. 없거나 https가 아니면 칸 자체가 없다(화면은 버튼을 숨김). `publicView`가 아니라 handler가 붙인다(`shops.mjs`의 `shopMapUrl`). 지도 주소가 없고 가게 주소(`APP_SHOP_ADDR_*`)만 있으면 `https://map.naver.com/p/search/<주소를 encodeURIComponent한 글>`로 만든다 |
| `shop.address` | 가게 주소(그냥 글자). 환경 변수 `APP_SHOP_ADDR_GEUMI`·`APP_SHOP_ADDR_MOKGAM`이 있을 때만 이 칸이 있다. 줄바꿈·겹친 빈칸은 한 칸으로, 100자를 넘으면 버린다(`shopAddress`). 화면은 예약·다 됨 화면의 큰 카드 안에 textContent로만 보인다 |
| `shop.reviewUrl` | 리뷰 남기는 곳 주소. 환경 변수 `APP_SHOP_REVIEW_GEUMI`·`APP_SHOP_REVIEW_MOKGAM`이 **https 주소일 때만**(지도 주소와 같은 검사, `shopReviewUrl`). 화면은 찾아간 뒤(`closed`) 감사 인사 카드에 큰 "리뷰 남기기" 버튼으로 보인다(새 창, `rel="noopener noreferrer"`). 없으면 감사 인사만 |

**절대 나가지 않는 칸**: 토큰·토큰 해시, 내부 번호(`id`), 번호판 전체, 금액(`price_won`·`items`), 공장차(`factory`), 레벨, 일(`job`), 손님 전화번호(끝 4자리도), 손님 카톡 기록(`cust_msgs`), 취소 이유, 줄 표시(`tags`), 누가 눌렀나(`acts`), 내부 메모, 직원 번호·이름. `publicView`는 이 칸들을 아예 읽지 않는다. `tests/`가 이걸 지킨다.

## 3. 단계 묶음 (시안, `netlify/lib/stages.mjs`)

| kind | kindName | 단계 id → 이름 |
|---|---|---|
| `repair` | 사고수리·정비 | `booked` 예약 → `in` 입고 → `check` 점검 → `body` 수리 → `paint` 도장 → `finish` 마무리 → `ready` 준비 끝 |
| `wash` | 세차·디테일링 | `booked` 예약 → `in` 입고 → `work` 작업 중 → `ready` 다 됐어요 |
| `wrap` | 랩핑·PPF | `booked` 예약 → `in` 입고 → `prep` 준비 → `apply` 시공 → `finish` 마무리 → `ready` 준비 끝 |

- 새 단계 글: `booked` "예약됐어요", `work` "지금 작업하고 있어요", 세차의 `ready` "다 됐어요. 찾으러 오시면 돼요".
- **`booked`는 줄마다 있을 수도 없을 수도 있다.** 예약으로 만든 줄(`scheduledAt`이 있고 바로 입고가 아님)은 `steps[0] = "booked"`, 차가 바로 들어온 줄(옛 방식)은 `steps[0] = "in"`.
- **옛 세차 줄**(`in, inside, outside, finish, ready`)은 그대로 그려진다. `inside` 실내·`outside` 외부·`finish` 마무리는 `STAGE_SETS.wash.legacy`에 남아 있어 단계 글을 찾을 수 있다. 새로 만들 때는 못 고른다. 데이터 옮기기 없음.
- 건을 만들 때 그 kind의 단계 중 일부를 뺄 수 있다(예: 도장 없는 수리). 예약(`booked`)·입고(`in`)·끝(`ready`)은 못 뺀다.
- 단계는 한 칸 앞으로, 또는 한 칸 뒤로(잘못 눌렀을 때)만 움직인다. 뒤로 가면 그 단계의 `doneAt`은 지운다.
- `ready` 다음은 "찾아감"으로 건을 닫는다(`state: closed`, `closedAt`). 닫힌 건은 30일 동안 보이고 그 뒤는 `410 gone`. 찾아감을 잘못 눌렀으면 10분 안에 되돌릴 수 있다.
- 예약은 취소할 수 있다(`state: canceled`, 지우지 않고 줄만 긋는다). 취소된 줄은 단계·예상 시각·한마디·늦어짐을 못 고치고, 되살리면 원래 단계로 돌아온다. 취소된 채 30일이 지나도 `410 gone`.

## 4. 저장 모양 (2단계에서 Supabase 표 `app_tracks`가 된다)

| 칸 | 모양 | 손님에게 |
|---|---|---|
| `id` | uuid | 안 나감 |
| `org` | 사업장 id(영문 소문자·숫자·`-`, 2~40자). 기본값 `katori`. 나중에 다른 가게에 팔 때 줄을 나누는 칸. 지금 코드는 이 칸을 안 쓰고 DB 기본값에 맡긴다 | 안 나감 |
| `token_hash` | 토큰의 SHA-256(hex). 토큰 원문은 저장하지 않는다 | 안 나감 |
| `shop` | `geumi` · `mokgam` | 이름·전화로 바꿔서 |
| `kind` | `repair` · `wash` · `wrap` | 나감 |
| `car` | 차종, 40자까지 | 나감 |
| `plate` | 번호판, 12자까지 | 끝 4자리만 |
| `steps` | 단계 id 배열 | 나감 |
| `stage` | 지금 단계 id | 나감 |
| `events` | `[{ stage, at }]` 단계에 들어간 기록 | `doneAt`으로 |
| `eta` | 시각 또는 null | 나감 |
| `delay_note`, `delay_at` | 늦어지는 이유 한 줄(80자), 알린 시각 | 나감 |
| `note` | 손님에게 남긴 한마디(200자) | 나감 |
| `memo` | 내부 메모 | **안 나감** |
| `staff_id` | 만든 직원 | **안 나감** |
| `rev` | 고친 횟수, 0부터(4-2절 "동시에 누르기") | **안 나감** |
| `created_at`, `updated_at`, `closed_at`, `hidden_at` | 시각 | `startedAt`·`updatedAt`·`closedAt`만 |
| `scheduled_at` | 예약 시각. 새 건은 늘 값이 있음(바로 입고한 차는 만든 시각) | `scheduledAt` |
| `canceled_at` | 취소한 시각. 되살리면 null | `canceledAt` |
| `price_won` | 금액(원, 정수), null 또는 0~1억. 칠판의 "13"은 130000 | **안 나감** |
| `factory` | 공장차(불리언, 기본 false). 공장차 줄은 손님용 함수가 아예 안 돌려줌 | **안 나감** |
| `level` | null 또는 1~9 | **안 나감** |
| `job` | 일 글(40자, 예: "세차 랩핑") | **안 나감** |
| `customer_phone` | 손님 휴대폰, 숫자만(`01000000000` 꼴). 공장차·직원차는 없음. 닫힌 뒤(또는 취소된 채) 30일이 지나면 지움 | **절대 안 나감** |
| `phone_erased_at` | 번호를 자동으로 지운 시각(지웠다는 사실만) | **안 나감** |
| `cust_msgs` | 손님에게 보낸 카톡 기록 `{ "booked": "<ISO>", … }` | **안 나감** |
| `items` | 그때 고른 가격표 항목 사본 `[{ id, name, className, priceWon, addon }]`(12개까지, 이름 12자·차급 12자·금액 0~1억) | **안 나감** |
| `cancel_reason` | 취소 이유(40자). 되살리면 `""` | **안 나감** |
| `acts` | 누가 언제 무엇을 눌렀나 `[{ what, stage?, by, at, via? }]`(최근 80개). `what`: `create`·`move`·`back`·`pickup`·`unpick`·`cancel`·`restore`·`redo`·`delay`, `via`: `kiosk`(태블릿) | **안 나감** |
| `tags` | 줄 표시 `staff`(직원차)·`as`·`free`(서비스)·`cash`(현금), 중복 없이. 공장차는 `factory` 칸 그대로. 공장차·직원차 줄은 번호·손님 카톡·링크 없음 | **안 나감** |
| `cust_guide` | 가게 이용 안내 사본(300자) | `guide`(입고 뒤~찾아가기 전) |
| `cust_door` | 문 번호(8자), 대표가 손님 공개를 켰을 때만 채워짐 | `doorCode`(입고 뒤~찾아가기 전) |
| `cust_pay` | 입금 계좌 사본 `{ bank, holder, number }` 또는 null | `pay`(`ready`일 때만) |

- 긴 숫자 막기는 `car`·`note`·`delay_note`·`memo`·`job`(그리고 취소 이유·항목 이름)에 건다: 전화번호처럼 보이는 긴 숫자(숫자 7개 이상이 이어짐. 사이의 `-`·`.`·빈칸은 이어진 것으로 본다)를 적을 수 없다. 전화 칸(`customer_phone`)은 예외 — 대신 휴대폰 모양(`^01[016789][0-9]{7,8}$`)만 받는다(`010-0000-0000`·`+82 10-0000-0000` 같은 꼴은 숫자만으로 바꿔 저장).
- 저장소가 내주는 함수(메모리든 Supabase든 같다):
  - `findByTokenHash(hash)` → 줄 또는 `null`
  - `insert(row)` → 줄
  - `update(id, patch)` → 줄
  - `rateHit(key, windowSec, max)` → `{ ok, retryAfter }`
  - 단, 손님앱의 Supabase 저장소(`store-supabase.mjs`)는 읽기 전용이라 `insert`·`update`를 부르면 오류를 던진다. 쓰기는 직원 앱 몫이다.
  - Supabase 저장소가 돌려주는 줄은 DB 함수가 고른 칸뿐이다(`id`·`token_hash`·`memo`·`staff_id`·`rev`·`hidden_at` 없음). 시각은 `2026-11-28T02:30:00+00:00` 꼴로 오고, 손님 응답에서는 `...Z` 꼴로 바뀐다.

## 4-2. 2단계: Supabase와 직원 앱

```
직원 폰 (직원 앱 "손님 진행" 화면)
   │  POST /api/staff { op: "track_move", id, dir: "next" }      ← 직원 로그인 필요
   ▼
직원 앱 함수 (katori-staff) ── secret key ──▶ Supabase 표 app_tracks (쓰기)
                                                   ▲
손님 폰 ─ POST /api/app { op: "track_get" } ─▶ 손님앱 함수 (katori-app)
                                                   │ publishable key로 함수 app_track_by_hash(해시)만 부름 (읽기)
```

- **표 주인은 이 레포다.** `supabase.sql`에 `app_tracks`를 둔다. 직원 앱·장부와 같은 Supabase 프로젝트.
- **쓰는 쪽은 직원 앱뿐이다.** 직원 앱은 `netlify/lib/`의 `stages.mjs`·`shops.mjs`·`track.mjs`·`token.mjs` **사본**으로 같은 규칙을 쓴다. 규칙은 여기서 고치고 통째로 옮긴다.
- **손님앱은 힘이 약한 열쇠만 쓴다.** 손님앱 함수는 secret key를 갖지 않는다. publishable key(옛 이름 anon key)로 DB 함수 `app_track_by_hash` 하나만 부를 수 있다. 이 함수는 해시가 정확히 맞는 한 줄에서 손님에게 보여도 되는 칸만 돌려준다(`memo`·`staff_id`·`id`·`token_hash` 없음, 숨긴 건 없음). 손님앱이 뚫려도 급여·직원 표는 읽을 수 없다.
- **링크 토큰**: `linkToken(비밀 값, id)`로 계산한다(`token.mjs`). 비밀 값은 직원 앱 환경 변수 `TRACK_LINK_SECRET`(32자 이상)에만 있다. 손님 링크는 `<TRACK_APP_URL>/t/#<토큰>`.
- **동시에 누르기**: 줄마다 `rev`(고친 횟수)가 있다. 고칠 때 "내가 읽은 rev와 같을 때만" 고치고 rev를 1 올린다. 그사이 남이 고쳤으면 0줄이 바뀌고, 직원 앱은 `409 stale`로 알려 다시 불러오게 한다.
- 표에 더해지는 칸: `rev int`(0부터). 손님에게는 안 나간다.
- 횟수 제한은 함수 인스턴스 메모리에서 센다(DB 왕복을 한 번으로 줄이려고). 인스턴스가 여럿이면 느슨해진다. 토큰이 256비트라 추측 공격 걱정은 없고, 남용 막기 용도다.

환경 변수(이름만)

| 어디 | 이름 | 쓰임 |
|---|---|---|
| 손님앱 | `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` | 진행 건 읽기. 둘 중 하나라도 없으면 견본만 보인다 |
| 손님앱 | `APP_SHOP_PHONE_GEUMI`, `APP_SHOP_PHONE_MOKGAM`, `APP_ALLOWED_ORIGINS` | 전화 버튼, 앱 껍데기 출처 |
| 손님앱 | `APP_SHOP_MAP_GEUMI`, `APP_SHOP_MAP_MOKGAM` | 오시는 길 버튼(https 주소만) |
| 손님앱 | `APP_SHOP_ADDR_GEUMI`, `APP_SHOP_ADDR_MOKGAM` | 가게 주소 글(예: `경기 시흥시 예시로 1`). 지도 주소가 없으면 이걸로 네이버 지도 검색 링크를 만든다 |
| 손님앱 | `APP_SHOP_REVIEW_GEUMI`, `APP_SHOP_REVIEW_MOKGAM` | 찾아간 뒤 "리뷰 남기기" 버튼(https 주소만). 없으면 감사 인사만 |
| 직원 앱 | `TRACK_LINK_SECRET`, `TRACK_APP_URL` | 링크 토큰 계산, 손님앱 주소. 없으면 "손님 진행" op는 `503 not_configured` |

## 5. 로컬 연습용 (운영에 없음)

- `npm start` → `http://127.0.0.1:8795`. 메모리 저장소에 연습 건을 넣고 시작한다: 옛 화면용 4건(어제 들어온 차 → 칠판에선 "어제부터 있는 차") + 오늘 칠판 줄 6개(목감점 — 세차장: 예약 2·작업 중 1·다 됨 1·취소 1·공장차 1, 번호는 `01000000000`만).
- `http://127.0.0.1:8795/_dev/play` = 시험장: 왼쪽 직원 폰(탭 "오늘 칠판" 기본 / "지금 맡은 차" 옛 목록) + 오른쪽 손님 폰과 "손님에게 가는 카톡" 미리보기. **카톡·문자는 절대 안 나간다**(미리보기 글만).
- `http://127.0.0.1:8795/_dev/desk` = 옛 직원 흉내 화면(그대로 둠).
- 두 화면이 쓰는 주소는 `POST /_dev/api`이고 로컬 서버에만 있다. `public/`에도 `netlify/functions/`에도 없다. 규칙은 전부 `netlify/lib/`의 순수 함수와 `_dev/play-rules.mjs`.
- `DEV_API_DELAY_MS=1500 npm start` → `/api/app` 답을 1.5초 늦게 준다(느린 인터넷 흉내, 기본 0).

`/_dev/api` op (본문 `{ op, ... }` → `{ ok: true, ... }`, 틀리면 400 `{ error, field }`):

| op | 본문 → 응답 | 메모 |
|---|---|---|
| `parse` | `{ line, shop }` → `{ parsed, input }` | `parseBoardLine`(오늘 = 서버 시계의 한국 날짜, 연습 가격표) + `toCreateInput` |
| `create` | 옛 칸 + `scheduledAt`, `arrived`, `priceWon`, `factory`, `level`, `job`, `phone`, `tags`, `itemIds`, `classes`, `notifyCustomer` → `{ item, token, customer }` | 금액은 `itemIds`·`classes`로 서버가 연습 가격표에서 다시 계산(손으로 친 `priceWon`이 이김). 없는 항목은 `itemIds`, 차급이 빠지거나 빈 칸은 `classes` |
| `board` | `{ shop, date? }` → `{ date, today, now, shop, tracks, carry, totals, priceList, carChips }` | 그날 줄 시각순(취소·찾아간 줄 포함, 숨긴 줄 제외). `carry`는 오늘일 때만. `totals`는 취소·공장차·직원차 제외 |
| `next` · `back` · `pickup` · `unpick` | `{ id }` → `{ item, customer }` | 단계 앞·뒤, 찾아감, 찾아감 되돌리기(10분) |
| `cancel` · `restore` | `{ id, reason? }` · `{ id }` → `{ item, customer }` | 이유 40자·긴 숫자 막기. 되살리면 이유가 지워짐 |
| `hide` | `{ id }` → `{ item }` | 넣기 되돌리기(지우지 않고 숨김) |
| `phone` | `{ id, phone }` → `{ item, offerBooked }` | `""`이면 지움. 공장차·직원차 400 `factory`/`staff` |
| `msg_preview` | `{ id, kind }` → `{ preview, hasPhone }` | `kind`: `booked`·`started`·`delayed`·`done`·`canceled`·`restored`·`picked`·`remind`(또는 `cust_` 붙인 키 — `customer-msgs.mjs`의 `CUSTOMER_KINDS` 전부). 글은 `customer-msgs.mjs`로 `publicView`에서만 만듦 → 금액·번호 없음. 공장차·직원차 400 `no_customer` |
| `eta` · `delay` · `note` · `list` | 옛 화면용 그대로 | |

- `item`(직원 줄 모양)에는 번호 끝 4자리 `phoneTail`만 있고 **전체 번호는 어떤 응답에도 없다.** 공장차·직원차 줄은 `link: null`이고, 그 토큰으로 손님 쪽을 열어도 404.
- `customer` = `{ kind, will }`: `will`은 `preview`(번호가 있어 미리보기를 띄움, 이때 `preview` 칸이 같이 옴) · `no_phone` · `factory`. 운영의 `send`·`send_sms` 자리에 시험장은 `preview`만 쓴다.
- 연습 가격표는 11-1의 연습 표(전부 지어낸 1만 단위 값)이고 `_dev/dev-api.mjs`에만 있다.

## 6. 손님 화면이 쓰는 주소

- `/t/#<토큰>` = 진행 화면. 토큰은 `#` 뒤에 둬서 서버 기록·리퍼러에 안 남게 한다. (`/t/?k=<토큰>`도 받아서 `#`로 바꿔 준다.)
- `/` = 내 차 목록(이 폰에서 열어 본 진행 건, 폰 안에만 저장). 비었으면 안내와 "견본 보기"(`/t/#sample`).
- **저장본 먼저 그리기**: 진행 화면은 서버가 준 마지막 `track`을 받은 시각과 함께 목록 한 줄(`katori.tracks`)에 같이 저장해 둔다(견본 제외, 목록과 같이 지워지고 같이 밀려남). 다시 열면 그걸 네트워크를 기다리지 않고 먼저 그리고("마지막 확인 ○○ · 새로 확인하고 있어요"), 동시에 `since`=저장본의 `updatedAt`으로 물어 답이 오면 바꿔 그린다. 404·410이면 저장본을 지운다. 인터넷이 없으면 저장본을 그대로 보여 준다.
- **화면 모양(프리미엄 패스, 2026-12-22)**: 탑승권 같은 카드 한 장에 차 이름·번호 끝자리, 그림, 큰 글, 시각을 담고 절취선 아래에 지금 필요한 것(작업 중은 단계 줄, 예약·다 됨은 주소, 다 됨은 문 번호·계좌, 찾아간 뒤는 리뷰 버튼)을 둔다. 진행 화면만 쓰는 모양은 `public/assets/track.css`, 내 차 목록과 같이 쓰는 모양은 `app.css`.
  - **큰 숫자**: 앞으로 올 예약 시각과 끝나는 시각만 크게 쓴다. 이미 지난 예약 시각은 작게 쓰고 기다림 안내를 크게 한다(`isWaiting`). 숫자는 완성된 글에서 떼어 내고(`splitWhen`), 화면 읽기 프로그램에는 원래 문장을 들려준다.
  - **그림**: 서버가 알려 준 지금 단계로만 고른다(`sceneOf`). 어디까지 했는지 모르면 작업 그림 대신 찻잔. 차 모양은 차 이름으로 승용차·SUV·승합차 중에서 고르고 모르는 이름은 승용차(`bodyShape`). 손님 차의 실제 색이나 필름 색은 아니다.
  - **아래 버튼 줄**: 모든 상태에서 화면 아래에 붙어 있다(`dockActions`). 가장 권하는 버튼이 맨 앞.
  - 정규식 뒤돌아보기(lookbehind)는 쓰지 않는다. iOS 16.3 이하에서 화면이 통째로 안 열린다(`tests/ui-static.test.mjs`가 막는다).
- **상태별 진행 화면** (`public/assets/track-view.mjs`의 `buildTrackView`)

  | `state` | 화면 |
  |---|---|
  | `booked` | 큰 줄 "예약됐어요", "예약 시각" + "11월 30일(월) 오전 11시"(오늘·내일이면 "오늘 오전 11시"), 작은 글 "시간에 맞춰 오시면 돼요". 날짜만 잡은 예약(한국 0시 정각)이면 "예약 날짜" + 날짜 + "오시는 시간은 가게에서 연락드려요". 단계는 접힌 "진행 순서"에만 있다. 아래 버튼: 전화하기(진하게) + 오시는 길(`shop.mapUrl`이 있을 때만) |
  | `booked`이고 예약 시각이 지남, 날짜만 잡은 예약의 당일, 또는 `delay`가 있음 | "다 되면 여기서 알려 드릴게요" + "차를 맡기셨다면 편하게 기다려 주세요. 아직이면 오시기 전에 전화 주세요". 예약에서 바로 "다 됐어요"로 넘기는 가게는 작업 내내 이 화면이다. 어디까지 했는지 모르므로 단계 막대·진행 순서는 숨긴다. 예약이 내일 이후면 `delay`가 있어도 위 줄의 화면이다(예약을 옮겨도 옛 늦어짐은 안 지워진다) |
  | ↳ 날짜만 잡은 예약의 당일 | 큰 줄은 "예약됐어요", 작은 글 뒷부분은 "아직이면 오시는 시간은 가게에서 연락드려요" |
  | ↳ `eta`가 있음 | 예약 시각 대신 끝나는 시각. 지났으면 "정성껏 작업하고 있어요" + "다 되면 이 화면이 바로 바뀌어요. 출발 전에 전화 주시면 지금 상황을 알려 드릴게요". 예약 시각보다 이른데 이미 지난 `eta`는 예약을 옮기기 전 값이라 무시한다 |
  | ↳ `delay`가 있음 | 늦어졌다는 말과 이유는 안 보인다. "찾으러 오시기 전에 전화 한 통 부탁드려요". `eta`가 없으면 예약 시각 대신 "끝나는 시각은 정해지면 여기에 보여 드릴게요" |
  | `working` | 끝나는 시각(없으면 "오전 11:00에 시작했어요"), 단계 막대, 한마디, 진행 순서, 약속 카드. `delay`가 있어도 늦어졌다는 말과 이유는 화면에 쓰지 않는다. 시각 이름표는 "예상 완료 시각", 남은 시간 대신 "찾으러 오시기 전에 전화 한 통 부탁드려요"(직원이 시각은 안 바꿨을 수 있어서) |
  | `ready` | 노란 카드에 끝난 시각, 가게 주소, 문 번호, 계좌. 그 아래 이용 안내. 아래 버튼: 오시는 길(진하게) + 전화하기 + 계좌 복사(계좌가 있을 때만). `kind`가 `repair`면 탁송으로 받는 손님도 있어서 "다 됐어요 / 차 받는 방법은 가게에서 안내드린 대로예요"이고 전화가 진한 버튼 |
  | `closed` | "믿고 맡겨 주셔서 감사합니다"(세차·랩핑은 작업장 사진 위에, 사고수리는 그림과 함께), 리뷰 버튼, 기록. 단계 막대·"다시 확인"은 숨긴다. 되돌릴 수 있는 10분 동안은 20초마다 계속 묻고, 오시는 길 버튼은 이틀 동안 남긴다 |
  | `canceled` | 큰 줄 "예약이 취소됐어요", "전화 주시면 다시 예약을 잡아 드릴게요". 단계 막대·늦어짐·끝나는 시각은 숨김(맡긴 적이 없으면 기록 카드도), 전화 버튼은 남김. 20초마다 계속 확인해서 가게가 되살리면 저절로 정상 화면 |
  | 모르는 값 | `working`으로 보고 지금 단계의 `now` 글을 그린다 |

- **평점·순위 카드**(`#proof`): 홈페이지(cartory.kr) 첫 화면의 "차주들이 다시 찾는 카토리"와 네이버 평점 4.9, 1위 둘을 글자·색·링크 그대로 옮겼다. 취소된 예약 말고는 늘 진행 순서 아래에 보인다. 평점의 지점·확인일과 1위의 지역·출처는 홈페이지의 출처 문장을 카드 안에 적는다. 숫자는 HTML에 적혀 있으니 홈페이지가 바뀌면 같이 고친다. 바깥 링크는 이 카드의 둘만 허용한다(`tests/ui-static.test.mjs`의 `OUTSIDE_LINKS`).
- **진행 순서**(눌러서 펼침): 지난 단계는 체크와 시각, 지금 단계는 "지금", 남은 단계는 빈 동그라미. 예약 줄에는 시각을 안 쓴다(직원이 적어 넣은 때라 예약 시각으로 잘못 읽힌다). 직원이 여러 단계를 한 번에 넘겨 시각이 똑같으면 마지막 단계에만 쓴다. 카드에 끝나는 시각이 있으면 맨 끝 단계 옆에도 같은 시각을 적는다.
- **가게 이용 안내·문 번호·입금 계좌**: `guide`가 있으면 "가게 이용 안내" 카드. 문 번호(`doorCode`)는 작업 중에는 이 카드에, 다 되면 노란 카드에 보인다. `pay.number`가 있으면 노란 카드에 "입금 계좌", 아래 버튼 줄에 "계좌 복사"(복사가 안 되면 "계좌번호를 길게 누르면 복사할 수 있어요"). `working`·`ready`(계좌는 `ready`만)에서만 그리고, 서버가 다른 상태에 값을 보내도 그리지 않는다. 값은 전부 `textContent`로만 넣는다.
- **화면에 없는 것**: 부정적인 표현(늦어짐 이유 포함, `tests/ui-static.test.mjs`가 막는다)·금액·레벨·일·손님 전화번호, 그리고 번호를 저장한다는 말.
- 내 차 목록 한 줄의 상태 글: 예약이면 "예약됨", 취소면 "예약 취소", 그 밖엔 지금 단계 이름(찾아간 건은 "찾아가셨어요").
- **저장본에서 빼는 칸**: `guide`·`doorCode`·`pay`는 폰 저장소(`katori.tracks`)에 넣지 않는다(문 번호·계좌번호를 폰에 남기지 않음). 그래서 `working`·`ready` 저장본으로 다시 열 때는 `since` 없이 물어 카드를 새로 받는다(`saved.mjs`의 `sinceForSnapshot`).
- 화면 HTML 머리말: `/t/*`는 `Cache-Control: no-cache`(늘 서버에 바뀌었나 묻되, `no-store`가 아니라서 뒤로 가기 캐시가 된다). 이 HTML에는 손님 정보가 없다.
