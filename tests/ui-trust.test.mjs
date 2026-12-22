// 진행 화면의 실제 작업 사진 카드 (2026-12-15) — 손님이 "진짜 가게가 내 차를 맡았다"를 한눈에 믿게.
// 사진은 이 사이트 안에만(CSP img-src 'self'), 위치·카메라 정보(EXIF) 없이, 가볍게.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const PUBLIC = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'public');
const html = readFileSync(join(PUBLIC, 't', 'index.html'), 'utf8');
const PHOTO_MAX_BYTES = 120 * 1024; // 폰 데이터로도 바로 뜨게

const imgs = [...html.matchAll(/<img\b[^>]*>/g)].map((m) => m[0]);
const attr = (tag, key) => tag.match(new RegExp(`\\s${key}="([^"]*)"`))?.[1];

test('진행 화면에 작업 사진 카드와 약속 3줄이 있다', () => {
  // 준비·실행
  const card = html.match(/<section class="card trust-card"[\s\S]*?<\/section>/)?.[0] ?? '';
  // 확인
  assert.ok(card, 'trust-card 가 있다');
  assert.match(card, /<img\b[^>]*src="\/assets\/photos\/[^"]+\.webp"/);
  assert.equal([...card.matchAll(/<li\b/g)].length, 3, '약속은 3줄');
});

test('찾아간 뒤 화면에도 작업 사진이 있고, 처음엔 숨어 있다', () => {
  // 준비·실행
  const photo = imgs.find((tag) => attr(tag, 'id') === 'thanks-photo') ?? '';
  // 확인
  assert.match(photo, /src="\/assets\/photos\/[^"]+\.webp"/);
  assert.match(photo, /\shidden>$/);
});

test('사진마다 설명(alt)·크기(width·height)가 있고, 늦게 받기(lazy)다', () => {
  // 준비
  const photos = imgs.filter((tag) => attr(tag, 'src')?.startsWith('/assets/photos/'));
  // 실행·확인
  assert.ok(photos.length >= 2);
  for (const tag of photos) {
    assert.ok((attr(tag, 'alt') ?? '').length >= 5, `alt: ${tag}`);
    assert.match(attr(tag, 'width') ?? '', /^\d+$/, `width: ${tag}`);
    assert.match(attr(tag, 'height') ?? '', /^\d+$/, `height: ${tag}`);
    assert.equal(attr(tag, 'loading'), 'lazy');
  }
});

test('사진 파일은 이 사이트 안에 있고, 가볍고, 위치·카메라 정보(EXIF·XMP)가 없다', () => {
  // 준비
  const srcs = [...new Set(imgs.map((tag) => attr(tag, 'src')).filter((s) => s?.startsWith('/assets/photos/')))];
  // 실행·확인
  for (const src of srcs) {
    const path = join(PUBLIC, src);
    assert.ok(existsSync(path), src);
    assert.ok(statSync(path).size <= PHOTO_MAX_BYTES, `${src}: ${statSync(path).size} bytes`);
    const head = readFileSync(path).toString('latin1');
    assert.ok(head.startsWith('RIFF') && head.slice(8, 12) === 'WEBP', `${src}: webp`);
    assert.ok(!head.includes('EXIF') && !head.includes('XMP '), `${src}: 정보 조각이 남아 있다`);
  }
});

test('작업 사진 카드는 예약·진행 중에만 보인다 — 다 됐을 때 계좌·문 번호를 가리지 않게', () => {
  // 준비
  const js = readFileSync(join(PUBLIC, 'assets', 'track-page.mjs'), 'utf8');
  // 실행·확인
  assert.match(js, /\$\('trust'\)\.hidden\s*=\s*!view\.showTrust/);
});

test('실제로 안 보내는 알림을 약속하지 않는다 — 단계마다 카톡이 가지는 않는다', () => {
  assert.doesNotMatch(html, /단계가 바뀔 때마다/);
});

test('사진은 내 차 사진으로 오해하지 않게 작업장 모습이라고 적는다', () => {
  const card = html.match(/<section class="card trust-card"[\s\S]*?<\/section>/)?.[0] ?? '';
  assert.match(card, /카토리 작업장 모습이에요/);
});

// ── 홈페이지(cartory.kr) 첫 화면의 평점·순위를 그대로 옮긴 카드 (2026-12-22) ──

const proof = html.match(/<section class="proof"[\s\S]*?<\/section>/)?.[0] ?? '';
const words = (tag) => tag.replace(/<br>/g, ' ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

test('홈페이지의 제목·평점·순위를 글자 그대로 보여 준다', () => {
  assert.equal(words(proof.match(/<h2[\s\S]*?<\/h2>/)?.[0] ?? ''), '차주들이 다시 찾는 카토리');
  assert.equal(words(proof.match(/<a [^>]*naver[\s\S]*?<\/a>/)?.[0] ?? ''), '★ 4.9 / 5 네이버 평점 ↗');
  assert.equal(words(proof.match(/<a [^>]*cartory\.kr[\s\S]*?<\/a>/)?.[0] ?? ''), '1위평점 1위고객 재방문율');
});

test('평점은 어느 지점을 언제 확인한 값인지, 1위는 어느 지역이고 누가 준 정보인지 같이 적는다', () => {
  const source = words(proof.match(/<p class="proof-source"[\s\S]*?<\/p>/)?.[0] ?? '');
  assert.match(source, /목감 네이버 플레이스 평점 · \d{4}\.\d{2}\.\d{2} 확인/);
  assert.match(source, /시흥 평점 1위와 고객 재방문율 1위는 카토리 제공 정보입니다/);
});

test('평점 카드는 맨 끝 쪽에 있어서 차 상태·계좌·안내보다 먼저 나오지 않는다', () => {
  for (const id of ['hero', 'note', 'guide', 'timeline']) assert.ok(html.indexOf(`id="${id}"`) < html.indexOf('id="proof"'), id);
});
