/* 로컬 개발 서버 — 내 컴퓨터에서만 쓴다. 배포되지 않는다.
 *   /api/app    → 운영과 같은 handler(netlify/lib/handler.mjs) + 메모리 저장소
 *   /_dev/desk  → 직원 흉내 화면(_dev/desk.html)
 *   /_dev/play  → 시험장: 왼쪽 직원 폰("오늘 칠판"·"지금 맡은 차") + 오른쪽 손님 폰
 *   /_dev/api   → 직원 흉내 API(_dev/dev-api.mjs). 단계를 바꾸는 건 여기뿐.
 *   그 밖       → public/ 정적 파일(netlify.toml과 같은 머리말)
 * 실행: npm start  (포트 바꾸기: PORT=8800 npm start)
 * 느린 인터넷 흉내: DEV_API_DELAY_MS=1500 npm start → /api/app 답을 1.5초 늦게 준다(기본 0).
 *   다시 연 진행 화면이 이 1.5초를 기다리지 않고 바로 보이면 "저장본 먼저 그리기"가 된 것이다.
 * 메모리 저장소라 서버를 끄면 만든 건이 다 사라진다. 켤 때마다 연습 건을 새로 넣는다. */

import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { createHandler } from "../netlify/lib/handler.mjs";
import { createMemoryStore } from "../netlify/lib/store-memory.mjs";
import { createDevApi, seedBoard, seedPractice } from "./dev-api.mjs";
import { PAGE_HEADERS, devHeadersFor } from "./headers.mjs";

const HOST = "127.0.0.1";
const PORT = Number(process.env.PORT || 8795);
const ROOT = fileURLToPath(new URL("..", import.meta.url));
const PUBLIC_DIR = join(ROOT, "public");
const DEV_DIR = join(ROOT, "_dev");
const MAX_READ_BYTES = 64 * 1024; // 개발 서버가 읽는 본문 한도(8KB 검사는 handler가 따로 한다)
const API_DELAY_MS = readDelay(process.env.DEV_API_DELAY_MS);

// 연습용 전화번호(가짜). 실제 번호는 쓰지 않는다.
const DEV_PHONES = { geumi: "031-000-0000", mokgam: "031-000-0000" };

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
};

// 직원 흉내 화면·시험장 파일(이 목록에 있는 것만 내준다)
const DESK_FILES = {
  "/_dev/desk": "desk.html",
  "/_dev/desk.js": "desk.js",
  "/_dev/desk.css": "desk.css",
  "/_dev/play": "play.html",
  "/_dev/play.js": "play.js",
  "/_dev/play.css": "play.css",
  "/_dev/play-rules.mjs": "play-rules.mjs",
  "/_dev/play-board.js": "play-board.js",
  // 칠판 넣기 창이 브라우저에서 바로 쓰는 풀이 규칙(formatPhone·guessClasses). import 0개인 순수 모듈이라 그대로 내준다.
  "/_dev/lib/board-line.mjs": "../netlify/lib/board-line.mjs",
};

const store = createMemoryStore();
const handleApp = createHandler({ store, now: Date.now, config: { shopPhones: DEV_PHONES, allowedOrigins: [] } });
const devApi = createDevApi({ store, now: Date.now, phones: DEV_PHONES, baseUrl: `http://${HOST}:${PORT}` });

/* ───────── 작은 도구 ───────── */

// DEV_API_DELAY_MS 값 → 0 이상 정수(밀리초). 이상한 값이면 0(안 늦춤). 너무 길면 30초에서 자른다.
function readDelay(value) {
  const ms = Math.round(Number(value || 0));
  if (!Number.isFinite(ms) || ms <= 0) return 0;
  return Math.min(ms, 30 * 1000);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function sendText(res, status, text, headers = PAGE_HEADERS) {
  res.writeHead(status, { ...headers, "Content-Type": "text/plain; charset=utf-8" });
  res.end(text);
}

function sendJson(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(data));
}

// node:http의 본문(조각들)을 Buffer 하나로 모은다. 너무 크면 그만 읽는다.
async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_READ_BYTES) break;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

const SKIP_HEADERS = ["host", "connection", "content-length", "transfer-encoding"];

