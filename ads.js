/*
 * 애드센스 광고. 첫 화면 맨 아래 읽을거리와 공략 페이지에만 넣고, 게임 중이나 결과 화면에는 넣지 않는다.
 * 광고 단위는 카톡 눈치 서바이벌과 함께 쓴다. 수익은 애드센스 보고서의 "사이트"별로 나눠 볼 수 있다.
 * 끄려면 SLOT을 '' 로 비운다. fidget.jsbean.art 에서 열었을 때만 광고를 불러온다.
 */
(() => {
  const CLIENT = 'ca-pub-2428762540238019';
  const SLOT = '8719477431';
  const places = [...document.querySelectorAll('[data-ad]')];
  if (!SLOT || location.hostname !== 'fidget.jsbean.art' || !places.length) return;
  const fold = () => { for (const el of places) if (!el.querySelector('ins[data-ad-status="filled"]')) el.hidden = true; };
  for (const el of places) {
    const label = document.createElement('small');
    label.textContent = '광고';
    const ins = document.createElement('ins');
    ins.className = 'adsbygoogle';
    ins.style.display = 'inline-block';
    ins.dataset.adClient = CLIENT;
    ins.dataset.adSlot = SLOT;
    el.replaceChildren(label, ins);
    el.hidden = false;
    // 크기를 정해 둔다. 자동 크기로 두면 폰에서 애드센스가 바깥 상자의 높이를 풀어 게임 화면이 깨진다.
    const w = el.clientWidth;
    ins.style.width = (w >= 728 ? 728 : Math.min(w, 336)) + 'px';
    ins.style.height = (w >= 728 ? 90 : w >= 336 ? 280 : 250) + 'px';
    (window.adsbygoogle = window.adsbygoogle || []).push({});
  }
  const s = document.createElement('script');
  s.async = true;
  s.crossOrigin = 'anonymous';
  s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + CLIENT;
  s.onerror = fold;
  document.head.append(s);
})();
