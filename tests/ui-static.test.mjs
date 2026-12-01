// public/ 정적 검사: 서버 CSP(default-src 'self'; script-src 'self'; style-src 'self' ...)에
// 걸릴 만한 것, 바깥 주소, 금지어, 진짜처럼 보이는 전화번호가 없는지 파일을 직접 읽어서 본다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const PUBLIC = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'public');

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

const files = walk(PUBLIC);
const byExt = (...exts) => files.filter((path) => exts.includes(extname(path)));
const read = (path) => readFileSync(path, 'utf8');
const name = (path) => relative(PUBLIC, path);

const htmlFiles = byExt('.html');
const jsFiles = byExt('.mjs', '.js');
const cssFiles = byExt('.css');
const textFiles = byExt('.html', '.mjs', '.js', '.css', '.svg', '.webmanifest', '.txt');

const FORBIDDEN = [
  '최고', '최저가', '가장 싼', '전국에서 가장', '보장', '보상', '무제한',
  '모든 부담', '부담 ZERO', '책임집니다', '추가 비용 걱정 없이', '사고 걱정 없는', '면책금 0원',
];

// 손님 화면에 쓰지 않는 말: 전화번호를 저장·보관한다는 이야기
const NO_PHONE_STORAGE_TALK = /(전화번호|휴대폰\s*번호|연락처)[^\n]{0,20}(저장|보관|지워|삭제)/;

test('필요한 파일이 다 있다', () => {
  for (const path of ['index.html', 't/index.html', '404.html', 'robots.txt', 'manifest.webmanifest']) {
    assert.ok(existsSync(join(PUBLIC, path)), path);
  }
});

test('모든 HTML에 lang="ko"와 viewport', () => {
  assert.ok(htmlFiles.length >= 3);
  for (const path of htmlFiles) {
    const html = read(path);
    assert.match(html, /<html[^>]*\slang="ko"/, name(path));
    assert.match(html, /<meta[^>]+name="viewport"[^>]+width=device-width/, name(path));
    assert.doesNotMatch(html, /user-scalable\s*=\s*no|maximum-scale\s*=\s*1\b/, `${name(path)}: 확대를 막지 않는다`);
  }
});

test('인라인 스크립트가 없다(모든 script는 src만, 내용은 비어 있음)', () => {
  for (const path of htmlFiles) {
    const html = read(path);
    for (const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
      assert.match(match[1], /\ssrc="[^"]+"/, `${name(path)}: src 없는 script`);
      assert.equal(match[2].trim(), '', `${name(path)}: script 안에 내용이 있음`);
    }
  }
});

test('인라인 스타일·이벤트 속성이 없다(style=, <style>, onclick= 등)', () => {
  for (const path of htmlFiles) {
    const html = read(path);
    assert.doesNotMatch(html, /\sstyle\s*=/i, `${name(path)}: style= 속성`);
    assert.doesNotMatch(html, /<style\b/i, `${name(path)}: <style> 태그`);
    assert.doesNotMatch(html, /<[^>]+\son[a-z]+\s*=/i, `${name(path)}: on...= 이벤트 속성`);
    assert.doesNotMatch(html, /javascript:/i, `${name(path)}: javascript: 주소`);
  }
});

