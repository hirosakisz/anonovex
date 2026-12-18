(() => {
  'use strict';

  const $  = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ========================================================================
     Corações azul-marinho caindo (canvas) + explosão na virada para 2027
     ======================================================================== */
  const Hearts = (() => {
    const canvas = $('#hearts');
    const ctx = canvas.getContext('2d');

    const HEART = new Path2D(
      'M50 90 C 8 62 -2 34 14 19 C 27 7 44 13 50 27 C 56 13 73 7 86 19 C 102 34 92 62 50 90 Z'
    );
    const NAVY  = ['#10308a', '#163c9f', '#1d4bb5', '#0d2872', '#2358c9'];
    const LIGHT = ['#6f94ff', '#a8c1ff', '#e4ecff'];
    const SPARK = ['#fff3cf', '#dbe7ff', '#ffffff'];

    const SPRITE = 128;
    const PAD = 22;
    const SCALE = SPRITE / (SPRITE - PAD * 2); // tamanho do desenho / tamanho do coração

    let W = 0, H = 0, DPR = 1, boost = 1, last = 0, resizeQueued = false;
    const speed = reduceMotion ? 0.45 : 1;
    const falling = [];
    const bursts = [];

    function lighten(hex, amount) {
      const n = parseInt(hex.slice(1), 16);
      const mix = (v) => Math.round(v + (255 - v) * amount);
      return `rgb(${mix(n >> 16)},${mix((n >> 8) & 255)},${mix(n & 255)})`;
    }

    function makeSprite(color, soft) {
      const c = document.createElement('canvas');
      c.width = c.height = SPRITE;
      const g = c.getContext('2d');
      const k = (SPRITE - PAD * 2) / 100;
      g.translate(PAD, PAD);
      g.scale(k, k);
      g.shadowColor = color;
      g.shadowBlur = soft ? 24 : 10;
      const grad = g.createRadialGradient(36, 30, 4, 50, 52, 64);
      grad.addColorStop(0, lighten(color, 0.2));
      grad.addColorStop(1, color);
      g.fillStyle = grad;
      g.fill(HEART);
      if (!soft) {
        g.shadowBlur = 0;
        g.lineWidth = 1.4;
        g.strokeStyle = 'rgba(140,175,255,.3)';
        g.stroke(HEART);
      }
      return c;
    }

    const sharp = NAVY.map((c) => makeSprite(c, false));
    const soft  = NAVY.map((c) => makeSprite(c, true));
    const bright = LIGHT.map((c) => makeSprite(c, false));

    function spawn(initial) {
      const z = Math.random();                         // 0 = longe, 1 = perto
      const size = 14 + z * z * 46 + Math.random() * 8;
      const isSoft = z > 0.72;
      const list = isSoft ? soft : sharp;
      return {
        x: Math.random() * W,
        y: initial ? Math.random() * H : -size * 2,
        size,
        vy: (22 + z * 58) * (0.8 + Math.random() * 0.4),
        amp: 10 + Math.random() * 26,
        ph: Math.random() * Math.PI * 2,
        sp: 0.4 + Math.random() * 0.7,
        tilt: (Math.random() - 0.5) * 0.5,
        t: 0,
        a: isSoft ? 0.34 + Math.random() * 0.2 : 0.5 + z * 0.4,
        img: list[(Math.random() * list.length) | 0]
      };
    }

    function resize() {
      resizeQueued = false;
      DPR = Math.min(2, window.devicePixelRatio || 1);
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = Math.round(W * DPR);
      canvas.height = Math.round(H * DPR);
      const want = clamp(Math.round((W * H) / 20000), 20, 48);
      while (falling.length < want) falling.push(spawn(true));
      falling.length = Math.min(falling.length, want);
    }

    function burst(x, y) {
      const hearts = reduceMotion ? 14 : 34;
      const sparks = reduceMotion ? 20 : 56;
      for (let i = 0; i < hearts; i++) {
        const ang = Math.random() * Math.PI * 2;
        const sp = 140 + Math.random() * 430;
        bursts.push({
          x, y,
          vx: Math.cos(ang) * sp,
          vy: Math.sin(ang) * sp - 70,
          size: 10 + Math.random() * 22,
          rot: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 5,
          life: 0,
          max: 1.7 + Math.random() * 1.2,
          img: bright[(Math.random() * bright.length) | 0],
          spark: false
        });
      }
      for (let i = 0; i < sparks; i++) {
        const ang = Math.random() * Math.PI * 2;
        const sp = 80 + Math.random() * 420;
        bursts.push({
          x, y,
          vx: Math.cos(ang) * sp,
          vy: Math.sin(ang) * sp,
          size: 1.4 + Math.random() * 2.2,
          life: 0,
          max: 0.9 + Math.random() * 1.1,
          color: SPARK[(Math.random() * SPARK.length) | 0],
          spark: true
        });
      }
    }

    function frame(now) {
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      boost += (1 - boost) * Math.min(1, dt * 1.6);

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      for (let i = 0; i < falling.length; i++) {
        const p = falling[i];
        p.t += dt;
        p.y += p.vy * dt * boost * speed;
        if (p.y - p.size * SCALE > H) { falling[i] = spawn(false); continue; }
        const x = p.x + Math.sin(p.ph + p.t * p.sp) * p.amp;
        const r = Math.sin(p.ph * 1.3 + p.t * p.sp) * 0.3 + p.tilt;
        const cos = Math.cos(r) * DPR, sin = Math.sin(r) * DPR;
        const D = p.size * SCALE;
        ctx.globalAlpha = p.a;
        ctx.setTransform(cos, sin, -sin, cos, x * DPR, p.y * DPR);
        ctx.drawImage(p.img, -D / 2, -D / 2, D, D);
      }

      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i];
        b.life += dt;
        if (b.life >= b.max) { bursts.splice(i, 1); continue; }
        const drag = 1 - 1.8 * dt;
        b.vx *= drag;
        b.vy = b.vy * drag + 90 * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        const k = b.life / b.max;
        if (b.spark) {
          ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
          ctx.globalAlpha = (1 - k) * (1 - k);
          ctx.fillStyle = b.color;
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.size, 0, Math.PI * 2);
          ctx.fill();
        } else {
          b.rot += b.vr * dt;
          const cos = Math.cos(b.rot) * DPR, sin = Math.sin(b.rot) * DPR;
          const D = b.size * SCALE;
          ctx.globalAlpha = Math.min(1, b.life * 6) * (1 - k);
          ctx.setTransform(cos, sin, -sin, cos, b.x * DPR, b.y * DPR);
          ctx.drawImage(b.img, -D / 2, -D / 2, D, D);
        }
      }

      requestAnimationFrame(frame);
    }

    window.addEventListener('resize', () => {
      if (resizeQueued) return;
      resizeQueued = true;
      requestAnimationFrame(resize);
    });

    resize();
    requestAnimationFrame(frame);

    return {
      burst,
      boost: (v) => { boost = Math.max(boost, v); }
    };
  })();

  /* ========================================================================
     Cenas
     ======================================================================== */
  const body   = document.body;
  const scenes = $$('.scene');
  const intro  = $('#scene-intro');
  const dotsNav = $('#dots');

  let current = 0;
  let busy = false;
  let started = false;

  // Setinhas (a última cena recebe o botão de rever)
  const lastScene = scenes[scenes.length - 1];
  $$('.arrow-slot').forEach((slot) => {
    const isLast = slot.closest('.scene') === lastScene;
    slot.innerHTML =
      `<button class="arrow${isLast ? ' replay' : ''}" type="button" ` +
      `aria-label="${isLast ? 'Rever do início' : 'Continuar'}">` +
      `<svg aria-hidden="true"><use href="#${isLast ? 'i-replay' : 'i-down'}"/></svg></button>`;
  });

  // Textos divididos em palavras para a revelação gradual
  $$('[data-split="words"]').forEach((el) => {
    const text = el.textContent.trim();
    el.setAttribute('aria-label', text);
    el.textContent = '';
    text.split(/\s+/).forEach((word, i, all) => {
      const span = document.createElement('span');
      span.className = 'w';
      span.style.setProperty('--i', i);
      span.setAttribute('aria-hidden', 'true');
      span.textContent = word;
      el.appendChild(span);
      if (i < all.length - 1) el.appendChild(document.createTextNode(' '));
    });
  });

  // Indicador lateral (letra + slides)
  for (let i = 1; i < scenes.length; i++) dotsNav.appendChild(document.createElement('span'));
  const dots = $$('span', dotsNav);
  const updateDots = (n) => dots.forEach((d, i) => d.classList.toggle('on', i === n - 1));

  // Imagens que ainda não estão na pasta ganham uma moldura de aviso
  $$('.frame').forEach((frame) => {
    const img = $('img', frame);
    const missing = () => frame.classList.add('missing');
    img.addEventListener('error', missing);
    if (img.complete && img.naturalWidth === 0) missing();
  });

  function showArrow(scene) {
    const arrow = $('.arrow', scene);
    if (arrow) arrow.classList.add('show');
  }

  /* ----- Carta ----- */
  let letterReady = false;
  function setupLetter() {
    if (letterReady) return;
    letterReady = true;
    const scroller = $('#letterScroll');
    setTimeout(() => {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('in');
            io.unobserve(entry.target);
          }
        });
      }, { root: scroller, threshold: 0.12, rootMargin: '0px 0px -4% 0px' });
      $$('.reveal', scroller).forEach((el) => io.observe(el));

      // A setinha aparece quando o fim do texto chega à tela
      const slot = $('.arrow-slot', scroller);
      const end = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          showArrow($('#scene-letter'));
          end.disconnect();
        }
      }, { root: scroller, threshold: 0.9 });
      end.observe(slot);
    }, 700);
  }

  function onEnter(n) {
    updateDots(n);
    const scene = scenes[n];
    if (scene.id === 'scene-letter') {
      setupLetter();
    } else {
      const delay = Number(scene.dataset.arrowDelay) || 3000;
      setTimeout(() => showArrow(scene), delay);
    }
  }

  async function goTo(n) {
    if (busy || n < 0 || n >= scenes.length || n === current) return;
    busy = true;
    const from = scenes[current];
    const to = scenes[n];
    from.classList.remove('active');
    from.classList.add('leaving');
    to.classList.add('active');
    current = n;
    body.classList.toggle('in-story', n > 0);
    Hearts.boost(n === 1 ? 3.2 : 2.3);
    onEnter(n);
    await wait(1300);
    from.classList.remove('leaving');
    busy = false;
  }

  /* ========================================================================
     Música
     ======================================================================== */
  const bgm = $('#bgm');
  const musicBtn = $('#musicBtn');
  const MUSIC_VOLUME = 0.8;
  let musicOn = false;
  let fadeFrame = 0;

  function syncMusicBtn() {
    musicBtn.classList.toggle('muted', !musicOn);
    musicBtn.setAttribute('aria-pressed', String(musicOn));
    musicBtn.setAttribute('aria-label', musicOn ? 'Silenciar música' : 'Ativar música');
  }

  function fadeTo(target, ms) {
    cancelAnimationFrame(fadeFrame);
    const from = bgm.volume;
    const t0 = performance.now();
    const tick = (now) => {
      const k = Math.min(1, (now - t0) / ms);
      bgm.volume = from + (target - from) * k;
      if (k < 1) fadeFrame = requestAnimationFrame(tick);
    };
    fadeFrame = requestAnimationFrame(tick);
  }

  function startMusic() {
    bgm.volume = 0;
    const attempt = bgm.play();
    if (attempt && attempt.then) {
      attempt.then(() => {
        musicOn = true;
        syncMusicBtn();
        fadeTo(MUSIC_VOLUME, 3500);
      }).catch((err) => {
        if (err && err.name === 'NotAllowedError') { musicOn = false; syncMusicBtn(); }
        else musicBtn.hidden = true;
      });
    }
  }

  bgm.addEventListener('error', () => { musicBtn.hidden = true; });
  if (bgm.error) musicBtn.hidden = true;

  musicBtn.addEventListener('click', () => {
    if (musicOn) {
      musicOn = false;
      fadeTo(0, 600);
      setTimeout(() => { if (!musicOn) bgm.pause(); }, 650);
    } else {
      musicOn = true;
      bgm.play().then(() => fadeTo(MUSIC_VOLUME, 1200)).catch(() => { musicOn = false; syncMusicBtn(); });
    }
    syncMusicBtn();
  });

  /* ========================================================================
     2026 → 2027
     ======================================================================== */
  const yearBtn = $('#yearBtn');
  const flash = $('#flash');

  yearBtn.addEventListener('click', async () => {
    if (started) return;
    started = true;
    yearBtn.style.pointerEvents = 'none';
    yearBtn.setAttribute('aria-label', '2027');
    body.classList.add('started');
    startMusic();

    intro.classList.add('go');            // o 6 rola e vira 7
    await wait(650);

    const rect = $('.year', intro).getBoundingClientRect();
    Hearts.burst(rect.left + rect.width / 2, rect.top + rect.height / 2);
    Hearts.boost(3.4);
    intro.classList.add('boom');          // ondas de choque
    flash.classList.add('go');            // clarão azul
    await wait(950);

    intro.classList.add('settled');       // 2027 pulsa
    await wait(2000);                     // dois segundos de 2027

    goTo(1);
  });

  /* ========================================================================
     Setinhas, teclado e rever
     ======================================================================== */
  document.addEventListener('click', (e) => {
    const arrow = e.target.closest('.arrow');
    if (!arrow || !arrow.classList.contains('show') || busy) return;
    if (arrow.classList.contains('replay')) {
      body.classList.add('fade-out');
      setTimeout(() => window.location.reload(), 750);
      return;
    }
    goTo(current + 1);
  });

  document.addEventListener('keydown', (e) => {
    if (current < 2) return;
    if (e.key === 'ArrowDown' || e.key === 'PageDown') {
      const arrow = $('.arrow.show', scenes[current]);
      if (arrow && !arrow.classList.contains('replay')) {
        e.preventDefault();
        goTo(current + 1);
      }
    }
  });

  syncMusicBtn();
})();
