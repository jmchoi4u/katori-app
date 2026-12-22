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

test('감사 카드에도 작업 사진이 있다', () => {
  // 준비·실행
  const card = html.match(/<section class="card info-card thanks-card"[\s\S]*?<\/section>/)?.[0] ?? '';
  // 확인
  assert.match(card, /<img\b[^>]*src="\/assets\/photos\/[^"]+\.webp"/);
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

test('찾아간 뒤(감사 카드)에는 작업 사진 카드를 숨긴다 — 사진이 두 번 나오지 않게', () => {
  // 준비
  const js = readFileSync(join(PUBLIC, 'assets', 'track-page.mjs'), 'utf8');
  // 실행·확인
  assert.match(js, /\$\('trust'\)\.hidden\s*=\s*Boolean\(view\.thanks\)/);
});
