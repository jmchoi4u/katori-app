// saved.mjs — "이 폰에서 열어 본 진행 건" 목록을 localStorage에 저장한다.
//
// 저장 키: katori.tracks  ·  최대 10건
// 한 건의 모양:
//   { token, car, plateTail, shopName, stepName, closed, checkedAt, track? }
//   (checkedAt = 마지막으로 확인한 시각, 밀리초 숫자)
//   (track = 서버가 마지막으로 준 track 응답 그대로 = "저장본". 다시 열 때 네트워크를 기다리지 않고
//    먼저 그리려고 둔다. 서버가 손님에게 준 칸만 들어 있다. 없을 수도 있다.
//    단, 가게 이용 안내·문 번호·입금 계좌(guide·doorCode·pay)는 빼고 저장한다 — 폰에 남기지 않으려고.)
//
// 저장본을 목록의 한 줄 안에 같이 넣는 이유:
// - 목록에서 지우면 저장본도 같이 지워지고, 10건을 넘겨 밀려나면 같이 밀려난다(수명이 저절로 같다).
// - 한 번의 setItem으로 같이 저장되니 둘이 어긋날 일이 없다.
//
// 왜 이렇게?
// - 로그인이 없으니 "내 차 목록"은 이 폰 안에만 있다. 서버에는 아무것도 안 보낸다.
// - 사생활 보호 모드·앱 설정 때문에 localStorage가 막혀 있으면 getItem/setItem이 예외를 던진다.
//   그래서 전부 try/catch로 감싸고, 막혀 있으면 "빈 목록"처럼 조용히 동작한다.
// - storage를 바깥에서 넣을 수 있게 해서(createSavedStore(가짜)) 테스트에서 시험한다.

import { isTokenShape } from './track-view.mjs';

export const STORAGE_KEY = 'katori.tracks';
export const MAX_TRACKS = 10;
// 저장본 한 건의 최대 크기(글자 수). 보통 2천 자 안팎이라 넉넉하다. 이상하게 큰 값은 저장하지 않는다.
export const MAX_SNAPSHOT_CHARS = 16 * 1024;

// 저장본에 넣지 않는 칸: 문 번호·계좌번호가 폰 저장소에 남지 않게(화면에서만 잠깐 보인다).
export const NOT_SAVED_FIELDS = ['guide', 'doorCode', 'pay', 'contactPhone'];
// 위 칸이 들어올 수 있는 상태(입고 뒤~찾아가기 전)
const COPY_STATES = ['working', 'ready'];

// 저장본으로 쓸 수 있는 track인지: 객체이고, 단계 목록이 있고, 견본이 아니고, 너무 크지 않다.
// 쓸 수 있으면 NOT_SAVED_FIELDS를 뺀 새 객체를 돌려준다.
export function cleanSnapshot(track) {
  if (!track || typeof track !== 'object' || Array.isArray(track)) return null;
  if (track.sample === true || !Array.isArray(track.steps)) return null;
  const kept = {};
  for (const [key, value] of Object.entries(track)) {
    if (!NOT_SAVED_FIELDS.includes(key)) kept[key] = value;
  }
  try {
    if (JSON.stringify(kept).length > MAX_SNAPSHOT_CHARS) return null;
  } catch {
    return null;
  }
  return kept;
}

// 저장본을 보여 주며 서버에 물을 때 보낼 since.
// 안내·계좌가 있을 수 있는 상태면 ""를 보낸다: 저장본엔 그 칸이 빠져 있어서,
// "바뀐 것 없음(unchanged)" 답을 받으면 카드를 영영 못 그리기 때문이다.
export function sinceForSnapshot(track) {
  if (!track || COPY_STATES.includes(track.state)) return '';
  return String(track.updatedAt || '');
}

