/* LATRO — Ramadan theme for the portfolio.
   Picked from the dashboard (🎨 الثيم → رمضان).
   Called by script.js: window.LatroRamadan(content.ramadan)
   Same look as the Ramadan theme of the operation system (latro-operation.vercel.app):
   the festive old-alley photos (day / sunset / night, wide for laptops, tall for phones),
   the white "رمضان كريم" calligraphy, the cream LATRO logo, navy panels with thin gold
   borders, and background music. The photos are read from the operation system itself,
   so both sites always show the same pictures. */
(function () {
  'use strict';

  var IMG = 'img/ramadan/';
  var SRC = 'https://latro-operation.vercel.app/';

  // same clock as the operation system:
  // day 06:30–16:30 · sunset 16:30–18:30 (and sunrise 05:00–06:30) · night 18:30–05:00
  function phase() {
    var q = /[?&]ph=(day|sunset|night)\b/.exec(location.search);
    if (q) return q[1];
    var d = new Date(), m = d.getHours() * 60 + d.getMinutes();
    if (m >= 390 && m < 990) return 'day';
    if ((m >= 990 && m < 1110) || (m >= 300 && m < 390)) return 'sunset';
    return 'night';
  }
  function suffix(ph) { return ph === 'sunset' ? 'sun' : ph; }

  window.LatroRamadan = function (cfg) {
    cfg = cfg || {};
    if (cfg.src) SRC = cfg.src;
    if (document.documentElement.classList.contains('rm-on')) return;
    document.documentElement.classList.add('rm-on');
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var hero = document.querySelector('.hero');

    styles();
    if (cfg.site !== false) site();
    if (cfg.sky !== false && hero) sky();
    if (cfg.lanterns === true) lanterns(reduce); // lanterns are off (removed at the owner's request)
    if (cfg.greeting !== '') greeting(cfg.greeting || 'رمضان كريم');
    if (cfg.logo !== false) logo();
    if (cfg.stars !== false && hero && !reduce) stars();
    if (cfg.music !== false && window.LatroMusic) {
      var track = cfg.musicFile || 'audio/ramadan.m4a';
      // only show the music button once the track is actually on the site
      fetch(track, { method: 'HEAD', cache: 'no-store' }).then(function (r) {
        if (r.ok) window.LatroMusic(track, 'latro_rm_music');
      }).catch(function () {});
    }

    function styles() {
      var s = document.createElement('style');
      s.textContent =
        '@font-face{font-family:"LatroRuqaa";src:url("fonts/aref-ruqaa-700.woff2") format("woff2");font-weight:700;font-display:swap}' +
        '.rm-bg{position:absolute;inset:0;z-index:0;pointer-events:none;overflow:hidden;background:#0a1230}' +
        '.rm-bg i{position:absolute;inset:0;background-size:cover;background-position:center;transition:opacity 1.2s;animation:rmZoom 30s ease-in-out infinite alternate}' +
        '.rm-bg.sunset i{filter:sepia(.35) saturate(1.25) hue-rotate(-12deg) brightness(.92)}' +
        '.rm-bg::after{content:"";position:absolute;inset:0;' +
          'background:linear-gradient(90deg,rgba(6,10,28,.9) 0%,rgba(6,10,28,.74) 42%,rgba(6,10,28,.3) 72%,rgba(6,10,28,.45) 100%),linear-gradient(180deg,rgba(6,10,28,.35),transparent 30%,transparent 70%,rgba(6,10,28,.75))}' +
        '.rm-bg.sunset::after{background:linear-gradient(90deg,rgba(28,12,6,.88) 0%,rgba(28,12,6,.7) 42%,rgba(28,12,6,.28) 72%,rgba(28,12,6,.42) 100%),linear-gradient(180deg,rgba(28,12,6,.35),transparent 30%,transparent 70%,rgba(10,6,20,.75))}' +
        '.rm-bg.night-tint i{filter:brightness(.42) saturate(.75) hue-rotate(18deg) contrast(1.05)}' +
        '@keyframes rmZoom{from{transform:scale(1)}to{transform:scale(1.06)}}' +
        '.rm-on .hero::before{display:none}' +
        '.rm-on .nav .logo img#navLogo.rm-logo{width:auto;height:58px;max-width:160px;border-radius:0;background:none;padding:0;object-fit:contain;filter:drop-shadow(0 2px 6px rgba(0,0,0,.55)) drop-shadow(0 0 10px rgba(226,182,92,.25))}' +
        '@media(max-width:600px){.rm-on .nav .logo img#navLogo.rm-logo{height:46px}}' +
        '.rm-kareem{display:block;width:auto;height:clamp(78px,11vw,140px);max-width:100%;margin:0 0 .4rem;' +
          'filter:drop-shadow(0 3px 6px rgba(0,0,0,.75)) drop-shadow(0 0 14px rgba(246,210,122,.45));animation:rmIn 1.2s cubic-bezier(.2,.7,.2,1) both}' +
        '.rm-greet{display:block;font-family:"LatroRuqaa","Aref Ruqaa",serif;font-weight:700;direction:rtl;text-align:left;' +
          'font-size:clamp(2.6rem,6vw,4.4rem);line-height:1.35;margin:0 0 .1rem;color:#fff;' +
          'text-shadow:0 0 18px rgba(246,210,122,.55),0 0 42px rgba(246,210,122,.25),0 3px 10px rgba(0,0,0,.7);' +
          'animation:rmIn 1.2s cubic-bezier(.2,.7,.2,1) both}' +
        '@keyframes rmIn{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}' +
        '.rm-stars{position:absolute;inset:0;width:100%;height:100%;z-index:0;pointer-events:none}' +
        '@media(max-width:860px){.rm-bg::after{background:linear-gradient(180deg,rgba(6,10,28,.55) 0%,rgba(6,10,28,.82) 40%,rgba(6,10,28,.88) 70%,rgba(6,10,28,.6) 100%)}' +
          '.rm-bg.sunset::after{background:linear-gradient(180deg,rgba(28,12,6,.55) 0%,rgba(28,12,6,.8) 40%,rgba(28,12,6,.86) 70%,rgba(10,6,20,.6) 100%)}}' +
        '@media(prefers-reduced-motion:reduce){.rm-bg i,.rm-greet,.rm-kareem{animation:none}}';
      document.head.appendChild(s);
    }

    /* the theme across the whole site: navy + cream + gold, a faint Islamic pattern,
       a gold ornament over each heading, and arches between the hero and the page */
    function site() {
      var gold = '#e2b65c';
      var star = "data:image/svg+xml," + encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><g fill="none" stroke="' + gold + '" stroke-width="1">' +
        '<path d="M32 6l7.5 18.5L58 32l-18.5 7.5L32 58l-7.5-18.5L6 32l18.5-7.5z"/><path d="M32 14l12.7 5.3L50 32l-5.3 12.7L32 50l-12.7-5.3L14 32l5.3-12.7z"/>' +
        '<circle cx="32" cy="32" r="4"/><path d="M0 0l6 6M64 0l-6 6M0 64l6-6M64 64l-6-6"/></g></svg>');
      var orn = "data:image/svg+xml," + encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="18" viewBox="0 0 120 18"><g fill="' + gold + '">' +
        '<rect x="0" y="8.25" width="44" height="1.5" rx=".75"/><rect x="76" y="8.25" width="44" height="1.5" rx=".75"/>' +
        '<path d="M66 9a7 7 0 1 1-7.2-7 5.6 5.6 0 1 0 7.2 7z"/><path d="M63.5 4.2l.7 1.5 1.6.2-1.2 1.1.3 1.6-1.4-.8-1.4.8.3-1.6-1.2-1.1 1.6-.2z"/></g></svg>');
      var arches = "data:image/svg+xml," + encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="40" viewBox="0 0 96 40" preserveAspectRatio="none">' +
        '<path fill="#fbf6ea" d="M0 40V22C10 22 16 8 24 2c8 6 14 20 24 20s16-14 24-20c8 6 14 20 24 20v18z"/></svg>');
      var s = document.createElement('style');
      s.textContent =
        '.rm-on{--ink:#0b1433;--ink2:#15214f;--paper:#fbf6ea;--tint:#f3e9d2;--blue:#0b1433;--sun:' + gold + ';--mute:#6d6352}' +
        '.rm-on body{background:var(--paper)}' +
        '.rm-on .nav.solid{background:rgba(11,20,51,.93)}' +
        '.rm-on .section{position:relative}' +
        '.rm-on .section::before{content:"";position:absolute;inset:0;pointer-events:none;background:url("' + star + '") 0 0/64px 64px;opacity:.07}' +
        '.rm-on .section.dark::before{opacity:.1}' +
        '.rm-on .section > :not(.rm-lan){position:relative}' +
        '.rm-on .section h2::before{content:"";display:block;width:120px;height:18px;margin:0 0 1rem;background:url("' + orn + '") no-repeat 0 0/120px 18px}' +
        '.rm-on .foot{background:#070d24}' +
        '.rm-on .section.dark,.rm-on .foot{background-color:#0b1433;background-image:linear-gradient(rgba(9,16,42,.78),rgba(9,16,42,.84)),var(--rm-photo,none);' +
          'background-size:cover;background-position:center;background-attachment:fixed}' +
        '.rm-on.rm-night .section.dark,.rm-on.rm-night .foot{background-image:linear-gradient(rgba(5,9,26,.8),rgba(5,9,26,.86)),var(--rm-photo,none)}' +
        '.rm-on .foot{background-image:linear-gradient(rgba(5,9,26,.88),rgba(5,9,26,.92)),var(--rm-photo,none)}' +
        '.rm-on .panel,.rm-on .scard,.rm-on .form{background:rgba(14,24,62,.78);border:1px solid rgba(226,182,92,.32);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}' +
        '@media(max-width:860px),(hover:none){.rm-on .section.dark,.rm-on .foot{background-attachment:scroll}}' +
        '.rm-on .tabs button[aria-selected=true]{background:rgba(226,182,92,.12)}' +
        '.rm-on .btn-dark{background:var(--ink);border-color:var(--ink);color:#fff}' +
        '.rm-on .form{border:1px solid rgba(226,182,92,.25)}' +
        '.rm-arches{position:absolute;left:0;right:0;bottom:-1px;height:44px;z-index:2;pointer-events:none;background:url("' + arches + '") repeat-x 0 100%/96px 44px}' +
        '@media(max-width:700px){.rm-arches{height:28px;background-size:64px 28px}}';
      document.head.appendChild(s);
      if (hero) { var a = document.createElement('div'); a.className = 'rm-arches'; a.setAttribute('aria-hidden', 'true'); hero.appendChild(a); }
    }

    /* real lanterns hanging on gold chains, swaying, with a warm flickering glow.
       They are placed ONLY in empty space: the page measures where text, buttons, images and the
       video are, and hangs a lantern only where the whole drop (chain + lantern) is clear. */
    function lanterns(reduceMotion) {
      var RATIO = 784 / 360; // lantern image height / width
      var s = document.createElement('style');
      s.textContent =
        '.rm-lan{position:absolute;top:0;z-index:3;pointer-events:none;transform-origin:50% 0;display:flex;flex-direction:column;align-items:center;' +
          'animation:rmSway var(--d,6s) ease-in-out var(--dl,0s) infinite alternate}' +
        '.rm-lan .ch{width:2px;height:var(--l,80px);background:repeating-linear-gradient(180deg,#f3d58f 0 3px,#8a6424 3px 5px);box-shadow:0 0 2px rgba(0,0,0,.45)}' +
        '.rm-lan .lt{position:relative;width:var(--w,70px);margin-top:-2px}' +
        '.rm-lan img{display:block;width:100%;height:auto;filter:drop-shadow(0 12px 16px rgba(0,0,0,.45))}' +
        '.rm-lan .gl{position:absolute;left:-55%;right:-55%;top:30%;bottom:8%;border-radius:50%;' +
          'background:radial-gradient(closest-side,rgba(255,196,96,.42),rgba(255,166,60,.14) 55%,transparent 75%);mix-blend-mode:screen;animation:rmFlick 2.6s ease-in-out infinite}' +
        '@keyframes rmSway{from{transform:rotate(calc(var(--a,2.5deg) * -1))}to{transform:rotate(var(--a,2.5deg))}}' +
        '@keyframes rmFlick{0%,100%{opacity:.85}18%{opacity:1}35%{opacity:.7}52%{opacity:.95}70%{opacity:.78}86%{opacity:1}}' +
        '@media(prefers-reduced-motion:reduce){.rm-lan,.rm-lan .gl{animation:none}}';
      document.head.appendChild(s);

      var HOSTS = [
        { el: hero, max: 2, top: 96, nav: true },            // keep the lantern body below the menu bar
        { el: document.getElementById('about'), max: 1, top: 0 },
        { el: document.getElementById('team'), max: 1, top: 0 },
        { el: document.getElementById('contact'), max: 1, top: 0 }
      ];
      var CONTENT = 'h1,h2,h3,h4,p,li,a,button,img,video,figure,form,input,textarea,label,small,strong,b,span,.frame,.ny-santa,.panel,.scard,.member,.tabs,.rm-greet,.links,.clients figure,.route li';
      var SKIP = '.rm-lan,.rm-bg,.rm-stars,.rm-arches,.ny-bank,.ny-fw,canvas';

      function place() {
        document.querySelectorAll('.rm-lan').forEach(function (n) { n.remove(); });
        HOSTS.forEach(function (h, hi) {
          var host = h.el;
          if (!host || host.hidden || !host.offsetHeight) return;
          var hr = host.getBoundingClientRect();
          var W = hr.width, H = hr.height;
          // occupied boxes, relative to the section, padded so lanterns keep their distance
          var pad = 18, boxes = [];
          host.querySelectorAll(CONTENT).forEach(function (e) {
            if (e.closest(SKIP)) return;
            var r = e.getBoundingClientRect();
            if (r.width < 2 || r.height < 2) return;
            var cs = getComputedStyle(e);
            if (cs.visibility === 'hidden' || cs.display === 'none') return;
            boxes.push([r.left - hr.left - pad, r.top - hr.top - pad, r.right - hr.left + pad, r.bottom - hr.top + pad]);
          });
          // the fixed menu bar sits over the top of the hero: its links and logo count as occupied
          if (h.nav) document.querySelectorAll('.nav a,.nav button,.nav img').forEach(function (e) {
            var r = e.getBoundingClientRect();
            if (r.width < 2) return;
            boxes.push([r.left - hr.left - pad, 0, r.right - hr.left + pad, r.bottom - hr.top + pad]);
          });
          // for each column, how far down is it empty from the top of the section?
          var step = 6, cols = Math.ceil(W / step), free = new Array(cols);
          for (var c = 0; c < cols; c++) {
            var x = c * step, f = H;
            for (var b = 0; b < boxes.length; b++) {
              var bx = boxes[b];
              if (x >= bx[0] && x <= bx[2] && bx[1] < f) f = Math.max(0, bx[1]);
            }
            free[c] = f;
          }
          var made = 0, used = [];
          var sizes = W < 700 ? [40, 34] : [74, 60, 50, 42];
          for (var si = 0; si < sizes.length && made < h.max; si++) {
            var lw = sizes[si], lh = Math.round(lw * RATIO);
            var need = h.top + lh + 24;               // chain must at least clear the top area
            var span = Math.ceil((lw + 24) / step);    // lantern width + sway room
            var best = null;
            for (var c0 = 1; c0 + span < cols - 1; c0++) {
              var minFree = Infinity;
              for (var k = c0; k < c0 + span; k++) minFree = Math.min(minFree, free[k]);
              if (minFree < need) continue;
              var cx = (c0 + span / 2) * step;
              var clash = used.some(function (u) { return Math.abs(u - cx) < Math.max(lw * 2.2, W * 0.3); });
              if (clash) continue;
              // prefer roomy spots, a little away from the very edge
              var score = minFree + Math.min(cx, W - cx) * 0.15;
              if (!best || score > best.score) best = { cx: cx, free: minFree, score: score };
            }
            if (!best) continue;
            var room = best.free - lh - 16;
            var len = Math.max(h.top + 10, Math.min(room, h.top + 40 + ((hi * 37 + made * 53) % 90)));
            if (len + lh > best.free) continue;
            used.push(best.cx);
            var el = document.createElement('div');
            el.className = 'rm-lan';
            el.setAttribute('aria-hidden', 'true');
            el.style.cssText = 'left:' + Math.round(best.cx - lw / 2) + 'px;--l:' + Math.round(len) + 'px;--w:' + lw + 'px;' +
              '--d:' + (5 + ((made + hi) % 3) * 0.8) + 's;--dl:' + (-(made * 1.3 + hi * 0.7)) + 's;--a:' + (lw > 55 ? 2 : 3) + 'deg';
            el.innerHTML = '<span class="ch"></span><span class="lt"><span class="gl"></span><img src="' + IMG + 'lantern.webp" alt=""></span>';
            host.appendChild(el);
            made++;
          }
        });
      }
      var t;
      function later() { clearTimeout(t); t = setTimeout(place, 250); }
      // wait for the page to settle (text animations, fonts, video frame) before measuring
      setTimeout(place, 1600);
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(later);
      window.addEventListener('resize', later);
      window.addEventListener('load', later);
    }

    /* real photo behind the hero, wide or tall to match the screen */
    function sky() {
      var bg = document.createElement('div');
      bg.className = 'rm-bg';
      bg.setAttribute('aria-hidden', 'true');
      bg.appendChild(document.createElement('i'));
      hero.insertBefore(bg, hero.firstChild);
      // best photo for this screen and time; falls back to the wide day photo (tinted) when one is missing
      var cache = {};
      function tryLoad(list, done) {
        if (!list.length) return done(null);
        var f = list[0];
        if (cache[f] !== undefined) return cache[f] ? done(f) : tryLoad(list.slice(1), done);
        var im = new Image();
        im.onload = function () { cache[f] = true; done(f); };
        im.onerror = function () { cache[f] = false; tryLoad(list.slice(1), done); };
        im.src = f;
      }
      function fit() {
        var ph = phase(), sf = suffix(ph);
        var r = hero.getBoundingClientRect();
        var wide = r.width / Math.max(r.height, 1) > 1.05;
        var o = wide ? 'wide' : 'tall', other = wide ? 'tall' : 'wide';
        // the operation system's alley photos first; our own day photo only if that site can't be reached
        var list = [SRC + 'rms-' + o + '-' + sf + '.webp', SRC + 'rms-' + other + '-' + sf + '.webp', IMG + 'bg-w-day.webp'];
        tryLoad(list, function (f) {
          if (!f) return;
          bg.firstChild.style.backgroundImage = 'url(' + f + ')';
          var fallback = f.indexOf(SRC) !== 0;
          // the darker sections use the small, soft copy of the same photo (like inside the system)
          var vw = window.innerWidth / Math.max(window.innerHeight, 1) > 1 ? 'w' : 't';
          var soft = fallback ? f : SRC + 'rms-app-' + vw + '-' + sf + '.webp';
          document.documentElement.style.setProperty('--rm-photo', 'url(' + soft + ')');
          document.documentElement.classList.toggle('rm-night', ph === 'night');
          bg.classList.toggle('sunset', ph === 'sunset' && fallback);
          bg.classList.toggle('night', ph === 'night');
          bg.classList.toggle('night-tint', ph === 'night' && fallback);
        });
      }
      fit();
      window.addEventListener('resize', fit);
      setInterval(fit, 5 * 60 * 1000); // follows the clock while the page stays open
    }

    function greeting(text) {
      var h1 = document.getElementById('heroTitle');
      if (!h1) return;
      var g;
      if (text === 'رمضان كريم') {
        // the same white calligraphy as the operation system
        g = document.createElement('img');
        g.className = 'rm-kareem';
        g.alt = text;
        g.setAttribute('lang', 'ar');
        g.decoding = 'async';
        g.onerror = function () { var t = document.createElement('div'); t.className = 'rm-greet'; t.setAttribute('lang', 'ar'); t.textContent = text; g.replaceWith(t); };
        g.src = SRC + 'rm-kareem.webp';
      } else {
        g = document.createElement('div');
        g.className = 'rm-greet';
        g.setAttribute('lang', 'ar');
        g.textContent = text;
      }
      h1.parentNode.insertBefore(g, h1);
    }

    /* LATRO's original logo in cream, the same as the operation system's Ramadan theme */
    function logo() {
      var img = document.getElementById('navLogo');
      if (!img) return;
      var im = new Image();
      im.onload = function () { img.src = im.src; img.classList.add('rm-logo'); };
      im.onerror = function () { img.src = IMG + 'logo-original.webp'; };
      im.src = SRC + 'rm-logo.webp';
    }

    /* small twinkling stars in the upper part of the hero, only at night */
    function stars() {
      if (phase() !== 'night') return;
      var c = document.createElement('canvas');
      c.className = 'rm-stars';
      c.setAttribute('aria-hidden', 'true');
      var bg = hero.querySelector('.rm-bg');
      if (bg && bg.nextSibling) hero.insertBefore(c, bg.nextSibling); else hero.insertBefore(c, hero.firstChild);
      var ctx = c.getContext('2d'), DPR = Math.min(window.devicePixelRatio || 1, 1.5), W, H, list = [], run = true;
      function size() {
        var r = hero.getBoundingClientRect(); W = r.width; H = r.height;
        c.width = Math.round(W * DPR); c.height = Math.round(H * DPR); ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
        var n = Math.round(Math.min(90, W * H / 14000));
        list = [];
        for (var i = 0; i < n; i++) list.push({ x: Math.random() * W, y: Math.random() * H * 0.55, r: 0.5 + Math.random() * 1.3, p: Math.random() * 6.28, s: 0.6 + Math.random() * 1.6 });
      }
      function draw(t) {
        if (!run) return;
        t /= 1000;
        ctx.clearRect(0, 0, W, H);
        for (var i = 0; i < list.length; i++) {
          var s = list[i], a = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * s.s + s.p));
          ctx.globalAlpha = a * 0.9;
          ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.2832); ctx.fillStyle = '#fff6d8'; ctx.fill();
        }
        ctx.globalAlpha = 1;
        requestAnimationFrame(draw);
      }
      size(); window.addEventListener('resize', size);
      document.addEventListener('visibilitychange', function () { run = !document.hidden; if (run) requestAnimationFrame(draw); });
      requestAnimationFrame(draw);
    }
  };
})();
