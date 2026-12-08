/* Contact forms: send each message to the company inbox (see the services list below). */
var SIZE_BY_TOPIC = {
  'Vinyl flooring':   { label: 'Square feet needed (optional)', unit: 'sq ft', hint: 'Adding your square footage helps us give you a more accurate estimate.' },
  'Laminate flooring':{ label: 'Square feet needed (optional)', unit: 'sq ft', hint: 'Adding your square footage helps us give you a more accurate estimate.' },
  'Wall panels':      { label: 'Wall area in square feet (optional)', unit: 'sq ft', hint: 'Measure the wall height times width. The more exact, the better the estimate.' },
  'Shower panels':    { label: 'Shower wall area in square feet (optional)', unit: 'sq ft', hint: 'Measure the height and width of each wall you want covered.' },
  'Countertops':      { label: 'Countertop area in square feet (optional)', unit: 'sq ft', hint: 'Length times depth of each counter, added together, is a good start.' },
  'Islands':          { label: 'Island size or area (optional)', unit: 'sq ft', hint: 'Tell us the size you have in mind, or measure the space where it will go.' },
  'Baseboards':       { label: 'Linear feet needed (optional)', unit: 'linear ft', hint: 'Add up the length of every wall that needs baseboard.' },
  'Cabinets':         { label: 'Room size or cabinet list (optional)', unit: '', hint: 'Tell us the room size or the cabinet codes you want priced.' },
  'Not sure yet':     { label: 'Room size in square feet (optional)', unit: 'sq ft', hint: 'A rough size helps us point you to the right product.' }
};

(function () {
  /* Messages go to royalbuildingoutlets@gmail.com.
     1st choice: Web3Forms (web3forms.com). The access key is meant to be public: it can only send to our inbox.
     Backup:     FormSubmit (formsubmit.co), in case Web3Forms is down.
     Last resort: an "Email us instead" button with the message already filled in. */
  var WEB3_KEY = 'c3dffa44-b467-4ff5-b531-8bfe03274b11';
  var SERVICES = [
    { url: 'https://api.web3forms.com/submit', body: function (d) { return Object.assign({ access_key: WEB3_KEY, subject: d.subject, from_name: 'Royal Building Outlets website' }, d.fields); } },
    { url: 'https://formsubmit.co/ajax/4742b4d9d8a957973925b75795bfdc4d', body: function (d) { return Object.assign({ _subject: d.subject, _template: 'table', _captcha: 'false' }, d.fields); } }
  ];
  var INBOX = 'royalbuildingoutlets@gmail.com', PHONE = '209-618-9999';

  function post(svc, d) {
    return fetch(svc.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(svc.body(d))
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (r.ok && String(j.success) === 'true') return true;
        throw new Error(j.message || ('HTTP ' + r.status));
      });
    });
  }
  function sendWithBackups(d) {
    var i = 0, reasons = [];
    function next() {
      if (i >= SERVICES.length) return Promise.reject(reasons);
      var svc = SERVICES[i++];
      return post(svc, d).catch(function (e) {
        reasons.push(svc.url.split('/')[2] + ': ' + (e && e.message || 'failed'));
        if (window.console) console.warn('Contact form: could not send through', svc.url, e);
        return next();
      });
    }
    return next();
  }

  document.querySelectorAll('form[data-contact]').forEach(function (form) {
    var status = form.querySelector('.form-status');
    var btn = form.querySelector('button[type="submit"]');
    var label = btn.textContent;

    function say(text, kind) { status.textContent = text; status.className = 'form-status ' + (kind || ''); }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (form.elements._honey && form.elements._honey.value) return;     // bots fill the hidden field
      // browsers accept "a@2" as an email; the mail services don't, so ask for a full address up front
      var em = form.elements.email;
      if (em && !em._hooked) { em._hooked = 1; em.addEventListener('input', function () { em.setCustomValidity(''); }); }
      if (em) em.setCustomValidity(em.value && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em.value.trim())
        ? 'Please enter a full email address, like name@example.com' : '');
      if (!form.checkValidity()) { form.reportValidity(); return; }

      var fields = {};
      new FormData(form).forEach(function (v, k) { if (k.charAt(0) !== '_' && String(v).trim()) fields[k] = String(v).trim(); });
      if (fields.size_needed) {                              // add the unit, so the email is not ambiguous
        var info = SIZE_BY_TOPIC[fields.interested_in];
        if (info && info.unit && /^[\d.,\s]+$/.test(fields.size_needed)) fields.size_needed += ' ' + info.unit;
      }
      // unique subject per lead so Gmail does not stack them in one conversation
      var subject = 'New message from the website: ' + (fields.name || 'Customer') + (fields.interested_in ? ' - ' + fields.interested_in : '');

      btn.disabled = true; btn.textContent = 'Sending…'; say('');
      sendWithBackups({ fields: fields, subject: subject })
        .then(function () {
          form.reset();
          if (form.elements.interested_in) form.elements.interested_in.dispatchEvent(new Event('change'));   // refresh the size label
          say('Thanks! Your message was sent. We’ll get back to you soon.', 'ok');
        })
        .catch(function (reasons) {
          // every service failed: offer an email with the message already written, plus the phone number
          var body = Object.keys(fields).map(function (k) { return k.replace(/_/g, ' ') + ': ' + fields[k]; }).join('\n');
          var href = 'mailto:' + INBOX + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
          status.className = 'form-status err';
          status.innerHTML = 'Sorry, our message service isn’t responding right now. ' +
            '<a class="btn solid txt form-mailto" href="' + href + '">Email us instead</a> ' +
            'or call <a href="tel:+12096189999">' + PHONE + '</a>.';
          var why = document.createElement('small'); why.className = 'form-why';
          why.textContent = 'Details: ' + [].concat(reasons).join(' · ').replace(/<[^>]*>/g, '').slice(0, 240);
          status.appendChild(document.createElement('br')); status.appendChild(why);
        })
        .then(function () { btn.disabled = false; btn.textContent = label; });
    });
  });
})();

/* Arriving from a "Get an estimate" button: preselect the product and start the message */
(function () {
  var q = new URLSearchParams(location.search), topic = q.get('topic'), item = q.get('item');
  var sel = document.getElementById('c-topic'), msg = document.getElementById('c-msg');
  if (!topic || !sel || !msg) return;
  Array.prototype.forEach.call(sel.options, function (o) { if (o.text === topic) sel.value = o.value; });
  if (!msg.value) msg.value = 'I’d like an estimate for ' + (item ? topic.toLowerCase() + ' ' + item : topic.toLowerCase()) + '.';
})();

/* Contact page: change the size field to match the chosen product */
(function () {
  var sel = document.getElementById('c-topic'), lab = document.getElementById('c-size-label'),
      hint = document.getElementById('c-size-hint'), inp = document.getElementById('c-size');
  if (!sel || !lab) return;
  function sync() {
    var info = SIZE_BY_TOPIC[sel.value] || SIZE_BY_TOPIC['Not sure yet'];
    lab.textContent = info.label; hint.textContent = info.hint;
  }
  sel.addEventListener('change', sync);
  sync();
  // arriving from a "Get an estimate" button: draw the eye to the size field
  if (new URLSearchParams(location.search).get('topic')) {
    inp.classList.add('nudge');
    inp.addEventListener('focus', function () { inp.classList.remove('nudge'); }, { once: true });
  }
})();