// 저장돼 있던 값이 이상하면(다른 앱이 덮어씀 등) 그 줄만 버린다.
export function cleanEntry(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (!isTokenShape(raw.token) || raw.token === 'sample') return null;
  const text = (value, max) => String(value == null ? '' : value).slice(0, max);
  const checkedAt = Number(raw.checkedAt);
  const clean = {
    token: raw.token,
    car: text(raw.car, 40),
    plateTail: text(raw.plateTail, 4),
    shopName: text(raw.shopName, 40),
    stepName: text(raw.stepName, 40),
    closed: raw.closed === true,
    checkedAt: Number.isFinite(checkedAt) ? checkedAt : 0,
  };
  // 저장본은 쓸 만할 때만 붙인다(없으면 칸 자체를 두지 않는다).
  const snapshot = cleanSnapshot(raw.track);
  if (snapshot) clean.track = snapshot;
  return clean;
}

// 저장본을 뺀 줄. 저장 공간이 모자랄 때 목록만이라도 지키려고 쓴다.
function withoutSnapshot(entry) {
  const { track, ...rest } = entry;
  return rest;
}

// 새 건을 맨 앞에 넣는다. 같은 토큰이 이미 있으면 그 줄을 지우고 새 값으로 바꾼다.
// 10건을 넘으면 가장 오래 안 본 것부터 떨어진다.
export function upsertEntry(list, entry, max = MAX_TRACKS) {
  const clean = cleanEntry(entry);
  if (!clean) return list.slice(0, max);
  const others = list.filter((item) => item.token !== clean.token);
  return [clean, ...others].slice(0, max);
}

// 화면에 보일 순서: 진행 중인 건 먼저(최근 확인 순), 찾아간 건은 아래로.
export function sortForDisplay(list) {
  return list.slice().sort((a, b) => {
    if (a.closed !== b.closed) return a.closed ? 1 : -1;
    return b.checkedAt - a.checkedAt;
  });
}

// 브라우저에서는 createSavedStore(), 테스트에서는 createSavedStore(가짜 storage).
export function createSavedStore(storage = defaultStorage()) {
  function read() {
    try {
      if (!storage) return [];
      const text = storage.getItem(STORAGE_KEY);
      if (!text) return [];
      const parsed = JSON.parse(text);
      if (!Array.isArray(parsed)) return [];
      return parsed.map(cleanEntry).filter(Boolean).slice(0, MAX_TRACKS);
    } catch {
      return [];
    }
  }

  function writeRaw(list) {
    try {
      if (!storage) return false;
      storage.setItem(STORAGE_KEY, JSON.stringify(list));
      return true;
    } catch {
      return false;
    }
  }

  // 저장 공간이 꽉 찼으면 저장본을 빼고 목록만 다시 저장해 본다. 그래도 안 되면 화면은 그대로 둔다.
  function write(list) {
    if (writeRaw(list)) return true;
    return writeRaw(list.map(withoutSnapshot));
  }

  return {
    // 저장소를 쓸 수 있는지(막힌 환경이면 화면에 한 줄 안내).
    available() {
      try {
        if (!storage) return false;
        const probe = STORAGE_KEY + '.probe';
        storage.setItem(probe, '1');
        storage.removeItem(probe);
        return true;
      } catch {
        return false;
      }
    },
    list() {
      return sortForDisplay(read());
    },
    remember(entry) {
      return write(upsertEntry(read(), entry));
    },
    remove(token) {
      return write(read().filter((item) => item.token !== token));
    },
    // 이 토큰의 저장본 → { track, checkedAt } 또는 null(없음·견본·저장소 막힘).
    lastSeen(token) {
      const found = read().find((item) => item.token === token);
      if (!found || !found.track) return null;
      return { track: found.track, checkedAt: found.checkedAt };
    },
  };
}

// window.localStorage를 읽는 것 자체가 예외를 던지는 브라우저가 있어서 따로 감싼다.
function defaultStorage() {
  try {
    return globalThis.localStorage || null;
  } catch {
    return null;
  }
}
