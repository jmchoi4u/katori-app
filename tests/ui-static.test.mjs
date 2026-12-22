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
// 진행 화면의 모양은 함께 쓰는 app.css와 그 화면만 쓰는 track.css에 나뉘어 있다. 둘을 이어서 검사한다.
const readCss = () => ['app.css', 'track.css'].map((file) => read(join(PUBLIC, 'assets', file))).join('\n');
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

// 눌러서 옮겨 가기만 하는 바깥 링크. 화면을 열 때 부르는 주소가 아니라서 손님 정보가 나가지 않는다. 늘릴 때는 여기에 적는다.
const OUTSIDE_LINKS = [
  'https://m.place.naver.com/place/1026087036/review/visitor',
  'https://cartory.kr/#channels',
];

test('바깥으로 옮겨 가는 링크는 정해 둔 두 곳뿐이고, 새 창으로 열며 어디서 왔는지 알리지 않는다', () => {
  const links = htmlFiles.flatMap((path) => read(path).match(/<a\b[^>]*href="https?:[^>]*>/gi) ?? []);
  assert.deepEqual(links.map((tag) => tag.match(/href="([^"]*)"/)[1]).sort(), [...OUTSIDE_LINKS].sort());
  for (const tag of links) assert.match(tag, /target="_blank" rel="noopener noreferrer"/);
});

test('HTML이 바깥 주소를 부르지 않고, 부르는 파일은 다 있다', () => {
  for (const path of htmlFiles) {
    const html = OUTSIDE_LINKS.reduce((text, url) => text.replaceAll(`<a href="${url}"`, '<a'), read(path));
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
  assert.match(html, /id="pay-copy"[^>]*hidden/, '복사 타일도 계좌가 있을 때만');
  assert.match(html, /계좌 복사/);
  const js = read(join(PUBLIC, 'assets', 'track-page.mjs'));
  assert.match(js, /navigator\.clipboard/);
  assert.match(js, /계좌번호를 길게 누르면 복사할 수 있어요/, '복사가 안 되면 쉬운 말로 알린다');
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
  const css = read(join(PUBLIC, 'assets', 'app.css')); // 모든 화면이 쓰는 파일 하나만으로도 지켜져야 한다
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

// ── 손님 만족 개편 (2026-12-22) ──

test('진행 화면: 카드 사이에 간격이 있다(붙어 보이지 않게)', () => {
  const css = readCss();
  const rule = css.match(/\.view-track\s*\{([^}]*)\}/)?.[1] ?? '';
  assert.match(rule, /display:\s*flex/);
  assert.match(rule, /gap:\s*\d+px/);
});

test('진행 화면: 찾으러 올 때 필요한 계좌·안내가 진행 순서·사진보다 먼저 나온다', () => {
  const html = read(join(PUBLIC, 't', 'index.html'));
  // 주소·문 번호·계좌·리뷰는 패스(hero) 안. 누르는 버튼 줄(dock)은 늘 화면 아래라 글의 맨 끝에 둔다
  const order = ['hero', 'addr', 'door-wrap', 'pay', 'thanks', 'note', 'guide', 'timeline-card', 'trust', 'dock'].map((id) => html.indexOf(`id="${id}"`));
  assert.ok(order.every((at) => at > 0), String(order));
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
});

test('아래 고정 버튼이 마지막 내용을 덮지 않는다(높이를 숫자로 짐작하지 않고 sticky로)', () => {
  const css = readCss();
  const rule = css.match(/\n\.dock\s*\{([^}]*)\}/)?.[1] ?? '';
  assert.match(rule, /position:\s*sticky/);
});

test('다시 확인 버튼은 확인 중에도 초점을 잃지 않는다(disabled를 쓰지 않는다)', () => {
  const js = read(join(PUBLIC, 'assets', 'track-page.mjs'));
  assert.doesNotMatch(js, /\.disabled\s*=/);
  assert.match(js, /aria-disabled/);
});

// ── 진행 화면: 검토에서 찾은 문제 (2026-12-22) ──

test('본문 바로가기를 눌러도 주소의 토큰(#…)이 바뀌지 않는다 — 바뀌면 "링크를 한 번 더 눌러 주세요"가 뜬다', () => {
  const js = readFileSync(join(PUBLIC, 'assets', 'track-page.mjs'), 'utf8');
  assert.match(js, /querySelector\('\.skip'\)\.addEventListener\('click'[\s\S]{0,120}preventDefault\(\)/);
  const page = readFileSync(join(PUBLIC, 't', 'index.html'), 'utf8');
  assert.match(page, /<main class="main" id="main" tabindex="-1">/);
});

test('저절로 확인하는 중에 "다시 확인"을 눌러도 무시하지 않고 그 요청에 붙인다', () => {
  const js = readFileSync(join(PUBLIC, 'assets', 'track-page.mjs'), 'utf8');
  const body = js.slice(js.indexOf('async function checkNow('), js.indexOf('function handleResult('));
  assert.ok(body.indexOf('state.byHand = true') < body.indexOf('if (state.busy) return'), '누른 것을 먼저 기억한다');
});

test('자판으로 옮겨 간 버튼이 아래 고정 버튼 뒤에 숨지 않는다', () => {
  const css = readCss();
  assert.match(css, /\nhtml \{[^}]*scroll-padding-bottom:/);
});

test('사고수리 손님에게는 감사 카드에서도 광택 작업 사진을 숨기고, 기록이 없으면 진행 순서 카드도 숨긴다', () => {
  const js = readFileSync(join(PUBLIC, 'assets', 'track-page.mjs'), 'utf8');
  assert.match(js, /\$\('thanks-photo'\)\.hidden = !view\.trustPhoto/);
  assert.match(js, /\$\('timeline-card'\)\.hidden = !view\.timeline\.length/);
});

test('첫 요청이 실패해 저장본을 보여 주는 중이면, 다시 물을 때도 since 없이 물어 계좌·문 번호를 받는다', () => {
  // 저장본에는 계좌·문 번호가 없다. since를 보내면 서버가 "바뀐 것 없음"이라고만 해서 카드가 영영 안 나온다.
  const js = readFileSync(join(PUBLIC, 'assets', 'track-page.mjs'), 'utf8');
  const body = js.slice(js.indexOf('function sinceForNext('), js.indexOf('function handleResult('));
  assert.match(js, /const since = sinceForNext\(\);/);
  assert.match(body, /state\.fromSaved \? sinceForSnapshot\(state\.track\)/);
  const show = js.slice(js.indexOf('function showSnapshot('), js.indexOf('async function checkNow('));
  assert.match(show, /state\.fromSaved = true;/, '저장본을 그릴 때 표시해 두지 않으면 위 규칙이 안 걸린다');
  assert.match(js, /if \(result\.type === 'track' \|\| result\.type === 'unchanged'\) state\.fromSaved = false;/);
});

// 손님 화면에 쓰지 않는 말(2026-12-22 재민: 손님이 만족하게 부정적인 표현은 싹 없애기).
// "예약이 취소됐어요"는 손님이 꼭 알아야 하는 사실이라 막지 않는다. 직원이 직접 쓴 한마디·이용 안내도 여기서 볼 수 없다.
const NEGATIVE_WORDS = /늦어|늦게|지연|더 걸리|끊겼|어려워요|없어요|못했|안 됐|안 되면|문제가|늘어나면|몰렸|지났어요|비어 있어요|죄송|불편/;

// 주석은 손님에게 안 보이니 뺀다.
const withoutComments = (text) => text
  .replace(/<!--[\s\S]*?-->/g, '')
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/(^|\s)\/\/.*$/gm, '');

test('손님 화면 글에 부정적인 표현이 없다', () => {
  const pages = ['index.html', '404.html', 't/index.html'];
  const scripts = readdirSync(join(PUBLIC, 'assets')).filter((name) => name.endsWith('.mjs')).map((name) => `assets/${name}`);
  assert.ok(scripts.length >= 4, '검사할 파일을 찾았다');
  for (const name of [...pages, ...scripts]) {
    const lines = withoutComments(readFileSync(join(PUBLIC, name), 'utf8')).split('\n');
    assert.deepEqual(lines.filter((line) => NEGATIVE_WORDS.test(line)).map((line) => line.trim()), [], name);
  }
});

// ── 한눈에 보는 패스 (2026-12-22) ──

test('움직임은 transform·opacity만 쓴다(폰이 버벅이지 않게)', () => {
  const css = withoutComments(readCss());
  const frames = [...css.matchAll(/@keyframes\s+([\w-]+)\s*\{((?:[^{}]*\{[^{}]*\})*)\s*\}/g)];
  assert.ok(frames.length >= 5, '검사할 움직임을 찾았다');
  for (const [, frameName, body] of frames) {
    for (const [, property] of body.matchAll(/([\w-]+)\s*:/g)) {
      assert.ok(['transform', 'opacity'].includes(property), `${frameName}: ${property}`);
    }
  }
});

test('같은 단계를 두 번 늘어놓지 않는다: 단계 줄은 작업 중에만 보이고, 진행 순서는 접어 둔다', () => {
  const html = read(join(PUBLIC, 't', 'index.html'));
  const js = read(join(PUBLIC, 'assets', 'track-page.mjs'));
  assert.match(html, /<details class="more-row" id="timeline-card">/, 'open 없이 접힌 채로');
  assert.match(js, /\$\('progress'\)\.hidden = !view\.showProgress \|\| view\.state !== 'working'/);
});

test('큰 숫자는 눈으로만 보고, 화면 읽기 프로그램은 온전한 문장을 읽는다', () => {
  const html = read(join(PUBLIC, 't', 'index.html'));
  const js = read(join(PUBLIC, 'assets', 'track-page.mjs'));
  assert.match(html, /id="eta-big" aria-hidden="true"/);
  assert.match(js, /setText\('eta-when', view\.etaWhen\)/);
  assert.match(html, /<svg class="scene" aria-hidden="true"/, '차 그림은 꾸밈이라 읽지 않는다');
});

// ── 최종판: 버튼 줄·문 번호·차 모양 그림 (2026-12-22) ──

test('진행 화면만 쓰는 모양(track.css)은 진행 화면에서만, 함께 쓰는 모양(app.css) 다음에 불러온다', () => {
  const linksOf = (page) => [...read(join(PUBLIC, page)).matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map((found) => found[1]);
  assert.deepEqual(linksOf('t/index.html'), ['/assets/app.css', '/assets/track.css']);
  assert.deepEqual(linksOf('index.html'), ['/assets/app.css']);
  assert.deepEqual(linksOf('404.html'), ['/assets/app.css']);
});

test('누르는 것은 화면 아래 버튼 줄에 모여 있고, 문 번호는 누르는 것이 아니라 읽는 글이다', () => {
  const html = read(join(PUBLIC, 't', 'index.html'));
  const dock = html.slice(html.indexOf('<footer class="dock"'), html.indexOf('</footer>'));
  assert.match(dock, /<a class="btn" id="call"[^>]*hidden>/);
  assert.match(dock, /<a class="btn" id="map"[^>]*hidden>/);
  assert.match(dock, /<button class="btn" type="button" id="pay-copy" hidden>/);
  assert.doesNotMatch(dock, /문 번호|door/);
  const pressable = [...html.matchAll(/<(button|a)\b[\s\S]*?<\/\1>/g)].map((found) => found[0]);
  assert.ok(pressable.length >= 5, '검사할 버튼을 찾았다');
  assert.ok(pressable.every((text) => !text.includes('door-code')), '문 번호가 버튼 안에 있지 않다');
});

test('다시 확인 버튼에는 그림만이 아니라 글자가 있다', () => {
  const html = read(join(PUBLIC, 't', 'index.html'));
  assert.match(html, /id="refresh"[^>]*>(?:(?!<\/button>)[\s\S])*<span>다시 확인<\/span>/);
});

test('차 모양 셋(승용차·suv·승합차)마다 차체·유리·거품 그림이 다 있다', () => {
  const html = read(join(PUBLIC, 't', 'index.html'));
  const parts = [...new Set([...html.matchAll(/data-part="([^"]*)"/g)].map((found) => found[1]))];
  assert.deepEqual(parts.sort(), ['', '-foam', '-trim']);
  for (const shape of ['sedan', 'suv', 'van']) {
    for (const part of parts) assert.ok(html.includes(` id="${shape}${part}"`), shape + part);
  }
});

test('다 됐을 때의 카드는 처음부터 노란색이다(검은 화면에서 바뀌지 않는다)', () => {
  const rule = readCss().match(/\n\.hero\[data-state="ready"\] \{([^}]*)\}/)?.[1] ?? '';
  assert.match(rule, /--pass: var\(--gold\)/);
  assert.doesNotMatch(readCss() + read(join(PUBLIC, 'assets', 'track-page.mjs')), /is-reveal/);
});

// ── 최종 검토에서 찾은 문제 (2026-12-22) ──

test('계좌 칸은 늘 한 줄을 다 쓴다(보통 칸 규칙에 져서 계좌번호가 두세 줄로 꺾이지 않는다)', () => {
  const css = withoutComments(readCss());
  const flexOf = (selector) => {
    const at = css.search(new RegExp(`(?:^|[\\s,])${selector.replaceAll('.', '\\.')}\\s*[,{]`, 'm'));
    return { at, flex: css.slice(at).match(/\{[^}]*?flex:\s*([^;]+);/)?.[1] };
  };
  const [plain, wide, strong] = ['.field', '.field-wide', '.field.field-wide'].map(flexOf);
  const winner = strong.at >= 0 ? strong : wide;
  assert.equal(winner.flex, '1 0 100%');
  assert.ok(strong.at >= 0 || wide.at > plain.at, '나중에 나오거나 더 자세한 규칙이 이긴다');
});

test('버튼 순서가 바뀌어도 초점이 있는 버튼은 옮기지 않는다(옮기면 초점이 맨 위로 튄다)', () => {
  const js = read(join(PUBLIC, 'assets', 'track-page.mjs'));
  const body = js.slice(js.indexOf('function placeButtons('), js.indexOf('function renderDock('));
  assert.match(body, /indexOf\(document\.activeElement\)/);
  const dock = js.slice(js.indexOf('function renderDock('));
  const dockBody = dock.slice(0, dock.indexOf('\n}'));
  assert.match(dockBody, /placeButtons\(/);
  assert.doesNotMatch(dockBody, /\.(?:prepend|append|replaceChildren)\(/, '통째로 다시 넣지 않는다');
});

test('복사 버튼은 잠깐 "복사했어요"였다가 원래 이름으로 돌아온다', () => {
  const js = read(join(PUBLIC, 'assets', 'track-page.mjs'));
  const body = js.slice(js.indexOf('function showCopied('), js.indexOf('function renderThanks('));
  assert.match(js, /const COPIED_LABEL_MS = \d[\d *]*;/);
  assert.match(body, /setTimeout\([\s\S]*'계좌 복사'[\s\S]*COPIED_LABEL_MS\)/);
});

test('큰 글자에서 사진 이름표를 사진 아래로 내려도 사진의 어두운 그늘에 덮이지 않는다', () => {
  const rule = withoutComments(readCss()).match(/@container[^{]*\{\s*\.trust-figure \.photo-tag \{([^}]*)\}/)?.[1];
  assert.match(rule, /position:\s*relative/, 'static이면 z-index가 듣지 않아 그늘이 글을 덮는다');
});

test('차 그림의 장면마다 보여 줄 조각이 있다(장면 이름만 있고 그림이 빠지지 않게)', () => {
  const html = read(join(PUBLIC, 't', 'index.html'));
  const css = readCss();
  for (const scene of ['road', 'wait', 'foam', 'wipe', 'film', 'gloss', 'lift', 'spray', 'check', 'shine', 'ready', 'bye', 'again']) {
    const parts = [...css.matchAll(new RegExp(`\\.hero\\[data-scene="${scene}"\\] \\.(fx-[a-z]+)`, 'g'))].map((found) => found[1]);
    assert.ok(parts.length >= 1, `${scene}: 켜는 조각이 없다`);
    for (const part of parts) assert.match(html, new RegExp(`class="fx ${part}[ "]`), `${scene}: ${part}`);
  }
});

// iOS 16.3 이하 사파리는 정규식 뒤돌아보기를 못 읽어서, 하나만 있어도 파일 전체가 안 열린다(손님은 빈 화면을 본다).
test('손님 화면 스크립트에 오래된 아이폰이 못 읽는 정규식(뒤돌아보기)이 없다', () => {
  const scripts = readdirSync(join(PUBLIC, 'assets')).filter((name) => name.endsWith('.mjs'));
  assert.ok(scripts.length >= 4, '검사할 파일을 찾았다');
  for (const name of scripts) {
    assert.doesNotMatch(readFileSync(join(PUBLIC, 'assets', name), 'utf8'), /\(\?<[!=]/, name);
  }
});
