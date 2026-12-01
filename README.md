# 카토리 손님 앱 (1단계)

세차·사고수리 가게 "카토리" 손님이 배달앱처럼 **내 차가 지금 어느 단계인지** 보는 앱이다.
손님은 로그인하지 않는다. 가게가 문자로 보낸 링크(`/t/#<토큰>`)의 토큰이 열쇠이고, 진행 건 하나를 **읽기만** 한다.

- 단계: 예약(`booked`, 예약으로 넣은 줄만) → 입고 → 종류별 작업 단계 → 준비 끝/다 됐어요 → 찾아감. 예약은 취소(줄 긋기)·되살리기가 된다. 단계 표는 [`docs/API.md`](docs/API.md) 3절.
- 손님 이름은 안 받는다. 손님 전화번호는 직원이 넣을 수 있지만 손님 화면·응답에는 **절대 안 나가고**, 닫힌 뒤(또는 취소된 채) 30일에 지운다. 금액·공장차·레벨·일·줄 표시·누가 눌렀나도 손님에게 안 나간다.

- 약속(API): [`docs/API.md`](docs/API.md) — 화면과 서버는 이 문서만 보고 따로 만든다.
- 1단계 범위: 메모리 저장소 + 로컬 개발 서버. 운영 DB(Supabase)는 2단계.
- 의존성 0개. Node 22 이상만 있으면 된다(`npm install` 필요 없음).

## 폴더

| 곳 | 하는 일 |
|---|---|
| `public/` | 손님 화면(정적 파일) |
| `netlify/edge-functions/app-edge.js` | 운영 첫 입구(엣지, 손님 가까운 곳). 같은 handler로 답하고, 멈추면 아래 서버 함수가 답한다. 끄기 `APP_EDGE_OFF=1`. 규칙은 `netlify/lib/edge-entry.mjs` |
| `netlify/functions/app.mjs` | 운영 입구. Supabase 환경 변수가 있으면 Supabase 저장소, 없으면 빈 저장소라 견본(`sample`)만 답하고 나머지는 404 |
| `supabase.sql` | 2단계 표 `app_tracks`와 손님용 읽기 함수(Supabase SQL Editor에 붙여 실행) |
| `netlify/lib/` | 규칙: 단계(`stages`), 가게(`shops`), 토큰(`token`), 진행 건 순수 함수(`track`), 메모리 저장소, `handler` |
| `_dev/` | 로컬 개발 서버, 직원 흉내 화면(`/_dev/desk`)과 흉내 API(`/_dev/api`). 배포되지 않는다 |
| `tests/` | `node --test` 테스트 |

## 로컬 실행

```sh
npm start              # http://127.0.0.1:8795
PORT=8800 npm start    # 포트 바꾸기
DEV_API_DELAY_MS=1500 npm start   # /api/app 답을 1.5초 늦게(느린 인터넷 흉내). 다시 연 진행 화면이 바로 보이는지 볼 때
```

켜지면 터미널에 견본 링크, 연습 건 4개의 링크, 오늘 칠판 연습 줄 6개(목감점 — 세차장)가 찍힌다.

- `http://127.0.0.1:8795/_dev/play` — **시험장**. 왼쪽 직원 폰의 "오늘 칠판"에서 칠판 한 줄을 넣고(예시 줄 5개를 눌러 채우기 → "＋ 넣기" → "이렇게 넣을까요?" 창에서 시각 칩·차 칩·연습 가격표 버튼 → 넣기), 줄을 눌러 큰 버튼·한 칸 뒤로·예약 취소(이유 칩)·되살리기·번호 넣기를 해 본다. 누를 때마다 몇 초 "되돌리기"가 뜬다. 오른쪽은 손님 폰과 "손님에게 가는 카톡" 미리보기 — **연습용이라 카톡·문자는 안 나간다.** 넓은 화면(1180px 이상)에선 넣기 창·줄 창이 칠판 옆에 나란히, 좁은 화면에선 아래에서 올라온다.
- `http://127.0.0.1:8795/_dev/desk` — 옛 직원 흉내 화면. 건을 만들고, 단계를 넘기고, 예상 시각·늦어짐·한마디·찾아감을 눌러 볼 수 있다.

연습 가격표·번호는 전부 지어낸 값이다(`01000000000`). 메모리 저장소라 서버를 끄면 다 사라진다.

가게 전화번호는 코드에 적지 않는다. 운영에서는 환경 변수로 넣는다.

| 환경 변수 | 뜻 |
|---|---|
| `APP_SHOP_PHONE_GEUMI`, `APP_SHOP_PHONE_MOKGAM` | 가게 대표 번호(없으면 화면이 전화 버튼을 숨김) |
| `APP_SHOP_MAP_GEUMI`, `APP_SHOP_MAP_MOKGAM` | 오시는 길 지도 주소(https만, 없으면 아래 가게 주소로 만들고, 그것도 없으면 버튼을 숨김) |
| `APP_SHOP_ADDR_GEUMI`, `APP_SHOP_ADDR_MOKGAM` | 가게 주소 글(예: `경기 시흥시 예시로 1`, 100자까지). 예약 화면 오시는 길 버튼 위에 보임 |
| `APP_SHOP_REVIEW_GEUMI`, `APP_SHOP_REVIEW_MOKGAM` | 리뷰 남기는 곳 주소(https만). 찾아간 뒤 화면에 "리뷰 남기기" 버튼. 없으면 감사 인사만 |
| `APP_ALLOWED_ORIGINS` | 같은 출처 말고 더 허용할 출처, 쉼표로 나눔(3단계 앱 껍데기용) |

