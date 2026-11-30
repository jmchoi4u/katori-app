/* Netlify 엣지 함수 — POST /api/app 을 서버 함수(netlify/functions/app.mjs)보다 먼저 받는다.
 * 규칙은 전부 netlify/lib/edge-entry.mjs (테스트: tests/edge.test.mjs). 이 파일은 Netlify 전역을 끼워 넣기만 한다.
 *  - 환경 변수: 엣지 런타임(Deno)에는 process.env가 없어서 Netlify.env.get으로 읽어 넘긴다.
 *  - 손님 IP: context.ip (handler가 분당 횟수 제한에 쓴다)
 * 끄기: 환경 변수 APP_EDGE_OFF=1 을 넣고 다시 배포 → 모든 요청이 지금의 서버 함수로 간다. */

import { makeEdgeHandler, readEnv } from "../lib/edge-entry.mjs";

// 읽는 이름 목록은 edge-entry.mjs의 EDGE_ENV_NAMES(서버 함수가 읽는 것 전부 + APP_EDGE_OFF).
const getEnv = () => readEnv((name) => Netlify.env.get(name));

export default makeEdgeHandler({ getEnv, now: Date.now });

// POST만 엣지를 거친다. 엣지 함수가 오류로 멈추면(CPU 한도 등) 이 함수를 건너뛰고 서버 함수로 간다.
export const config = { path: "/api/app", method: "POST", onError: "bypass" };
