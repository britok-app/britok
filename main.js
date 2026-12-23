(function () {
  'use strict';
  const C = window.BRITOK || {};
  const $ = (s, r = document) => r.querySelector(s);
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
  // 첫 화면에는 지금 쓰는 운영체제 것 하나만 둔다
  for (const box of $$('[data-dl="top"]')) box.append(os === 'mobile' ? copyButton() : button(os === 'mac' ? 'mac' : 'win', true));
  for (const box of $$('[data-dl="win"], [data-dl="mac"]')) box.append(button(box.dataset.dl, os === box.dataset.dl || (box.dataset.dl === 'win' && os === 'other')));
  for (const n of $$('[data-mobile]')) n.hidden = os !== 'mobile';
  for (const n of $$('[data-desktop]')) n.hidden = os === 'mobile';
  const grid = document.getElementById('os-grid');
  if (grid) {
    const cur = grid.querySelector(`[data-os="${os}"]`);
    if (cur) { cur.classList.add('first'); grid.prepend(cur); }
  }
  for (const n of $$('[data-ver]')) n.textContent = C.version || '';
  const getNote = document.getElementById('get-note');
  if (getNote && os === 'mac' && !(C.mac && C.mac.ready)) getNote.textContent = '맥용은 준비 중입니다. 지금은 윈도우 10/11에서 쓸 수 있습니다';
  for (const n of $$('[data-size]')) { const s = (C[n.dataset.size] || {}).size; if (s) n.textContent = s; }

  /* ---------------------------------------------------------------- 문의·저장소 링크 */
  for (const a of $$('[data-contact]')) {
    if (C.contact) { a.href = 'mailto:' + C.contact; a.textContent = C.contact; }
    else if (repoUrl) { a.href = repoUrl + '/issues'; if (a.dataset.contact === 'url') a.textContent = repoUrl + '/issues'; }
    else { const s = document.createElement('span'); s.textContent = '문의 창구 준비 중'; a.replaceWith(s); }
  }

  /* ---------------------------------------------------------------- 소리: 한 번에 하나만 튼다
     받은 소리의 크기를 미리 재 두고, 첫 화면 막대가 그 크기대로 움직인다. */
  const AC = window.AudioContext || window.webkitAudioContext;
  const Sound = (() => {
    const HZ = 40;
    const cache = new Map();
    let ctx = null, cur = null, seq = 0;
    function ready() {
      if (!ctx) ctx = new AC();
      return ctx.state === 'suspended' ? ctx.resume() : Promise.resolve();
    }
    function load(name) {
      if (!cache.has(name)) {
        cache.set(name, fetch(`assets/voice/${name}.mp3?v=6`)
          .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); })
          .then((ab) => new Promise((ok, no) => ctx.decodeAudioData(ab, ok, no)))
          .then((buf) => {
            const d = buf.getChannelData(0), hop = Math.max(1, Math.round(buf.sampleRate / HZ)), env = [];
            let peak = 1e-4;
            for (let i = 0; i < d.length; i += hop) {
              const e = Math.min(d.length, i + hop);
              let s = 0;
              for (let j = i; j < e; j++) s += d[j] * d[j];
              const v = Math.sqrt(s / (e - i));
              env.push(v);
              if (v > peak) peak = v;
            }
            return { buf, env: env.map((v) => Math.min(1, v / peak)), dur: buf.duration };
          })
          .catch((e) => { cache.delete(name); throw e; }));
      }
      return cache.get(name);
    }
    /** 지금 나는 소리를 끈다. 그 소리를 튼 쪽에는 done(false)로 알린다. */
    function stop() {
      seq++;
      const c = cur;
      cur = null;
      if (!c) return;
      c.src.onended = null;
      try { c.src.stop(); } catch (e) { /* 이미 끝남 */ }
      if (c.done) c.done(false);
    }
    /** 소리를 틀고 {dur, env}를 돌려준다. 그 사이에 다른 소리가 끼어들었으면 null. 끝까지 들리면 done(true). */
    async function play(name, done) {
      stop();
      const my = seq;
      await ready();
      const a = await load(name);
      if (my !== seq) return null;
      const src = ctx.createBufferSource();
      src.buffer = a.buf;
      src.connect(ctx.destination);
      const me = { src, a, t0: ctx.currentTime, done };
      src.onended = () => { if (cur === me) { cur = null; if (done) done(true); } };
      cur = me;
      src.start();
      return a;
    }
    const level = () => (cur ? cur.a.env[Math.floor((ctx.currentTime - cur.t0) * HZ)] || 0 : 0);
    const warm = (names) => ready().then(() => { for (const n of names) load(n).catch(() => {}); });
    return { ok: !!AC && !!window.fetch, play, stop, level, warm };
  })();

  /* ---------------------------------------------------------------- 첫 화면: 다리를 건너는 말 */
  (function hero() {
    const stage = document.getElementById('stage');
    const svg = document.getElementById('bridge');
    if (!stage || !svg) return;
    // 글도 소리도 앱의 번역 경로와 음성 엔진을 돌려서 실제로 나온 결과입니다 (assets/voice/lines.json).
    // back 은 디스코드 친구 말 번역이라 화면에 '시험 기능'을 붙입니다.
    const LINES = [
      { id: 's1', ko: '미드에 한 명 보여', to: '영어', lang: 'en', out: 'One mid.', back: "Got it. I'll smoke mid.", backKo: '알겠어. 내가 미드에 연막 칠게.' },
      { id: 's2', ko: '오퍼 있으니까 미드 조심해', to: '중국어', lang: 'zh-Hans', out: '有大狙，中路要小心。', back: '收到，我们走B吧。', backKo: '알겠어. B로 가자!' },
      { id: 's3', ko: '나 체력 10 남았어. 힐 좀 줘', to: '일본어', lang: 'ja', out: 'HPは10残ってるよ。ヒールちょうだい。', back: '了解、今行く。', backKo: '알겠어, 지금 갈게.' },
    ];
    const NS = 'http://www.w3.org/2000/svg';
    const src = document.getElementById('src'), out = document.getElementById('out');
    const srcL = document.getElementById('src-l'), outL = document.getElementById('out-l');
    const toA = $$('[data-to]', stage);
    const btn = document.getElementById('stage-btn'), sbtn = document.getElementById('sound-btn'), note = document.getElementById('stage-note');
    let B = [], G = null, dot = null;

    /* 다리와 막대를 지금 화면 크기에 맞춰 그린다 (늘리거나 찌그러뜨리지 않는다) */
    function build() {
      const W = Math.round(svg.clientWidth), H = Math.round(svg.clientHeight);
      if (!W || !H || (G && G.W === W && G.H === H)) return;
      const small = W < 560;
      const sw = small ? 6 : 10, bw = small ? 4 : 8, step = small ? 10 : 19, side = small ? 24 : 58;
      const L = sw / 2, R = W - sw / 2, peak = sw / 2 + 1;
      const y = (x) => { const u = (x - L) / (R - L); return H - 4 * (H - peak) * u * (1 - u); };
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      svg.removeAttribute('preserveAspectRatio');
      svg.textContent = '';
      const g = document.createElementNS(NS, 'g');
      const n = Math.max(3, Math.floor((W - 2 * side) / step) + 1);
      const x0 = (W - (n - 1) * step) / 2;
      B = [];
      for (let i = 0; i < n; i++) {
        const x = x0 + i * step;
        const room = H - y(x) - sw - (small ? 8 : 14);
        if (room < 8) continue;
        const r = document.createElementNS(NS, 'rect');
        r.setAttribute('x', (x - bw / 2).toFixed(1));
        r.setAttribute('width', bw);
        r.setAttribute('rx', bw / 2);
        g.append(r);
        B.push({ r, i, u: (x - L) / (R - L), room, k: 0.3 + 0.7 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.6)), h: 0 });
      }
      const p = document.createElementNS(NS, 'path');
      p.setAttribute('class', 'arch');
      p.setAttribute('stroke-width', sw);
      p.setAttribute('d', `M${L} ${H} Q${W / 2} ${2 * peak - H} ${R} ${H}`);
      dot = document.createElementNS(NS, 'circle');
      dot.setAttribute('class', 'dot');
      dot.setAttribute('r', small ? 7 : 11);
      dot.setAttribute('stroke-width', small ? 4 : 5);
      dot.setAttribute('opacity', 0);
      svg.append(g, p, dot);
      G = { W, H, L, R, y, bw };
      if (!playing) still();
    }
    function put(b, h, op) {
      b.h = h;
      b.r.setAttribute('y', (G.H - h).toFixed(1));
      b.r.setAttribute('height', (h + G.bw).toFixed(1));      // 아래쪽 둥근 끝은 바닥 선 밑으로 숨긴다
      b.r.setAttribute('opacity', op.toFixed(2));
    }
    /** focus: 지금 소리가 나는 자리(0 왼쪽 끝 ~ 1 오른쪽 끝), power: 소리 크기 */
    function paint(focus, power, t) {
      for (const b of B) {
        const d = (b.u - focus) / 0.2;
        const e = Math.exp(-d * d) * power;
        const wob = 0.62 + 0.38 * Math.sin(t * 9 + b.i * 1.3);
        const want = b.room * b.k * (0.3 + 0.64 * e * wob);
        put(b, b.h + (want - b.h) * 0.3, 0.24 + 0.76 * Math.min(1, e * 1.4));
      }
    }
    /** 멈춰 있을 때는 로고처럼 다리 가득 소리 막대를 세워 둔다 */
    function still() {
      if (!G) return;
      for (const b of B) put(b, b.room * b.k * 0.9, 1);
      dot.setAttribute('opacity', 0);
      src.parentNode.classList.remove('dim');
      out.parentNode.classList.remove('dim');
    }
    function place(u, a) {
      const x = G.L + (G.R - G.L) * u;
      dot.setAttribute('cx', x.toFixed(1));
      dot.setAttribute('cy', G.y(x).toFixed(1));
      dot.setAttribute('opacity', a);
    }
    const ease = (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);

    /* 한 문장이 건너가는 네 토막: 말한다 → 건넌다 → 들린다 → 쉰다. 한 번은 가는 말, 한 번은 오는 말. */
    const ORDER = ['say', 'cross', 'play', 'rest'];
    const LEN = { say: 2.0, cross: 0.8, play: 2.6, rest: 0.9 };
    let n = 0, back = false, ph = 0, t0 = 0, held = 0, dur = LEN.say;
    let playing = false, visible = true, raf = 0, sound = false, waiting = false, clipSeq = 0, lv = 0;

    function setLine() {
      const l = LINES[n];
      src.textContent = back ? l.backKo : l.ko;
      out.textContent = back ? l.back : l.out;
      out.lang = l.lang;
      srcL.textContent = back ? '내가 듣는 음성, 한국어' : '내가 한 말, 한국어';
      outL.textContent = back ? `친구가 한 말, ${l.to} (디스코드, 시험 기능)` : `팀원이 듣는 음성, ${l.to}`;
      for (const x of toA) x.textContent = l.to;
    }
    function enter(now) {
      t0 = now;
      held = 0;
      const name = ORDER[ph];
      dur = LEN[name];
      if (!sound || (name !== 'say' && name !== 'play')) return;
      const clip = `${LINES[n].id}-${name === 'say' ? (back ? 'back' : 'ko') : (back ? 'backko' : 'out')}`;
      const mine = ++clipSeq;
      waiting = true;                    // 소리가 실제로 나기 시작할 때까지 화면도 기다린다
      Sound.play(clip, (ended) => { if (!ended && mine === clipSeq) setSound(false); })
        .then((a) => {
          if (mine !== clipSeq) return;
          if (!a) { setSound(false); return; }
          waiting = false;
          t0 = 0;
          dur = a.dur + (name === 'say' ? 0.2 : 0.45);
        })
        .catch(() => { if (mine === clipSeq) { setSound(false); note.textContent = '소리를 불러오지 못했습니다. 잠시 뒤 다시 눌러 주세요.'; } });
    }
    function frame(ms) {
      raf = 0;
      if (!playing || !visible || !G) return;
      const now = ms / 1000;
      if (!t0) t0 = now - held;
      let t = now - t0;
      if (!waiting && t >= dur) {
        ph = (ph + 1) % ORDER.length;
        if (ph === 0) { if (back) n = (n + 1) % LINES.length; back = !back; setLine(); }
        enter(now);
        t = 0;
      }
      if (!waiting) held = t;
      const name = ORDER[ph];
      const at = (u) => (back ? 1 - u : u);              // 오는 말은 오른쪽에서 왼쪽으로
      const to = back ? src : out;
      (back ? out : src).parentNode.classList.remove('dim');
      to.parentNode.classList.toggle('dim', waiting ? name === 'say' : name === 'say' || name === 'cross');
      lv += ((sound ? Math.min(1, Sound.level() * 1.3) : 1) - lv) * 0.45;
      if (waiting) { paint(at(name === 'say' ? 0.14 : 0.86), 0, now); place(at(name === 'say' ? 0 : 1), 0); }
      else if (name === 'say') { paint(at(0.12 + 0.1 * Math.min(1, t / dur)), sound ? lv : Math.min(1, t * 4), now); place(at(0), 0); }
      else if (name === 'cross') { const u = ease(t / dur); paint(at(0.22 + 0.56 * u), 0.5, now); place(at(u), 1); }
      else if (name === 'play') { paint(at(0.78 + 0.1 * Math.min(1, t / dur)), sound ? lv : 1, now); place(at(1), 0); }
      else { paint(at(0.88), 0, now); place(at(1), 0); }
      raf = requestAnimationFrame(frame);
    }
    function run(on) {
      playing = on;
      btn.textContent = on ? '움직임 멈추기' : '움직임 보기';
      if (!on) { if (sound) setSound(false); still(); return; }
      t0 = 0;
      if (!raf) raf = requestAnimationFrame(frame);
    }
    function setSound(on) {
      if (on === sound) return;
      sound = on;
      clipSeq++;
      waiting = false;
      sbtn.setAttribute('aria-pressed', String(on));
      sbtn.textContent = on ? '소리 끄기' : '소리로 듣기';
      note.textContent = on ? '예시 음성입니다. 말하는 사람 목소리까지 모두 앱 목소리로 만들었습니다.' : '';
      if (!on) { Sound.stop(); t0 = 0; return; }
      Sound.warm(LINES.flatMap((l) => ['ko', 'out', 'back', 'backko'].map((k) => `${l.id}-${k}`)));
      back = false;                      // 문장 처음부터 들려준다
      ph = 0;
      lv = 0;
      setLine();
      playing = true;
      btn.textContent = '움직임 멈추기';
      enter(performance.now() / 1000);
      if (!raf) raf = requestAnimationFrame(frame);
    }

    setLine();
    build();
    if ('ResizeObserver' in window) new ResizeObserver(() => build()).observe(svg);
    else window.addEventListener('resize', build);
    btn.onclick = () => run(!playing);
    btn.hidden = false;
    if (Sound.ok) { sbtn.onclick = () => setSound(!sound); sbtn.hidden = false; }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver((es) => {
        visible = es[0].isIntersecting;
        if (!visible && sound) setSound(false);
        if (visible && playing && !raf) { t0 = 0; raf = requestAnimationFrame(frame); }
      }).observe(stage);
    }
    document.addEventListener('visibilitychange', () => { if (document.hidden && sound) setSound(false); });
    run(!window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  })();

  /* ---------------------------------------------------------------- 캐릭터 목소리 들어 보기 */
  (function cast() {
    const list = document.getElementById('cast'), ui = document.getElementById('cast-ui');
    if (!list || !ui || !Sound.ok) return;        // 소리를 못 트는 브라우저에서는 이름과 설명만 보인다
    // 여섯 목소리가 같은 말을 한다. 번역문은 앱이 실제로 옮긴 것 (assets/voice/lines.json).
    const SAY = [
      ['en', '영어', 'en', "There's no one here. Let's go to A."],
      ['ja', '일본어', 'ja', 'ここには誰もいないよ。Aに行こう。'],
      ['zh', '중국어', 'zh-Hans', '这里没人。我们去A吧'],
      ['ko', '한국어 원문', 'ko', '여기 아무도 없어. A로 가자'],
    ];
    const seg = document.getElementById('cast-lang'), say = document.getElementById('cast-say'), sayL = document.getElementById('cast-say-l');
    const ICON = '<span class="pl" aria-hidden="true"><svg class="tri" viewBox="0 0 16 16"><path d="M4 2.5v11l9.5-5.5z"/></svg><svg class="sq" viewBox="0 0 16 16"><rect x="3" y="3" width="10" height="10" rx="1.5"/></svg></span>';
    let lang = 'en', curBtn = null;
    const reset = () => { if (curBtn) curBtn.setAttribute('aria-pressed', 'false'); curBtn = null; };
    function pick(k) {
      lang = k;
      const s = SAY.find((x) => x[0] === k);
      for (const b of $$('button', seg)) b.setAttribute('aria-pressed', String(b.dataset.k === k));
      sayL.textContent = k === 'ko' ? '한국어로 한 말' : `${s[1]}로 번역해서 나가는 말`;
      say.textContent = s[3];
      say.lang = s[2];
    }
    for (const [k, name] of SAY) {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.k = k;
      b.textContent = name;
      b.onclick = () => { if (k !== lang) { Sound.stop(); pick(k); } };
      seg.append(b);
    }
    for (const li of $$('li[data-voice]', list)) {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('aria-pressed', 'false');
      b.innerHTML = ICON;
      b.append(...li.childNodes);
      const sr = document.createElement('span');
      sr.className = 'sr';
      sr.textContent = ' 목소리 듣기';
      b.append(sr);
      b.onclick = () => {
        if (curBtn === b) { Sound.stop(); return; }
        reset();
        curBtn = b;
        b.setAttribute('aria-pressed', 'true');
        Sound.play(`${li.dataset.voice}-${lang}`, () => { if (curBtn === b) reset(); })
          .then((a) => { if (!a && curBtn === b) reset(); })
          .catch(() => { if (curBtn === b) reset(); sayL.textContent = '소리를 불러오지 못했습니다. 잠시 뒤 다시 눌러 주세요.'; });
      };
      li.classList.add('can');
      li.append(b);
    }
    pick('en');
    ui.hidden = false;
  })();
})();
