/* LATRO — Ramadan theme for the portfolio.
   Picked from the dashboard (🎨 الثيم → رمضان).
   Called by script.js: window.LatroRamadan(content.ramadan)
   Real photo background that follows the time of day (day / sunset / night),
   "رمضان كريم" in Arabic calligraphy above the title, twinkling stars at night,
   LATRO's original logo in the header, and background music. */
(function () {
  'use strict';

  var IMG = 'img/ramadan/';

  // day: 05:00–15:59 · sunset (maghrib light): 16:00–18:59 · night: 19:00–04:59
  function phase() {
    var q = /[?&]ph=(day|sunset|night)\b/.exec(location.search);
    if (q) return q[1];
    var h = new Date().getHours();
    if (h >= 5 && h < 16) return 'day';
    if (h >= 16 && h < 19) return 'sunset';
    return 'night';
  }

  window.LatroRamadan = function (cfg) {
    cfg = cfg || {};
    if (document.documentElement.classList.contains('rm-on')) return;
    document.documentElement.classList.add('rm-on');
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var hero = document.querySelector('.hero');

    styles();
    if (cfg.sky !== false && hero) sky();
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
        '.rm-on .nav .logo img#navLogo{width:52px;height:52px;border-radius:50%;background:#fff;object-fit:contain;padding:7px;box-sizing:border-box;filter:drop-shadow(0 2px 8px rgba(0,0,0,.45))}' +
        '@media(max-width:600px){.rm-on .nav .logo img#navLogo{width:46px;height:46px}}' +
        '.rm-greet{display:block;font-family:"LatroRuqaa","Aref Ruqaa",serif;font-weight:700;direction:rtl;text-align:left;' +
          'font-size:clamp(2.6rem,6vw,4.4rem);line-height:1.35;margin:0 0 .1rem;color:#fff;' +
          'text-shadow:0 0 18px rgba(246,210,122,.55),0 0 42px rgba(246,210,122,.25),0 3px 10px rgba(0,0,0,.7);' +
          'animation:rmIn 1.2s cubic-bezier(.2,.7,.2,1) both}' +
        '@keyframes rmIn{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}' +
        '.rm-stars{position:absolute;inset:0;width:100%;height:100%;z-index:0;pointer-events:none}' +
        '@media(max-width:860px){.rm-bg::after{background:linear-gradient(180deg,rgba(6,10,28,.55) 0%,rgba(6,10,28,.82) 40%,rgba(6,10,28,.88) 70%,rgba(6,10,28,.6) 100%)}' +
          '.rm-bg.sunset::after{background:linear-gradient(180deg,rgba(28,12,6,.55) 0%,rgba(28,12,6,.8) 40%,rgba(28,12,6,.86) 70%,rgba(10,6,20,.6) 100%)}}' +
        '@media(prefers-reduced-motion:reduce){.rm-bg i,.rm-greet{animation:none}}';
      document.head.appendChild(s);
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
        im.src = IMG + f;
      }
      function fit() {
        var ph = phase();
        var r = hero.getBoundingClientRect();
        var o = r.width / Math.max(r.height, 1) > 1.05 ? 'w' : 't', other = o === 'w' ? 't' : 'w';
        var t = ph === 'night' ? 'night' : 'day';
        var list = t === 'night'
          ? ['bg-' + o + '-night.webp', 'bg-' + other + '-night.webp', 'bg-' + o + '-day.webp', 'bg-w-day.webp']
          : ['bg-' + o + '-day.webp', 'bg-w-day.webp'];
        tryLoad(list, function (f) {
          if (!f) return;
          bg.firstChild.style.backgroundImage = 'url(' + IMG + f + ')';
          bg.classList.toggle('sunset', ph === 'sunset');
          bg.classList.toggle('night', ph === 'night');
          bg.classList.toggle('night-tint', ph === 'night' && f.indexOf('night') < 0);
        });
      }
      fit();
      window.addEventListener('resize', fit);
      setInterval(fit, 5 * 60 * 1000); // follows the clock while the page stays open
    }

    function greeting(text) {
      var h1 = document.getElementById('heroTitle');
      if (!h1) return;
      var g = document.createElement('div');
      g.className = 'rm-greet';
      g.setAttribute('lang', 'ar');
      g.textContent = text;
      h1.parentNode.insertBefore(g, h1);
    }

    /* Ramadan uses LATRO's original logo (not the Santa-hat New Year one) */
    function logo() {
      var img = document.getElementById('navLogo');
      if (!img) return;
      img.src = IMG + 'logo-original.webp';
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
