(function () {
  'use strict';

  /* Content lives in content.json and is edited from /admin.html.
     The text already inside index.html is only a fallback if content.json can't load. */

  var $ = function (id) { return document.getElementById(id); };
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var BLOBS = {}; // preview only: unsaved uploads from the dashboard

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function url(p) {
    if (!p) return '';
    if (BLOBS[p]) return BLOBS[p];
    if (/^(https?:|blob:|data:|\/\/)/i.test(p) || p.indexOf('%') > -1) return p;
    return encodeURI(p);
  }
  function isVideo(p) { return /\.(mp4|webm|mov|m4v|ogv)(\?|$)/i.test(p || ''); }
  function media(p, alt) {
    if (isVideo(p)) return '<video src="' + esc(url(p)) + '" autoplay muted loop playsinline preload="metadata"></video>';
    return '<img src="' + esc(url(p)) + '" alt="' + esc(alt) + '" loading="lazy">';
  }
  function setText(id, v) { var el = $(id); if (el && v != null) el.textContent = v; }
  function setAttr(id, a, v) { var el = $(id); if (el && v) el.setAttribute(a, v); }

  /* ---------- Render content ---------- */
  var SERVICES = [], LABELS = [];

  function render(c) {
    var s = c.seo || {}, h = c.header || {}, hero = c.hero || {}, ab = c.about || {},
        ct = c.contact || {}, ft = c.footer || {};

    if (s.title) document.title = s.title;
    setAttr('pgDesc', 'content', s.description);
    setAttr('ogTitle', 'content', s.ogTitle);
    setAttr('ogDesc', 'content', s.ogDescription);
    setAttr('pgIcon', 'href', url(s.favicon));

    setAttr('navLogo', 'src', url(h.logo));
    setText('navBrand', h.brand);
    var nv = h.nav || {};
    setText('navAbout', nv.about); setText('navServices', nv.services); setText('navClients', nv.clients);
    setText('navTeam', nv.team); setText('navContact', nv.contact); setText('navCta', h.ctaText);

    setText('heroTitle', hero.title); setText('heroText', hero.text);
    setText('heroBtn1', hero.primaryBtn); setText('heroBtn2', hero.secondaryBtn);
    setText('shootLabel', hero.shootingLabel);
    if (hero.video) {
      var reel = $('reel'), src = $('reelSrc');
      if (src.getAttribute('src') !== url(hero.video)) { src.setAttribute('src', url(hero.video)); reel.load(); }
    }
    LABELS = (hero.rotating && hero.rotating.length) ? hero.rotating : LABELS;
    if (LABELS.length) setText('shot', LABELS[0]);

    setText('aboutTitle', ab.title); setText('aboutLead', ab.lead); setText('aboutText', ab.text);
    if (ab.timeline) {
      $('timeline').innerHTML = ab.timeline.map(function (t) {
        return '<li><b>' + esc(t.year) + '</b><div><h3>' + esc(t.place) + '</h3><p>' + esc(t.text) + '</p></div></li>';
      }).join('');
    }

    setText('servicesTitle', c.servicesTitle);
    if (c.services) SERVICES = c.services;

    setText('clientsTitle', c.clientsTitle);
    if (c.clients) {
      $('clientsList').innerHTML = c.clients.map(function (cl) {
        var inner = '<img src="' + esc(url(cl.logo)) + '" alt="' + esc(cl.name) + '" loading="lazy">';
        if (cl.link) inner = '<a href="' + esc(cl.link) + '" target="_blank" rel="noopener">' + inner + '</a>';
        return '<figure title="' + esc(cl.name) + '">' + inner + '</figure>';
      }).join('');
    }

    setText('teamTitle', c.teamTitle);
    if (c.team) {
      $('teamList').innerHTML = c.team.map(function (m) {
        var name = m.link ? '<a href="' + esc(m.link) + '" target="_blank" rel="noopener">' + esc(m.name) + '</a>' : esc(m.name);
        return '<article class="member' + (m.featured ? ' founder' : '') + '"><img src="' + esc(url(m.photo)) +
          '" alt="' + esc(m.name) + '" loading="lazy"><div><h3>' + name + '</h3><p>' + esc(m.role) + '</p></div></article>';
      }).join('');
    }

    setText('contactTitle', ct.title); setText('contactLead', ct.lead);
    var links = [];
    if (ct.email) links.push(['mailto:' + ct.email, ct.email, false]);
    if (ct.phone) links.push(['tel:' + ct.phone.replace(/[^\d+]/g, ''), ct.phone, false]);
    if (ct.whatsapp) links.push(['https://wa.me/' + ct.whatsapp.replace(/\D/g, ''), ct.whatsappText || 'WhatsApp', true]);
    if (ct.instagramUrl) links.push([ct.instagramUrl, ct.instagramText || 'Instagram', true]);
    (ct.extraLinks || []).forEach(function (l) { if (l.url) links.push([l.url, l.text || l.url, true]); });
    if (links.length) {
      $('contactLinks').innerHTML = links.map(function (l) {
        return '<li><a href="' + esc(l[0]) + '"' + (l[2] ? ' target="_blank" rel="noopener"' : '') + '>' + esc(l[1]) + '</a></li>';
      }).join('');
    }
    var fm = ct.form || {};
    setText('fName', fm.name); setText('fBrand', fm.brand); setText('fMsg', fm.message); setText('fBtn', fm.button);
    CONTACT_EMAIL = ct.email || CONTACT_EMAIL;

    var cr = c.careers;
    if (cr) {
      setText('careersTitle', cr.sectionTitle); setText('careersText', cr.sectionText); setText('careersBtn', cr.button);
      $('careers').hidden = !cr.enabled;
      if (/[?&]preview=1/.test(location.search)) {
        $('careersBtn').href = 'careers.html?preview=1';
      }
    }

    setText('footCompany', ft.company); setText('footCredit', ft.creditText); setAttr('footCredit', 'href', ft.creditUrl);
  }

  var CONTACT_EMAIL = 'latroservice1@gmail.com';

  /* ---------- Load content, then start the page ---------- */
  function loadContent() {
    if (/[?&]preview=1/.test(location.search)) {
      try {
        var p = JSON.parse(localStorage.getItem('latro_preview') || 'null');
        if (p) { BLOBS = p.__blobs || {}; return Promise.resolve(p.content); }
      } catch (e) { /* fall through */ }
    }
    return fetch('content.json?v=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
  }

  var LOADED = null;
  loadContent().then(function (c) {
    LOADED = c;
    try { render(c); } catch (e) { console.error('Render failed', e); }
  }).catch(function (e) {
    console.warn('content.json not loaded, showing built-in text', e);
  }).then(start).then(function () {
    if (!LOADED) return;
    var saved = LOADED.theme || (LOADED.newYear && LOADED.newYear.enabled ? 'newyear' : 'none');
    // the theme follows the 🎨 الثيم button of the operation system; the dashboard choice is the
    // fallback (and what the dashboard preview shows)
    var preview = /[?&]preview=1/.test(location.search);
    var forced = /[?&]theme=(newyear|ramadan|none)\b/.exec(location.search);
    if (forced) return applyTheme(forced[1]);
    if (preview || LOADED.themeFromOps === false) return applyTheme(saved);
    var done = false;
    var t = setTimeout(function () { if (!done) { done = true; applyTheme(saved); } }, 3500);
    fetch('api/theme', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      if (done) return; done = true; clearTimeout(t);
      applyTheme(d && d.theme ? d.theme : saved);
    }).catch(function () { if (!done) { done = true; clearTimeout(t); applyTheme(saved); } });
  });

  function applyTheme(theme) {
    try {
      if (theme === 'newyear' && window.LatroNewYear) window.LatroNewYear(Object.assign({}, LOADED.newYear, { enabled: true }));
      if (theme === 'ramadan' && window.LatroRamadan) window.LatroRamadan(LOADED.ramadan || {});
    } catch (e) { console.error('Theme failed', e); }
  }

  /* ---------- Page behaviour (same as before) ---------- */
  function start() {
    var nav = $('nav'), menu = $('menu'), burger = $('burger');
    function onScroll() { nav.classList.toggle('solid', window.scrollY > 40); }
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    burger.addEventListener('click', function () {
      var open = menu.classList.toggle('open');
      burger.setAttribute('aria-expanded', open);
    });
    menu.addEventListener('click', function (e) {
      if (e.target.tagName === 'A') { menu.classList.remove('open'); burger.setAttribute('aria-expanded', false); }
    });

    /* Services tabs */
    var tabs = $('tabs'), panel = $('panel');
    function pts(s) { return (s.points || []).map(function (p) { return '<li>' + esc(p) + '</li>'; }).join(''); }
    function badge(s) { return s.isNew ? '<span class="new">New</span>' : ''; }
    function show(i) {
      var s = SERVICES[i];
      if (!s) return;
      [].forEach.call(tabs.children, function (b, n) { b.setAttribute('aria-selected', n === i); });
      var clone = panel.cloneNode(false);
      clone.innerHTML = media(s.media, s.name) + '<div><h3>' + esc(s.name) + badge(s) + '</h3><ul>' + pts(s) + '</ul></div>';
      panel.replaceWith(clone);
      panel = clone;
    }
    tabs.innerHTML = '';
    SERVICES.forEach(function (s, i) {
      var b = document.createElement('button');
      b.type = 'button'; b.setAttribute('role', 'tab'); b.textContent = s.name;
      b.addEventListener('click', function () { show(i); });
      tabs.appendChild(b);
    });
    show(0);

    /* Phone: all services as swipeable cards */
    $('svcScroll').innerHTML = SERVICES.map(function (s) {
      return '<article class="scard">' + media(s.media, s.name) + '<h3>' + esc(s.name) + badge(s) + '</h3><ul>' + pts(s) + '</ul></article>';
    }).join('');

    /* Viewfinder: cycles through labels, REC timer */
    var shot = $('shot'), timer = $('timer'), n = 0, sec = 0;
    var labels = LABELS.length ? LABELS : ['Social media', 'Paid ads', 'Video production', 'Brand design', 'Strategy', 'SEO'];
    setInterval(function () {
      sec++;
      timer.textContent = '00:' + (sec % 60 < 10 ? '0' : '') + (sec % 60);
    }, 1000);
    if (!reduce && labels.length > 1) {
      setInterval(function () {
        shot.classList.add('out');
        setTimeout(function () {
          n = (n + 1) % labels.length;
          shot.textContent = labels[n];
          shot.classList.remove('out');
        }, 300);
      }, 2600);
    }

    /* Hero headline: words rise one by one */
    var h1 = document.querySelector('.hero h1');
    h1.innerHTML = h1.textContent.split(' ').map(function (w, i) {
      return '<span class="w"><span style="--i:' + i + '">' + esc(w) + '</span></span>';
    }).join(' ');

    /* Reveal on scroll */
    var targets = document.querySelectorAll('.section h2,#about p,.route li,.tabs,.clients figure,.member,.form,.links li');
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (e.isIntersecting) {
            var t = e.target;
            t.classList.add('in'); io.unobserve(t);
            setTimeout(function () { t.style.transitionDelay = ''; }, 1400);
          }
        });
      }, { threshold: .15 });
      [].forEach.call(targets, function (el, i) {
        el.classList.add('rv');
        el.style.transitionDelay = (i % 4) * 90 + 'ms';
        io.observe(el);
      });
    }

    /* Contact form: opens the visitor's email app with the message filled in */
    $('form').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = e.target;
      var body = 'Name: ' + f.name.value + '\nBrand: ' + f.brand.value + '\n\n' + f.msg.value;
      window.location.href = 'mailto:' + CONTACT_EMAIL + '?subject=' +
        encodeURIComponent('New project from ' + f.brand.value) + '&body=' + encodeURIComponent(body);
    });

    /* Intro video + sound button */
    var frame = $('frame'), reel = $('reel'), snd = $('snd');
    if (reel.readyState >= 2) frame.classList.add('has-video');
    reel.addEventListener('loadeddata', function () { frame.classList.add('has-video'); });
    if (reduce) reel.removeAttribute('autoplay');
    snd.addEventListener('click', function () {
      reel.muted = !reel.muted;
      snd.innerHTML = reel.muted ? '&#128263;' : '&#128266;';
      snd.setAttribute('aria-label', reel.muted ? 'Turn sound on' : 'Turn sound off');
    });

    $('yr').textContent = new Date().getFullYear();
  }
})();
