(function () {
  'use strict';
  const C = window.BRITOK || {};
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const repoUrl = C.owner ? `https://github.com/${C.owner}/${C.repo}` : '';

  /* ---------------------------------------------------------------- 운영체제 */
  function detect() {
    const ua = navigator.userAgent || '';
    const p = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '';
    const iPad = /Mac/i.test(p) && navigator.maxTouchPoints > 1;
    if (/Android|iPhone|iPod|iPad|Mobile/i.test(ua) || iPad) return 'mobile';
    if (/Mac/i.test(p)) return 'mac';
    if (/Win/i.test(p) || /Windows/i.test(ua)) return 'win';
    return 'other';
  }
  const os = detect();
  document.documentElement.dataset.os = os;

  /* ---------------------------------------------------------------- 다운로드 버튼 */
  const NAMES = { win: '윈도우용 받기', mac: '맥용 받기' };
  function button(kind, main) {
    const f = C[kind] || {};
    const ok = !!(f.ready && repoUrl);
    const el = document.createElement(ok ? 'a' : 'button');
    el.className = 'btn ' + (main ? 'main' : 'line');
    el.append(ok ? NAMES[kind] : NAMES[kind].replace(' 받기', '') + ' 준비 중');
    if (ok) {
      el.href = `${repoUrl}/releases/latest/download/${f.file}`;
      if (f.size) { const s = document.createElement('small'); s.textContent = f.size; el.append(s); }
    } else {
      el.type = 'button';
      el.disabled = true;
    }
    return el;
  }
  function copyButton() {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn main';
    b.textContent = '주소 복사해서 PC로 보내기';
    b.onclick = async () => {
      const url = location.href.split('#')[0];
      try { await navigator.clipboard.writeText(url); b.textContent = '주소를 복사했어요'; }
      catch (e) { window.prompt('이 주소를 PC에서 열어 주세요', url); }
    };
    return b;
  }
  for (const box of $$('[data-dl="hero"]')) {
    if (os === 'mobile') { box.append(copyButton()); continue; }
    const order = os === 'mac' ? ['mac', 'win'] : ['win', 'mac'];
    order.forEach((k, i) => box.append(button(k, i === 0)));
  }
  for (const box of $$('[data-dl="win"], [data-dl="mac"]')) box.append(button(box.dataset.dl, os === box.dataset.dl || (box.dataset.dl === 'win' && os === 'other')));
  for (const n of $$('[data-mobile]')) n.hidden = os !== 'mobile';
  for (const n of $$('[data-desktop]')) n.hidden = os === 'mobile';
  const grid = document.getElementById('os-grid');
  if (grid) {
    const cur = grid.querySelector(`[data-os="${os}"]`);
    if (cur) { cur.classList.add('first'); grid.prepend(cur); }
  }
  for (const n of $$('[data-ver]')) n.textContent = C.version || '';
  for (const n of $$('[data-size]')) { const s = (C[n.dataset.size] || {}).size; if (s) n.textContent = s; }

  /* ---------------------------------------------------------------- 문의·저장소 링크 */
  for (const a of $$('[data-contact]')) {
    if (C.contact) { a.href = 'mailto:' + C.contact; a.textContent = C.contact; }
    else if (repoUrl) { a.href = repoUrl + '/issues'; if (a.dataset.contact === 'url') a.textContent = repoUrl + '/issues'; }
    else { const s = document.createElement('span'); s.textContent = '문의 창구 준비 중'; a.replaceWith(s); }
  }

  /* ---------------------------------------------------------------- 첫 화면: 다리를 건너는 말 */
  const stage = document.getElementById('stage');
  if (!stage) return;
  // ko → out, back → backKo 모두 앱의 번역 경로를 돌려서 실제로 나온 결과입니다 (2026-12-23).
  // back 은 디스코드 친구 말 번역이라 화면에 '시험 기능'을 붙입니다.
  const LINES = [
    { ko: '미드에 한 명 보여', to: '영어', lang: 'en', out: 'One mid.', back: "Got it. I'll smoke mid.", backKo: '알겠어. 내가 미드에 연막 칠게.' },
    { ko: '오퍼 있으니까 미드 조심해', to: '중국어', lang: 'zh-Hans', out: '有大狙，中路要小心。', back: '收到，我们走B吧。', backKo: '알겠어. B로 가자!' },
    { ko: '나 체력 10 남았어. 힐 좀 줘', to: '일본어', lang: 'ja', out: '俺のHPは10残ってる。ヒールをちょっとくれ。', back: '了解、今行く。', backKo: '알겠어, 지금 갈게.' },
  ];
  const NS = 'http://www.w3.org/2000/svg';
  const W = 1200, BASE = 268, L0 = 40, R0 = 1160, PEAK = 16;
  const bars = document.getElementById('bars'), dot = document.getElementById('dot'), glow = document.getElementById('glow');
  const src = document.getElementById('src'), out = document.getElementById('out');
  const toA = $$('[data-to]');
  const srcL = document.getElementById('src-l'), outL = document.getElementById('out-l'), backTag = document.getElementById('back-tag');
  const btn = document.getElementById('stage-btn');
  const N = 57, B = [];
  const archY = (x) => { const u = (x - L0) / (R0 - L0); return BASE - 4 * (BASE - PEAK) * u * (1 - u); };
  for (let i = 0; i < N; i++) {
    const x = L0 + ((i + 1) * (R0 - L0)) / (N + 1);
    const r = document.createElementNS(NS, 'rect');
    r.setAttribute('x', (x - 4).toFixed(1));
    r.setAttribute('width', 8);
    r.setAttribute('rx', 4);
    bars.append(r);
    B.push({ r, x, u: i / (N - 1), room: BASE - archY(x) - 26, k: 0.35 + 0.65 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.6)), h: 0 });
  }
  function paint(focus, power, t) {
    for (const b of B) {
      const d = (b.u - focus) / 0.17;
      const e = Math.exp(-d * d) * power;
      const wob = 0.62 + 0.38 * Math.sin(t * 9 + b.x * 0.09);
      const want = 7 + Math.max(0, b.room) * b.k * e * wob * 0.92;
      b.h += (want - b.h) * 0.32;
      b.r.setAttribute('height', b.h.toFixed(1));
      b.r.setAttribute('y', (BASE - 6 - b.h).toFixed(1));
      b.r.setAttribute('opacity', (0.28 + 0.72 * Math.min(1, e * 1.4)).toFixed(2));
    }
  }
  function moveDot(u, a) {
    const x = L0 + (R0 - L0) * u;
    for (const c of [dot, glow]) { c.setAttribute('cx', x.toFixed(1)); c.setAttribute('cy', archY(x).toFixed(1)); }
    dot.setAttribute('opacity', a); glow.setAttribute('opacity', a * 0.3);
  }
  const ease = (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
  function setLine(l, back) {
    src.textContent = back ? l.backKo : l.ko;
    out.textContent = back ? l.back : l.out; out.lang = l.lang;
    srcL.textContent = back ? '내가 듣는 음성, 한국어' : '내가 한 말, 한국어';
    outL.textContent = (back ? '친구가 한 말, ' : '팀원이 듣는 음성, ') + l.to;
    backTag.hidden = !back;
    for (const n of toA) n.textContent = l.to;
  }
  const T = { say: 2.0, cross: 0.79, play: 2.6, rest: 0.9 };
  const TOTAL = T.say + T.cross + T.play + T.rest;
  let n = 0, back = false, t0 = 0, held = 0, playing = false, visible = true, raf = 0;
  function frame(ms) {
    raf = 0;
    if (!playing || !visible) return;
    const now = ms / 1000;
    if (!t0) t0 = now - held;
    let t = now - t0;
    if (t >= TOTAL) { if (back) n = (n + 1) % LINES.length; back = !back; t0 = now; t = 0; setLine(LINES[n], back); }
    held = t;
    const said = t < T.say, crossing = !said && t < T.say + T.cross;
    const spoken = !said && !crossing;
    const from = back ? out : src, to = back ? src : out;
    const at = (u) => (back ? 1 - u : u);      // 돌아오는 말은 오른쪽에서 왼쪽으로
    from.parentNode.classList.toggle('dim', false);
    to.parentNode.classList.toggle('dim', !spoken);
    if (said) { paint(at(0.1 + 0.12 * (t / T.say)), Math.min(1, t * 4), now); moveDot(at(0), 0); }
    else if (crossing) { const u = ease((t - T.say) / T.cross); paint(at(0.22 + 0.58 * u), 0.55, now); moveDot(at(u), 1); }
    else { const s = t - T.say - T.cross; paint(at(0.8 + 0.1 * Math.min(1, s / T.play)), s < T.play ? 1 : 0, now); moveDot(at(1), 0); }
    raf = requestAnimationFrame(frame);
  }
  function run(on) {
    playing = on;
    t0 = 0;
    btn.textContent = on ? '움직임 멈추기' : '움직임 보기';
    if (on && !raf) raf = requestAnimationFrame(frame);
  }
  setLine(LINES[0]);
  for (let i = 0; i < 40; i++) { paint(0.8, 0.9, 1); }
  moveDot(0.5, 1);
  btn.onclick = () => run(!playing);
  btn.hidden = false;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((es) => {
      visible = es[0].isIntersecting;
      if (visible && playing && !raf) { t0 = 0; raf = requestAnimationFrame(frame); }
    }).observe(stage);
  }
  run(!window.matchMedia('(prefers-reduced-motion: reduce)').matches);
})();
