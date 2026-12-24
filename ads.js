/*
 * 애드센스 광고. 첫 화면 맨 아래 읽을거리와 안내 쪽에만 넣는다. 만지는 화면과 서랍, 창 안에는 넣지 않는다.
 * 광고 단위는 카톡 눈치 서바이벌과 함께 쓴다. 수익은 애드센스 보고서의 "사이트"별로 나눠 볼 수 있다.
 * 끄려면 SLOT을 '' 로 비운다. fidget.jsbean.art 에서 열었을 때만 광고를 불러온다.
 */
(() => {
  const CLIENT = 'ca-pub-2428762540238019';
  const SLOT = '8719477431';
  const places = [...document.querySelectorAll('[data-ad]')].slice(0, 2);
  if (!SLOT || location.hostname !== 'fidget.jsbean.art' || !places.length || !('IntersectionObserver' in window)) return;

  let script = null;
  const loadScript = () => {
    if (script) return;
    script = document.createElement('script');
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + CLIENT;
    script.onerror = () => { for (const el of places) if (!el.querySelector('ins[data-ad-status="filled"]')) el.hidden = true; };
    document.head.append(script);
  };

  const fill = (el) => {
    const label = document.createElement('small');
    label.textContent = '광고';
    const ins = document.createElement('ins');
    ins.className = 'adsbygoogle';
    ins.style.display = 'inline-block';
    ins.dataset.adClient = CLIENT;
    ins.dataset.adSlot = SLOT;
    el.replaceChildren(label, ins);
    el.hidden = false;
    // 크기를 정해 둔다. 자동 크기로 두면 폰에서 애드센스가 바깥 상자의 높이를 풀어 화면이 깨진다.
    const w = el.clientWidth;
    ins.style.width = (w >= 728 ? 728 : Math.min(w, 336)) + 'px';
    ins.style.height = (w >= 728 ? 90 : w >= 336 ? 280 : 250) + 'px';
    // 채울 광고가 없으면 '광고' 글자까지 통째로 접는다
    new MutationObserver(() => { if (ins.dataset.adStatus === 'unfilled') el.hidden = true; }).observe(ins, { attributes: true, attributeFilter: ['data-ad-status'] });
    (window.adsbygoogle = window.adsbygoogle || []).push({});
    loadScript();
  };

  // 자리 바로 앞에 높이 없는 표시를 두고, 읽어 내려와 300px 안으로 가까워졌을 때만 부른다
  for (const el of places) {
    const mark = document.createElement('i');
    mark.style.cssText = 'display:block;height:1px;margin-bottom:-1px';
    el.before(mark);
    const io = new IntersectionObserver((list) => {
      if (!list.some((e) => e.isIntersecting)) return;
      io.disconnect();
      fill(el);
    }, { root: el.closest('.home'), rootMargin: '300px 0px' });
    io.observe(mark);
  }
})();
