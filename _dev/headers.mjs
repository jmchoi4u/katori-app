/* 개발 서버가 정적 파일에 붙이는 머리말 — netlify.toml의 [[headers]]와 똑같이 둔다.
 * 같아야 CSP(인라인 스크립트 금지 등) 문제가 배포 전에 내 컴퓨터에서 먼저 보인다.
 * tests/config.test.mjs가 두 곳이 같은지 비교한다. */

export const PAGE_HEADERS = {
  "Content-Security-Policy":
    "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'",
  "X-Robots-Tag": "noindex",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
};

// /t/ 아래(진행 화면)에만 더 붙는 머리말.
// no-cache = "쓰기 전에 서버에 바뀌었나 물어봐". no-store와 달리 뒤로 가기 캐시(bfcache)를 막지 않는다.
// 이 HTML에는 손님 정보가 없다(토큰은 # 뒤, 내용은 API로 옴). API 응답의 no-store는 그대로다.
export const TRACK_PAGE_HEADERS = {
  "Cache-Control": "no-cache",
};

export function headersForPath(pathname) {
  if (pathname.startsWith("/t/")) return { ...PAGE_HEADERS, ...TRACK_PAGE_HEADERS };
  return { ...PAGE_HEADERS };
}

// 시험장(/_dev/play)은 손님 화면을 폰 모양 틀(iframe) 안에 띄운다.
// 운영 머리말은 frame-ancestors 'none'(남의 사이트가 우리 화면을 못 품게)이라 틀에 안 뜬다.
// 개발 서버에서만, 브라우저가 "틀 안에 넣을 거야"(Sec-Fetch-Dest: iframe)라고 할 때만 같은 출처('self')를 허락한다.
// netlify.toml(운영)은 그대로 'none'이다.
export function devHeadersFor(pathname, fetchDest) {
  const headers = headersForPath(pathname);
  if (fetchDest !== "iframe") return headers;
  const csp = headers["Content-Security-Policy"].replace("frame-ancestors 'none'", "frame-ancestors 'self'");
  return { ...headers, "Content-Security-Policy": csp };
}