test('HTML이 바깥 주소를 부르지 않고, 부르는 파일은 다 있다', () => {
  for (const path of htmlFiles) {
    const html = read(path);
    for (const match of html.matchAll(/\s(?:src|href)="([^"]*)"/gi)) {
      const url = match[1];
      assert.doesNotMatch(url, /^(?:[a-z]+:)?\/\//i, `${name(path)}: 바깥 주소 ${url}`);
      if (url.startsWith('tel:') || url.startsWith('#')) continue;
      assert.ok(url.startsWith('/'), `${name(path)}: 주소는 /로 시작 ${url}`);
      const local = url.split(/[?#]/)[0];
      const target = local.endsWith('/') ? join(PUBLIC, local, 'index.html') : join(PUBLIC, local);
      assert.ok(existsSync(target), `${name(path)}: 없는 파일 ${url}`);
    }
  }
});

test('CSS가 바깥 자원을 부르지 않는다', () => {
  for (const path of cssFiles) {
    const css = read(path);
    assert.doesNotMatch(css, /@import/i, name(path));
    assert.doesNotMatch(css, /url\(\s*["']?(?:https?:)?\/\//i, name(path));
  }
});

test('JS: innerHTML·eval이 없고, 바깥 주소가 없고, import는 같은 폴더 파일만', () => {
  for (const path of jsFiles) {
    const js = read(path);
    // 주석은 빼고 검사한다(주석에서 "innerHTML 금지"라고 설명하는 건 괜찮다).
    const code = js.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\s\/\/.*$/gm, '');
    assert.doesNotMatch(code, /\.(?:innerHTML|outerHTML)\s*=|insertAdjacentHTML|document\.write|\beval\(|new Function\(/, name(path));
    assert.doesNotMatch(code, /https?:\/\//, `${name(path)}: 바깥 주소`);
    for (const match of code.matchAll(/\bfrom\s+['"]([^'"]+)['"]/g)) {
      assert.ok(match[1].startsWith('./'), `${name(path)}: import ${match[1]}`);
      assert.ok(existsSync(join(dirname(path), match[1])), `${name(path)}: 없는 모듈 ${match[1]}`);
    }
  }
});

test('금지어가 없다', () => {
  for (const path of textFiles) {
    const text = read(path);
    for (const word of FORBIDDEN) {
      assert.ok(!text.includes(word), `${name(path)}: "${word}"`);
    }
  }
});

test('손님 화면 글에 전화번호를 저장한다는 이야기가 없다', () => {
  for (const path of [...htmlFiles, ...jsFiles]) {
    assert.doesNotMatch(read(path), NO_PHONE_STORAGE_TALK, name(path));
  }
});

test('진행 화면: 안내·계좌 카드와 오시는 길 자리가 있고, 처음엔 숨어 있다', () => {
  const html = read(join(PUBLIC, 't', 'index.html'));
  for (const id of ['guide', 'pay', 'map', 'progress']) assert.match(html, new RegExp(`id="${id}"`), id);
  assert.match(html, /id="guide"[^>]*hidden/);
  assert.match(html, /id="pay"[^>]*hidden/);
  assert.match(html, /id="map"[^>]*rel="noopener noreferrer"[^>]*hidden/);
  assert.match(html, /계좌번호 복사/);
  const js = read(join(PUBLIC, 'assets', 'track-page.mjs'));
  assert.match(js, /navigator\.clipboard/);
  assert.match(js, /길게 눌러 복사해 주세요/, '복사가 안 되면 쉬운 말로 알린다');
});

test('전화번호는 예시 번호(031-000-0000)만', () => {
  for (const path of textFiles) {
    for (const match of read(path).matchAll(/\b0\d{1,2}-?\d{3,4}-?\d{4}\b/g)) {
      assert.equal(match[0], '031-000-0000', `${name(path)}: ${match[0]}`);
    }
  }
});

test('manifest: 이름 카토리, standalone, 시작 주소 /', () => {
  const manifest = JSON.parse(read(join(PUBLIC, 'manifest.webmanifest')));
  assert.equal(manifest.name, '카토리');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, '/');
  for (const icon of manifest.icons) assert.ok(existsSync(join(PUBLIC, icon.src)), icon.src);
});

test('robots.txt는 전부 막는다', () => {
  const robots = read(join(PUBLIC, 'robots.txt'));
  assert.match(robots, /User-agent:\s*\*/);
  assert.match(robots, /^Disallow:\s*\/\s*$/m);
});

test('진행 화면에 꼭 있어야 할 접근성 장치', () => {
  const html = read(join(PUBLIC, 't', 'index.html'));
  assert.match(html, /id="headline"[^>]*aria-live="polite"/, '큰 한 줄이 aria-live');
  assert.match(html, /<ol class="steps"[^>]*aria-label=/, '단계 막대는 이름 있는 순서 목록');
  assert.match(html, /class="seg-check"/, '지난 단계엔 체크 모양(색만으로 구분하지 않기)');
  const js = read(join(PUBLIC, 'assets', 'track-page.mjs'));
  assert.match(js, /aria-current', 'step'/);
  assert.match(js, /visibilitychange/);
  assert.match(js, /history\.replaceState/);
  const css = read(join(PUBLIC, 'assets', 'app.css'));
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.match(css, /prefers-color-scheme:\s*dark/);
  assert.match(css, /safe-area-inset-bottom/);
  assert.match(css, /word-break:\s*keep-all/);
  assert.match(css, /:focus-visible/);
});

test('진행 화면: 가게 주소 줄·감사 인사 카드·리뷰 버튼 자리가 있고, 처음엔 숨어 있다', () => {
  const html = read(join(PUBLIC, 't', 'index.html'));
  assert.match(html, /id="addr"[^>]*hidden/);
  assert.match(html, /id="thanks"[^>]*hidden/);
  assert.match(html, /id="review"[^>]*target="_blank"[^>]*rel="noopener noreferrer"[^>]*hidden/);
  assert.match(html, /리뷰 남기기/);
  const js = read(join(PUBLIC, 'assets', 'track-page.mjs'));
  assert.match(js, /\$\('addr'\)|setText\('addr'/, '주소는 textContent로 넣는다');
  assert.match(js, /review\.href = view\.reviewUrl/);
});
