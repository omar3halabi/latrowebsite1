(function () {
  'use strict';

  /* =========================================================
     LATRO dashboard
     - Reads content.json (from GitHub when connected, otherwise from the site)
     - Edits every text, image and video on the site
     - "حفظ ونشر" commits content.json + any new media to GitHub in ONE commit,
       then Vercel redeploys the site automatically (~1 minute)
     ========================================================= */

  var SETTINGS_KEY = 'latro_admin_settings';
  var MAX_VIDEO_MB = 50;
  var WARN_VIDEO_MB = 20;
  var MAX_IMAGE_SIDE = 1800;

  var content = null;       // the live, edited content
  var savedJSON = '';       // last saved/loaded version, to detect changes
  var pending = {};         // path -> Blob : new media not uploaded yet
  var localUrls = {};       // path -> objectURL : to preview media picked on this device
  var current = 'hero';
  var openItem = {};        // list path -> open index
  var settings = loadSettings();

  var $ = function (id) { return document.getElementById(id); };

  /* ---------- small utilities ---------- */
  function h(tag, attrs, kids) {
    var el = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v == null || v === false) return;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k === 'html') el.innerHTML = v;
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    });
    (kids || []).forEach(function (c) { if (c != null) el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return el;
  }
  function getAt(path) { return path.reduce(function (o, k) { return o == null ? undefined : o[k]; }, content); }
  function setAt(path, v) {
    var o = content;
    for (var i = 0; i < path.length - 1; i++) {
      if (o[path[i]] == null) o[path[i]] = typeof path[i + 1] === 'number' ? [] : {};
      o = o[path[i]];
    }
    o[path[path.length - 1]] = v;
    changed();
  }
  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function toast(msg, bad) {
    var t = $('toast');
    t.textContent = msg; t.classList.toggle('bad', !!bad); t.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('show'); }, bad ? 6000 : 3500);
  }
  function overlay(text) {
    if (text === false) { $('overlay').hidden = true; return; }
    $('overlayText').textContent = text; $('overlay').hidden = false;
  }
  function mediaSrc(p) {
    if (!p) return '';
    if (localUrls[p]) return localUrls[p];
    if (/^(https?:|blob:|data:|\/\/)/i.test(p) || p.indexOf('%') > -1) return p;
    return encodeURI(p);
  }
  function isVideo(p) { return /\.(mp4|webm|mov|m4v|ogv)(\?|$)/i.test(p || ''); }
  function mb(n) { return (n / 1048576).toFixed(1) + ' MB'; }

  /* ---------- settings ---------- */
  function loadSettings() {
    try { return Object.assign({ owner: '', repo: '', branch: 'main', base: '', token: '' }, JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}')); }
    catch (e) { return { owner: '', repo: '', branch: 'main', base: '', token: '' }; }
  }
  function storeSettings() { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) {} }
  function connected() { return !!(settings.owner && settings.repo && settings.branch && settings.token); }
  function repoPath(p) {
    var b = (settings.base || '').replace(/^\/+|\/+$/g, '');
    return b ? b + '/' + p : p;
  }

  /* ---------- GitHub API ---------- */
  function gh(method, path, body, accept) {
    return fetch('https://api.github.com/repos/' + settings.owner + '/' + settings.repo + path, {
      method: method,
      headers: {
        'Authorization': 'Bearer ' + settings.token,
        'Accept': accept || 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'Content-Type': 'application/json'
      },
      body: body ? JSON.stringify(body) : undefined,
      cache: 'no-store'
    }).then(function (r) {
      if (r.ok) return accept && accept.indexOf('raw') > -1 ? r.text() : r.json();
      return r.text().then(function (t) {
        var e = new Error(t); e.status = r.status; throw e;
      });
    });
  }
  function ghError(e) {
    if (!e || !e.status) return 'مفيش اتصال بالإنترنت أو GitHub مش بيرد. جرب تاني.';
    if (e.status === 401) return 'الـ Token غلط أو انتهت صلاحيته. اعمل واحد جديد من الإعدادات.';
    if (e.status === 403) return 'الـ Token مالوش صلاحية كتابة على الريبو (Contents: Read and write).';
    if (e.status === 404) return 'الريبو أو البرانش مش موجود، أو الـ Token مش متضاف له الريبو ده.';
    if (e.status === 409 || e.status === 422) return 'حصل تعارض مع تعديل تاني. اعمل حفظ مرة كمان.';
    if (e.status === 413) return 'ملف كبير جداً على GitHub. صغّر حجم الفيديو أو الصورة.';
    return 'خطأ من GitHub (' + e.status + ').';
  }
  function blobToBase64(blob) {
    return new Promise(function (res, rej) {
      var fr = new FileReader();
      fr.onload = function () { res(String(fr.result).split(',')[1] || ''); };
      fr.onerror = rej;
      fr.readAsDataURL(blob);
    });
  }

  /* ---------- load content ---------- */
  function loadContent() {
    var fromGitHub = connected()
      ? gh('GET', '/contents/' + encodeURI(repoPath('content.json')) + '?ref=' + encodeURIComponent(settings.branch), null, 'application/vnd.github.raw+json')
          .then(function (t) { return JSON.parse(t); })
      : Promise.reject(null);

    return fromGitHub.catch(function (e) {
      if (e && e.status === 401 && settings.viaLogin) {
        settings.token = ''; storeSettings();
        showLogin('انتهت صلاحية الدخول — اكتب الباسورد تاني.');
        throw e;
      }
      if (e) toast('مقدرتش أقرأ من GitHub: ' + ghError(e) + ' — فتحت النسخة المنشورة على الموقع.', true);
      return fetch('content.json?v=' + Date.now(), { cache: 'no-store' }).then(function (r) {
        if (!r.ok) throw new Error('content.json ' + r.status);
        return r.json();
      });
    }).then(function (c) {
      if (c.careers) return c;
      // first time: start from the ready-made jobs and questions
      return fetch('careers-default.json?v=' + Date.now(), { cache: 'no-store' })
        .then(function (r) { if (!r.ok) throw new Error('careers-default.json ' + r.status); return r.json(); })
        .then(function (d) { c.careers = d; return c; }, function (e) { console.warn(e); return c; });
    }).then(function (c) {
      if (c.careers && c.careers.photoRequired == null) c.careers.photoRequired = true;
      content = c;
      loadApps();
      savedJSON = JSON.stringify(content);
      pending = {};
      changed(true);
      renderNav(); renderSection(); paintThemeBtn();
    }).catch(function (e) {
      console.error(e);
      if (!connected() && settings.viaLogin) return;
      $('status').textContent = 'مقدرتش أحمّل content.json';
      $('editor').innerHTML = '';
      $('editor').appendChild(h('div', { class: 'card' }, [
        h('h2', { text: 'ملف المحتوى مش موجود' }),
        h('p', { text: 'تأكد إن ملف content.json مرفوع جنب index.html، أو اربط GitHub من الإعدادات.' })
      ]));
      current = 'settings'; renderNav(); renderSection();
    });
  }

  /* ---------- change tracking ---------- */
  function referencedPending() {
    var json = JSON.stringify(content);
    return Object.keys(pending).filter(function (p) { return json.indexOf(JSON.stringify(p)) > -1; });
  }
  function isDirty() { return content && (JSON.stringify(content) !== savedJSON || referencedPending().length > 0); }
  function changed(silent) {
    var dirty = isDirty();
    var st = $('status');
    st.className = 'status' + (dirty ? ' dirty' : '');
    if (dirty) {
      var n = referencedPending().length;
      st.textContent = 'فيه تعديلات لسه متحفظتش' + (n ? ' (+ ' + n + ' ملف جديد)' : '');
    } else if (!silent) {
      st.textContent = 'كل التعديلات محفوظة';
    } else {
      st.textContent = connected() ? 'متصل بـ GitHub: ' + settings.owner + '/' + settings.repo : 'مش متصل بـ GitHub — اربطه من الإعدادات عشان تقدر تحفظ';
    }
    $('saveBtn').disabled = !dirty;
  }
  window.addEventListener('beforeunload', function (e) {
    if (isDirty()) { e.preventDefault(); e.returnValue = ''; }
  });

  /* ---------- field builders ---------- */
  function fText(label, path, o) {
    o = o || {};
    var v = getAt(path);
    var input = o.area
      ? h('textarea', { rows: o.rows || 3, class: o.ltr ? 'ltr' : null, dir: o.ltr ? null : 'auto', placeholder: o.placeholder })
      : h('input', { type: o.type || 'text', class: o.ltr ? 'ltr' : null, dir: o.ltr ? null : 'auto', placeholder: o.placeholder });
    input.value = v == null ? '' : v;
    input.addEventListener('input', function () {
      setAt(path, input.value);
      if (o.onInput) o.onInput(input.value);
    });
    return h('div', { class: 'field' + (o.full ? ' full' : '') }, [
      h('label', { text: label }), input, o.hint ? h('small', { text: o.hint }) : null
    ]);
  }

  function fLines(label, path, o) {
    o = o || {};
    var ta = h('textarea', { rows: o.rows || 4, dir: 'auto' });
    ta.value = (getAt(path) || []).join('\n');
    ta.addEventListener('input', function () {
      setAt(path, ta.value.split('\n').map(function (s) { return s.trim(); }).filter(Boolean));
      if (o.onInput) o.onInput();
    });
    return h('div', { class: 'field' + (o.full !== false ? ' full' : '') }, [
      h('label', { text: label }), ta, h('small', { text: o.hint || 'كل سطر = نقطة لوحدها' })
    ]);
  }

  function fBool(label, path, o) {
    o = o || {};
    var cb = h('input', { type: 'checkbox' });
    cb.checked = !!getAt(path);
    cb.addEventListener('change', function () { setAt(path, cb.checked); if (o.onInput) o.onInput(); });
    return h('div', { class: 'field' + (o.full ? ' full' : '') }, [h('label', { class: 'check' }, [cb, label]), o.hint ? h('small', { text: o.hint }) : null]);
  }

  function fSelect(label, path, options, o) {
    o = o || {};
    var sel = h('select', {}, options.map(function (x) { return h('option', { value: x[0], text: x[1] }); }));
    sel.value = getAt(path) || options[0][0];
    sel.addEventListener('change', function () { setAt(path, sel.value); if (o.onInput) o.onInput(); });
    return h('div', { class: 'field' }, [h('label', { text: label }), sel, o.hint ? h('small', { text: o.hint }) : null]);
  }

  /* media: image / video picker with preview */
  function fMedia(label, path, o) {
    o = o || {};
    var kind = o.kind || 'image'; // image | video | any
    var accept = kind === 'image' ? 'image/*' : kind === 'video' ? 'video/mp4,video/webm,video/quicktime' : 'image/*,video/mp4,video/webm,video/quicktime';
    var file = h('input', { type: 'file', accept: accept, hidden: true });
    var pv = h('div', { class: 'pv' + (o.contain ? ' contain' : '') });
    var pathEl = h('div', { class: 'path' });
    var badge = h('span', { class: 'badge', text: 'جديد — هيترفع مع الحفظ', hidden: true });
    var urlRow = h('div', { class: 'field', hidden: true }, []);
    var urlInput = h('input', { type: 'text', class: 'ltr', placeholder: 'img/... أو https://...' });
    urlRow.appendChild(urlInput);

    function paint() {
      var p = getAt(path) || '';
      pv.innerHTML = '';
      if (!p) pv.appendChild(h('span', { class: 'none', text: 'مفيش ملف' }));
      else if (isVideo(p)) pv.appendChild(h('video', { src: mediaSrc(p), muted: true, autoplay: true, loop: true, playsinline: true }));
      else pv.appendChild(h('img', { src: mediaSrc(p), alt: '' }));
      var v = pv.querySelector('video'); if (v) v.muted = true;
      pathEl.textContent = p || '—';
      badge.hidden = !pending[p];
      urlInput.value = p;
      if (o.onChange) o.onChange(p);
    }

    file.addEventListener('change', function () {
      if (file.files[0]) handleFile(file.files[0]);
      file.value = '';
    });

    function handleFile(f) {
      var vid = /^video\//.test(f.type) || isVideo(f.name);
      if (kind === 'image' && vid) return toast('المكان ده محتاج صورة مش فيديو.', true);
      if (kind === 'video' && !vid) return toast('المكان ده محتاج فيديو (MP4).', true);
      if (vid && f.size > MAX_VIDEO_MB * 1048576)
        return toast('الفيديو حجمه ' + mb(f.size) + ' — أقصى حجم ' + MAX_VIDEO_MB + ' MB. اضغطه الأول (مثلاً HandBrake) وجرب تاني.', true);
      if (vid && f.size > WARN_VIDEO_MB * 1048576) toast('الفيديو ' + mb(f.size) + ' — هيشتغل، بس الأحسن يكون أقل من ' + WARN_VIDEO_MB + ' MB عشان الموقع يفتح بسرعة.');

      var prep = vid ? Promise.resolve({ blob: f, ext: extOf(f.name) || 'mp4' }) : prepImage(f);
      pathEl.textContent = 'جاري التجهيز…';
      prep.then(function (r) {
        var old = getAt(path);
        var np = 'img/uploads/' + Date.now().toString(36) + '-' + slug(f.name) + '.' + r.ext;
        pending[np] = r.blob;
        localUrls[np] = URL.createObjectURL(r.blob);
        if (old && pending[old]) delete pending[old];
        setAt(path, np);
        paint();
        if (!vid && r.blob.size < f.size * 0.9) toast('تم تصغير الصورة من ' + mb(f.size) + ' إلى ' + mb(r.blob.size) + ' عشان الموقع يفضل سريع.');
      }).catch(function (e) { console.error(e); toast('مقدرتش أقرأ الملف ده. جرب صيغة تانية (JPG / PNG / MP4).', true); paint(); });
    }

    // drag & drop a file onto the box
    var box = h('div', { class: 'media' }, [
      pv,
      h('div', { class: 'info' }, [
        badge, pathEl,
        h('div', { class: 'row' }, [
          h('button', { class: 'btn sm', type: 'button', text: kind === 'video' ? 'تغيير الفيديو' : kind === 'any' ? 'تغيير (صورة أو فيديو)' : 'تغيير الصورة', onclick: function () { file.click(); } }),
          h('button', { class: 'btn sm ghost', type: 'button', text: 'رابط يدوي', onclick: function () { urlRow.hidden = !urlRow.hidden; if (!urlRow.hidden) urlInput.focus(); } }),
          o.clearable ? h('button', { class: 'btn sm danger', type: 'button', text: 'إزالة', onclick: function () { setAt(path, ''); paint(); } }) : null
        ]),
        urlRow, file
      ])
    ]);
    urlInput.addEventListener('change', function () { setAt(path, urlInput.value.trim()); paint(); });
    box.addEventListener('dragover', function (e) { e.preventDefault(); box.classList.add('drag'); });
    box.addEventListener('dragleave', function () { box.classList.remove('drag'); });
    box.addEventListener('drop', function (e) {
      e.preventDefault(); box.classList.remove('drag');
      if (e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]);
    });

    paint();
    return h('div', { class: 'field' + (o.full !== false ? ' full' : '') }, [
      h('label', { text: label }), box,
      h('small', { text: o.hint || (kind === 'video' ? 'MP4 — أقل من ' + WARN_VIDEO_MB + ' MB أحسن. تقدر تسحب الملف وترميه هنا.' : 'تقدر تسحب الصورة وترميها هنا. الصور الكبيرة بتتصغر تلقائي.') })
    ]);
  }

  function extOf(n) { var m = /\.([a-z0-9]+)$/i.exec(n || ''); return m ? m[1].toLowerCase() : ''; }
  function slug(n) {
    var s = (n || '').replace(/\.[^.]+$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
    return s || 'file';
  }
  function prepImage(f) {
    var ext = extOf(f.name) || 'jpg';
    if (/svg|gif/.test(f.type) || ext === 'svg' || ext === 'gif' || f.size < 500 * 1024) {
      if (ext === 'jpeg') ext = 'jpg';
      if (!/^(jpg|png|webp|svg|gif|avif)$/.test(ext)) ext = (f.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg').replace('svg+xml', 'svg');
      return Promise.resolve({ blob: f, ext: ext });
    }
    return new Promise(function (res, rej) {
      var img = new Image(), u = URL.createObjectURL(f);
      img.onload = function () {
        var w = img.naturalWidth, hh = img.naturalHeight, k = Math.min(1, MAX_IMAGE_SIDE / Math.max(w, hh));
        var c = document.createElement('canvas');
        c.width = Math.round(w * k); c.height = Math.round(hh * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(u);
        c.toBlob(function (b) {
          if (b && b.size < f.size) res({ blob: b, ext: 'webp' });
          else res({ blob: f, ext: ext === 'jpeg' ? 'jpg' : ext });
        }, 'image/webp', 0.86);
      };
      img.onerror = function () { URL.revokeObjectURL(u); rej(new Error('bad image')); };
      img.src = u;
    });
  }

  /* lists: add / edit / delete / reorder (arrows or drag) */
  function fList(path, o) {
    var key = path.join('.');
    var wrap = h('div', {});
    var list = h('div', { class: 'list' });
    var dragFrom = -1;

    function arr() { var a = getAt(path); if (!Array.isArray(a)) { a = []; setAt(path, a); } return a; }

    function draw() {
      list.innerHTML = '';
      var a = arr();
      if (!a.length) list.appendChild(h('p', { class: 'hint', style: 'color:#6b6b6b', text: o.empty || 'مفيش عناصر لسه.' }));
      a.forEach(function (item, i) {
        var isOpen = openItem[key] === i;
        var ttl = h('div', { class: 'ttl' });
        var thumbEl = null;
        function paintHead() {
          var it = arr()[i];
          ttl.innerHTML = '';
          ttl.appendChild(document.createTextNode(o.title(it, i) || '(بدون اسم)'));
          if (o.sub) { var s = o.sub(it); if (s) ttl.appendChild(h('small', { text: s })); }
          if (o.chip && o.chip(it)) ttl.appendChild(h('span', { class: 'chip', text: o.chip(it) }));
          if (o.thumb) {
            var p = o.thumb(it), ne;
            if (p && isVideo(p)) { ne = h('video', { class: 'thumb', src: mediaSrc(p), muted: true }); }
            else ne = h('img', { class: 'thumb', src: p ? mediaSrc(p) : '', alt: '' });
            if (thumbEl) thumbEl.replaceWith(ne); thumbEl = ne;
          }
        }
        var el = h('div', { class: 'item' + (isOpen ? ' open' : ''), 'data-i': i });
        var grip = h('span', { class: 'grip', title: 'اسحب لتغيير الترتيب', text: '⋮⋮' });
        var head = h('div', { class: 'item-head' }, [grip]);
        paintHead();
        if (thumbEl) head.appendChild(thumbEl);
        head.appendChild(ttl);
        head.appendChild(h('div', { class: 'tools' }, [
          h('button', { class: 'icon-btn', type: 'button', title: 'لفوق', text: '↑', disabled: i === 0, onclick: function (e) { e.stopPropagation(); move(i, i - 1); } }),
          h('button', { class: 'icon-btn', type: 'button', title: 'لتحت', text: '↓', disabled: i === a.length - 1, onclick: function (e) { e.stopPropagation(); move(i, i + 1); } }),
          h('button', { class: 'icon-btn del', type: 'button', title: 'حذف', text: '🗑', onclick: function (e) {
            e.stopPropagation();
            if (!confirm('متأكد إنك عايز تحذف "' + (o.title(arr()[i], i) || 'العنصر ده') + '"؟')) return;
            arr().splice(i, 1);
            if (openItem[key] === i) openItem[key] = -1; else if (openItem[key] > i) openItem[key]--;
            changed(); draw();
          } })
        ]));
        head.addEventListener('click', function () { openItem[key] = openItem[key] === i ? -1 : i; draw(); });

        var body = h('div', { class: 'item-body' });
        if (isOpen) body.appendChild(h('div', { class: 'grid' }, o.fields(path.concat(i), paintHead)));
        el.appendChild(head); el.appendChild(body);

        // drag to reorder (only from the grip)
        grip.addEventListener('mousedown', function () { el.draggable = true; });
        grip.addEventListener('touchstart', function () { el.draggable = true; }, { passive: true });
        el.addEventListener('dragstart', function (e) { dragFrom = i; el.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', String(i)); } catch (x) {} });
        el.addEventListener('dragend', function () { el.draggable = false; el.classList.remove('dragging'); });
        el.addEventListener('dragover', function (e) { if (dragFrom < 0) return; e.preventDefault(); el.classList.add('over'); });
        el.addEventListener('dragleave', function () { el.classList.remove('over'); });
        el.addEventListener('drop', function (e) { if (dragFrom < 0) return; e.preventDefault(); el.classList.remove('over'); var f = dragFrom; dragFrom = -1; if (f !== i) move(f, i); });
        list.appendChild(el);
      });
    }
    function move(from, to) {
      var a = arr();
      if (to < 0 || to >= a.length) return;
      var it = a.splice(from, 1)[0];
      a.splice(to, 0, it);
      if (openItem[key] === from) openItem[key] = to;
      changed(); draw();
    }

    wrap.appendChild(list);
    wrap.appendChild(h('button', { class: 'add-btn', type: 'button', text: '+ ' + (o.addLabel || 'إضافة'), onclick: function () {
      var a = arr();
      if (o.addTop) { a.unshift(o.newItem()); openItem[key] = 0; } else { a.push(o.newItem()); openItem[key] = a.length - 1; }
      changed(); draw();
      var el = list.querySelector('.item.open'); if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); var inp = el.querySelector('input,textarea'); if (inp) inp.focus(); }
    } }));
    draw();
    return wrap;
  }

  function card(title, kids, hint) {
    return h('section', { class: 'card' }, [h('h2', { text: title }), hint ? h('p', { class: 'hint', text: hint }) : null].concat(kids));
  }
  function grid(kids) { return h('div', { class: 'grid' }, kids); }

  /* ---------- sections ---------- */
  var SECTIONS = [
    { id: 'theme', ico: '🎨', title: 'الثيم' },
    { id: 'hero', ico: '★', title: 'الواجهة الرئيسية' },
    { id: 'about', ico: 'ⓘ', title: 'من نحن' },
    { id: 'services', ico: '◆', title: 'الخدمات' },
    { id: 'clients', ico: '◎', title: 'العملاء' },
    { id: 'team', ico: '☺', title: 'فريق العمل' },
    { id: 'contact', ico: '✉', title: 'التواصل' },
    { id: 'header', ico: '▤', title: 'الهيدر واللوجو' },
    { id: 'footer', ico: '▁', title: 'الفوتر' },
    { id: 'seo', ico: '⌕', title: 'جوجل و SEO' },
    { sep: true },
    { id: 'applications', ico: '✦', title: 'طلبات التوظيف' },
    { id: 'careers', ico: '✎', title: 'الوظائف والأسئلة' },
    { sep: true },
    { id: 'settings', ico: '⚙', title: 'الربط والإعدادات' }
  ];

  var RENDER = {
    theme: function () {
      var THEMES = [
        { id: 'none', ico: '◐', name: 'بدون ثيم', bg: 'linear-gradient(160deg,#2a2a2a,#0a0a0a)', desc: 'الموقع بشكله العادي' },
        { id: 'newyear', ico: '🎄', name: 'راس السنة', bg: 'linear-gradient(160deg,#16294f,#060c22)', desc: 'تلج وألعاب نارية وموسيقى و Happy New Year' },
        { id: 'ramadan', ico: '🌙', name: 'رمضان', bg: 'linear-gradient(160deg,#1b2d63,#0a1230)', desc: 'خلفية حقيقية نهار/مغرب/ليل بحسب الساعة، وهلال ونجوم و رمضان كريم' }
      ];
      var picker = h('div', { class: 'theme-pick' });
      function paintPick() {
        picker.innerHTML = '';
        var cur = currentTheme();
        THEMES.forEach(function (t) {
          picker.appendChild(h('button', { type: 'button', class: 'theme-opt' + (cur === t.id ? ' on' : ''), onclick: function () {
            setAt(['theme'], t.id);
            if (!content.newYear) content.newYear = {};
            content.newYear.enabled = t.id === 'newyear';
            changed(); paintPick(); paintThemeBtn();
            toast('اخترت ثيم "' + t.name + '" — دوس "حفظ ونشر" عشان ينزل على الموقع.');
          } }, [
            h('span', { class: 'theme-sw', style: 'background:' + t.bg, text: t.ico }),
            h('b', { text: t.name }),
            h('small', { text: t.desc }),
            cur === t.id ? h('span', { class: 'theme-tick', text: '✓ شغّال' }) : null
          ]));
        });
      }
      paintPick();
      return [
        card('مين بيتحكم في الثيم', [grid([
          fBool('الثيم بيتبدّل من زر 🎨 الثيم في سستم الاوبيريشن', ['themeFromOps'], { full: true, hint: 'لما يكون شغّال: اللي تختاره في السستم (راس السنة / رمضان / بدون) بيظهر هنا على البورتفوليو خلال دقيقة. الاختيار اللي تحت بيشتغل بس لو السستم مش بيرد، أو لو قفلت الخيار ده.' })
        ])]),
        card('اختار ثيم الموقع', [picker], 'ثيم واحد بس بيشتغل في نفس الوقت. اختار، وبعدين "معاينة" تشوفه، و"حفظ ونشر" ينزّله على الموقع.'),
        card('إعدادات ثيم راس السنة', [grid([
          fText('الكلمة اللي فوق العنوان', ['newYear', 'greeting'], { placeholder: 'Happy New Year', hint: 'سيبها فاضية لو مش عايز كلمة' }),
          fBool('تلج نازل', ['newYear', 'snow']),
          fBool('ألعاب نارية', ['newYear', 'fireworks']),
          fBool('موسيقى راس السنة', ['newYear', 'music'], { hint: 'بتشتغل أول ما الزائر يدوس في أي حتة، ومعاها زرار يقفلها' })
        ])]),
        card('إعدادات ثيم رمضان', [grid([
          fText('الكلمة اللي فوق العنوان', ['ramadan', 'greeting'], { placeholder: 'رمضان كريم', hint: 'بخط عربي مزخرف' }),
          fBool('خلفية الواجهة بتتغير مع الوقت (نهار / مغرب / ليل)', ['ramadan', 'sky'], { full: true }),
          fBool('الثيم على الموقع كله (ألوان رمضان وزخرفة في كل الأقسام)', ['ramadan', 'site'], { full: true }),
          fBool('نجوم بتلمع بالليل', ['ramadan', 'stars']),
          fBool('لوجو LATRO الأصلي في الهيدر (بدل لوجو بابا نويل)', ['ramadan', 'logo']),
          fBool('موسيقى رمضان', ['ramadan', 'music'], { hint: 'بتشتغل أول ما الزائر يدوس في أي حتة، ومعاها زرار يقفلها' })
        ])])
      ];
    },

    hero: function () {
      return [
        card('النصوص', [grid([
          fText('العنوان الكبير', ['hero', 'title'], { full: true, hint: 'الكلمات بتظهر واحدة ورا التانية بأنيميشن' }),
          fText('الوصف تحت العنوان', ['hero', 'text'], { area: true, full: true }),
          fText('الزرار الأساسي', ['hero', 'primaryBtn']),
          fText('الزرار التاني', ['hero', 'secondaryBtn'])
        ])]),
        card('فيديو الانترو', [
          fMedia('الفيديو اللي بيشتغل في الواجهة', ['hero', 'video'], { kind: 'video' }),
          grid([
            fText('الكلمة الصغيرة فوق الكلمات المتغيرة', ['hero', 'shootingLabel'], { placeholder: 'Now shooting' }),
            fLines('الكلمات اللي بتتغير على الفيديو', ['hero', 'rotating'], { full: false, rows: 6, hint: 'كل سطر كلمة — بتتبدل كل ثانيتين ونص' })
          ])
        ])
      ];
    },

    about: function () {
      return [
        card('من نحن', [grid([
          fText('العنوان', ['about', 'title'], { full: true }),
          fText('الفقرة الأولى (بخط أكبر)', ['about', 'lead'], { area: true, full: true }),
          fText('الفقرة التانية', ['about', 'text'], { area: true, full: true })
        ])]),
        card('التايم لاين', [fList(['about', 'timeline'], {
          title: function (t) { return (t.year || '') + ' — ' + (t.place || ''); },
          sub: function (t) { return t.text; },
          newItem: function () { return { year: String(new Date().getFullYear()), place: '', text: '' }; },
          addLabel: 'إضافة محطة',
          fields: function (p, repaint) {
            return [
              fText('السنة', p.concat('year'), { onInput: repaint }),
              fText('المكان', p.concat('place'), { onInput: repaint }),
              fText('الوصف', p.concat('text'), { full: true, onInput: repaint })
            ];
          }
        })])
      ];
    },

    services: function () {
      return [
        card('عنوان القسم', [fText('العنوان', ['servicesTitle'], { full: true })]),
        card('الخدمات', [fList(['services'], {
          title: function (s) { return s.name; },
          chip: function (s) { return s.isNew ? 'New' : ''; },
          thumb: function (s) { return s.media; },
          newItem: function () { return { name: 'خدمة جديدة', media: '', isNew: true, points: [] }; },
          addLabel: 'إضافة خدمة جديدة',
          empty: 'مفيش خدمات — دوس إضافة.',
          fields: function (p, repaint) {
            return [
              fText('اسم الخدمة', p.concat('name'), { full: true, onInput: repaint }),
              fMedia('صورة أو فيديو الخدمة', p.concat('media'), { kind: 'any', onChange: repaint, hint: 'ينفع صورة أو فيديو MP4 قصير (يشتغل لوحده بدون صوت).' }),
              fLines('النقط (مميزات الخدمة)', p.concat('points'), { rows: 5 }),
              fBool('أظهر علامة New جنب الاسم', p.concat('isNew'), { onInput: repaint })
            ];
          }
        })], 'الترتيب هنا هو نفس ترتيب التابات في الموقع. اسحب من ⋮⋮ أو استخدم الأسهم.')
      ];
    },

    clients: function () {
      return [
        card('عنوان القسم', [fText('العنوان', ['clientsTitle'], { full: true })]),
        card('العملاء', [fList(['clients'], {
          title: function (c) { return c.name; },
          thumb: function (c) { return c.logo; },
          newItem: function () { return { name: '', logo: '', link: '' }; },
          addLabel: 'إضافة عميل',
          fields: function (p, repaint) {
            return [
              fText('اسم العميل', p.concat('name'), { onInput: repaint }),
              fText('لينك (اختياري)', p.concat('link'), { ltr: true, placeholder: 'https://instagram.com/...' }),
              fMedia('اللوجو', p.concat('logo'), { kind: 'image', contain: true, onChange: repaint, hint: 'اللوجو بيظهر في دايرة — الأحسن صورة مربعة.' })
            ];
          }
        })])
      ];
    },

    team: function () {
      return [
        card('عنوان القسم', [fText('العنوان', ['teamTitle'], { full: true })]),
        card('أعضاء الفريق', [fList(['team'], {
          title: function (m) { return m.name; },
          sub: function (m) { return m.role; },
          chip: function (m) { return m.featured ? 'كارت كبير' : ''; },
          thumb: function (m) { return m.photo; },
          newItem: function () { return { name: '', role: '', photo: '', link: '', featured: false }; },
          addLabel: 'إضافة عضو',
          fields: function (p, repaint) {
            return [
              fText('الاسم', p.concat('name'), { onInput: repaint }),
              fText('الوظيفة', p.concat('role'), { onInput: repaint }),
              fText('لينك انستجرام (اختياري)', p.concat('link'), { ltr: true, full: true, placeholder: 'https://instagram.com/...' }),
              fMedia('الصورة', p.concat('photo'), { kind: 'image', onChange: repaint }),
              fBool('اعرضه في الكارت الكبير (زي المؤسس)', p.concat('featured'), { full: true, onInput: repaint })
            ];
          }
        })], 'الكارت الكبير بيظهر أحسن لما يكون لشخص واحد بس وفي أول القايمة.')
      ];
    },

    contact: function () {
      return [
        card('النصوص', [grid([
          fText('العنوان', ['contact', 'title'], { full: true }),
          fText('الوصف', ['contact', 'lead'], { full: true })
        ])]),
        card('بيانات التواصل', [grid([
          fText('الإيميل', ['contact', 'email'], { ltr: true, hint: 'رسايل الفورم بتروح على الإيميل ده' }),
          fText('رقم التليفون', ['contact', 'phone'], { ltr: true }),
          fText('رقم الواتساب (بكود الدولة من غير +)', ['contact', 'whatsapp'], { ltr: true, placeholder: '201055527686' }),
          fText('نص زرار الواتساب', ['contact', 'whatsappText']),
          fText('لينك الانستجرام', ['contact', 'instagramUrl'], { ltr: true }),
          fText('النص اللي يظهر للانستجرام', ['contact', 'instagramText'], { ltr: true })
        ])]),
        card('لينكات إضافية (تيك توك، فيسبوك…)', [fList(['contact', 'extraLinks'], {
          title: function (l) { return l.text || l.url; },
          newItem: function () { return { text: '', url: '' }; },
          addLabel: 'إضافة لينك',
          empty: 'مفيش لينكات إضافية.',
          fields: function (p, repaint) {
            return [
              fText('النص', p.concat('text'), { onInput: repaint, placeholder: 'TikTok' }),
              fText('اللينك', p.concat('url'), { ltr: true, onInput: repaint, placeholder: 'https://...' })
            ];
          }
        })]),
        card('فورم التواصل', [grid([
          fText('خانة الاسم', ['contact', 'form', 'name']),
          fText('خانة البراند', ['contact', 'form', 'brand']),
          fText('خانة الرسالة', ['contact', 'form', 'message']),
          fText('زرار الإرسال', ['contact', 'form', 'button'])
        ])])
      ];
    },

    header: function () {
      return [
        card('اللوجو والاسم', [
          fMedia('اللوجو', ['header', 'logo'], { kind: 'image', contain: true }),
          grid([
            fText('الاسم جنب اللوجو', ['header', 'brand']),
            fText('زرار الهيدر', ['header', 'ctaText'])
          ])
        ]),
        card('روابط القايمة', [grid([
          fText('About', ['header', 'nav', 'about']),
          fText('Services', ['header', 'nav', 'services']),
          fText('Clients', ['header', 'nav', 'clients']),
          fText('Team', ['header', 'nav', 'team']),
          fText('Contact', ['header', 'nav', 'contact'])
        ])])
      ];
    },

    footer: function () {
      return [card('الفوتر', [grid([
        fText('اسم الشركة بعد ©', ['footer', 'company']),
        fText('النص اللي على اليمين', ['footer', 'creditText']),
        fText('لينك النص', ['footer', 'creditUrl'], { ltr: true, full: true })
      ])], 'السنة بتتحدث لوحدها كل سنة.')];
    },

    seo: function () {
      return [
        card('اللي بيظهر في جوجل', [grid([
          fText('عنوان الصفحة', ['seo', 'title'], { full: true, hint: 'أحسن حاجة أقل من 60 حرف' }),
          fText('الوصف', ['seo', 'description'], { area: true, full: true, hint: 'أحسن حاجة بين 120 و160 حرف' })
        ])]),
        card('اللي بيظهر لما حد يشير اللينك (واتساب / فيسبوك)', [grid([
          fText('العنوان', ['seo', 'ogTitle'], { full: true }),
          fText('الوصف', ['seo', 'ogDescription'], { area: true, full: true })
        ])]),
        card('أيقونة التاب', [fMedia('Favicon', ['seo', 'favicon'], { kind: 'image', contain: true, hint: 'صورة مربعة صغيرة — غالباً اللوجو' })])
      ];
    },

    applications: function () { return renderApps(); },

    careers: function () {
      if (!content.careers) return [card('الوظائف والأسئلة', [h('p', { text: 'ملف careers-default.json مش مرفوع مع ملفات الموقع. ارفعه واعمل تحديث للصفحة.' })])];
      return [
        card('زرار التقديم في آخر الموقع', [grid([
          fBool('التقديم مفتوح', ['careers', 'enabled'], { full: true, hint: 'لو قفلته، الزرار بيختفي من الموقع وصفحة التقديم بتقول إن التقديم مقفول.' }),
          fBool('الصورة الشخصية إجبارية', ['careers', 'photoRequired'], { full: true, hint: 'لو شلت العلامة، المتقدم يقدر يبعت من غير صورة.' }),
          fText('العنوان', ['careers', 'sectionTitle']),
          fText('نص الزرار', ['careers', 'button']),
          fText('الوصف', ['careers', 'sectionText'], { full: true })
        ])]),
        card('الوظائف', [fList(['careers', 'jobs'], {
          title: function (j) { return j.nameAr || j.nameEn; },
          chip: function (j) { return j.open ? '' : 'مقفولة'; },
          newItem: function () { return { id: newId(), nameAr: '', nameEn: '', open: true, portfolioRequired: true, questions: [] }; },
          addLabel: 'إضافة وظيفة',
          fields: function (p, repaint) {
            return [
              fText('اسم الوظيفة بالعربي', p.concat('nameAr'), { onInput: repaint }),
              fText('اسم الوظيفة بالإنجليزي', p.concat('nameEn'), { onInput: repaint }),
              fBool('مفتوحة للتقديم', p.concat('open'), { onInput: repaint }),
              fBool('البورتفوليو إجباري', p.concat('portfolioRequired')),
              h('div', { class: 'field full' }, [h('label', { text: 'أسئلة الوظيفة دي بس' }), questionList(p.concat('questions'))])
            ];
          }
        })], 'اللي بيقدّم بيشوف الوظائف المفتوحة بس.'),
        card('أسئلة لكل المتقدمين: خطوة الوظيفة', [questionList(['careers', 'jobQuestions'])]),
        card('أسئلة لكل المتقدمين: آخر خطوة', [questionList(['careers', 'finalQuestions'])],
          'الاسم والواتساب والإيميل والمدينة والصورة الشخصية والراتب المتوقع والـ CV والبورتفوليو ثابتين في الفورم ومش محتاج تضيفهم.'),
        card('كلام صفحة التقديم', [grid([
          fText('العنوان بالعربي', ['careers', 'titleAr']), fText('العنوان بالإنجليزي', ['careers', 'titleEn']),
          fText('المقدمة بالعربي', ['careers', 'introAr'], { area: true }), fText('المقدمة بالإنجليزي', ['careers', 'introEn'], { area: true }),
          fText('رسالة بعد الإرسال بالعربي', ['careers', 'thanksAr'], { area: true }), fText('رسالة بعد الإرسال بالإنجليزي', ['careers', 'thanksEn'], { area: true }),
          fText('رسالة لما التقديم يقفل بالعربي', ['careers', 'closedAr'], { area: true }), fText('رسالة لما التقديم يقفل بالإنجليزي', ['careers', 'closedEn'], { area: true }),
          fText('عملة الراتب بالعربي', ['careers', 'currencyAr']), fText('عملة الراتب بالإنجليزي', ['careers', 'currencyEn'])
        ])])
      ];
    },

    settings: function () {
      var s = settings;
      var note = h('div');
      function inp(label, key, o) {
        o = o || {};
        var i = h('input', { type: o.type || 'text', class: 'ltr', placeholder: o.placeholder || '' });
        i.value = s[key] || '';
        i.addEventListener('input', function () { s[key] = i.value.trim(); });
        return h('div', { class: 'field' + (o.full ? ' full' : '') }, [h('label', { text: label }), i, o.hint ? h('small', { text: o.hint }) : null]);
      }
      var tokenField = inp('GitHub Token', 'token', { type: 'password', full: true, placeholder: 'github_pat_...', hint: 'بيتحفظ على الجهاز ده بس. أي حد معاه التوكن يقدر يعدل الموقع — متبعتهوش لحد.' });
      var showBtn = h('button', { class: 'btn sm ghost', type: 'button', text: 'إظهار', onclick: function () {
        var i = tokenField.querySelector('input'); i.type = i.type === 'password' ? 'text' : 'password'; showBtn.textContent = i.type === 'password' ? 'إظهار' : 'إخفاء';
      } });
      tokenField.appendChild(h('div', {}, [showBtn]));

      function test() {
        storeSettings();
        if (!connected()) { note.className = 'note bad'; note.textContent = 'املا اسم الحساب والريبو والبرانش والتوكن.'; return; }
        note.className = 'note info'; note.textContent = 'جاري الاختبار…';
        fetch('https://api.github.com/repos/' + s.owner + '/' + s.repo, { headers: { Authorization: 'Bearer ' + s.token, Accept: 'application/vnd.github+json' }, cache: 'no-store' })
          .then(function (r) { if (!r.ok) { var e = new Error(); e.status = r.status; throw e; } return r.json(); })
          .then(function (repo) {
            if (repo.permissions && !repo.permissions.push) throw Object.assign(new Error(), { status: 403 });
            return gh('GET', '/contents/' + encodeURI(repoPath('content.json')) + '?ref=' + encodeURIComponent(s.branch), null, 'application/vnd.github.raw+json')
              .then(function () {
                note.className = 'note ok'; note.textContent = '✓ تمام! متصل بـ ' + s.owner + '/' + s.repo + ' وعندك صلاحية الحفظ.';
                if (!isDirty() || confirm('أحمّل المحتوى من GitHub؟ (التعديلات اللي متحفظتش هتروح)')) loadContent();
              }, function (e) {
                if (e.status === 404) { note.className = 'note bad'; note.textContent = 'الاتصال تمام، بس ملف content.json مش موجود في الريبو' + (s.base ? ' جوه فولدر ' + s.base : '') + '. ارفع ملفات الموقع الجديدة على الريبو الأول (أو صحح "فولدر الموقع").'; }
                else throw e;
              });
          })
          .catch(function (e) { note.className = 'note bad'; note.textContent = ghError(e); });
      }

      function download() {
        var a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(content, null, 2)], { type: 'application/json' })), download: 'latro-content-backup-' + new Date().toISOString().slice(0, 10) + '.json' });
        document.body.appendChild(a); a.click(); a.remove();
      }
      var imp = h('input', { type: 'file', accept: 'application/json,.json', hidden: true });
      imp.addEventListener('change', function () {
        var f = imp.files[0]; if (!f) return;
        f.text().then(function (t) {
          var c = JSON.parse(t);
          if (!c || typeof c !== 'object' || !c.hero) throw new Error('bad');
          if (!confirm('هستبدل كل المحتوى الحالي بالنسخة دي. متأكد؟')) return;
          content = c; changed(); toast('تم استرجاع النسخة — دوس "حفظ ونشر" عشان تنزل على الموقع.');
        }).catch(function () { toast('الملف ده مش نسخة محتوى صحيحة.', true); });
        imp.value = '';
      });

      var account = card('الحساب', [
        h('p', { text: connected() ? '✓ داخل ومتصل بـ ' + s.owner + '/' + s.repo + ' — التعديلات بتتحفظ وتتنشر على الموقع.' : 'مش متصل.' }),
        h('div', { style: 'display:flex;gap:.5rem;margin-top:1rem;flex-wrap:wrap' }, [
          h('button', { class: 'btn ghost', type: 'button', text: 'تسجيل خروج من الجهاز ده', onclick: logout })
        ])
      ], 'الدخول بالباسورد بيفضل محفوظ على الجهاز ده لحد ما تعمل تسجيل خروج.');
      var vercelHelp = card('تغيير الباسورد أو التوكن', [h('ol', { class: 'steps', html:
          '<li>افتح Vercel ← مشروع <b>latromediaagencyeg</b> ← Settings ← <b>Environment Variables</b></li>' +
          '<li><code>ADMIN_PASSWORD</code> = باسورد اللوحة &nbsp;—&nbsp; <code>GITHUB_TOKEN</code> = التوكن</li>' +
          '<li>بعد أي تغيير: Deployments ← آخر نشر ← <b>Redeploy</b></li>'
        })]);
      return [
        account,
        vercelHelp,
        card('إعداد يدوي (للمتقدمين فقط)', [
          grid([
            inp('اسم الحساب (Owner)', 'owner', { placeholder: 'omar3halabi' }),
            inp('اسم الريبو', 'repo', { placeholder: 'latrowebsite1' }),
            inp('البرانش', 'branch', { placeholder: 'main' }),
            inp('فولدر الموقع جوه الريبو (اختياري)', 'base', { placeholder: 'سيبه فاضي لو الملفات في أول الريبو' }),
            tokenField
          ]),
          h('div', { style: 'display:flex;gap:.5rem;margin-top:1rem;flex-wrap:wrap' }, [
            h('button', { class: 'btn', type: 'button', text: 'حفظ واختبار الاتصال', onclick: test }),
            h('button', { class: 'btn ghost', type: 'button', text: 'نسيان التوكن من الجهاز ده', onclick: function () {
              s.token = ''; storeSettings(); tokenField.querySelector('input').value = ''; changed(true); toast('اتمسح التوكن من الجهاز ده.');
            } })
          ]),
          note
        ], 'مش محتاج الجزء ده لو بتدخل بالباسورد.'),
        card('إزاي تعمل Token (مرة واحدة بس)', [h('ol', { class: 'steps', html:
          '<li>افتح <span class="mono">github.com/settings/personal-access-tokens/new</span></li>' +
          '<li>Token name: <code>latro-dashboard</code> — Expiration: اختار المدة اللي تناسبك</li>' +
          '<li>Repository access: <b>Only select repositories</b> واختار ريبو الموقع بس</li>' +
          '<li>Permissions ← Repository permissions ← <b>Contents: Read and write</b></li>' +
          '<li>دوس Generate token، انسخه، وحطه في الخانة اللي فوق</li>'
        })]),
        card('نسخة احتياطية', [
          h('div', { style: 'display:flex;gap:.5rem;flex-wrap:wrap' }, [
            h('button', { class: 'btn ghost', type: 'button', text: 'تنزيل نسخة من المحتوى', onclick: download }),
            h('button', { class: 'btn ghost', type: 'button', text: 'استرجاع نسخة', onclick: function () { imp.click(); } }),
            h('button', { class: 'btn danger', type: 'button', text: 'إلغاء كل التعديلات اللي متحفظتش', onclick: function () {
              if (!isDirty()) return toast('مفيش تعديلات.');
              if (!confirm('هترجع لآخر نسخة محفوظة. متأكد؟')) return;
              content = JSON.parse(savedJSON); pending = {}; openItem = {}; changed(true); renderSection(); toast('رجعت لآخر نسخة محفوظة.');
            } }),
            imp
          ])
        ], 'خد نسخة قبل أي تعديل كبير، وتقدر ترجعلها في أي وقت.')
      ];
    }
  };

  /* ---------- careers: questions ---------- */
  function newId() { return 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }
  var QTYPES = [['text', 'سطر واحد'], ['textarea', 'إجابة طويلة'], ['select', 'اختيار واحد'], ['multi', 'أكتر من اختيار'], ['number', 'رقم'], ['url', 'لينك']];
  function questionList(path) {
    return fList(path, {
      title: function (q) { return q.labelAr || q.labelEn; },
      chip: function (q) { return q.required ? '' : 'اختياري'; },
      newItem: function () { return { id: newId(), type: 'text', labelAr: '', labelEn: '', hintAr: '', hintEn: '', optionsAr: [], optionsEn: [], required: true }; },
      addLabel: 'إضافة سؤال',
      empty: 'مفيش أسئلة هنا.',
      fields: function (p, repaint) {
        var choices = h('div', { class: 'grid field full' }, [
          fLines('الاختيارات بالعربي', p.concat('optionsAr'), { full: false, hint: 'كل سطر اختيار' }),
          fLines('الاختيارات بالإنجليزي', p.concat('optionsEn'), { full: false, hint: 'بنفس الترتيب' })
        ]);
        function sync() { choices.hidden = ['select', 'multi'].indexOf(getAt(p.concat('type'))) < 0; }
        sync();
        return [
          fText('السؤال بالعربي', p.concat('labelAr'), { full: true, onInput: repaint }),
          fText('السؤال بالإنجليزي', p.concat('labelEn'), { full: true, onInput: repaint }),
          fSelect('نوع الإجابة', p.concat('type'), QTYPES, { onInput: sync }),
          fBool('إجباري', p.concat('required'), { onInput: repaint }),
          choices,
          fText('توضيح تحت السؤال بالعربي (اختياري)', p.concat('hintAr')),
          fText('توضيح تحت السؤال بالإنجليزي (اختياري)', p.concat('hintEn'))
        ];
      }
    });
  }

  /* ---------- careers: applications ---------- */
  var STATUS = [['new', 'جديد'], ['review', 'تحت المراجعة'], ['interview', 'مقابلة'], ['accepted', 'مقبول'], ['rejected', 'مرفوض']];
  var apps = { items: null, error: '', open: '', q: '', status: '', job: '' };
  function statusName(s) { return (STATUS.filter(function (x) { return x[0] === s; })[0] || ['', s])[1]; }
  function appsApi(body) {
    return fetch('api/applications', {
      method: body ? 'POST' : 'GET', cache: 'no-store',
      headers: { Authorization: 'Bearer ' + settings.token, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) { if (!r.ok) throw { status: r.status, code: d.error }; return d; });
    });
  }
  function appsError(e) {
    if (e && e.code === 'not_configured') return 'استقبال الطلبات لسه متفعّلش. من Vercel ← المشروع ← Storage، اتأكد إن مخزن الملفات (Blob) متوصل بالمشروع واعمل Redeploy.';
    if (e && e.status === 401) return 'اعمل تسجيل خروج من الإعدادات وادخل بالباسورد تاني عشان تشوف الطلبات.';
    if (e && e.status === 502) return 'مقدرتش أوصل لمخزن الطلبات. جرب بعد دقيقة، ولو فضلت راجع Storage في Vercel.';
    if (e && e.status === 404) return 'خدمة الطلبات مش موجودة. اتأكد إن فولدر api و lib اترفعوا.';
    return 'مقدرتش أحمّل الطلبات. اتأكد من النت وجرب تاني.';
  }
  function loadApps() {
    if (!settings.token) return Promise.resolve();
    return appsApi().then(function (d) { apps.items = d.items; apps.place = d.place; apps.error = ''; }, function (e) { apps.error = appsError(e); })
      .then(function () { renderNav(); if (current === 'applications') renderSection(); });
  }
  function shownApps() {
    var q = apps.q.trim().toLowerCase();
    return (apps.items || []).filter(function (a) {
      return (!apps.status || a.status === apps.status) && (!apps.job || a.job_name === apps.job) &&
        (!q || [a.name, a.phone, a.email, a.city].join(' ').toLowerCase().indexOf(q) > -1);
    });
  }
  function when(d) { return new Date(d).toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'short', year: 'numeric' }); }
  function money(n) { return Number(n).toLocaleString('en-US'); }
  function waNumber(p) {
    var d = String(p).replace(/\D/g, '').replace(/^00/, '');
    return /^01\d{9}$/.test(d) ? '2' + d : d; // Egyptian mobile written without the country code
  }

  function renderApps() {
    var refresh = h('button', { class: 'btn sm ghost', type: 'button', text: 'تحديث', onclick: function () { refresh.disabled = true; loadApps(); } });
    if (apps.error) return [card('طلبات التوظيف', [h('div', { class: 'note bad', text: apps.error }), h('div', { style: 'margin-top:1rem' }, [refresh])])];
    if (!apps.items) return [card('طلبات التوظيف', [h('p', { text: 'جاري تحميل الطلبات…' })])];

    var list = h('div', { class: 'list' });
    function draw() {
      var a = shownApps(); list.innerHTML = '';
      if (!a.length) list.appendChild(h('p', { style: 'color:#6b6b6b', text: apps.items.length ? 'مفيش طلبات بالفلتر ده.' : 'لسه مفيش طلبات. ابعت لينك صفحة التقديم وهتلاقي الطلبات هنا.' }));
      a.forEach(function (x) { list.appendChild(appItem(x, draw)); });
    }
    function filter(key, all, options) {
      var s = h('select', { 'aria-label': all }, [h('option', { value: '', text: all })].concat(options.map(function (o) { return h('option', { value: o[0], text: o[1] }); })));
      s.value = apps[key]; s.addEventListener('change', function () { apps[key] = s.value; draw(); });
      return s;
    }
    var jobs = apps.items.map(function (a) { return a.job_name; }).filter(function (n, i, l) { return l.indexOf(n) === i; });
    var search = h('input', { type: 'text', placeholder: 'ابحث بالاسم أو الرقم أو الإيميل', 'aria-label': 'بحث' });
    search.value = apps.q; search.addEventListener('input', function () { apps.q = search.value; draw(); });
    draw();
    return [card('الطلبات (' + apps.items.length + ')', [
      h('div', { class: 'filters' }, [search, filter('job', 'كل الوظائف', jobs.map(function (j) { return [j, j]; })), filter('status', 'كل الحالات', STATUS), refresh,
        h('button', { class: 'btn sm ghost', type: 'button', text: 'تنزيل Excel', onclick: exportApps })]),
      list
    ])];
  }

  /* receipt message, sent by hand from WhatsApp */
  function receiptMessage(a) {
    var job = a.job_id === 'other' ? '' : ' على وظيفة ' + a.job_name.replace(/\s*\(.*?\)\s*/g, ' ').trim();
    return [
      'أهلاً ' + a.name.trim().split(/\s+/)[0] + ' 👋',
      'تم استلام طلبك' + job + ' في LATRO Media Agency.',
      '',
      '🔖 رقم الطلب: ' + a.id.slice(0, 8).toUpperCase(),
      '📌 الحالة: ' + statusName(a.status === 'new' ? 'review' : a.status),
      '',
      'تقدر تتابع حالة طلبك في أي وقت من اللينك ده، وهو خاص بيك:',
      new URL('track.html', location.href).href.split(/[?#]/)[0] + '#' + a.id,
      '',
      'هنراجع طلبك ونتواصل معاك لو مناسب.',
      '',
      'فريق LATRO'
    ].join('\n');
  }
  function receiptBox(a, update, saved) {
    var LABEL = 'تأكيد استلام الطلب عبر واتساب', first = a.status === 'new';
    var msg = h('textarea', { dir: 'auto', rows: '13', 'aria-label': 'رسالة تأكيد الاستلام' }); msg.value = receiptMessage(a);
    var send = h('button', { class: 'btn sm' + (first ? '' : ' ghost'), type: 'button', text: a.confirmed_at ? 'ابعت تأكيد الاستلام تاني' : LABEL, onclick: function () {
      window.open('https://wa.me/' + waNumber(a.phone) + '?text=' + encodeURIComponent(msg.value), '_blank', 'noopener');
      send.disabled = true;
      update(a.status === 'new' ? { status: 'review' } : {}, function () { a.confirmed_at = new Date().toISOString(); saved(); }, { confirm: true })
        .catch(function () { send.disabled = false; });
    } });
    if (!first) return h('div', { class: 'ack' }, [send, a.confirmed_at ? h('small', { text: 'اتفتحت رسالة التأكيد يوم ' + when(a.confirmed_at) }) : null]);
    return h('div', { class: 'meet one' }, [h('div', { class: 'meet-msg' }, [
      h('h3', { text: 'رسالة تأكيد الاستلام' }), msg,
      h('div', { class: 'meet-act' }, [send, h('small', { text: 'هيفتح واتساب والرسالة مكتوبة، والطلب هيتنقل لـ"تحت المراجعة".' })])
    ])]);
  }

  /* interview details + ready message */
  function dayText(d) {
    var p = d.split('-').map(Number);
    return new Date(p[0], p[1] - 1, p[2]).toLocaleDateString('ar-EG-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  }
  function timeText(t) {
    var p = t.split(':').map(Number), hr = p[0];
    return (hr % 12 || 12) + ':' + ('0' + p[1]).slice(-2) + ' ' + (hr < 12 ? 'صباحاً' : hr < 16 ? 'ظهراً' : 'مساءً');
  }
  function subLine(a) {
    var v = a.status === 'interview' && a.interview;
    return a.job_name + ' · ' + (v ? 'مقابلة ' + dayText(v.date) + ' ' + timeText(v.time) : when(a.created_at));
  }
  function interviewMessage(a, v) {
    var job = a.job_id === 'other' ? '' : ' ' + a.job_name.replace(/\s*\(.*?\)\s*/g, ' ').trim();
    return [
      'أهلاً ' + a.name.trim().split(/\s+/)[0] + ' 👋',
      'شكراً لتقديمك على وظيفة' + job + ' في LATRO Media Agency. راجعنا طلبك وحابين نقابلك.',
      '',
      '📅 اليوم: ' + (v.date ? dayText(v.date) : '...'),
      '⏰ الساعة: ' + (v.time ? timeText(v.time) : '...'),
      v.address ? '📍 العنوان: ' + v.address : null,
      v.link ? '🗺️ اللوكيشن: ' + v.link : null,
      '👤 المقابلة مع: ' + (v.person || '...'),
      '',
      'من فضلك أكد حضورك بالرد على الرسالة دي. ولو الميعاد مش مناسب، ابعتلنا ونحدد ميعاد تاني.',
      '',
      'فريق LATRO'
    ].filter(function (l) { return l !== null; }).join('\n');
  }
  function copyText(area) {
    function old() { area.focus(); area.select(); if (!document.execCommand('copy')) throw new Error('copy'); }
    return navigator.clipboard ? navigator.clipboard.writeText(area.value).catch(old) : Promise.resolve().then(old);
  }
  function interviewBox(a, update, saved) {
    var pl = apps.place || {}, v = Object.assign({ date: '', time: '', address: pl.address || '', link: pl.link || '', person: pl.person || '', message: '' }, a._draft || a.interview);
    var err = h('div', { class: 'note bad', role: 'alert' }); err.hidden = true;
    var msg = h('textarea', { dir: 'auto', rows: '15', 'aria-label': 'رسالة المقابلة' });
    msg.value = v.message || interviewMessage(a, v);
    function keep() { a._draft = v; state.hidden = false; }
    function input(label, key, attrs, hint) {
      var i = h('input', attrs); i.value = v[key];
      i.addEventListener('input', function () { v[key] = i.value.trim(); v.message = ''; msg.value = interviewMessage(a, v); keep(); });
      return h('label', { class: 'field' }, [h('span', { text: label }), i, hint ? h('small', { text: hint }) : null]);
    }
    msg.addEventListener('input', function () { v.message = msg.value; keep(); });
    var state = h('small', { class: 'unsaved', text: 'فيه تعديلات لسه متحفظتش.' }); state.hidden = !a._draft;
    var pin = h('input', { type: 'checkbox' }); pin.checked = !apps.place;
    var save = h('button', { class: 'btn sm', type: 'button', text: 'حفظ المقابلة', onclick: function () {
      if (v.link && !/^https?:\/\//i.test(v.link)) v.link = 'https://' + v.link;
      var m = !v.date ? 'حدد تاريخ المقابلة.' : !v.time ? 'حدد وقت المقابلة.' : !v.address && !v.link ? 'اكتب العنوان أو حط لينك اللوكيشن.' : /\s/.test(v.link) ? 'لينك اللوكيشن مش صحيح، انسخه لوحده من خرائط جوجل.' : !v.person ? 'اكتب المقابلة هتكون مع مين.' : '';
      err.hidden = !m; err.textContent = m;
      if (m) return;
      if (!v.message) msg.value = interviewMessage(a, v);
      var out = { date: v.date, time: v.time, address: v.address, link: v.link, person: v.person, message: msg.value }, fixed = pin.checked;
      save.disabled = true;
      update({ interview: out }, function () {
        a._draft = null;
        if (fixed) apps.place = { address: out.address, link: out.link, person: out.person };
        toast('اتحفظت المقابلة.'); saved();
      }, { pin: fixed }).catch(function () { save.disabled = false; });
    } });
    var copy = h('button', { class: 'btn sm', type: 'button', text: 'نسخ الرسالة', onclick: function () {
      copyText(msg).then(function () { copy.textContent = 'اتنسخت'; setTimeout(function () { copy.textContent = 'نسخ الرسالة'; }, 1800); }, function () { toast('مقدرتش أنسخ. حدد الرسالة وانسخها يدوي.', true); });
    } });
    var wa = h('button', { class: 'btn sm ghost', type: 'button', text: 'افتحها في واتساب', onclick: function () {
      window.open('https://wa.me/' + waNumber(a.phone) + '?text=' + encodeURIComponent(msg.value), '_blank', 'noopener');
    } });
    return h('div', { class: 'meet' }, [
      h('div', { class: 'meet-form' }, [
        h('h3', { text: 'تفاصيل المقابلة' }),
        h('div', { class: 'meet-two' }, [input('التاريخ', 'date', { type: 'date' }), input('الوقت', 'time', { type: 'time' })]),
        input('المقابلة مع مين', 'person', { type: 'text', maxlength: '120', placeholder: 'الاسم والوظيفة' }),
        input('العنوان', 'address', { type: 'text', maxlength: '300', placeholder: 'الشارع، رقم العمارة، الدور' }),
        input('لينك اللوكيشن', 'link', { type: 'url', dir: 'ltr', maxlength: '500', placeholder: 'https://maps.app.goo.gl/...' }),
        h('label', { class: 'pin' }, [pin, h('span', { text: 'ثبّت العنوان واللوكيشن والشخص لكل المقابلات الجاية' })]),
        err, h('div', { class: 'meet-act' }, [save, state])
      ]),
      h('div', { class: 'meet-msg' }, [
        h('h3', { text: 'الرسالة' }), msg,
        h('small', { text: 'تقدر تعدّل فيها. لو غيّرت الميعاد أو المكان بتتكتب من جديد.' }),
        h('div', { class: 'meet-act' }, [copy, wa])
      ])
    ]);
  }

  function appItem(a, redraw) {
    var isOpen = apps.open === a.id;
    var badge = h('span', { class: 'st ' + a.status, text: statusName(a.status) });
    var sub = h('small', { text: subLine(a) });
    var head = h('div', { class: 'item-head', role: 'button', tabindex: '0', 'aria-expanded': isOpen ? 'true' : 'false' }, [
      h('div', { class: 'ttl' }, [h('span', { text: a.name }), sub]),
      h('span', { class: 'pay', text: money(a.salary) }), badge
    ]);
    function toggle() { apps.open = isOpen ? '' : a.id; redraw(); }
    head.addEventListener('click', toggle);
    head.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
    var el = h('div', { class: 'item app' + (isOpen ? ' open' : '') }, [head]);
    if (!isOpen) return el;

    function openFile(i, download) {
      var w = download ? null : window.open('', '_blank'); // opened now so the browser doesn't block it
      if (w) w.opener = null;
      appsApi({ action: 'file', id: a.id, index: i, download: download }).then(function (r) {
        if (w) w.location = r.url; else location.href = r.url;
      }, function (e) { if (w) w.close(); toast(appsError(e), true); });
    }
    function update(patch, done, extra) { // one save at a time, so two quick changes never overwrite each other
      var run = function () { return appsApi(Object.assign({ action: 'update', id: a.id }, patch, extra)); };
      a._last = (a._last || Promise.resolve()).then(run, run);
      return a._last.then(function () { Object.assign(a, patch); done(); }, function (e) { toast('متحفظش: ' + appsError(e), true); throw e; });
    }
    function kv(k, v, href) {
      return [h('dt', { text: k }), h('dd', {}, [href ? h('a', { href: href, dir: 'ltr', text: v }) : h('span', { dir: 'auto', text: v })])];
    }
    var atts = (a.files || []).map(function (f, i) {
      return h('li', {}, [h('b', { text: f.kind === 'cv' ? 'CV' : f.kind === 'photo' ? 'صورة' : 'شغل' }), h('span', { class: 'n', dir: 'auto', text: f.name }), h('small', { dir: 'ltr', text: f.size < 1048576 ? Math.max(1, Math.round(f.size / 1024)) + ' KB' : mb(f.size) }),
        h('button', { class: 'btn sm ghost', type: 'button', text: 'فتح', onclick: function () { openFile(i, false); } }),
        h('button', { class: 'btn sm ghost', type: 'button', text: 'تنزيل', onclick: function () { openFile(i, true); } })]);
    }).concat((a.links || []).map(function (l) {
      return h('li', {}, [h('b', { text: 'لينك' }), h('a', { class: 'n', dir: 'ltr', href: /^https?:/i.test(l) ? l : '#', target: '_blank', rel: 'noopener noreferrer', text: l })]);
    }));

    var st = h('select', { 'aria-label': 'حالة الطلب' }, STATUS.map(function (s) { return h('option', { value: s[0], text: s[1] }); }));
    st.value = a.status;
    st.addEventListener('change', function () {
      update({ status: st.value }, function () { badge.className = 'st ' + a.status; badge.textContent = statusName(a.status); sub.textContent = subLine(a); renderNav(); showAck(); }).catch(function () { st.value = a.status; showMeet(); });
      showMeet(true);
    });
    var ack = h('div'), ackSide = h('div');
    function showAck() {
      ack.innerHTML = ''; ackSide.innerHTML = '';
      ackSide.hidden = a.status === 'new' || a.status === 'rejected';
      if (a.status === 'rejected') return;
      (a.status === 'new' ? ack : ackSide).appendChild(receiptBox(a, update, function () {
        st.value = a.status; badge.className = 'st ' + a.status; badge.textContent = statusName(a.status); sub.textContent = subLine(a); renderNav(); showAck();
      }));
    }
    showAck();
    var meet = h('div');
    function showMeet(jump) {
      meet.innerHTML = '';
      meet.hidden = st.value !== 'interview';
      if (meet.hidden) return;
      meet.appendChild(interviewBox(a, update, function () { sub.textContent = subLine(a); showMeet(); }));
      if (jump) { meet.scrollIntoView({ block: 'nearest' }); if (!a.interview) meet.querySelector('input').focus({ preventScroll: true }); }
    }
    showMeet();
    var notes = h('textarea', { dir: 'auto', 'aria-label': 'ملاحظاتك', placeholder: 'ملاحظاتك على المتقدم' }); notes.value = a.notes || '';
    var saveNotes = h('button', { class: 'btn sm', type: 'button', text: 'حفظ الملاحظات', onclick: function () { update({ notes: notes.value }, function () { toast('اتحفظت الملاحظات.'); }).catch(function () {}); } });
    var del = h('button', { class: 'btn sm danger', type: 'button', text: 'حذف الطلب وملفاته', onclick: function () {
      if (!confirm('هتحذف طلب "' + a.name + '" وكل ملفاته نهائياً. متأكد؟')) return;
      del.disabled = true;
      appsApi({ action: 'delete', id: a.id }).then(function () {
        apps.items = apps.items.filter(function (x) { return x.id !== a.id; }); renderNav(); renderSection(); toast('اتحذف الطلب.');
      }, function (e) { del.disabled = false; toast('متحذفش: ' + appsError(e), true); });
    } });

    var pi = (a.files || []).map(function (f) { return f.kind; }).indexOf('photo'), face = null;
    if (pi > -1) {
      face = h('img', { class: 'face', alt: 'صورة ' + a.name });
      if (a._face) face.src = a._face;
      else appsApi({ action: 'file', id: a.id, index: pi }).then(function (r) { a._face = face.src = r.url; }, function () { face.hidden = true; });
      face.addEventListener('error', function () { a._face = ''; face.hidden = true; });
    }

    el.appendChild(h('div', { class: 'item-body' }, [ack, meet, h('div', { class: 'app-body' }, [
      h('div', { class: 'app-main' }, [
        face,
        h('dl', { class: 'kv' }, [].concat(
          kv('الراتب المتوقع', money(a.salary) + ' ' + ((content && content.careers && content.careers.currencyAr) || '')),
          kv('الواتساب', a.phone, 'tel:' + a.phone.replace(/[^\d+]/g, '')), kv('الإيميل', a.email, 'mailto:' + a.email), kv('المدينة', a.city),
          kv('رقم الطلب', a.id.slice(0, 8).toUpperCase()))),
        h('div', {}, [h('h3', { text: 'الملفات واللينكات' }), h('ul', { class: 'att' }, atts)]),
        h('dl', { class: 'qa' }, (a.answers || []).map(function (q) { return h('div', {}, [h('dt', { text: q.q }), h('dd', { dir: 'auto', text: q.a })]); }))
      ]),
      h('div', { class: 'app-side' }, [
        st, ackSide,
        h('a', { class: 'btn sm', style: 'text-align:center;text-decoration:none', target: '_blank', rel: 'noopener', text: 'كلمه على الواتساب', href: 'https://wa.me/' + waNumber(a.phone) }),
        notes, saveNotes, del
      ])
    ])]));
    return el;
  }

  function exportApps() {
    var rows = shownApps(), qs = [];
    rows.forEach(function (a) { (a.answers || []).forEach(function (x) { if (qs.indexOf(x.q) < 0) qs.push(x.q); }); });
    function cell(v) {
      v = String(v == null ? '' : v);
      if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; // stop Excel from running applicant text as a formula
      return '"' + v.replace(/"/g, '""') + '"';
    }
    var out = [['التاريخ', 'الاسم', 'الوظيفة', 'الحالة', 'الراتب المتوقع', 'الواتساب', 'الإيميل', 'المدينة', 'لينكات', 'ملاحظات', 'ميعاد المقابلة', 'المقابلة مع'].concat(qs)].concat(rows.map(function (a) {
      return [a.created_at.slice(0, 10), a.name, a.job_name, statusName(a.status), a.salary, a.phone, a.email, a.city, (a.links || []).join(' '), a.notes, a.interview ? a.interview.date + ' ' + a.interview.time : '', a.interview ? a.interview.person : ''].concat(qs.map(function (q) {
        var m = (a.answers || []).filter(function (x) { return x.q === q; })[0]; return m ? m.a : '';
      }));
    }));
    var link = h('a', { href: URL.createObjectURL(new Blob(['\ufeff' + out.map(function (r) { return r.map(cell).join(','); }).join('\r\n')], { type: 'text/csv;charset=utf-8' })), download: 'latro-applications.csv' });
    document.body.appendChild(link); link.click(); link.remove();
  }

  function currentTheme() {
    if (!content) return 'none';
    if (content.theme) return content.theme;
    return content.newYear && content.newYear.enabled ? 'newyear' : 'none';
  }
  function paintThemeBtn() {
    var b = $('themeBtn'); if (!b) return;
    var t = currentTheme();
    b.textContent = '🎨 ' + (t === 'ramadan' ? 'رمضان' : t === 'newyear' ? 'راس السنة' : 'الثيم');
  }
  $('themeBtn').addEventListener('click', function () {
    current = 'theme'; document.body.classList.remove('nav-open'); renderNav(); renderSection(); window.scrollTo(0, 0);
  });

  function renderNav() {
    var nav = $('sections'); nav.innerHTML = '';
    var newApps = (apps.items || []).filter(function (a) { return a.status === 'new'; }).length;
    SECTIONS.forEach(function (s) {
      if (s.sep) return nav.appendChild(h('div', { class: 'sep' }));
      nav.appendChild(h('button', { type: 'button', 'aria-current': s.id === current ? 'true' : 'false', onclick: function () {
        current = s.id; document.body.classList.remove('nav-open'); renderNav(); renderSection(); window.scrollTo(0, 0);
      } }, [h('span', { class: 'ico', text: s.ico }), s.title, s.id === 'applications' && newApps ? h('span', { class: 'count', title: 'طلبات جديدة', text: String(newApps) }) : null]));
    });
  }
  function renderSection() {
    var s = SECTIONS.filter(function (x) { return x.id === current; })[0];
    $('secTitle').textContent = s.title;
    var ed = $('editor'); ed.innerHTML = '';
    if (!content && current !== 'settings') return;
    $('previewBtn').hidden = $('saveBtn').hidden = current === 'applications' && !isDirty();
    RENDER[current]().forEach(function (el) { ed.appendChild(el); });
  }

  /* ---------- preview ---------- */
  $('previewBtn').addEventListener('click', function () {
    if (!content) return;
    try {
      localStorage.setItem('latro_preview', JSON.stringify({ content: content, __blobs: localUrls }));
      window.open((current === 'careers' ? 'careers' : 'index') + '.html?preview=1', '_blank');
    } catch (e) { toast('مقدرتش أفتح المعاينة.', true); }
  });

  /* ---------- save & publish ---------- */
  $('saveBtn').addEventListener('click', function () {
    if (!isDirty()) return;
    if (!connected()) {
      toast('لازم تربط GitHub الأول عشان تقدر تحفظ.', true);
      current = 'settings'; renderNav(); renderSection(); return;
    }
    var files = referencedPending();
    var total = files.length + 1;
    var done = 0;
    var headSha, treeSha, entries = [];
    overlay('بجهز الحفظ…');

    gh('GET', '/git/ref/heads/' + encodeURIComponent(settings.branch))
      .then(function (ref) { headSha = ref.object.sha; return gh('GET', '/git/commits/' + headSha); })
      .then(function (commit) {
        treeSha = commit.tree.sha;
        // upload new media one by one, then content.json
        var chain = Promise.resolve();
        files.forEach(function (p) {
          chain = chain.then(function () {
            overlay('برفع الملفات… ' + (done + 1) + ' من ' + total + (pending[p].size > 5 * 1048576 ? ' (' + mb(pending[p].size) + ' — ممكن ياخد شوية)' : ''));
            return blobToBase64(pending[p]).then(function (b64) {
              return gh('POST', '/git/blobs', { content: b64, encoding: 'base64' });
            }).then(function (b) { entries.push({ path: repoPath(p), mode: '100644', type: 'blob', sha: b.sha }); done++; });
          });
        });
        return chain.then(function () {
          overlay('بحفظ المحتوى… ' + total + ' من ' + total);
          var json = JSON.stringify(content, null, 2) + '\n';
          return blobToBase64(new Blob([json], { type: 'application/json' })).then(function (b64) {
            return gh('POST', '/git/blobs', { content: b64, encoding: 'base64' });
          }).then(function (b) { entries.push({ path: repoPath('content.json'), mode: '100644', type: 'blob', sha: b.sha }); });
        });
      })
      .then(function () { return gh('POST', '/git/trees', { base_tree: treeSha, tree: entries }); })
      .then(function (tree) {
        return gh('POST', '/git/commits', { message: 'تحديث محتوى الموقع من لوحة التحكم', tree: tree.sha, parents: [headSha] });
      })
      .then(function (c) { return gh('PATCH', '/git/refs/heads/' + encodeURIComponent(settings.branch), { sha: c.sha }); })
      .then(function () {
        files.forEach(function (p) { delete pending[p]; });
        pending = {};
        savedJSON = JSON.stringify(content);
        overlay(false);
        changed();
        $('status').className = 'status ok';
        $('status').textContent = '✓ اتحفظ — الموقع هيتحدث خلال دقيقة تقريباً';
        renderSection();
        toast('تم الحفظ ✓ — Vercel بينشر التعديل دلوقتي، افتح الموقع بعد دقيقة.');
      })
      .catch(function (e) {
        console.error(e);
        overlay(false);
        toast('الحفظ مكملش: ' + ghError(e), true);
        if (e && e.status === 401 && settings.viaLogin) toast('التوكن اللي في Vercel انتهت صلاحيته أو اتغير — اعمل توكن جديد وحطه في GITHUB_TOKEN.', true);
      });
  });

  $('menuBtn').addEventListener('click', function () { document.body.classList.toggle('nav-open'); });

  // Ctrl/Cmd + S = save
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); if (!$('saveBtn').disabled) $('saveBtn').click(); }
  });

  /* ---------- login with password (token stays in Vercel env vars) ---------- */
  function showLogin(msg) {
    document.body.classList.add('locked');
    $('login').hidden = false;
    $('loginErr').hidden = !msg; $('loginErr').textContent = msg || '';
    setTimeout(function () { $('loginPass').focus(); }, 50);
  }
  function hideLogin() { document.body.classList.remove('locked'); $('login').hidden = true; }

  $('loginForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var btn = $('loginBtn'); btn.disabled = true; btn.textContent = 'جاري الدخول…';
    $('loginErr').hidden = true;
    fetch('api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: $('loginPass').value }), cache: 'no-store' })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { status: r.status, data: d }; }); })
      .then(function (r) {
        if (r.status === 200 && r.data.token) {
          settings = { owner: r.data.owner, repo: r.data.repo, branch: r.data.branch || 'main', base: r.data.base || '', token: r.data.token, viaLogin: true };
          storeSettings();
          $('loginPass').value = '';
          hideLogin();
          renderNav(); loadContent();
          return;
        }
        var msg = r.status === 401 ? 'الباسورد غلط.'
          : r.data.error === 'not_configured' ? 'لسه الباسورد والتوكن متحطوش في إعدادات Vercel (ADMIN_PASSWORD و GITHUB_TOKEN).'
          : r.status === 404 ? 'خدمة الدخول مش شغالة على الموقع ده. تأكد إن فولدر api اترفع.'
          : 'حصلت مشكلة، جرب تاني.';
        showLogin(msg);
      })
      .catch(function () { showLogin('مفيش اتصال بالإنترنت.'); })
      .then(function () { btn.disabled = false; btn.textContent = 'دخول'; });
  });

  function logout() {
    if (isDirty() && !confirm('فيه تعديلات متحفظتش. تخرج برضه؟')) return;
    settings = { owner: '', repo: '', branch: 'main', base: '', token: '' };
    storeSettings();
    content = null; savedJSON = ''; pending = {};
    apps.items = null; apps.place = null; apps.error = ''; apps.open = '';
    $('editor').innerHTML = '';
    showLogin();
  }

  /* ---------- start ---------- */
  renderNav();
  if (connected()) loadContent(); else showLogin();
})();
