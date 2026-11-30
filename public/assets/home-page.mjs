// home-page.mjs — 내 차 목록(/) 화면.
//
// 이 폰의 localStorage(katori.tracks)에 있는 진행 건만 보여 준다. 서버에는 묻지 않는다.
// (목록의 "지금 단계"는 마지막으로 진행 화면을 열었을 때의 값이다. 눌러서 들어가면 새로 확인한다.)

import { createSavedStore } from './saved.mjs';
import { SEOUL, formatMoment } from './track-view.mjs';

const saved = createSavedStore();
const $ = (id) => document.getElementById(id);

function render() {
  const list = saved.list();
  const now = Date.now();
  const template = $('tpl-track');

  const items = list.map((entry) => {
    const li = template.content.firstElementChild.cloneNode(true);
    li.classList.toggle('is-closed', entry.closed);

    const link = li.querySelector('.track-link');
    // 토큰은 #뒤에 둔다(서버 기록에 남지 않게). encodeURIComponent는 혹시 모를 이상한 글자 대비.
    link.href = '/t/#' + encodeURIComponent(entry.token);

    const car = entry.car || '내 차';
    const plate = entry.plateTail ? ` · ${entry.plateTail}` : '';
    li.querySelector('.track-car').textContent = car + plate;

    const step = entry.closed ? '찾아가셨어요' : entry.stepName;
    li.querySelector('.track-line').textContent = [entry.shopName, step].filter(Boolean).join(' · ');
    li.querySelector('.track-checked').textContent = entry.checkedAt
      ? `${formatMoment(entry.checkedAt, now, SEOUL)} 확인`
      : '';

    const remove = li.querySelector('.track-remove');
    remove.setAttribute('aria-label', `${car}${plate} 목록에서 지우기`);
    remove.addEventListener('click', () => removeEntry(entry, li));
    return li;
  });

  $('track-list').replaceChildren(...items);
  $('track-list').hidden = items.length === 0;
  $('home-empty').hidden = items.length > 0;
  $('home-note').hidden = items.length === 0;
  $('storage-off').hidden = saved.available();
}

function removeEntry(entry, li) {
  // 지운 줄 다음 줄(없으면 앞 줄)로 키보드 초점을 옮긴다. 초점이 사라지면 키보드 사용자가 길을 잃는다.
  const index = Array.from(li.parentElement.children).indexOf(li);
  saved.remove(entry.token);
  render();
  $('announce').textContent = '목록에서 지웠어요. 문자 링크를 다시 누르면 돌아와요.';
  const rows = $('track-list').children;
  const next = rows[index] || rows[index - 1];
  if (next) next.querySelector('.track-remove').focus();
  else $('home-empty').querySelector('a').focus();
}

// 다른 탭에서 목록이 바뀌었을 때(예: 진행 화면을 새 탭으로 연 경우) 다시 그린다.
window.addEventListener('storage', render);
// 뒤로 가기로 돌아왔을 때(브라우저가 화면을 그대로 되살린 경우)도 최신 목록으로.
window.addEventListener('pageshow', render);

render();
