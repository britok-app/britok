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
    b.textContent = 'PC에서 열 주소 복사';
    b.onclick = async () => {
      const url = location.href.split('#')[0];
      try { await navigator.clipboard.writeText(url); b.textContent = '주소를 복사했어요'; }
      catch (e) { window.prompt('이 주소를 PC에서 열어 주세요', url); }
    };
    return b;
  }
  if (os === 'mobile') {
    for (const box of document.querySelectorAll('[data-copy]')) box.append(copyButton());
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

  /* ---------------------------------------------------------------- 소리: 한 번에 하나만 튼다
     받은 소리의 크기를 미리 재 두고, 첫 화면 막대가 그 크기대로 움직인다. */
  const AC = window.AudioContext || window.webkitAudioContext;
  const Sound = (() => {
    const HZ = 40;
    const cache = new Map();
    let ctx = null, cur = null, seq = 0, output;
    function gain(){const v=window.britokVolume??.8;if(output)output.gain.value=v;const r=document.getElementById('sample-vol');if(r){r.value=Math.round(v*100);document.getElementById('sample-out').textContent=r.value+'%'}}
    document.addEventListener('britok:volume',gain);document.addEventListener('britok:demo',stop);
    function ready() {
      if (!ctx) ctx = new AC();
      return ctx.state === 'suspended' ? ctx.resume() : Promise.resolve();
    }
    function load(name) {
      if (!cache.has(name)) {
        const ext = /-(ko|en)$/.test(name) ? 'wav' : 'mp3';
        cache.set(name, fetch(`assets/voice/${name}.${ext}`)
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
      if(!output){output=ctx.createGain();output.connect(ctx.destination);gain()} src.connect(output);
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

  /* ---------------------------------------------------------------- 캐릭터 목소리 들어 보기 */
  (function cast() {
    const list = document.getElementById('cast'), ui = document.getElementById('cast-ui');
    if (!list || !ui || !Sound.ok) return;        // 소리를 못 트는 브라우저에서는 이름과 설명만 보인다
    // 한국어와 영어는 주행 중 실제 합성한 WAV. 일본어와 중국어는 기존 6인 예시.
    const SAY = [
      ['en', '영어', 'en', 'Two on the right. Fall back!'],
      ['ko', '한국어', 'ko', '오른쪽에 두 명 있어. 뒤로 빠져!'],
      ['ja', '일본어', 'ja', 'ここには誰もいないよ。Aに行こう。'],
      ['zh', '중국어', 'zh-Hans', '这里没人。我们去A吧'],

    ];
    const seg = document.getElementById('cast-lang'), say = document.getElementById('cast-say'), sayL = document.getElementById('cast-say-l');
    const ICON = '<span class="pl" aria-hidden="true"><svg class="tri" viewBox="0 0 16 16"><path d="M4 2.5v11l9.5-5.5z"/></svg><svg class="sq" viewBox="0 0 16 16"><rect x="3" y="3" width="10" height="10" rx="1.5"/></svg></span>';
    let lang = 'en', curBtn = null;
    const reset = () => { if (curBtn) curBtn.setAttribute('aria-pressed', 'false'); curBtn = null; };
    function pick(k) {
      lang = k;
      const s = SAY.find((x) => x[0] === k);
      for (const b of $$('button', seg)) b.setAttribute('aria-pressed', String(b.dataset.k === k));
      const run=k==='ko'||k==='en';
      for(const li of list.querySelectorAll('li[data-voice]'))li.hidden=!run&&li.dataset.voice.startsWith('live_');
      sayL.textContent = run?'시험 합성 음성 · '+s[1]:'캐릭터 6종 · '+s[1];
      say.textContent = s[3];
      say.lang = s[2];
    }
    for (const [k, name] of SAY) {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.k = k;
      b.textContent = name;
      b.onclick = () => { if (k !== lang) { Sound.stop();reset(); pick(k); } };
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
        if (curBtn === b) { Sound.stop(); reset(); return; }
        reset();
        pick(lang);
        curBtn = b;
        b.setAttribute('aria-pressed', 'true');
        document.dispatchEvent(new Event('britok:cast')); Sound.play(`${li.dataset.voice}-${lang}`, () => { if (curBtn === b) reset(); })
          .then((a) => { if (!a && curBtn === b) reset(); })
          .catch(() => { if (curBtn !== b) return; reset(); sayL.textContent = '소리를 불러오지 못했습니다. 잠시 뒤 다시 눌러 주세요.'; });
      };
      li.classList.add('can');
      li.append(b);
    }
    document.addEventListener('visibilitychange',()=>{if(document.hidden)Sound.stop()});
    pick('en');
    ui.hidden = false;
  })();
})();

(function(){
  const top=document.querySelector('.top'),toggle=top?.querySelector('.mobileMenu');if(!toggle)return;
  const open=show=>{top.classList.toggle('open',show);toggle.setAttribute('aria-label',show?'메뉴 닫기':'메뉴 열기');toggle.setAttribute('aria-expanded',String(show));toggle.innerHTML=show?"<svg width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" ><path d=\"M5 5l14 14M19 5 5 19\"/></svg>":"<svg width=\"23\" height=\"23\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" ><path d=\"M3 6h18M3 12h18M3 18h18\"/></svg>"};
  toggle.onclick=()=>{const isOpen=top.classList.contains('open');open(!isOpen);if(!isOpen)top.querySelector('.nav a')?.focus({preventScroll:true})};document.addEventListener('click',e=>{if(top.classList.contains('open')&&(!e.composedPath().includes(top)||e.target.closest('a')))open(false)});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&top.classList.contains('open')){open(false);toggle.focus()}});
  top.addEventListener('focusout',e=>{if(e.relatedTarget&&!top.contains(e.relatedTarget))open(false)});
})();