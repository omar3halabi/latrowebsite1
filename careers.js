(function () {
  'use strict';
  /* Jobs and questions come from content.json > careers (edited in /admin.html).
     Until the first save from the dashboard, careers-default.json is used. */

  var MB = 1048576;
  var LIMIT = { photo: 10 * MB, cv: 10 * MB, portfolio: 25 * MB, total: 60 * MB, files: 8, links: 8 };
  var EXT = {
    photo: 'jpg,jpeg,png,webp'.split(','),
    cv: 'pdf,doc,docx,jpg,jpeg,png'.split(','),
    portfolio: 'pdf,jpg,jpeg,png,webp,gif,mp4,mov,webm,zip,rar,ppt,pptx,doc,docx,psd,ai'.split(',')
  };
  var DRAFT = 'latro_apply_draft';

  var T = {
    ar: {
      other: 'English', back: 'رجوع للموقع', steps: ['بياناتك', 'الوظيفة', 'شغلك', 'آخر أسئلة'],
      name: 'الاسم بالكامل', phone: 'رقم الواتساب', phoneHint: 'اكتبه بكود الدولة لو مش رقم مصري', email: 'الإيميل', city: 'المدينة',
      job: 'بتقدّم على إيه؟', salary: 'الراتب المتوقع', salaryHint: 'اكتب رقم واحد. لو فريلانس، اكتب المتوقع في الشهر.',
      photo: 'صورة شخصية', photoBtn: 'اختار صورتك', photoHint: 'صورة واضحة لوشك، JPG أو PNG', needPhoto: 'ضيف صورتك الشخصية', badPhoto: 'الصورة مش بتفتح، جرب صورة تانية',
      cv: 'الـ CV', cvBtn: 'اختار ملف الـ CV', cvHint: 'PDF أو Word أو صورة، لحد 10 ميجا',
      pf: 'البورتفوليو', pfHint: 'حط لينكات أو ملفات أو الاتنين، وتقدر تضيف أكتر من واحد.', links: 'لينكات', addLink: 'إضافة لينك تاني', linkPh: 'https://behance.net/...',
      files: 'ملفات', pfBtn: 'اختار ملفات شغلك', pfFiles: 'صور أو فيديو أو PDF أو ZIP، لحد 8 ملفات و25 ميجا للملف. الفيديو الكبير ابعته لينك.',
      optional: '(اختياري)', next: 'التالي', prev: 'السابق', send: 'إرسال الطلب', remove: 'إزالة', removeLink: 'إزالة اللينك',
      consent: 'موافق إن LATRO تحتفظ ببياناتي وملفاتي عشان تراجع طلبي وتتواصل معايا.',
      need: 'الخانة دي مطلوبة', pick: 'اختار إجابة', badPhone: 'الرقم مش كامل', badEmail: 'راجع الإيميل، مثال: name@gmail.com', badNum: 'اكتب رقم صحيح',
      badLink: 'اللينك مش صحيح، انسخه كامل من المتصفح', needCv: 'ارفع الـ CV', needPf: 'ضيف لينك واحد أو ملف واحد على الأقل', needOk: 'لازم توافق عشان نقدر نستلم طلبك',
      type: 'نوع الملف مش مدعوم: ', big: 'الملف أكبر من المسموح: ', empty: 'الملف فاضي: ', many: 'أقصى عدد 8 ملفات', sum: 'مجموع الملفات أكبر من 60 ميجا. ابعت الكبير منهم لينك.',
      up: 'جاري رفع الملفات', saving: 'جاري حفظ الطلب', thanks: 'طلبك وصل', ref: 'رقم الطلب: ', home: 'رجوع للموقع', closed: 'التقديم مقفول',
      e_upload: 'ملف مترفعش. إجاباتك محفوظة، اتأكد من النت ودوس إرسال تاني.', e_too_many: 'اتبعت كذا طلب من عندك في آخر ساعة. جرب بعد ساعة.',
      e_full: 'مساحة الملفات مليانة دلوقتي. شيل ملفات البورتفوليو وحطها لينكات، وابعت تاني.', e_not_configured: 'استقبال الطلبات لسه متفعّلش. جرب في وقت تاني.', e_server: 'الطلب متبعتش. إجاباتك محفوظة، دوس إرسال تاني بعد دقيقة.',
      e_load: 'مقدرناش نفتح صفحة التقديم. اعمل تحديث للصفحة.', preview: 'دي معاينة من لوحة التحكم، الإرسال مقفول فيها.'
    },
    en: {
      other: 'العربية', back: 'Back to the website', steps: ['About you', 'The job', 'Your work', 'Last questions'],
      name: 'Full name', phone: 'WhatsApp number', phoneHint: 'Add the country code if it is not an Egyptian number', email: 'Email', city: 'City',
      job: 'What are you applying for?', salary: 'Expected salary', salaryHint: 'One number. For freelance, write what you expect per month.',
      photo: 'Your photo', photoBtn: 'Choose your photo', photoHint: 'A clear photo of your face, JPG or PNG', needPhoto: 'Add your photo', badPhoto: 'This photo does not open, try another one',
      cv: 'Your CV', cvBtn: 'Choose your CV', cvHint: 'PDF, Word or image, up to 10 MB',
      pf: 'Portfolio', pfHint: 'Add links, files or both, as many as you need.', links: 'Links', addLink: 'Add another link', linkPh: 'https://behance.net/...',
      files: 'Files', pfBtn: 'Choose your work files', pfFiles: 'Images, video, PDF or ZIP, up to 8 files and 25 MB each. Send large videos as links.',
      optional: '(optional)', next: 'Next', prev: 'Previous', send: 'Send application', remove: 'Remove', removeLink: 'Remove link',
      consent: 'I agree that LATRO keeps my details and files to review my application and contact me.',
      need: 'This field is required', pick: 'Choose an answer', badPhone: 'The number is incomplete', badEmail: 'Check the email, for example name@gmail.com', badNum: 'Enter a valid number',
      badLink: 'This link is not valid, copy it in full from the browser', needCv: 'Add your CV', needPf: 'Add at least one link or one file', needOk: 'We need your agreement to receive the application',
      type: 'This file type is not supported: ', big: 'This file is over the size limit: ', empty: 'This file is empty: ', many: 'The limit is 8 files', sum: 'Your files are over 60 MB in total. Send the large ones as links.',
      up: 'Uploading files', saving: 'Saving your application', thanks: 'Application received', ref: 'Application number: ', home: 'Back to the website', closed: 'Applications are closed',
      e_upload: 'A file did not upload. Your answers are saved, check your connection and send again.', e_too_many: 'Several applications were sent from here in the last hour. Try again in an hour.',
      e_full: 'File storage is full right now. Send your portfolio as links instead of files and try again.', e_not_configured: 'We are not receiving applications yet. Please try again later.', e_server: 'The application was not sent. Your answers are saved, try again in a minute.',
      e_load: 'We could not open the application page. Refresh the page.', preview: 'This is a dashboard preview, so sending is turned off.'
    }
  };

  var $ = function (id) { return document.getElementById(id); };
  var preview = /[?&]preview=1/.test(location.search);
  var C = null, step = 0, busy = false, uid = 0;
  var V = { lang: 'ar', core: {}, ans: {}, links: [''] };  // saved as a draft on this device
  var photo = null, cv = null, files = [];                               // File objects can't be saved in a draft
  var ok = false;

  try { V = Object.assign(V, JSON.parse(localStorage.getItem(DRAFT) || '{}')); } catch (e) {}
  if (/[?&]lang=en/.test(location.search)) V.lang = 'en';
  function save() { try { localStorage.setItem(DRAFT, JSON.stringify(V)); } catch (e) {} }

  function t(k) { return T[V.lang][k]; }
  function loc(o, k) { return (V.lang === 'en' && o[k + 'En']) || o[k + 'Ar'] || o[k + 'En'] || ''; }
  function opts(q) {
    var ar = q.optionsAr || [], en = q.optionsEn || [];
    return (ar.length ? ar : en).map(function (a, i) { return V.lang === 'en' ? (en[i] || a) : a; });
  }
  function h(tag, a, kids) {
    var el = document.createElement(tag);
    Object.keys(a || {}).forEach(function (k) {
      var v = a[k];
      if (v == null || v === false) return;
      if (k === 'text') el.textContent = v;
      else if (k === 'class') el.className = v;
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    });
    (kids || []).forEach(function (c) { if (c) el.appendChild(c); });
    return el;
  }
  function size(n) { return n < MB ? Math.max(1, Math.round(n / 1024)) + ' KB' : (n / MB).toFixed(1) + ' MB'; }
  function ext(n) { var m = /\.([a-z0-9]+)$/i.exec(n || ''); return m ? m[1].toLowerCase() : ''; }
  function digits(s) { // Arabic and Persian digits -> 0-9
    return String(s || '').replace(/[٠-٩]/g, function (d) { return d.charCodeAt(0) - 1632; }).replace(/[۰-۹]/g, function (d) { return d.charCodeAt(0) - 1776; });
  }
  function number(s) {
    var v = digits(s).replace(/[,٬\s]/g, '').replace('٫', '.');
    return /^\d+(\.\d+)?$/.test(v) ? Number(v) : null;
  }
  function fixLink(s) { s = String(s || '').trim(); return s && !/^https?:\/\//i.test(s) ? 'https://' + s : s; }
  function goodLink(s) { try { var u = new URL(fixLink(s)); return /^https?:$/.test(u.protocol) && u.hostname.indexOf('.') > 0; } catch (e) { return false; } }
  function openJobs() { return (C.jobs || []).filter(function (j) { return j.open; }); }
  function job() { return openJobs().filter(function (j) { return j.id === V.core.job; })[0]; }

  /* ---------- fields ---------- */
  // Every field gets .check(): returns an error text or ''.
  function field(label, req, control, o) {
    o = o || {};
    var id = 'f' + (++uid), group = o.group;
    var err = h('div', { class: 'err', id: id + 'e', hidden: true });
    var main = group ? null : control.matches('input,textarea') ? control : control.querySelector('input,textarea');
    if (main) { main.id = id; main.setAttribute('aria-describedby', id + 'e'); if (req) main.setAttribute('aria-required', 'true'); }
    var lb = h(group ? 'div' : 'label', { class: 'lb', id: id + 'l', for: group ? null : id, text: label });
    if (!req) lb.appendChild(h('span', { class: 'opt', text: t('optional') }));
    var el = h('div', { class: 'f', role: group ? 'group' : null, 'aria-labelledby': group ? id + 'l' : null },
      [lb, o.hint ? h('div', { class: 'hint', text: o.hint }) : null, control, err]);
    el.setErr = function (m) {
      el.classList.toggle('bad', !!m); err.hidden = !m; err.textContent = m || '';
      if (main) main.setAttribute('aria-invalid', m ? 'true' : 'false');
    };
    el.check = function () { var m = o.check ? o.check() : ''; el.setErr(m); return m; };
    ['input', 'change'].forEach(function (ev) { el.addEventListener(ev, function (e) { if (e.target.type !== 'file' && el.classList.contains('bad')) el.check(); }); });
    return el;
  }
  function textInput(store, key, a, area) {
    var i = h(area ? 'textarea' : 'input', Object.assign(area ? { rows: 4, maxlength: 4000, dir: 'auto' } : { type: 'text', maxlength: 300, dir: a && a.class ? null : 'auto' }, a || {}));
    i.value = store[key] == null ? '' : store[key];
    i.addEventListener('input', function () { store[key] = i.value; save(); });
    return i;
  }
  function chips(list, multi, get, set) {
    var name = 'c' + (++uid);
    return h('div', { class: 'chips' }, list.map(function (x) {
      var i = h('input', { type: multi ? 'checkbox' : 'radio', name: name });
      i.checked = multi ? (get() || []).indexOf(x[0]) > -1 : get() === x[0];
      i.addEventListener('change', function () {
        if (!multi) set(x[0]);
        else { var a = (get() || []).filter(function (v) { return v !== x[0]; }); if (i.checked) a.push(x[0]); set(a.sort()); }
        save();
      });
      return h('label', { class: 'chip' }, [i, h('span', { text: x[1] })]);
    }));
  }
  function core(key, a, check, hint) {
    return field(t(key), true, textInput(V.core, key, a), { hint: hint, check: function () {
      var v = String(V.core[key] || '').trim();
      return !v ? t('need') : check ? check(v) : '';
    } });
  }
  function question(q, prefix) {
    var key = prefix + q.id, label = loc(q, 'label'), hint = loc(q, 'hint');
    if (!label) return null;
    if (q.type === 'select' || q.type === 'multi') {
      var multi = q.type === 'multi', list = opts(q).map(function (o, i) { return [i, o]; });
      return field(label, q.required, chips(list, multi, function () { return V.ans[key]; }, function (v) { V.ans[key] = v; }), {
        group: true, hint: hint, check: function () {
          var v = V.ans[key], has = multi ? v && v.length : v != null;
          return q.required && !has ? t('pick') : '';
        }
      });
    }
    var attrs = q.type === 'number' ? { class: 'ltr', inputmode: 'decimal' } : q.type === 'url' ? { type: 'url', class: 'ltr', placeholder: 'https://' } : null;
    return field(label, q.required, textInput(V.ans, key, attrs, q.type === 'textarea'), { hint: hint, check: function () {
      var v = String(V.ans[key] || '').trim();
      if (!v) return q.required ? t('need') : '';
      if (q.type === 'number' && number(v) == null) return t('badNum');
      if (q.type === 'url' && !goodLink(v)) return t('badLink');
      return '';
    } });
  }
  function questions(list, prefix) { return (list || []).map(function (q) { return question(q, prefix); }).filter(Boolean); }
  // What gets saved: always in Arabic, so the dashboard reads the same for everyone.
  function answers(list, prefix) {
    return (list || []).map(function (q) {
      var v = V.ans[prefix + q.id], o = (q.optionsAr || []).length ? q.optionsAr : q.optionsEn || [];
      if (q.type === 'select') v = v == null ? '' : o[v];
      else if (q.type === 'multi') v = (v || []).map(function (i) { return o[i]; }).filter(Boolean).join('، ');
      else if (q.type === 'url') v = fixLink(v);
      else if (q.type === 'number' && v) v = String(number(v));
      return { q: q.labelAr || q.labelEn, a: v || '' };
    });
  }

  /* ---------- uploads ---------- */
  function badFile(f, kind) {
    if (EXT[kind].indexOf(ext(f.name)) < 0) return t('type') + f.name;
    if (!f.size) return t('empty') + f.name;
    if (f.size > LIMIT[kind]) return t('big') + f.name;
    return '';
  }
  function dropBox(kind, multiple, title, hint, onFiles) {
    var i = h('input', { type: 'file', multiple: multiple, accept: EXT[kind].map(function (e) { return '.' + e; }).join(','), 'aria-label': title });
    var box = h('div', { class: 'drop' }, [h('b', { text: title }), h('small', { text: hint }), i]);
    i.addEventListener('change', function () { var l = [].slice.call(i.files); i.value = ''; if (l.length) onFiles(l); });
    ['dragover', 'dragenter'].forEach(function (e) { box.addEventListener(e, function () { box.classList.add('over'); }); });
    ['dragleave', 'drop'].forEach(function (e) { box.addEventListener(e, function () { box.classList.remove('over'); }); });
    return box;
  }
  function fileRow(f, remove) {
    var bar = h('i');
    f._bar = bar;
    return h('li', {}, [
      h('span', { class: 'n', dir: 'auto', text: f.name }), h('span', { class: 's', dir: 'ltr', text: size(f.size) }),
      h('button', { type: 'button', class: 'x', 'aria-label': t('remove') + ' ' + f.name, text: '×', onclick: remove }),
      h('div', { class: 'pbar', hidden: true }, [bar])
    ]);
  }
  function photoRequired() { return C.photoRequired !== false; }
  // Phone photos are big: keep them sharp but small.
  function shrink(f) {
    return new Promise(function (res, rej) {
      var img = new Image(), u = URL.createObjectURL(f);
      img.onload = function () {
        var k = Math.min(1, 1200 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
        c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
        var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(u);
        c.toBlob(function (b) { b && b.size < f.size ? res(new File([b], f.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' })) : res(f); }, 'image/jpeg', 0.88);
      };
      img.onerror = function () { URL.revokeObjectURL(u); rej(new Error('bad photo')); };
      img.src = u;
    });
  }
  function photoField() {
    var view = h('div', { class: 'photo' }), el;
    function draw() {
      view.innerHTML = ''; view.hidden = !photo; box.hidden = !!photo;
      if (!photo) return;
      photo._url = photo._url || URL.createObjectURL(photo);
      view.appendChild(h('img', { src: photo._url, alt: t('photo') }));
      view.appendChild(h('button', { type: 'button', class: 'add', text: t('remove'), onclick: function () { URL.revokeObjectURL(photo._url); photo = null; draw(); } }));
    }
    var box = dropBox('photo', false, t('photoBtn'), t('photoHint'), function (l) {
      var m = badFile(l[0], 'photo');
      if (m) return el.setErr(m);
      shrink(l[0]).then(function (f) { photo = f; draw(); el.setErr(''); }, function () { el.setErr(t('badPhoto')); });
    });
    el = field(t('photo'), photoRequired(), h('div', {}, [box, view]), { group: true, check: function () { return photoRequired() && !photo ? t('needPhoto') : ''; } });
    draw();
    return el;
  }
  function cvField() {
    var list = h('ul', { class: 'files' }), el;
    function draw() { list.innerHTML = ''; if (cv) list.appendChild(fileRow(cv, function () { cv = null; draw(); })); box.hidden = !!cv; }
    var box = dropBox('cv', false, t('cvBtn'), t('cvHint'), function (l) {
      var m = badFile(l[0], 'cv');
      if (!m) { cv = l[0]; draw(); }
      el.setErr(m);
    });
    el = field(t('cv'), true, h('div', {}, [box, list]), { group: true, check: function () { return cv ? '' : t('needCv'); } });
    draw();
    return el;
  }
  function pfField() {
    var req = !!(job() && job().portfolioRequired), el;
    var links = h('div'), list = h('ul', { class: 'files' });
    var add = h('button', { type: 'button', class: 'add', text: t('addLink'), onclick: function () { V.links.push(''); save(); drawLinks(); links.lastChild.querySelector('input').focus(); } });
    function drawLinks() {
      links.innerHTML = '';
      V.links.forEach(function (v, i) {
        var inp = textInput(V.links, i, { type: 'url', class: 'ltr', placeholder: t('linkPh'), 'aria-label': t('links') + ' ' + (i + 1), maxlength: 500 });
        links.appendChild(h('div', { class: 'linkrow' }, [inp, V.links.length > 1 ? h('button', { type: 'button', class: 'x', 'aria-label': t('removeLink') + ' ' + (i + 1), text: '×', onclick: function () { V.links.splice(i, 1); save(); drawLinks(); } }) : null]));
      });
      add.hidden = V.links.length >= LIMIT.links;
    }
    function drawFiles() {
      list.innerHTML = '';
      files.forEach(function (f) { list.appendChild(fileRow(f, function () { files.splice(files.indexOf(f), 1); drawFiles(); })); });
      box.hidden = files.length >= LIMIT.files;
    }
    var box = dropBox('portfolio', true, t('pfBtn'), t('pfFiles'), function (l) {
      var m = '';
      l.forEach(function (f) {
        if (files.some(function (x) { return x.name === f.name && x.size === f.size; })) return;
        var b = badFile(f, 'portfolio') || (files.length >= LIMIT.files ? t('many') : '');
        if (b) m = m || b; else files.push(f);
      });
      drawFiles(); el.setErr(m);
    });
    el = field(t('pf'), req, h('div', { class: 'f' }, [h('div', { class: 'sub', text: t('links') }), links, add, h('div', { class: 'sub', text: t('files') }), list, box]), {
      group: true, hint: t('pfHint'), check: function () {
        var l = V.links.filter(function (x) { return String(x).trim(); });
        if (l.some(function (x) { return !goodLink(x); })) return t('badLink');
        if (files.concat(cv || [], photo || []).reduce(function (n, f) { return n + f.size; }, 0) > LIMIT.total) return t('sum');
        return req && !l.length && !files.length ? t('needPf') : '';
      }
    });
    drawLinks(); drawFiles();
    return el;
  }

  /* ---------- pages ---------- */
  function stepFields() {
    if (step === 0) return [
      core('name', { autocomplete: 'name', maxlength: 120 }),
      h('div', { class: 'two' }, [
        core('phone', { type: 'tel', class: 'ltr', autocomplete: 'tel', maxlength: 30 }, function (v) { return digits(v).replace(/\D/g, '').length < 8 ? t('badPhone') : ''; }, t('phoneHint')),
        core('email', { type: 'email', class: 'ltr', autocomplete: 'email', maxlength: 160 }, function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? '' : t('badEmail'); })
      ]),
      core('city', { autocomplete: 'address-level2', maxlength: 80 }),
      photoField()
    ];
    if (step === 1) return [
      field(t('job'), true, chips(openJobs().map(function (j) { return [j.id, loc(j, 'name')]; }), false, function () { return V.core.job; }, function (v) { V.core.job = v; }),
        { group: true, check: function () { return job() ? '' : t('pick'); } })
    ].concat(questions(C.jobQuestions, 'g.'), [
      (function () {
        var i = textInput(V.core, 'salary', { class: 'ltr', inputmode: 'numeric', maxlength: 14 });
        return field(t('salary'), true, h('div', { class: 'money' }, [i, h('span', { text: loc(C, 'currency') })]), { hint: t('salaryHint'), check: function () {
          var v = String(V.core.salary || '').trim(); return !v ? t('need') : number(v) == null ? t('badNum') : '';
        } });
      })()
    ]);
    if (step === 2) return [cvField(), pfField()].concat(questions(job().questions, job().id + '.'));
    var box = h('input', { type: 'checkbox' });
    box.checked = ok;
    box.addEventListener('change', function () { ok = box.checked; });
    var agree = h('div', { class: 'f' }, [h('label', { class: 'consent' }, [box, h('span', { text: t('consent') })]), h('div', { class: 'err', hidden: true })]);
    agree.check = function () { var m = ok ? '' : t('needOk'), e = agree.lastChild; e.hidden = !m; e.textContent = m; agree.classList.toggle('bad', !!m); return m; };
    box.addEventListener('change', function () { if (agree.classList.contains('bad')) agree.check(); });
    return questions(C.finalQuestions, 'f.').concat([agree]);
  }

  var hp = h('input', { type: 'text', name: 'website', tabindex: '-1', autocomplete: 'off' });
  function draw(focus) {
    document.documentElement.lang = V.lang;
    document.documentElement.dir = V.lang === 'ar' ? 'rtl' : 'ltr';
    document.title = loc(C, 'title');
    $('title').textContent = loc(C, 'title'); $('intro').textContent = loc(C, 'intro');
    $('lang').textContent = t('other'); $('lang').lang = V.lang === 'ar' ? 'en' : 'ar'; $('back').textContent = t('back');

    if (!C.enabled || !openJobs().length) {
      $('steps').hidden = true;
      return state(t('closed'), loc(C, 'closed'));
    }
    if (step > 1 && !job()) step = 1;
    $('steps').innerHTML = '';
    T[V.lang].steps.forEach(function (s, i) {
      $('steps').appendChild(h('li', { class: i < step ? 'done' : i === step ? 'now' : '', 'aria-current': i === step ? 'step' : null, text: s }));
    });
    var form = $('form'), last = step === 3;
    form.innerHTML = '';
    var head = h('h2', { tabindex: '-1', text: t('steps')[step] });
    form.appendChild(h('fieldset', {}, [head].concat(stepFields())));
    form.appendChild(h('div', { class: 'hp', 'aria-hidden': 'true' }, [hp]));
    form.appendChild(h('div', { class: 'alert', id: 'alert', role: 'alert', hidden: true }));
    form.appendChild(h('div', { class: 'nav' }, [
      h('button', { type: 'submit', class: 'btn', id: 'go', text: last ? t('send') : t('next') }),
      step ? h('button', { type: 'button', class: 'btn ghost', id: 'prev', text: t('prev'), onclick: function () { if (!busy) { step--; draw(true); } } }) : null
    ]));
    if (focus) {
      head.focus({ preventScroll: true });
      window.scrollTo(0, window.innerWidth <= 900 ? $('main').offsetTop : 0);
    }
  }
  function state(title, text, extra) {
    $('form').hidden = true;
    var s = $('state'); s.hidden = false; s.innerHTML = '';
    var hd = h('h2', { tabindex: '-1', text: title });
    [hd, h('p', { text: text }), extra, h('a', { class: 'btn', href: 'index.html', text: t('home') })].forEach(function (e) { if (e) s.appendChild(e); });
    return hd;
  }
  function alertMsg(m) { var a = $('alert'); a.hidden = !m; a.textContent = m || ''; }

  $('lang').addEventListener('click', function () {
    if (busy || !C) return;
    V.lang = V.lang === 'ar' ? 'en' : 'ar'; save(); draw();
  });

  $('form').addEventListener('submit', function (e) {
    e.preventDefault();
    if (busy) return;
    var first = null;
    [].forEach.call($('form').querySelectorAll('.f'), function (f) { if (f.check && f.check() && !first) first = f; });
    if (first) {
      var i = [].filter.call(first.querySelectorAll('input,textarea'), function (x) { return x.offsetParent; })[0];
      if (i) i.focus({ preventScroll: true });
      first.scrollIntoView({ block: 'center' });
      return;
    }
    if (step < 3) { step++; draw(true); return; }
    if (photoRequired() && !photo) { step = 0; draw(true); return; }
    if (!cv) { step = 2; draw(true); return; }
    send();
  });

  /* ---------- send ---------- */
  function api(body) {
    body.website = hp.value;
    return fetch('api/apply', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (!r.ok) throw { code: d.error || 'server' };
        return d;
      });
    });
  }
  function put(url, f, onProgress) {
    return new Promise(function (res, rej) {
      var x = new XMLHttpRequest();
      x.open('PUT', url);
      x.upload.onprogress = function (e) { onProgress(e.loaded); };
      x.onload = function () { x.status < 300 ? res() : rej({ code: 'upload' }); };
      x.onerror = x.onabort = function () { rej({ code: 'upload' }); };
      x.send(f);
    });
  }
  function send() {
    if (preview) return alertMsg(t('preview'));
    busy = true; alertMsg('');
    var go = $('go'), all = [cv].concat(photo || [], files), total = all.reduce(function (s, f) { return s + f.size; }, 0), sent = all.map(function () { return 0; }), ticket;
    go.disabled = true; $('prev').disabled = true;
    function progress() { go.textContent = t('up') + ' ' + Math.min(99, Math.round(sent.reduce(function (a, b) { return a + b; }, 0) / total * 100)) + '%'; }
    progress();

    api({ action: 'start', files: all.map(function (f, i) { return { kind: f === cv ? 'cv' : f === photo ? 'photo' : 'portfolio', name: f.name, size: f.size }; }) })
      .then(function (r) {
        ticket = r.ticket;
        return all.reduce(function (p, f, i) {
          return p.then(function () { return put(r.uploads[i], f, function (n) { sent[i] = Math.min(n, f.size); progress(); }); })
            .then(function () { sent[i] = f.size; progress(); });
        }, Promise.resolve());
      })
      .then(function () {
        go.textContent = t('saving');
        var j = job(), c = V.core;
        return api({ action: 'submit', ticket: ticket, form: {
          jobId: j.id, jobName: j.nameAr || j.nameEn, name: c.name, phone: digits(c.phone), email: c.email, city: c.city, salary: number(c.salary),
          links: V.links.filter(function (l) { return String(l).trim(); }).map(fixLink),
          answers: answers(C.jobQuestions, 'g.').concat(answers(j.questions, j.id + '.'), answers(C.finalQuestions, 'f.'))
        } });
      })
      .then(function (r) {
        try { localStorage.removeItem(DRAFT); } catch (e) {}
        $('steps').hidden = true; $('lang').hidden = true;
        var hd = state(t('thanks'), loc(C, 'thanks'), h('p', { class: 'ref', text: t('ref') + r.ref }));
        window.scrollTo(0, window.innerWidth <= 900 ? $('main').offsetTop : 0); hd.focus({ preventScroll: true });
      })
      .catch(function (e) {
        console.error(e);
        busy = false; go.disabled = false; $('prev').disabled = false; go.textContent = t('send');
        var k = e && e.code === 'upload_missing' ? 'upload' : e && e.code;
        alertMsg(t('e_' + k) || t('e_server'));
      });
  }

  /* ---------- start ---------- */
  function getJSON(u) { return fetch(u + '?v=' + Date.now(), { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); }); }
  function load() {
    if (preview) try {
      var p = JSON.parse(localStorage.getItem('latro_preview') || 'null');
      if (p && p.content.careers) return Promise.resolve(p.content.careers);
    } catch (e) {}
    return getJSON('content.json').catch(function () { return {}; }).then(function (c) { return c.careers || getJSON('careers-default.json'); });
  }
  load().then(function (c) { C = c; draw(); }).catch(function (e) {
    console.error(e); $('form').hidden = true; $('state').hidden = false; $('state').textContent = t('e_load');
  });
})();
