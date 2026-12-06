/* ─────────────────────────────────────────────
   Macgram · набор в команду
   Логика анкет, валидация и отправка в Discord
   ───────────────────────────────────────────── */

(function () {
  'use strict';

  var CFG = window.ZAYAVKA_CONFIG || { webhooks: {} };
  var WEBHOOKS = CFG.webhooks || {};

  var ROLES = {
    developer: { label: 'Разработчик', key: 'developer' },
    support: { label: 'Поддержка', key: 'support' },
    flight: { label: 'Бета-тестер', key: 'flight' }
  };

  /* Стек: десятки языков, ищется по подстроке */
  var LANGUAGES = [
    'Python', 'JavaScript', 'TypeScript', 'Java', 'C', 'C++', 'C#', 'Go', 'Rust', 'Kotlin',
    'Swift', 'Objective-C', 'PHP', 'Ruby', 'Dart', 'Scala', 'Elixir', 'Erlang', 'Haskell', 'Clojure',
    'F#', 'OCaml', 'Lua', 'Perl', 'R', 'Julia', 'MATLAB', 'Fortran', 'COBOL', 'Pascal',
    'Delphi', 'Ada', 'Assembly x86', 'Assembly ARM', 'Zig', 'Nim', 'Crystal', 'V', 'D', 'Groovy',
    'Visual Basic .NET', 'Solidity', 'Vyper', 'Move', 'Cairo', 'SQL', 'PL/SQL', 'T-SQL', 'PL/pgSQL', 'GraphQL',
    'Bash', 'Zsh', 'PowerShell', 'Fish', 'Batch', 'AutoHotkey', 'AppleScript', 'VBScript', 'AutoIt', 'Makefile',
    'HTML', 'CSS', 'SCSS', 'Sass', 'Less', 'Markdown', 'LaTeX', 'XML', 'YAML', 'JSON',
    'GDScript', 'Unreal Blueprints', 'HLSL', 'GLSL', 'WGSL', 'CUDA', 'OpenCL', 'Verilog', 'VHDL', 'Arduino C++',
    '1С', 'ABAP', 'Apex', 'Smalltalk', 'Prolog', 'Forth', 'APL', 'BQN', 'Scratch', 'Processing',
    'Logo', 'Scheme', 'Racket', 'Lisp', 'Common Lisp', 'Emacs Lisp', 'Elm', 'PureScript', 'ReasonML', 'ReScript',
    'Idris', 'Agda', 'Lean', 'Coq', 'Tcl', 'Awk', 'Sed', 'Cobra', 'Haxe', 'CoffeeScript',
    'ActionScript', 'ColdFusion', 'Crystal', 'Eiffel', 'Fantom', 'Hack', 'Harbour', 'Io', 'J', 'K',
    'Mercury', 'Modula-2', 'Oberon', 'PL/I', 'Raku', 'Rexx', 'Simula', 'Snobol', 'SPARK', 'Standard ML',
    'Vala', 'Wolfram Language', 'XQuery', 'XSLT', 'Ballerina', 'Bosque', 'Carbon', 'Chapel', 'Clean', 'Curry',
    'Cyclone', 'Dafny', 'E', 'Factor', 'Futhark', 'Gleam', 'Hare', 'Jai', 'Koka', 'Lobster',
    'Mojo', 'Nushell', 'Odin', 'Pony', 'Q#', 'Red', 'Roc', 'SAS', 'Stata', 'Svelte',
    'Vue', 'Svelte JS', 'React', 'Next.js', 'Node.js', 'Django', 'Flask', 'FastAPI', 'Spring Boot', 'ASP.NET',
    'Laravel', 'Symfony', 'Rails', 'Phoenix', 'Electron', 'Flutter', 'React Native', 'Unity', 'Godot', 'Unreal Engine'
  ].filter(function (v, i, a) { return a.indexOf(v) === i; }).sort(function (a, b) {
    return a.localeCompare(b, 'ru');
  });

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  /* ───────── роутинг по hash ───────── */
  var views = $$('.view');

  function currentView() {
    var id = (location.hash || '#home').replace('#', '');
    return ROLES[id] ? id : 'home';
  }

  function render() {
    var id = currentView();
    views.forEach(function (v) { v.classList.toggle('is-active', v.dataset.view === id); });
    if (id !== 'home') {
      var active = $('#view-' + id);
      if (active && !active.dataset.ready) {
        active.dataset.ready = '1';
      }
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  window.addEventListener('hashchange', render);
  render();

  /* ───────── поиск по стеку ───────── */
  function initCombo(field) {
    var box = $('.combo-box', field);
    var input = $('.combo-input', field);
    var chipsEl = $('.combo-chips', field);
    var list = $('.combo-list', field);
    var selected = [];
    var cursor = -1;
    var visible = [];

    if (!box || !input || !chipsEl || !list) return;

    function open() {
      list.hidden = false;
      input.setAttribute('aria-expanded', 'true');
      draw();
    }

    function close() {
      list.hidden = true;
      input.setAttribute('aria-expanded', 'false');
      cursor = -1;
      input.setAttribute('aria-activedescendant', '');
    }

    function toggle(name) {
      var i = selected.indexOf(name);
      if (i === -1) selected.push(name);
      else selected.splice(i, 1);
      drawChips();
      draw();
      input.value = '';
    }

    function drawChips() {
      chipsEl.innerHTML = '';
      selected.forEach(function (name) {
        var chip = document.createElement('span');
        chip.className = 'chip';
        chip.dataset.value = name;
        chip.textContent = name;
        var x = document.createElement('button');
        x.type = 'button';
        x.setAttribute('aria-label', 'Убрать ' + name);
        x.textContent = '×';
        x.addEventListener('click', function () {
          toggle(name);
          input.focus();
        });
        chip.appendChild(x);
        chipsEl.appendChild(chip);
      });
    }

    function draw() {
      var q = input.value.trim().toLowerCase();
      visible = LANGUAGES.filter(function (name) {
        return name.toLowerCase().indexOf(q) !== -1;
      });
      list.innerHTML = '';

      if (!visible.length) {
        var empty = document.createElement('div');
        empty.className = 'combo-empty';
        empty.textContent = 'Ничего не нашлось. Попробуйте другое название.';
        list.appendChild(empty);
        return;
      }

      visible.slice(0, 80).forEach(function (name, i) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'combo-opt';
        b.id = 'opt-' + field.dataset.label.replace(/\s+/g, '') + '-' + i;
        b.dataset.value = name;
        b.setAttribute('role', 'option');
        b.setAttribute('aria-selected', selected.indexOf(name) !== -1 ? 'true' : 'false');
        b.textContent = name;
        if (i === cursor) b.classList.add('is-cursor');
        b.addEventListener('mousedown', function (e) { e.preventDefault(); });
        b.addEventListener('click', function () { toggle(name); input.focus(); });
        list.appendChild(b);
      });

      if (visible.length > 80) {
        var more = document.createElement('p');
        more.className = 'combo-empty';
        more.textContent = 'Показано 80 из ' + visible.length + '. Уточните запрос.';
        list.appendChild(more);
      }
    }

    input.addEventListener('focus', open);
    input.addEventListener('input', function () { cursor = -1; open(); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { close(); input.blur(); return; }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        if (list.hidden) open();
        e.preventDefault();
        cursor = e.key === 'ArrowDown'
          ? Math.min(cursor + 1, Math.min(visible.length, 80) - 1)
          : Math.max(cursor - 1, 0);
        draw();
        var cur = $('.combo-opt.is-cursor', list);
        if (cur) { cur.classList.add('is-cursor'); cur.scrollIntoView({ block: 'nearest' }); }
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        var pick = visible[cursor > -1 ? cursor : 0];
        if (pick) { toggle(pick); open(); }
      }
    });

    document.addEventListener('click', function (e) {
      if (!field.contains(e.target)) close();
    });

    field._read = function () {
      return selected.join(', ');
    };
    field._reset = function () {
      selected = [];
      input.value = '';
      chipsEl.innerHTML = '';
      close();
    };
  }

  /* ───────── остальные контролы ───────── */
  function initField(field) {
    var type = field.dataset.type;

    if (type === 'stack') {
      initCombo(field);
      return;
    }

    if (type === 'rating') {
      var rates = $$('.rate', field);
      rates.forEach(function (btn) {
        btn.addEventListener('click', function () {
          field.dataset.value = btn.dataset.value;
          rates.forEach(function (b) {
            b.setAttribute('aria-checked', b === btn ? 'true' : 'false');
          });
          clearError(field);
        });
      });
      field._read = function () { return field.dataset.value || ''; };
      field._reset = function () {
        delete field.dataset.value;
        rates.forEach(function (b) { b.setAttribute('aria-checked', 'false'); });
      };
      return;
    }

    if (type === 'checks') {
      var btns = $$('.chipbtn', field);
      btns.forEach(function (btn) {
        btn.addEventListener('click', function () {
          btn.setAttribute('aria-pressed', btn.getAttribute('aria-pressed') === 'true' ? 'false' : 'true');
          clearError(field);
        });
      });
      field._read = function () {
        return btns.filter(function (b) { return b.getAttribute('aria-pressed') === 'true'; })
          .map(function (b) { return b.dataset.value; }).join(', ');
      };
      field._reset = function () {
        btns.forEach(function (b) { b.setAttribute('aria-pressed', 'false'); });
      };
      return;
    }

    if (type === 'time') {
      var any = $('[data-anytime]', field);
      var boxes = $$('.time-box', field).map(function (b) { return $('input', b); });
      var boxEls = $$('.time-box', field);

      function sync() {
        var off = any.checked;
        boxes.forEach(function (inp, i) {
          inp.disabled = off;
          boxEls[i].classList.toggle('is-disabled', off);
          if (off) inp.value = '';
        });
        clearError(field);
      }
      any.addEventListener('change', sync);
      boxes.forEach(function (inp) { inp.addEventListener('input', function () { clearError(field); }); });
      field._read = function () {
        if (any.checked) return 'Любое свободное время (8:30–22:00)';
        if (!boxes[0].value || !boxes[1].value) return '';
        return 'с ' + boxes[0].value + ' до ' + boxes[1].value + ' (МСК)';
      };
      field._anytime = function () { return any.checked; };
      field._range = function () { return [boxes[0].value, boxes[1].value]; };
      field._reset = function () {
        any.checked = false;
        boxes.forEach(function (inp) { inp.value = ''; });
        sync();
      };
      return;
    }

    if (type === 'contact') {
      var prefixEl = $('[data-prefix-label]', field);
      var inputEl = $('.plate-input', field);
      var radios = $$('input[type=radio]', field);

      radios.forEach(function (r) {
        r.addEventListener('change', function () {
          prefixEl.textContent = r.dataset.prefix;
          prefixEl.classList.add('is-set');
          inputEl.disabled = false;
          inputEl.placeholder = r.dataset.ph;
          inputEl.value = '';
          field.dataset.channel = r.value;
          clearError(field);
          inputEl.focus();
        });
      });
      inputEl.addEventListener('input', function () { clearError(field); });
      field._read = function () {
        var ch = field.dataset.channel;
        if (!ch) return '';
        var label = ch === 'discord' ? 'Discord' : ch === 'telegram' ? 'Telegram' : 'Email';
        var v = inputEl.value.trim();
        return v ? label + ': ' + v : '';
      };
      field._channel = function () { return field.dataset.channel; };
      field._contact = function () { return inputEl.value.trim(); };
      field._reset = function () {
        radios.forEach(function (r) { r.checked = false; });
        delete field.dataset.channel;
        prefixEl.textContent = 'выберите способ';
        prefixEl.classList.remove('is-set');
        inputEl.value = '';
        inputEl.disabled = true;
        inputEl.placeholder = 'куда написать';
      };
      return;
    }

    if (type === 'select') {
      var sel = $('select', field);
      sel.addEventListener('change', function () { clearError(field); });
      field._read = function () {
        if (!sel.value) return '';
        return sel.options[sel.selectedIndex].text;
      };
      field._reset = function () { sel.selectedIndex = 0; };
      return;
    }

    /* text / textarea / radio */
    var control = $('input, textarea', field);
    if (control) control.addEventListener('input', function () { clearError(field); });
    if (type === 'radio') {
      $$('input[type=radio]', field).forEach(function (r) {
        r.addEventListener('change', function () { clearError(field); });
      });
    }
    field._read = function () {
      if (type === 'radio') {
        var c = field.querySelector('input[type=radio]:checked');
        return c ? (c.dataset.label || c.value) : '';
      }
      return control ? control.value.trim() : '';
    };
    field._reset = function () {
      if (type === 'radio') {
        $$('input[type=radio]', field).forEach(function (r) { r.checked = false; });
      } else if (control) {
        control.value = '';
      }
    };
  }

  /* ───────── ошибки ───────── */
  function clearError(field) {
    field.classList.remove('is-invalid');
    var msg = $('.field-error', field);
    if (msg) msg.remove();
    $$('[aria-invalid]', field).forEach(function (el) { el.removeAttribute('aria-invalid'); });
  }

  function setError(field, text) {
    clearError(field);
    field.classList.add('is-invalid');
    var p = document.createElement('p');
    p.className = 'field-error';
    p.textContent = text;
    field.appendChild(p);
    var el = $('.input, .combo-input, .plate-input, input[type=radio], button', field);
    if (el) el.setAttribute('aria-invalid', 'true');
  }

  var REQUIRED_MSG = {
    text: 'Заполните это поле.',
    textarea: 'Заполните это поле.',
    radio: 'Выберите вариант.',
    select: 'Выберите вариант из списка.',
    rating: 'Поставьте оценку от 1 до 10.',
    checks: 'Отметьте хотя бы один пункт.',
    stack: 'Выберите хотя бы один язык или технологию.',
    time: 'Укажите время или отметьте «Любое свободное время».',
    contact: 'Выберите способ связи и оставьте контакт.'
  };

  function fieldError(field) {
    var type = field.dataset.type;
    var required = field.hasAttribute('data-required');
    var value = field._read ? field._read() : '';

    if (!value) return required ? (REQUIRED_MSG[type] || 'Заполните это поле.') : '';

    if (field.dataset.number) {
      var n = Number(value.replace(',', '.'));
      var min = Number(field.dataset.min || 0);
      var max = Number(field.dataset.max || 120);
      if (!isFinite(n) || value.indexOf('.') !== -1 || value.indexOf(',') !== -1) return 'Введите целое число.';
      if (n < min) return 'Минимальный возраст — ' + min + '.';
      if (n > max) return 'Проверьте возраст: максимум ' + max + '.';
    }

    if (type === 'time' && !field._anytime()) {
      var r = field._range();
      if (r[0] < '08:30' || r[1] > '22:00') return 'Обзвон возможен только с 8:30 до 22:00.';
      if (r[0] >= r[1]) return 'Начало должно быть раньше окончания.';
    }

    if (type === 'contact') {
      var ch = field._channel();
      var c = field._contact();
      if (!ch) return REQUIRED_MSG.contact;
      if (!c) return REQUIRED_MSG.contact;
      if (ch === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(c)) return 'Похоже, в адресе ошибка. Пример: name@mail.ru';
      if (ch !== 'email' && c.replace(/^@/, '').length < 2) return 'Укажите ник или ссылку на профиль.';
    }

    return '';
  }

  /* ───────── Discord embed ───────── */
  function hslToHex(h, s, l) {
    s /= 100; l /= 100;
    var c = (1 - Math.abs(2 * l - 1)) * s;
    var x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    var m = l - c / 2;
    var rgb = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x]
      : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
    var to = function (v) {
      var n = Math.round((v + m) * 255);
      return ('0' + n.toString(16)).slice(-2);
    };
    return parseInt(to(rgb[0]) + to(rgb[1]) + to(rgb[2]), 16);
  }

  function randomColor() {
    var h = Math.floor(Math.random() * 360);
    var s = 52 + Math.floor(Math.random() * 22);
    var l = 50 + Math.floor(Math.random() * 10);
    return hslToHex(h, s, l);
  }

  function pad(n) { return ('0' + n).slice(-2); }

  function stamp(date) {
    return pad(date.getDate()) + '.' + pad(date.getMonth() + 1) + '.' + date.getFullYear() +
      ' · ' + pad(date.getHours()) + ':' + pad(date.getMinutes()) + ':' + pad(date.getSeconds());
  }

  function tzName() {
    try {
      var tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
      return tz ? tz.replace('_', ' ') : 'локальное время';
    } catch (e) { return 'локальное время'; }
  }

  function cut(text, limit) {
    return text.length > limit ? text.slice(0, limit - 1) + '…' : text;
  }

  function buildPayload(form, role) {
    var now = new Date();
    var fields = $$('.field', form).map(function (field) {
      var value = field._read ? field._read() : '';
      return {
        name: cut(field.dataset.label || 'Вопрос', 250),
        value: cut(value || '—', 1020),
        inline: false
      };
    });

    fields.push({
      name: 'Дата и время отправки',
      value: stamp(now) + ' · ' + tzName(),
      inline: false
    });

    return {
      username: 'Заявки · Macgram',
      allowed_mentions: { parse: [] },
      embeds: [{
        title: cut('Новая заявка · ' + role.label, 250),
        color: randomColor(),
        fields: fields,
        timestamp: now.toISOString(),
        footer: { text: 'macgram · набор в команду' }
      }]
    };
  }

  /* ───────── отправка ───────── */
  function send(url, payload) {
    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, 15000);
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: ctrl.signal
    }).then(function (res) {
      clearTimeout(timer);
      if (res.ok) return res;
      return res.text().then(function (t) {
        var err = new Error('HTTP ' + res.status);
        err.status = res.status;
        err.detail = t;
        throw err;
      });
    }).catch(function (err) {
      clearTimeout(timer);
      throw err;
    });
  }

  function explain(err) {
    if (err && err.name === 'AbortError') return 'Discord не ответил за 15 секунд. Попробуйте отправить ещё раз.';
    if (err && err.status === 404) return 'Вебхук не найден или удалён. Проверьте секрет этой роли в GitHub.';
    if (err && err.status === 401) return 'Вебхук отклонил запрос. Скорее всего, ссылка скопирована не полностью.';
    if (err && err.status === 429) return 'Слишком много отправок подряд. Подождите минуту и повторите.';
    if (err && err.status) return 'Discord ответил ошибкой ' + err.status + '. Попробуйте позже.';
    return 'Не удалось связаться с Discord. Проверьте интернет и адрес вебхука.';
  }

  function initForm(form) {
    var role = ROLES[form.dataset.role];
    var fields = $$('.field', form);
    var status = $('.status', form);
    var btn = $('.btn', form);
    var success = form.parentElement.querySelector('.success');

    fields.forEach(initField);

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (btn.disabled) return;

      $$('.combo-list', form).forEach(function (list) { list.hidden = true; });

      var firstInvalid = null;
      fields.forEach(function (field) {
        var msg = fieldError(field);
        if (msg) {
          setError(field, msg);
          if (!firstInvalid) firstInvalid = field;
        } else {
          clearError(field);
        }
      });

      if (firstInvalid) {
        status.textContent = 'Проверьте выделенные поля — без них заявку не принять.';
        status.className = 'status is-error';
        firstInvalid.scrollIntoView({ block: 'center', behavior: 'smooth' });
        var el = $('.input, .combo-input, .plate-input', firstInvalid) ||
          $('input[type=radio]', firstInvalid) || $('button', firstInvalid);
        if (el && el.focus) el.focus({ preventScroll: true });
        return;
      }

      var trap = $('.trap input', form);
      if (trap && trap.value) {
        showSuccess();
        return;
      }

      var url = WEBHOOKS[role.key];
      if (!url) {
        status.textContent = 'Приём заявок не настроен: для этой роли не задан вебхук. Владельцу сайта — см. DEPLOY.md, раздел про секреты.';
        status.className = 'status is-error';
        return;
      }

      btn.disabled = true;
      status.textContent = 'Отправляем заявку…';
      status.className = 'status';

      var payload = buildPayload(form, role);

      send(url, payload).then(function () {
        showSuccess(payload.embeds[0].timestamp);
      }).catch(function (err) {
        btn.disabled = false;
        status.textContent = explain(err);
        status.className = 'status is-error';
        console.error('Заявка не отправлена:', err);
      });
    });

    function showSuccess(iso) {
      var when = iso ? new Date(iso) : new Date();
      var whenEl = success ? $('[data-success-when]', success) : null;
      if (whenEl) whenEl.textContent = stamp(when);
      form.hidden = true;
      if (success) {
        success.hidden = false;
        success.scrollIntoView({ block: 'start', behavior: 'smooth' });
      }
      btn.disabled = false;
      status.textContent = '';
      status.className = 'status';
    }

    if (success) {
      var reset = $('[data-reset]', success);
      if (reset) {
        reset.addEventListener('click', function () {
          fields.forEach(function (f) { if (f._reset) f._reset(); });
          form.reset();
          fields.forEach(clearError);
          success.hidden = true;
          form.hidden = false;
          btn.disabled = false;
          status.textContent = '';
          status.className = 'status';
          form.scrollIntoView({ block: 'start', behavior: 'smooth' });
          var first = $('.input, .combo-input', form);
          if (first) first.focus({ preventScroll: true });
        });
      }
    }
  }

  $$('.form').forEach(initForm);

  /* ───────── предупреждение, если вебхуков нет ───────── */
  var notice = $('#config-notice');
  if (notice) {
    var hasAny = ['developer', 'support', 'flight'].some(function (k) {
      return typeof WEBHOOKS[k] === 'string' && WEBHOOKS[k].indexOf('https://') === 0;
    });
    notice.hidden = hasAny;
  }
})();
