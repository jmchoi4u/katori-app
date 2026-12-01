/* 가게 목록 — 손님 화면 위쪽에 나오는 가게 이름과 하는 일.
 * 전화번호·지도 주소는 여기 적지 않는다. 레포가 공개라서, 값은 환경 변수로 받아
 * shopInfo(id, phones)의 phones, shopMapUrl(id, maps)의 maps로 넘겨준다(netlify/functions/app.mjs 참고). */

export const SHOPS = {
  geumi: { name: "목감점", does: "세차·디테일링·랩핑" },
  mokgam: { name: "금이점", does: "사고수리·보험수리·정비" },
};

export const MAP_URL_MAX = 500; // 지도 주소 글자 수 한도(이상하게 긴 값은 버린다)

export function isShop(id) {
  return typeof id === "string" && Object.hasOwn(SHOPS, id);
}

// phones = { geumi: "031-...", mokgam: "..." } — 설정이 없으면 ""(화면이 전화 버튼을 숨김)
export function shopInfo(id, phones = {}) {
  const shop = SHOPS[id];
  const phone = typeof phones[id] === "string" ? phones[id].trim() : "";
  return { id, name: shop.name, does: shop.does, phone };
}

/* 오시는 길 주소. maps = { geumi: "https://...", mokgam: "..." }
 * https 주소만 받는다. 없거나 https가 아니거나 너무 길면 ""(화면이 버튼을 숨김) */
export function shopMapUrl(id, maps = {}) {
  const value = maps[id];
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
