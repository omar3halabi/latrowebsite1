/* LATRO — New Year theme for the portfolio.
   Turned on/off from the dashboard (الواجهة الرئيسية → ثيم راس السنة).
   Called by script.js: window.LatroNewYear(content.newYear) */
(function () {
  'use strict';

  window.LatroNewYear = function (cfg) {
    cfg = cfg || {};
    if (!cfg.enabled) return;
    if (document.documentElement.classList.contains('ny-on')) return;
    document.documentElement.classList.add('ny-on');

    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var DPR = Math.min(window.devicePixelRatio || 1, 1.5);

    injectStyles();
    if (cfg.greeting !== '') greeting(cfg.greeting || 'Happy New Year');
    snowbank();
    if (cfg.snow !== false) snow(reduce);
    if (cfg.fireworks !== false && !reduce) fireworks();

    /* ---------- styles ---------- */
    function injectStyles() {
      var f = document.createElement('link');
      f.rel = 'stylesheet';
      f.href = 'https://fonts.googleapis.com/css2?family=Great+Vibes&display=swap';
      document.head.appendChild(f);
      var s = document.createElement('style');
      s.textContent =
        '.ny-greet{font-family:"Great Vibes",cursive;font-weight:400;font-size:clamp(2.2rem,5vw,3.6rem);line-height:1;margin:0 0 .6rem;' +
        'background:linear-gradient(100deg,#f6d27a 0%,#fff6d8 25%,#e8b44a 50%,#fff6d8 75%,#f6d27a 100%);background-size:200% 100%;' +
        '-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 0 18px rgba(246,210,122,.35));' +
        'animation:nyIn 1.2s cubic-bezier(.2,.7,.2,1) both,nyShine 6s linear 1.2s infinite}' +
        '@keyframes nyIn{from{opacity:0;transform:translateY(14px) scale(.96)}to{opacity:1;transform:none}}' +
        '@keyframes nyShine{to{background-position:-200% 0}}' +
        '.ny-fw{position:absolute;inset:0;width:100%;height:100%;z-index:0;pointer-events:none}' +
        '.ny-snow{position:fixed;inset:0;width:100%;height:100%;z-index:45;pointer-events:none}' +
        '.ny-bank{position:absolute;left:0;right:0;bottom:-1px;height:70px;z-index:1;pointer-events:none;color:#fff}' +
        '.ny-bank svg{display:block;width:100%;height:100%}' +
        '@media(max-width:700px){.ny-bank{height:40px}}' +
        '@media(prefers-reduced-motion:reduce){.ny-greet{animation:none}}';
      document.head.appendChild(s);
    }

    /* ---------- "Happy New Year" above the hero title ---------- */
    function greeting(text) {
      var h1 = document.getElementById('heroTitle');
      if (!h1) return;
      var g = document.createElement('div');
      g.className = 'ny-greet';
      g.setAttribute('aria-hidden', 'true');
      g.textContent = text;
      h1.parentNode.insertBefore(g, h1);
    }

    /* ---------- snow piled at the bottom of the hero ---------- */
    function snowbank() {
      var hero = document.querySelector('.hero');
      if (!hero) return;
      var nextBg = '#ffffff';
      var next = hero.nextElementSibling;
      if (next) {
        var bg = getComputedStyle(next).backgroundColor;
        if (bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') nextBg = bg;
      }
      var d = document.createElement('div');
      d.className = 'ny-bank';
      d.innerHTML = '<svg viewBox="0 0 1440 70" preserveAspectRatio="none" aria-hidden="true">' +
        '<path fill="rgba(255,255,255,.14)" d="M0 38 C120 18 210 44 330 30 S560 8 700 28 S940 50 1080 26 S1330 10 1440 30 V70 H0Z"/>' +
        '<path fill="' + nextBg + '" d="M0 50 C140 34 260 58 400 44 S640 26 780 42 S1020 62 1160 40 S1360 30 1440 44 V70 H0Z"/></svg>';
      hero.appendChild(d);
    }

    /* ---------- falling snow over the whole site ---------- */
    function snow(reduceMotion) {
      var c = document.createElement('canvas');
      c.className = 'ny-snow';
      c.setAttribute('aria-hidden', 'true');
      document.body.appendChild(c);
      var ctx = c.getContext('2d');
      var W, H, flakes = [], running = true, last = 0, t = 0;

      function size() {
        W = window.innerWidth; H = window.innerHeight;
        c.width = Math.round(W * DPR); c.height = Math.round(H * DPR);
        ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
        var target = Math.round(Math.min(170, Math.max(55, W * H / 9000)) * (reduceMotion ? 0.4 : 1));
        while (flakes.length < target) flakes.push(flake(true));
        flakes.length = target;
      }
      function flake(anyY) {
        var layer = Math.random();             // 0 = far, 1 = near
        var r = 0.8 + layer * layer * 3.2;
        return {
          x: Math.random() * W, y: anyY ? Math.random() * H : -10,
          r: r, vy: (18 + layer * 55) * (reduceMotion ? 0.35 : 1),
          sway: 10 + Math.random() * 25, ph: Math.random() * 6.28, sp: 0.4 + Math.random() * 0.9,
          a: 0.45 + layer * 0.5
        };
      }
      function draw(now) {
        if (!running) return;
        var dt = Math.min(0.05, (now - (last || now)) / 1000); last = now; t += dt;
        ctx.clearRect(0, 0, W, H);
        for (var i = 0; i < flakes.length; i++) {
          var f = flakes[i];
          f.y += f.vy * dt;
          var x = f.x + Math.sin(t * f.sp + f.ph) * f.sway;
          if (f.y > H + 10) { flakes[i] = flake(false); continue; }
          // soft grey edge keeps flakes visible on white sections, white core reads as snow on dark
          ctx.beginPath(); ctx.arc(x, f.y, f.r + 0.8, 0, 6.2832);
          ctx.fillStyle = 'rgba(150,160,180,' + (f.a * 0.16) + ')'; ctx.fill();
          ctx.beginPath(); ctx.arc(x, f.y, f.r, 0, 6.2832);
          ctx.fillStyle = 'rgba(255,255,255,' + f.a + ')'; ctx.fill();
        }
        requestAnimationFrame(draw);
      }
      size();
      window.addEventListener('resize', size);
      document.addEventListener('visibilitychange', function () {
        running = !document.hidden;
        if (running) { last = 0; requestAnimationFrame(draw); }
      });
      requestAnimationFrame(draw);
    }

    /* ---------- fireworks behind the hero text ---------- */
    function fireworks() {
      var hero = document.querySelector('.hero');
      if (!hero) return;
      var c = document.createElement('canvas');
      c.className = 'ny-fw';
      c.setAttribute('aria-hidden', 'true');
      hero.insertBefore(c, hero.firstChild);
      var ctx = c.getContext('2d');
      var W, H, rockets = [], parts = [], visible = true, running = true, last = 0, nextLaunch = 0, intro = 3;
      var COLORS = ['#f6d27a', '#fff3c4', '#ffffff', '#e8b44a', '#ff8a5c', '#ffd1e0', '#bfe3ff'];

      function size() {
        var r = hero.getBoundingClientRect();
        W = r.width; H = r.height;
        c.width = Math.round(W * DPR); c.height = Math.round(H * DPR);
        ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      }
      function launch() {
        var mobile = W < 700;
        // keep bursts mostly on the open side of the hero, away from the video on desktop
        var x = mobile ? W * (0.15 + Math.random() * 0.7) : W * (0.05 + Math.random() * 0.5);
        rockets.push({ x: x, y: H, vx: (Math.random() - 0.5) * 30, vy: -(H * (0.55 + Math.random() * 0.25)),
          ty: H * (0.06 + Math.random() * 0.2), col: COLORS[(Math.random() * COLORS.length) | 0] });
      }
      function burst(x, y, col) {
        var n = W < 700 ? 46 : 70, alt = COLORS[(Math.random() * COLORS.length) | 0];
        for (var i = 0; i < n; i++) {
          var a = (i / n) * 6.2832 + Math.random() * 0.2, s = (W < 700 ? 35 : 50) + Math.random() * (W < 700 ? 70 : 100);
          parts.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1, decay: 0.45 + Math.random() * 0.35,
            col: Math.random() < 0.75 ? col : alt, r: 1 + Math.random() * 1.4 });
        }
      }
      function frame(now) {
        if (!running) return;
        var dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
        ctx.globalCompositeOperation = 'destination-out';
        ctx.fillStyle = 'rgba(0,0,0,' + Math.min(1, dt * 7) + ')';
        ctx.fillRect(0, 0, W, H);
        ctx.globalCompositeOperation = 'lighter';

        if (visible) {
          nextLaunch -= dt;
          if (nextLaunch <= 0) {
            launch();
            nextLaunch = intro > 0 ? 0.35 : 1.1 + Math.random() * 1.8;
            if (intro > 0) intro--;
          }
        }
        for (var i = rockets.length - 1; i >= 0; i--) {
          var r = rockets[i];
          r.x += r.vx * dt; r.y += r.vy * dt; r.vy += 120 * dt;
          ctx.beginPath(); ctx.arc(r.x, r.y, 1.6, 0, 6.2832); ctx.fillStyle = '#fff3c4'; ctx.fill();
          if (r.y <= r.ty || r.vy >= 0) { burst(r.x, r.y, r.col); rockets.splice(i, 1); }
        }
        for (var j = parts.length - 1; j >= 0; j--) {
          var p = parts[j];
          p.vx *= (1 - 1.6 * dt); p.vy *= (1 - 1.6 * dt); p.vy += 55 * dt;
          p.x += p.vx * dt; p.y += p.vy * dt; p.life -= p.decay * dt;
          if (p.life <= 0) { parts.splice(j, 1); continue; }
          ctx.globalAlpha = Math.max(0, p.life) * 0.75;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.2832); ctx.fillStyle = p.col; ctx.fill();
        }
        ctx.globalAlpha = 1;
        requestAnimationFrame(frame);
      }
      size();
      window.addEventListener('resize', size);
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (es) { visible = es[0].isIntersecting; }, { threshold: 0.05 }).observe(hero);
      }
      document.addEventListener('visibilitychange', function () {
        running = !document.hidden;
        if (running) { last = 0; requestAnimationFrame(frame); }
      });
      requestAnimationFrame(frame);
    }
  };
})();
