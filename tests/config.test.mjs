/* 설정 파일 테스트 — package.json 약속, netlify.toml과 개발 서버의 머리말이 같은지,
 * 그리고 코드·문서에 실제 전화번호처럼 보이는 값이 없는지. */

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { PAGE_HEADERS, TRACK_PAGE_HEADERS, headersForPath } from "../_dev/headers.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const readText = (path) => readFile(join(ROOT, path), "utf8");

/* netlify.toml의 [[headers]] 칸을 { "/*": { 이름: 값 } } 모양으로 읽는다.
 * 완전한 TOML 해석기가 아니라, 이 레포가 쓰는 단순한 모양만 읽는다. */
function readTomlHeaders(toml) {
  const result = {};
  let currentPath = null;
  for (const line of toml.split("\n")) {
    const pathMatch = line.match(/^\s*for\s*=\s*"([^"]+)"/);
    if (pathMatch) {
      currentPath = pathMatch[1];
      result[currentPath] = {};
      continue;
    }
    if (line.trim().startsWith("[") && !line.includes("headers.values")) {
      if (!line.includes("[[headers]]")) currentPath = null;
      continue;
    }
    const valueMatch = line.match(/^\s*([A-Za-z-]+)\s*=\s*"(.*)"\s*$/);
    if (currentPath && valueMatch) result[currentPath][valueMatch[1]] = valueMatch[2];
  }
  return result;
}

test("package.json: 의존성 0개, module, private, node 22 이상, 스크립트", async () => {
  const pkg = JSON.parse(await readText("package.json"));
  assert.equal(pkg.type, "module");
  assert.equal(pkg.private, true);
  assert.equal(pkg.engines.node, ">=22");
  assert.equal(pkg.dependencies, undefined);
  assert.equal(pkg.devDependencies, undefined);
  assert.equal(pkg.scripts.start, "node _dev/server.mjs");
  assert.equal(pkg.scripts.test, "node --test \"tests/*.test.mjs\"");
});

test("netlify.toml과 개발 서버의 머리말이 같다", async () => {
  const headers = readTomlHeaders(await readText("netlify.toml"));
  assert.deepEqual(headers["/*"], PAGE_HEADERS);
  assert.deepEqual(headers["/t/*"], TRACK_PAGE_HEADERS);
  // 진행 화면 HTML은 no-store가 아니다(뒤로 가기 캐시가 되게). API의 no-store는 handler 테스트가 지킨다.
  assert.equal(headersForPath("/t/")["Cache-Control"], "no-cache");
  assert.equal(headersForPath("/")["Cache-Control"], undefined);
});

test("netlify.toml: 빌드 설정과 /api/app 연결", async () => {
  const toml = await readText("netlify.toml");
  assert.match(toml, /publish = "public"/);
  assert.match(toml, /functions = "netlify\/functions"/);
  assert.match(toml, /command = "npm test"/);
  assert.match(toml, /NODE_VERSION = "22"/);
  assert.match(toml, /from = "\/api\/app"\s+to = "\/\.netlify\/functions\/app"/);
});

// 내가 만든 파일들(public/·ui 테스트는 다른 손 것이라 뺀다)
async function serverFiles() {
  const dirs = ["netlify/lib", "netlify/functions", "_dev", "tests"];
  const files = ["README.md", "netlify.toml", "package.json"];
  for (const dir of dirs) {
    for (const name of await readdir(join(ROOT, dir))) {
      if (dir === "tests" && name.startsWith("ui-")) continue;
      files.push(join(dir, name));
    }
  }
  return files;
}

test("코드·문서에 실제처럼 보이는 전화번호가 없다(연습 번호 031-000-0000만)", async () => {
  // 0으로 시작하고 하이픈으로 나뉜 전화 모양. 가운데·끝이 0으로만 된 연습 번호는 뺀다.
  const phoneLike = /\b0\d{1,2}-\d{3,4}-\d{4}\b/g;
  for (const file of await serverFiles()) {
    let text;
    try {
      text = await readText(file);
    } catch {
      continue; // README가 아직 없을 때 등
    }
    const found = (text.match(phoneLike) || []).filter((phone) => !/^0\d{1,2}-0+-0+$/.test(phone));
    assert.deepEqual(found, [], file);
  }
});
