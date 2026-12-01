/* 가게 목록 — 손님 화면 위쪽에 나오는 가게 이름과 하는 일.
 * 전화번호·지도 주소·가게 주소·리뷰 주소는 여기 적지 않는다. 레포가 공개라서, 값은 환경 변수로 받아
 * shopInfo(id, phones)의 phones, shopMapUrl(id, maps, addrs)의 maps·addrs, shopAddress(id, addrs)의 addrs,
 * shopReviewUrl(id, reviews)의 reviews로 넘겨준다(netlify/functions/app.mjs 참고). */

export const SHOPS = {
  geumi: { name: "목감점", does: "세차·디테일링·랩핑" },
  mokgam: { name: "금이점", does: "사고수리·보험수리·정비" },
};

export const MAP_URL_MAX = 500; // 지도·리뷰 주소 글자 수 한도(이상하게 긴 값은 버린다)
export const ADDRESS_MAX = 100; // 가게 주소 글자 수 한도(이상하게 긴 값은 버린다)
const NAVER_MAP_SEARCH = "https://map.naver.com/p/search/"; // 지도 주소가 없을 때 가게 주소로 찾는 곳

export function isShop(id) {
  return typeof id === "string" && Object.hasOwn(SHOPS, id);
}

// phones = { geumi: "031-...", mokgam: "..." } — 설정이 없으면 ""(화면이 전화 버튼을 숨김)
export function shopInfo(id, phones = {}) {
  const shop = SHOPS[id];
  const phone = typeof phones[id] === "string" ? phones[id].trim() : "";
  return { id, name: shop.name, does: shop.does, phone };
}

// https 주소만 돌려준다. 글자가 아니거나 비었거나 너무 길거나 https가 아니면 ""
function httpsUrl(value) {
  if (typeof value !== "string") return "";
  const text = value.trim();
  if (text === "" || text.length > MAP_URL_MAX) return "";
  try {
    const url = new URL(text);
    return url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
}

/* 가게 주소(그냥 글자). addrs = { geumi: "경기 ...", mokgam: "..." }
 * 줄바꿈·겹친 빈칸은 한 칸으로. 없거나 글자가 아니거나 너무 길면 ""(화면이 주소 줄을 숨김).
 * 화면은 textContent로만 넣는다(HTML로 넣지 않음). */
export function shopAddress(id, addrs = {}) {
  const value = addrs[id];
  if (typeof value !== "string") return "";
  const text = value.replace(/\s+/g, " ").trim();
  if (text === "" || [...text].length > ADDRESS_MAX) return "";
  return text;
}

/* 오시는 길 주소. maps = { geumi: "https://...", mokgam: "..." }
 * https 주소만 받는다. 지도 주소가 없거나 잘못됐는데 가게 주소(addrs)가 있으면
 * 네이버 지도 검색 링크를 만든다. 둘 다 없으면 ""(화면이 버튼을 숨김) */
export function shopMapUrl(id, maps = {}, addrs = {}) {
  const mapUrl = httpsUrl(maps[id]);
  if (mapUrl) return mapUrl;
  const address = shopAddress(id, addrs);
  return address ? `${NAVER_MAP_SEARCH}${encodeURIComponent(address)}` : "";
}

/* 리뷰 남기는 곳 주소. reviews = { geumi: "https://...", mokgam: "..." }
 * 지도 주소와 같은 규칙(https만, 한도 안). 없으면 ""(화면은 감사 인사만 보이고 버튼을 숨김) */
export function shopReviewUrl(id, reviews = {}) {
  return httpsUrl(reviews[id]);
}
