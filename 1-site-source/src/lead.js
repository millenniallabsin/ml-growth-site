/* Millennial Labs quote form: validation, currency-aware budget bands, problem pre-fill, submit, fallback.
 * The same rules run on phones and desktops (one form, one set of required fields). */
(function () {
  var form = document.getElementById('lead-form');
  if (!form) return;
  var S = window.YIELD_SCHEMA, CFG = window.YIELD_CONFIG || {}, CONTACT = CFG.contact || {};
  var PREVIEW = !!CFG.preview;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var track = function (e, p) { if (window.yieldTrack) window.yieldTrack(e, p); };

  var started = $('input[name="started_at"]', form);
  var startedAt = Date.now(); if (started) started.value = String(startedAt);

  /* ---------- currency: bands follow the visitor, with a manual switch ---------- */
  var cur = 'INR';
  try { var tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; cur = /Kolkata|Calcutta/.test(tz) ? 'INR' : /Dubai|Muscat|Qatar|Riyadh|Bahrain|Kuwait/.test(tz) ? 'AED' : 'USD'; } catch (e) {}
  var bandInputs = $$('input[data-band]', form);
  function setCur(c) {
    cur = c;
    bandInputs.forEach(function (inp) {
      var b = S.budgetBands.filter(function (x) { return x.id === inp.dataset.band; })[0];
      inp.value = b[c]; inp.nextElementSibling.textContent = b[c];
    });
    $$('[data-cur]', form).forEach(function (btn) { btn.setAttribute('aria-pressed', btn.dataset.cur === c ? 'true' : 'false'); });
    var ph = $('input[name="Phone / WhatsApp"]', form);
    if (ph) ph.placeholder = c === 'INR' ? '+91 98765 43210' : c === 'AED' ? '+971 50 123 4567' : '+1 415 555 0134';
  }
  $$('[data-cur]', form).forEach(function (btn) { btn.addEventListener('click', function () { setCur(btn.dataset.cur); }); });
  setCur(cur);

  /* ---------- starting point, carried over from the problem wall ---------- */
  var probBox = $('.lf__problem', form), probText = $('[data-problem-text]', form), probInput = $('input[name="Problem picked on the site"]', form);
  var helpTouched = false;
  $$('input[name="What do you need help with?"]', form).forEach(function (c) { c.addEventListener('change', function () { helpTouched = true; }); });
  var LEVER_TO_HELP = { 'Paid ads': 'Paid ads', 'SEO': 'SEO', 'AEO + GEO': 'AEO + GEO', 'Website': 'Website', 'Measurement': 'Tracking' };
  function setProblem(text, levers) {
    probInput.value = text || ''; probText.textContent = text ? '“' + text + '”' : ''; probBox.hidden = !text;
    if (text && levers && !helpTouched) {
      $$('input[name="What do you need help with?"]', form).forEach(function (c) { c.checked = levers.indexOf(c.value) !== -1; });
    }
  }
  $('[data-problem-clear]', form).addEventListener('click', function () { setProblem(''); });
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-to-form]'); if (!t) return;
    var chip = $('.pchip[aria-pressed="true"]');
    var text = t.getAttribute('data-problem') || (t.hasAttribute('data-from-wall') && chip ? chip.textContent.trim().replace(/\.$/, '') : '');
    var panel = chip ? document.getElementById(chip.getAttribute('aria-controls')) : null;
    var levers = panel ? $$('.ppanel__levers li', panel).map(function (li) { return LEVER_TO_HELP[li.textContent.trim()]; }).filter(Boolean) : [];
    if (text) setProblem(text, levers);
    if (matchMedia('(pointer:fine)').matches) setTimeout(function () { var f = firstEmpty(); if (f) f.focus({ preventScroll: true }); }, 1700);
  });

  /* ---------- validation (mirrors api/lead.js) ---------- */
  var EMAIL_RE = /^[^\s@<>()[\],;:"]+@[^\s@<>()[\],;:"]+\.[a-z]{2,}$/i;
  var DIAL = { INR: '91', AED: '971', USD: '1' };
  function phoneE164(raw) {
    var s = String(raw || '').trim(); if (s.indexOf('00') === 0) s = '+' + s.slice(2);
    var d = s.replace(/\D/g, ''); if (d.length < 8 || d.length > 15) return null;
    if (s.charAt(0) === '+') return '+' + d;
    var cc = DIAL[cur] || '91';
    if (cc === '91' && d.length === 12 && d.indexOf('91') === 0) return '+' + d;
    if (cc === '91' && d.length === 11 && d.charAt(0) === '0') return '+91' + d.slice(1);
    if (cc === '971' && d.charAt(0) === '0') return '+971' + d.slice(1);
    if (cc === '1' && d.length === 11 && d.charAt(0) === '1') return '+' + d;
    return '+' + cc + d;
  }
  function fieldBox(name) { var el = form.elements[name]; el = el && el.length && !el.tagName ? el[0] : el; return el ? el.closest('.lf__field') : null; }
  function setErr(name, msg) {
    var box = fieldBox(name); if (!box) return;
    var p = $('.lf__err', box); box.classList.toggle('is-bad', !!msg);
    if (p) { p.textContent = msg || ''; p.hidden = !msg; }
    $$('input,textarea', box).forEach(function (i) { if (msg) i.setAttribute('aria-invalid', 'true'); else i.removeAttribute('aria-invalid'); });
  }
  function checkOne(f) {
    var v;
    if (f.type === 'band') { v = $('input[name="Monthly ad budget"]:checked', form); return v ? '' : f.error; }
    if (f.type === 'multi') return '';
    v = (form.elements[f.name].value || '').trim();
    if (!v) return f.required ? f.error : '';
    if (f.min && v.length < f.min) return f.error;
    if (f.type === 'email' && !EMAIL_RE.test(v)) return f.error;
    if (f.type === 'tel' && !phoneE164(v)) return f.error;
    return '';
  }
  function firstEmpty() {
    for (var i = 0; i < S.fields.length; i++) { var f = S.fields[i]; if (f.type === 'band' || f.type === 'multi' || f.type === 'textarea' || f.required === false) continue;
      var el = form.elements[f.name]; if (el && !el.value.trim()) return el; }
    return null;
  }
  S.fields.forEach(function (f) {
    if (f.type === 'band') { bandInputs.forEach(function (i) { i.addEventListener('change', function () { setErr(f.name, ''); }); }); return; }
    var el = form.elements[f.name]; if (!el || !el.addEventListener) return;
    el.addEventListener('blur', function () { if (el.value.trim()) setErr(f.name, checkOne(f)); });
    el.addEventListener('input', function () { if (fieldBox(f.name).classList.contains('is-bad')) setErr(f.name, checkOne(f)); });
  });

  var begun = false;
  form.addEventListener('focusin', function () {
    if (window.YS) window.YS.formFocus = 1;
    if (!begun) { begun = true; track('form_start', { form: 'growth_audit' }); }
  });

  /* ---------- submit ---------- */
  var btn = $('button[type="submit"]', form), status = $('.lf__status', form), busy = false;
  var leadId = 'ml_' + (Date.now().toString(36) + Math.random().toString(36).slice(2, 8)).slice(0, 16);
  function collect() {
    var fields = {};
    S.fields.forEach(function (f) {
      if (f.type === 'multi') { fields[f.name] = $$('input[name="' + f.name + '"]:checked', form).map(function (c) { return c.value; }); return; }
      if (f.type === 'band') { var b = $('input[name="Monthly ad budget"]:checked', form); fields[f.name] = b ? b.value : ''; return; }
      fields[f.name] = (form.elements[f.name].value || '').trim();
    });
    fields['Problem picked on the site'] = probInput.value;
    return fields;
  }
  function fallbackText(f) {
    return ['Quote request', '', 'Name: ' + f['Name'], 'Brand: ' + f['Brand name'], 'Website: ' + f['Website or Instagram'],
      'Email: ' + f['Work email'], 'Phone: ' + f['Phone / WhatsApp'], 'Monthly ad budget: ' + f['Monthly ad budget'],
      'Help with: ' + (f['What do you need help with?'] || []).join(', '), f['Problem picked on the site'] ? 'Starting point: ' + f['Problem picked on the site'] : '',
      f['Anything else we should know?'] ? '\n' + f['Anything else we should know?'] : ''].filter(function (x) { return x !== ''; }).join('\n');
  }
  function showStatus(kind, html) { status.className = 'lf__status is-' + kind; status.innerHTML = html; status.hidden = false; }
  function showFallback(f, why) {
    var body = fallbackText(f);
    var mail = 'mailto:' + CONTACT.email + '?subject=' + encodeURIComponent('Quote request: ' + f['Brand name']) + '&body=' + encodeURIComponent(body);
    var wa = 'https://wa.me/' + CONTACT.whatsapp + '?text=' + encodeURIComponent(body);
    showStatus('warn', '<b>' + why + '</b> Your answers are still here. Send them in one tap instead:' +
      '<span class="lf__alt"><a class="btn btn--ghost" data-where="form-fallback" href="' + mail + '">Email them to us</a>' +
      '<a class="btn btn--ghost" data-where="form-fallback" href="' + wa + '" target="_blank" rel="noopener">Send on WhatsApp</a></span>');
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (busy) return;
    status.hidden = true;
    var bad = null;
    S.fields.forEach(function (f) { var m = checkOne(f); setErr(f.name, m); if (m && !bad) bad = f; });
    if (bad) {
      track('form_error', { form: 'growth_audit', field: bad.name });
      var t = bad.type === 'band' ? bandInputs[0] : form.elements[bad.name];
      if (t) { t.focus({ preventScroll: true }); var box = fieldBox(bad.name); if (box) { if (window.__lenis && matchMedia('(pointer:fine)').matches) window.__lenis.scrollTo(box, { offset: -120, duration: .8 }); else box.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }
      return;
    }
    var f = collect();
    var bandEl = $('input[name="Monthly ad budget"]:checked', form), bandId = bandEl ? bandEl.dataset.band : '';
    var lv = (CFG.tracking && CFG.tracking.leadValue) || {};
    var saved = { id: leadId, first: f['Name'].split(/\s+/)[0], brand: f['Brand name'], band: f['Monthly ad budget'], bandId: bandId,
      value: lv[bandId] == null ? null : lv[bandId], currency: lv.currency || 'INR', help: (f['What do you need help with?'] || []).join(', '),
      email: f['Work email'].toLowerCase(), phone: phoneE164(f['Phone / WhatsApp']) || '', counted: false, ts: Date.now() };

    if (PREVIEW) {
      showStatus('ok', '<b>This is a preview.</b> On the live site this lead goes to the lead sheet, the team gets an email, and the thank-you page opens.');
      return;
    }
    busy = true; btn.disabled = true; btn.classList.add('is-busy'); btn.querySelector('.lf__btxt').textContent = 'Sending…';
    var payload = JSON.stringify({ fields: f, company_fax: ($('input[name="company_fax"]', form) || {}).value || '',
      meta: { started_at: startedAt, lead_id: leadId, currency: cur, page: location.href.slice(0, 400) },
      attribution: window.yieldAttribution ? window.yieldAttribution() : {} });

    function done() { busy = false; btn.disabled = false; btn.classList.remove('is-busy'); btn.querySelector('.lf__btxt').textContent = btn.dataset.label; }
    function send(attempt) {
      var ctl = window.AbortController ? new AbortController() : null, timer = setTimeout(function () { if (ctl) ctl.abort(); }, 15000);
      return fetch('/api/lead', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' }, body: payload, signal: ctl ? ctl.signal : undefined })
        .then(function (r) { clearTimeout(timer); return r.json().catch(function () { return { ok: false, error: 'bad_response' }; }).then(function (d) { d.status = r.status; return d; }); })
        .catch(function (err) { clearTimeout(timer); if (attempt < 1) return new Promise(function (res) { setTimeout(res, 1200); }).then(function () { return send(attempt + 1); }); return { ok: false, error: 'network' }; });
    }
    send(0).then(function (d) {
      if (d.ok) {
        try { sessionStorage.setItem('yield_lead', JSON.stringify(saved)); } catch (err) {}
        location.assign('/thank-you');
        return;
      }
      done();
      if (d.status === 422 && d.errors) {
        var firstBad = null;
        Object.keys(d.errors).forEach(function (k) { setErr(k, d.errors[k]); if (!firstBad) firstBad = k; });
        track('form_error', { form: 'growth_audit', field: firstBad, source: 'server' });
        return;
      }
      if (d.status === 429) { showStatus('warn', '<b>That was quick.</b> Give it a minute and try again, or use email below.'); return; }
      track('form_error', { form: 'growth_audit', field: 'submit', source: d.error || 'unknown' });
      showFallback(f, d.error === 'network' ? 'The connection dropped.' : 'Our form could not save that just now.');
    });
  });
  btn.dataset.label = btn.querySelector('.lf__btxt').textContent;
})();