## 2단계: Supabase 붙이기

손님앱은 표 `app_tracks`의 **주인이고 읽기만** 한다. 쓰는 쪽은 직원 앱이다([`docs/API.md`](docs/API.md) 4-2절).

1. **SQL 실행**: 직원 앱과 같은 Supabase 프로젝트 → SQL Editor → [`supabase.sql`](supabase.sql) 전체를 붙여 Run.
   여러 번 돌려도 안전하다. 파일 맨 위의 확인 `select` 두 줄이 오류 없이 돌면 된다.
2. **Netlify 환경 변수**(손님앱 사이트): `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`.
   secret key는 **넣지 않는다**(손님앱은 힘이 약한 publishable key로 함수 하나만 부른다).
   둘 중 하나라도 없으면 지금처럼 견본만 보인다.
3. **확인 스크립트**: 내 컴퓨터에서 같은 두 값을 넣고 돌린다. 값은 화면에 찍히지 않고 "통과/실패"만 나온다.
   ```sh
   SUPABASE_URL=... SUPABASE_PUBLISHABLE_KEY=... npm run check:supabase
   ```
   ① 없는 해시로 함수를 부르면 빈 결과 ② 같은 열쇠로 표를 직접 읽으면 막힘 — 둘 다 "통과"여야 한다.

| 파일 | 하는 일 |
|---|---|
| `netlify/lib/store-supabase.mjs` | `fetch`로 `rpc/app_track_by_hash`만 부르는 읽기 전용 저장소(8초 시간 제한) |
| `netlify/lib/store-from-env.mjs` | 환경 변수를 보고 Supabase / 빈 메모리 저장소 중 고름 |
| `netlify/lib/rate-memory.mjs` | 분당 횟수 제한을 메모리에서 셈(두 저장소가 같이 씀) |

## 테스트

```sh
npm test
```

Netlify도 배포 전에 `npm test`를 돌린다. 하나라도 깨지면 배포하지 않는다.
테스트는 메모리 저장소와 **고정 시계**(`now`를 주입)로 진짜 handler를 돌린다. 그래서 "닫힌 지 30일" 같은 시간 규칙을 기다리지 않고 확인한다.

## 데이터는 어떻게 움직이나 — 요청 하나 따라가기

손님이 링크 `http://127.0.0.1:8795/t/#<토큰>`을 연 경우.

1. **화면(public/)**: 토큰은 `#` 뒤에 있어서 서버로 가지 않는다(서버 기록·리퍼러에 안 남음). 화면 스크립트가 `#` 뒤를 읽어 이렇게 보낸다.
   ```
   POST /api/app
   { "op": "track_get", "token": "<토큰>", "since": "<전에 받은 updatedAt>" }
   ```
2. **입구**: 운영은 엣지 함수(`netlify/edge-functions/app-edge.js`)가 먼저 같은 handler로 답하고(멈추면 `netlify.toml`이 `/api/app`을 `netlify/functions/app.mjs`로 보낸다), 로컬은 `_dev/server.mjs`가 같은 handler로 보낸다.
3. **handler(`netlify/lib/handler.mjs`)**가 차례로 검사한다.
   POST인가(405) → 허용한 출처인가(403) → 이 IP가 1분에 60번을 넘지 않았나(429) → 본문이 8KB 이하인가(413) → JSON인가, 아는 op인가(400).
   운영 handler가 아는 op는 `track_get` 하나뿐이다. 쓰는 op는 없다.
4. **`track_get`**: 토큰 모양을 보고(43글자) → `hashToken(토큰)`으로 SHA-256 해시를 만든다.
5. **저장소**: `store.findByTokenHash(해시)`로 줄 하나를 찾는다. 저장소에는 토큰 원문이 없고 해시만 있다.
   없거나 숨긴 건이면 404, 찾아간 지(또는 취소된 채) 30일이 지났으면 410.
6. **`publicView(줄)`(`netlify/lib/track.mjs`)**: 줄에서 손님에게 보여도 되는 칸만 골라 **새 객체에 옮겨 담는다**.
   내부 id·토큰 해시·번호판 전체·내부 메모·직원 번호, 그리고 금액·공장차·레벨·일·손님 전화번호·카톡 기록·
   항목·취소 이유·줄 표시·누가 눌렀나(`acts`)는 여기서 아예 읽지 않는다. 번호판은 끝 4자리만.
7. **응답**: `200 { ok: true, track: {...} }`. 화면이 보낸 `since`가 지금 `updatedAt`과 같으면 `{ ok: true, unchanged: true }`만(20초마다 물어볼 때 가볍게).

단계가 바뀌는 쪽은 반대 방향이다. 1단계에서는 `/_dev/desk`의 버튼 → `POST /_dev/api { op: "next", id }` →
`track.mjs`의 `nextStage(줄, 지금)`이 바뀐 칸(patch)을 계산 → `store.update(id, patch)`로 저장.
그 뒤 손님 화면이 다시 물어보면 6번에서 새 단계가 나간다. 2단계에서는 이 일을 직원 앱이 맡는다.
