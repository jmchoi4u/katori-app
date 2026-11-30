// modulepreload 목록 시험 — HTML <head>에 적은 modulepreload가 그 페이지의 실제 import(줄줄이 전부)와 같은지.
// 어긋나면: 빠진 모듈은 늦게 받고(느려짐), 남는 모듈은 쓸데없이 받는다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const PUBLIC = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'public');
const read = (path) => readFileSync(path, 'utf8');

// 주석을 뺀 코드에서 `from './x.mjs'`를 찾는다.
function importsOf(file) {
  const code = read(file).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  return [...code.matchAll(/\bfrom\s+['"](\.\/[^'"]+)['"]/g)].map((m) => join(dirname(file), m[1]));
}

// 시작 모듈에서 출발해 import를 끝까지 따라간 모듈 전부(시작 모듈 포함)
function moduleGraph(entryFile) {
  const seen = new Set();
  const visit = (file) => {
    if (seen.has(file)) return;
    seen.add(file);
    importsOf(file).forEach(visit);
  };
  visit(entryFile);
  return seen;
}

const toUrl = (file) => '/' + relative(PUBLIC, file).split('\\').join('/');

function check(htmlPath) {
  const html = read(join(PUBLIC, htmlPath));
  const entries = [...html.matchAll(/<script\b[^>]*type="module"[^>]*src="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(entries.length, 1, `${htmlPath}: 모듈 script 하나`);
  const expected = [...moduleGraph(join(PUBLIC, entries[0]))].map(toUrl).sort();
  const preloads = [...html.matchAll(/<link\b[^>]*rel="modulepreload"[^>]*href="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual([...preloads].sort(), expected, `${htmlPath}: modulepreload 목록`);
  assert.equal(new Set(preloads).size, preloads.length, `${htmlPath}: 같은 줄이 두 번`);
  // 미리 받기는 <head> 안, 스타일시트보다 앞(가장 먼저 받기 시작하게)
  const head = html.slice(0, html.indexOf('</head>'));
  assert.ok(preloads.every((url) => head.includes(`href="${url}"`)), `${htmlPath}: head 안`);
  assert.ok(head.indexOf('modulepreload') < head.indexOf('rel="stylesheet"'), `${htmlPath}: 스타일시트보다 앞`);
}

test('진행 화면(/t/): modulepreload가 track-page.mjs의 import 전부와 같다', () => {
  check('t/index.html');
});

test('내 차 목록(/): modulepreload가 home-page.mjs의 import 전부와 같다', () => {
  check('index.html');
});