/* ───────── /api/app: node 요청 → 웹 표준 Request → handler → Response → node 응답 ───────── */

async function serveAppApi(req, res) {
  const url = `http://${req.headers.host || `${HOST}:${PORT}`}${req.url}`;
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) {
    // 길이·연결 머리말은 Request가 본문을 보고 스스로 정한다(옮기면 실제 본문과 어긋날 수 있다)
    if (SKIP_HEADERS.includes(name)) continue;
    if (typeof value === "string") headers.set(name, value);
  }
  const hasBody = req.method !== "GET" && req.method !== "HEAD";
  const body = hasBody ? await readBody(req) : undefined;
  const request = new Request(url, { method: req.method, headers, body });

  if (API_DELAY_MS > 0) await sleep(API_DELAY_MS); // 느린 인터넷 흉내(개발 서버에만 있음)
  const response = await handleApp(request, { ip: req.socket.remoteAddress });
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(await response.text());
}

/* ───────── /_dev/api ───────── */

async function serveDevApi(req, res) {
  if (req.method !== "POST") return sendJson(res, 405, { error: "method" });
  let body;
  try {
    body = JSON.parse((await readBody(req)).toString("utf8"));
  } catch {
    return sendJson(res, 400, { error: "bad_request" });
  }
  const { status, data } = await devApi.run(body);
  sendJson(res, status, data);
}

/* ───────── 정적 파일 ───────── */

async function sendFile(res, file, headers) {
  try {
    const info = await stat(file);
    if (!info.isFile()) throw new Error("not a file");
    res.writeHead(200, { ...headers, "Content-Type": TYPES[extname(file)] || "application/octet-stream" });
    res.end(await readFile(file));
  } catch {
    sendText(res, 404, "not found", headers);
  }
}

// public/ 밖의 파일은 절대 내주지 않는다(../ 로 빠져나가기 막기)
async function servePublic(pathname, res, fetchDest) {
  let relative;
  try {
    relative = decodeURIComponent(pathname);
  } catch {
    return sendText(res, 400, "bad path");
  }
  if (relative.endsWith("/")) relative += "index.html";
  const file = normalize(join(PUBLIC_DIR, relative));
  if (!file.startsWith(PUBLIC_DIR + sep)) return sendText(res, 403, "forbidden");
  await sendFile(res, file, devHeadersFor(pathname, fetchDest));
}

/* ───────── 길 나누기 ───────── */

async function route(req, res) {
  const { pathname } = new URL(req.url, `http://${HOST}`);
  if (pathname === "/api/app") return serveAppApi(req, res);
  if (pathname === "/_dev/api") return serveDevApi(req, res);
  if (Object.hasOwn(DESK_FILES, pathname)) return sendFile(res, join(DEV_DIR, DESK_FILES[pathname]), PAGE_HEADERS);
  return servePublic(pathname, res, req.headers["sec-fetch-dest"]);
}

const server = createServer((req, res) => {
  route(req, res).catch((err) => {
    console.error(err);
    if (!res.headersSent) sendText(res, 500, "server error");
  });
});

const practice = await seedPractice(devApi, Date.now());
const boardRows = await seedBoard(devApi, "geumi"); // 오늘 칠판 연습 줄 6개(금이점 — 세차장)

server.listen(PORT, HOST, () => {
  console.log(`카토리 손님 앱 개발 서버: http://${HOST}:${PORT}`);
  console.log(`직원 흉내 화면:         http://${HOST}:${PORT}/_dev/desk`);
  console.log(`시험장(직원+손님 나란히): http://${HOST}:${PORT}/_dev/play`);
  console.log(`견본:                   http://${HOST}:${PORT}/t/#sample`);
  if (API_DELAY_MS > 0) console.log(`/api/app 답을 ${API_DELAY_MS}ms 늦게 줍니다(DEV_API_DELAY_MS)`);
  console.log("연습 건:");
  for (const item of practice) console.log(`  ${item.car.padEnd(8)} ${item.link}`);
  console.log(`오늘 칠판 연습 줄 ${boardRows.length}개(금이점): ${boardRows.map((row) => row.car).join(", ")}`);
});
