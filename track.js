(function () {
  'use strict';
  var T = {
    ar: {
      other: 'English', back: 'رجوع للموقع', title: 'حالة طلبك', hi: 'أهلاً ', intro: 'هنا تقدر تتابع طلبك في أي وقت من نفس اللينك.',
      steps: ['تم الاستلام', 'تحت المراجعة', 'المقابلة', 'النتيجة'], ref: 'رقم الطلب', job: 'الوظيفة', sent: 'تاريخ التقديم', refresh: 'تحديث الحالة', loading: 'جاري تحميل حالة طلبك',
      s: {
        new: ['تم استلام طلبك', 'طلبك وصلنا وهنبدأ مراجعته قريب.'],
        review: ['طلبك تحت المراجعة', 'بنراجع بياناتك وشغلك دلوقتي. لو مناسب هنكلمك على الواتساب.'],
        interview: ['عندك مقابلة معانا', 'لو الميعاد مش مناسب، رد على رسالتنا على الواتساب ونحدد ميعاد تاني.'],
        wait: ['اخترناك للمقابلة', 'هنبعتلك الميعاد والمكان على الواتساب، وهيظهروا هنا كمان.'],
        accepted: ['مبروك، اتقبلت', 'هنتواصل معاك على الواتساب بالخطوات الجاية.'],
        rejected: ['شكراً لوقتك واهتمامك', 'مش هنكمل في الطلب ده المرة دي. تقدر تقدّم تاني لما تلاقي وظيفة مناسبة ليك.']
      },
      day: 'اليوم', time: 'الساعة', address: 'العنوان', person: 'المقابلة مع', map: 'افتح اللوكيشن', am: 'صباحاً', noon: 'ظهراً', pm: 'مساءً',
      none: ['مش لاقيين الطلب ده', 'اتأكد إنك فتحت اللينك كامل من رسالة الواتساب.'], err: ['مقدرناش نحمّل حالة طلبك', 'اتأكد من النت ودوس تحديث.']
    },
    en: {
      other: 'العربية', back: 'Back to the website', title: 'Your application', hi: 'Hello ', intro: 'Follow your application here any time, using the same link.',
      steps: ['Received', 'Under review', 'Interview', 'Result'], ref: 'Application number', job: 'Job', sent: 'Applied on', refresh: 'Refresh status', loading: 'Loading your application',
      s: {
        new: ['We received your application', 'We will start reviewing it soon.'],
        review: ['Your application is under review', 'We are going through your details and your work. If it is a match, we will message you on WhatsApp.'],
        interview: ['You have an interview with us', 'If the time does not suit you, reply to our WhatsApp message and we will set another one.'],
        wait: ['You are selected for an interview', 'We will send the time and place on WhatsApp, and they will show here too.'],
        accepted: ['Congratulations, you are accepted', 'We will message you on WhatsApp with the next steps.'],
        rejected: ['Thank you for your time and interest', 'We will not move forward with this application. You are welcome to apply again when a suitable job opens.']
      },
      day: 'Day', time: 'Time', address: 'Address', person: 'Interview with', map: 'Open the location', am: 'AM', noon: 'PM', pm: 'PM',
      none: ['We could not find this application', 'Make sure you opened the full link from the WhatsApp message.'], err: ['We could not load your application', 'Check your connection and refresh.']
    }
  };
  var STEP = { new: 0, review: 1, interview: 2, accepted: 3, rejected: 3 };
  var $ = function (id) { return document.getElementById(id); };
  var lang = 'ar', data = null, mode = 'loading';

  function el(tag, a, kids) {
    var e = document.createElement(tag);
    Object.keys(a || {}).forEach(function (k) { k === 'text' ? e.textContent = a[k] : e.setAttribute(k, a[k]); });
    (kids || []).forEach(function (c) { if (c) e.appendChild(c); });
    return e;
  }
  function day(d, week) { // d: YYYY-MM-DD or a full date
    var p = /^\d{4}-\d{2}-\d{2}$/.test(d) ? d.split('-').map(Number) : null, o = { day: 'numeric', month: 'long', year: 'numeric' };
    if (week) o.weekday = 'long';
    return (p ? new Date(p[0], p[1] - 1, p[2]) : new Date(d)).toLocaleDateString(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', o);
  }
  function clock(t) {
    var p = t.split(':').map(Number), L = T[lang];
    return (p[0] % 12 || 12) + ':' + ('0' + p[1]).slice(-2) + ' ' + (p[0] < 12 ? L.am : p[0] < 16 ? L.noon : L.pm);
  }
  function rows(list) {
    return el('dl', { class: 'facts' }, list.filter(function (r) { return r[1]; }).map(function (r) {
      return el('div', {}, [el('dt', { text: r[0] }), el('dd', {}, [el('bdi', { text: r[1] })])]);
    }));
  }
  function draw() {
    var L = T[lang], s = $('state');
    document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.title = L.title + ' | LATRO';
    $('lang').textContent = L.other; $('lang').lang = lang === 'ar' ? 'en' : 'ar'; $('back').textContent = L.back;
    $('title').textContent = data ? L.hi + data.name : L.title; $('intro').textContent = L.intro;
    s.innerHTML = ''; $('steps').innerHTML = ''; $('steps').hidden = !data;
    var again = el('button', { type: 'button', class: 'btn ghost', text: L.refresh }); again.addEventListener('click', load);
    if (mode === 'loading') return s.appendChild(el('p', { text: L.loading }));
    if (!data) {
      s.appendChild(el('h2', { text: L[mode][0] })); s.appendChild(el('p', { text: L[mode][1] }));
      if (mode === 'err') s.appendChild(again);
      return;
    }
    var now = STEP[data.status] || 0, v = data.status === 'interview' && data.interview;
    L.steps.forEach(function (t, i) {
      var li = el('li', { class: i < now ? 'done' : i === now ? 'now' : '', text: t });
      if (i === now) li.setAttribute('aria-current', 'step');
      $('steps').appendChild(li);
    });
    var txt = L.s[data.status === 'interview' && !v ? 'wait' : data.status] || L.s.new;
    s.appendChild(el('h2', { text: txt[0] })); s.appendChild(el('p', { text: txt[1] }));
    if (v) {
      s.appendChild(el('div', { class: 'invite' }, [
        rows([[L.day, day(v.date, true)], [L.time, clock(v.time)], [L.address, v.address], [L.person, v.person]]),
        /^https?:\/\//i.test(v.link || '') ? el('a', { class: 'btn', href: v.link, target: '_blank', rel: 'noopener noreferrer', text: L.map }) : null
      ]));
    }
    s.appendChild(rows([[L.ref, data.ref], [L.job, data.job], [L.sent, day(data.created_at)]]));
    s.appendChild(again);
  }
  function load() {
    mode = 'loading'; data = null; draw();
    fetch('api/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: location.hash.slice(1) }) })
      .then(function (r) {
        if (r.status === 404) { mode = 'none'; return null; }
        if (!r.ok) throw new Error(r.status);
        mode = 'ok'; return r.json();
      }).then(function (d) { data = d; draw(); }).catch(function (e) { console.error(e); mode = 'err'; data = null; draw(); });
  }
  $('lang').addEventListener('click', function () { lang = lang === 'ar' ? 'en' : 'ar'; draw(); });
  window.addEventListener('hashchange', load);
  load();
})();
