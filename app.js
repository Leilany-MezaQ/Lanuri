(() => {
  'use strict';

  const PLAYERS = ['Lanita', 'Urielito'];
  const LEN = 4;
  const KEY = { me: 'lanuri.me', game: 'lanuri.game', used: 'lanuri.used', wins: 'lanuri.wins', hide: 'lanuri.hide' };
  const HINT_TEXT = { fija: 'en su lugar', pica: 'fuera de lugar', nada: 'no hay' };

  // ---------- Utilidades ----------
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sin almacenamiento */ } },
    del(k) { try { localStorage.removeItem(k); } catch { /* nada */ } }
  };
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => document.querySelectorAll(s);
  const icon = (id) => `<svg class="i" aria-hidden="true"><use href="#i-${id}"/></svg>`;
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const randInt = (n) => {
    if (window.crypto?.getRandomValues) { const b = new Uint32Array(1); crypto.getRandomValues(b); return b[0] % n; }
    return Math.floor(Math.random() * n);
  };
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = randInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const isMobile = () => window.matchMedia('(max-width: 899px)').matches;

  // ---------- Estado ----------
  let me = store.get(KEY.me, null);   // 0 = Lanita, 1 = Urielito
  let game = null;                    // { mine, guesses:[{guess, marks[]}], answers:[{guess,res[]}], won }
  let input = [];
  let animateRow = -1;
  let hidden = store.get(KEY.hide, false);
  const other = () => PLAYERS[1 - me];

  // Tu número: 4 dígitos distintos; no repite uno que ya te tocó en este celular.
  function newNumber() {
    const used = store.get(KEY.used, []);
    const seen = new Set(used);
    let code;
    for (let t = 0; t < 200; t++) {
      code = shuffle([...'0123456789']).slice(0, LEN).join('');
      if (!seen.has(code)) break;
    }
    used.push(code);
    store.set(KEY.used, used.slice(-2000));
    return code;
  }

  const save = () => store.set(KEY.game, game);
  const defaultMsg = () => `Escribe 4 dígitos distintos.`;

  function newGame() {
    game = { mine: newNumber(), guesses: [], answers: [], won: false };
    input = [];
    animateRow = -1;
    save();
    renderAll(true);
    setView('adivinar');
    say(defaultMsg());
  }

  function start() {
    if (me !== 0 && me !== 1) { showWelcome(); return; }
    $('#welcome').hidden = true;
    $('#app').hidden = false;

    $('#me-chip').innerHTML = `<span class="av p${me}">${PLAYERS[me][0]}</span>${PLAYERS[me]}`;
    $('#guess-label').textContent = `Adivina el número de ${other()}`;
    $('#mine-sub').textContent = `${other()} tiene que adivinar este número.`;
    $('#rows-hint').textContent = `Toca un dígito para marcar la pista que te dio ${other()}.`;
    $('#answer-title').textContent = `Responderle a ${other()}`;
    $('#answer-hint').textContent = `Escribe el número que te dijo y aquí ves qué pistas darle. Todos se quedan guardados.`;

    const g = store.get(KEY.game, null);
    if (!g || !/^\d{4}$/.test(g.mine) || !Array.isArray(g.guesses)) return newGame();
    game = g;
    game.answers = game.answers || [];
    renderAll(true);
    say(game.won ? 'Ya adivinaste. Empieza otra partida desde el menú.' : defaultMsg());
  }

  function showWelcome() {
    $('#app').hidden = true;
    $('#welcome').hidden = false;
  }

  function chooseMe(p) {
    me = p;
    store.set(KEY.me, p);
    store.del(KEY.game);
    start();
  }

  function setView(v) {
    document.body.dataset.view = v;
    $$('.tabs button').forEach((b) => {
      if (b.dataset.tab === v) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    if (isMobile()) window.scrollTo({ top: 0 });
  }

  // ---------- Lo que sabes del número del otro (según tus marcas) ----------
  function knowledge() {
    const found = new Map(); // dígito -> { s:'fija'|'pica', pos, notIn:Set }
    const disc = new Set();
    const tried = new Set();
    for (const g of game.guesses) {
      [...g.guess].forEach((d, i) => {
        tried.add(d);
        const m = g.marks[i];
        if (!m) return;
        if (m === 'nada') { disc.add(d); return; }
        const k = found.get(d) || { s: 'pica', pos: null, notIn: new Set() };
        if (m === 'fija') { k.s = 'fija'; k.pos = i; } else k.notIn.add(i);
        found.set(d, k);
      });
    }
    found.forEach((_, d) => disc.delete(d));
    return { found, disc, tried };
  }

  // ---------- Escribir intento ----------
  function pressDigit(d) {
    if (input.length >= LEN) return say('Ya tienes 4 dígitos. Toca la palomita para anotarlo.', true);
    if (input.includes(d)) { shake(); return say(`El ${d} ya está en tu número. No se repiten dígitos.`, true); }
    if (knowledge().disc.has(d)) { shake(); return say(`El ${d} está descartado. Si lo marcaste por error, cámbialo en tus intentos.`, true); }
    input.push(d);
    renderSlots(); renderKeypad();
    say(input.length === LEN ? 'Toca la palomita para anotarlo.' : defaultMsg());
  }

  function backspace() {
    if (!input.length) return;
    input.pop();
    renderSlots(); renderKeypad();
    say(defaultMsg());
  }

  function submit() {
    if (input.length < LEN) { shake(); return say(`Faltan ${plural(LEN - input.length, 'dígito', 'dígitos')}.`, true); }
    const guess = input.join('');
    if (game.guesses.some((g) => g.guess === guess)) { shake(); return say(`El ${guess} ya lo dijiste.`, true); }
    game.guesses.push({ guess, marks: ['', '', '', ''] });
    input = [];
    animateRow = game.guesses.length - 1;
    save();
    renderAll();
    say(`Dile el ${guess} a ${other()} y marca sus pistas en tus intentos.`);
    $('#rows').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  // ---------- Selector de pista ----------
  const picker = document.createElement('div');
  picker.className = 'picker';
  picker.hidden = true;
  picker.innerHTML = `
    <button data-m="fija"><i class="sq fija"></i>En su lugar</button>
    <button data-m="pica"><i class="sq pica"></i>Fuera de lugar</button>
    <button data-m="nada"><i class="sq nada"></i>No hay</button>
    <hr>
    <button data-m="" class="clear">${icon('x')}Quitar pista</button>`;
  document.body.appendChild(picker);
  let pickTarget = null;

  function openPicker(row, i, cell) {
    pickTarget = { row, i };
    $$('#rows .cell.picking').forEach((c) => c.classList.remove('picking'));
    cell.classList.add('picking');
    const cur = game.guesses[row].marks[i];
    picker.querySelectorAll('button').forEach((b) => b.classList.toggle('on', cur !== '' && b.dataset.m === cur));
    picker.querySelector('.clear').hidden = !cur;
    picker.hidden = false;
    const r = cell.getBoundingClientRect();
    const pw = picker.offsetWidth, ph = picker.offsetHeight;
    let left = r.left + r.width / 2 - pw / 2;
    left = Math.max(10, Math.min(left, window.innerWidth - pw - 10));
    let top = r.bottom + 8;
    if (top + ph > window.innerHeight - 70 && r.top - ph - 8 > 60) top = r.top - ph - 8;
    picker.style.left = `${left + window.scrollX}px`;
    picker.style.top = `${top + window.scrollY}px`;
    picker.classList.remove('show'); void picker.offsetWidth; picker.classList.add('show');
  }

  function closePicker() {
    picker.hidden = true;
    pickTarget = null;
    $$('#rows .cell.picking').forEach((c) => c.classList.remove('picking'));
  }

  picker.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || !pickTarget) return;
    const { row, i } = pickTarget;
    closePicker();
    setMark(row, i, b.dataset.m);
  });
  document.addEventListener('click', (e) => {
    if (!picker.hidden && !picker.contains(e.target) && !e.target.closest('#rows .cell.mark')) closePicker();
  });

  function setMark(row, i, m) {
    const g = game.guesses[row];
    g.marks[i] = m;
    const wasWon = game.won;
    game.won = game.guesses.some((x) => x.marks.every((v) => v === 'fija'));
    save();

    const el = $(`#rows .row[data-row="${row}"] .cell[data-i="${i}"]`);
    if (el) {
      el.className = `cell mark ${m || 'none'}`;
      el.setAttribute('aria-label', cellLabel(g.guess[i], m));
      void el.offsetWidth; el.classList.add('bounce');
    }
    const sum = $(`#rows .row[data-row="${row}"] .sum`);
    if (sum) sum.innerHTML = summaryHTML(g);
    renderBoard();
    renderKeypad();

    if (game.won && !wasWon) {
      store.set(KEY.wins, store.get(KEY.wins, 0) + 1);
      renderHistory();
      setTimeout(() => { celebrate(); showWin(); }, 250);
    } else if (!game.won && wasWon) {
      store.set(KEY.wins, Math.max(0, store.get(KEY.wins, 0) - 1));
      renderHistory();
    }
  }

  const cellLabel = (d, m) => `${d}: ${HINT_TEXT[m] || 'sin pista'}`;

  function deleteRow(row) {
    const g = game.guesses[row];
    openModal({
      iconId: 'trash',
      title: `¿Borrar el ${g.guess}?`,
      sub: 'Se quita de tus intentos y de la tabla.',
      actions: [{ label: 'Cancelar' }, {
        label: 'Borrar', primary: true, run: () => {
          game.guesses.splice(row, 1);
          game.won = game.guesses.some((x) => x.marks.every((m) => m === 'fija'));
          save(); renderAll();
        }
      }]
    });
  }

  // ---------- Responder (compara lo que te dicen contra TU número) ----------
  function answer(e) {
    e.preventDefault();
    const inp = $('#answer-input');
    const v = inp.value.replace(/\D/g, '');
    if (v.length !== LEN) {
      $('#answer-err').textContent = `Faltan dígitos: escribe los ${LEN} que te dijo ${other()}.`;
      return;
    }
    $('#answer-err').textContent = '';
    const res = [...v].map((d, i) => (game.mine[i] === d ? 'fija' : game.mine.includes(d) ? 'pica' : 'nada'));
    game.answers.push({ guess: v, res });
    save();
    inp.value = '';
    renderAnswers(true);
  }

  function renderAnswers(animateNew = false) {
    const list = game.answers || [];
    $('#answer-count').textContent = list.length ? plural(list.length, 'número', 'números') : '';
    const cls = { fija: 'f', pica: 'p', nada: '' };
    $('#answer-list').innerHTML = list.map((a, idx) => {
      const all = a.res.every((r) => r === 'fija');
      const phrase = [...a.guess].map((d, i) => `<span class="${cls[a.res[i]]}"><b>${d}</b> ${HINT_TEXT[a.res[i]]}</span>`).join(', ');
      return `<li class="ans${animateNew && idx === list.length - 1 ? ' new' : ''}">
        <div class="ans-head"><span class="n">${idx + 1}</span>
          <div class="cells">${[...a.guess].map((d, i) => `<span class="cell ${a.res[i]}" style="--d:${i}">${d}</span>`).join('')}</div>
        </div>
        <p class="say">${all ? `${other()} adivinó tu número.` : `Dile: ${phrase}.`}</p>
      </li>`;
    }).reverse().join('');
  }

  // ---------- Render ----------
  function renderAll(first = false) {
    renderSecret(first);
    renderSlots();
    renderKeypad();
    renderHistory();
    renderBoard();
    renderAnswers();
  }

  const tileHTML = (digit, open, d = 0, extra = '') => `
    <div class="tile${open ? ' open' : ''}" style="--d:${d}">
      <div class="in">
        <div class="face front"></div>
        <div class="face back ${extra}">${digit ?? ''}</div>
      </div>
    </div>`;

  const eyeLabel = () => (hidden ? `${icon('eye')}Mostrar` : `${icon('eye-off')}Ocultar`);

  function renderSecret(first) {
    $('#secret').innerHTML = [...game.mine].map((d, i) => tileHTML(d, false, i)).join('');
    $('#btn-eye').innerHTML = eyeLabel();
    if (hidden) return;
    $$('#secret .tile').forEach((c, i) => setTimeout(() => c.classList.add('open'), (first ? 300 : 40) + i * 110));
  }

  function toggleHide() {
    hidden = !hidden;
    store.set(KEY.hide, hidden);
    $('#btn-eye').innerHTML = eyeLabel();
    $$('#secret .tile').forEach((c, i) => setTimeout(() => c.classList.toggle('open', !hidden), i * 80));
  }

  function renderSlots() {
    $('#slots').innerHTML = [...Array(LEN)].map((_, i) => {
      const d = input[i];
      const cls = d != null ? 'filled' : (i === input.length ? 'active' : '');
      return `<div class="slot ${cls}">${d != null ? `<span>${d}</span>` : ''}</div>`;
    }).join('');
  }

  function renderKeypad() {
    const { found, disc } = knowledge();
    const order = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'go'];
    $('#keypad').innerHTML = order.map((k) => {
      if (k === 'del') return `<button class="key del" data-k="del" aria-label="Borrar dígito" ${!input.length ? 'disabled' : ''}>${icon('back')}</button>`;
      if (k === 'go') return `<button class="key go" data-k="go" aria-label="Anotar intento" ${input.length < LEN ? 'disabled' : ''}>${icon('send')}</button>`;
      const st = found.get(k)?.s || (disc.has(k) ? 'nada' : '');
      const dis = st === 'nada' || input.includes(k) || input.length >= LEN;
      const aria = st === 'nada' ? ` aria-label="${k}, descartado"` : '';
      return `<button class="key" data-k="${k}" ${st ? `data-state="${st}"` : ''}${aria} ${dis ? 'disabled' : ''}><span>${k}</span></button>`;
    }).join('');
  }

  function summaryHTML(g) {
    const f = g.marks.filter((m) => m === 'fija').length;
    const p = g.marks.filter((m) => m === 'pica').length;
    if (g.marks.every((m) => !m)) return 'Sin pistas';
    return `<span class="f"><b>${f}</b> en su lugar</span><br><span class="p"><b>${p}</b> fuera</span>`;
  }

  function renderHistory() {
    const gs = game.guesses;
    $('#count').textContent = gs.length ? plural(gs.length, 'intento', 'intentos') : '';
    $('#rows-empty').hidden = gs.length > 0;
    $('#rows-hint').hidden = gs.length === 0;
    $('#rows').innerHTML = gs.map((g, idx) => {
      const won = g.marks.every((m) => m === 'fija');
      return `
        <li class="row${idx === animateRow ? ' new' : ''}${won ? ' won' : ''}" data-row="${idx}">
          <span class="n">${idx + 1}</span>
          <div class="cells">${[...g.guess].map((d, i) =>
            `<button class="cell mark ${g.marks[i] || 'none'}" data-i="${i}" aria-label="${cellLabel(d, g.marks[i])}">${d}</button>`).join('')}</div>
          <div class="sum">${summaryHTML(g)}</div>
          <button class="del-row" data-del="${idx}" aria-label="Borrar el ${g.guess}">${icon('trash')}</button>
        </li>`;
    }).reverse().join('');
    animateRow = -1;
  }

  function renderBoard() {
    const { found, disc, tried } = knowledge();
    const foundHTML = [...found.entries()]
      .sort((a, b) => (a[1].s === b[1].s ? a[0] - b[0] : a[1].s === 'fija' ? -1 : 1))
      .map(([d, k]) => k.s === 'fija'
        ? `<span class="chip fija"><b>${d}</b><span>En su lugar<small>va en la casilla ${k.pos + 1}</small></span></span>`
        : `<span class="chip pica"><b>${d}</b><span>Fuera de lugar<small>no va en la ${[...k.notIn].sort().map((i) => i + 1).join(' ni en la ')}</small></span></span>`)
      .join('');
    $('#found').innerHTML = foundHTML || '<p class="empty">Aún no encuentras ninguno.</p>';
    $('#disc').innerHTML = [...disc].sort().map((d) => `<span class="chip solo nada"><b>${d}</b></span>`).join('') || '<p class="empty">Aún no descartas ninguno.</p>';
    const untried = [...'0123456789'].filter((d) => !tried.has(d));
    $('#untried').innerHTML = untried.length
      ? untried.map((d) => `<span class="chip solo"><b>${d}</b></span>`).join('')
      : '<p class="empty">Ya probaste los 10 dígitos.</p>';
  }

  // ---------- Feedback ----------
  function say(text, err = false) {
    const m = $('#msg');
    m.textContent = text;
    m.classList.toggle('err', err);
  }

  function shake() {
    const s = $('#slots');
    s.classList.remove('shake'); void s.offsetWidth; s.classList.add('shake');
  }

  function celebrate() {
    const colors = ['#f4b6cf', '#a9cbef', '#b9a6e3', '#e6e2ef'];
    for (let i = 0; i < 46; i++) {
      const c = document.createElement('span');
      c.className = 'cf';
      c.style.cssText = `left:${Math.random() * 100}vw;background:${colors[i % colors.length]};` +
        `--x:${(Math.random() - .5) * 160}px;--r:${(Math.random() - .5) * 720}deg;` +
        `animation-duration:${2.2 + Math.random() * 1.6}s;animation-delay:${Math.random() * .4}s`;
      document.body.appendChild(c);
      setTimeout(() => c.remove(), 4500);
    }
  }

  // ---------- Modal ----------
  const modal = $('#modal');

  function openModal({ iconId, title, sub = '', revealDigits = null, body = '', actions = [] }) {
    $('#modal-icon').innerHTML = icon(iconId);
    $('#modal-title').textContent = title;
    $('#modal-sub').textContent = sub;
    $('#modal-reveal').innerHTML = revealDigits ? [...revealDigits].map((d, i) => tileHTML(d, false, i, 'win')).join('') : '';
    $('#modal-body').innerHTML = body;
    $('#modal-body').onclick = null;
    const wrap = $('#modal-actions');
    wrap.innerHTML = '';
    actions.forEach((a) => {
      const b = document.createElement('button');
      b.className = `btn ${a.primary ? 'primary' : 'secondary'}`;
      b.textContent = a.label;
      b.addEventListener('click', () => { closeModal(); a.run?.(); });
      wrap.appendChild(b);
    });
    closePicker();
    modal.hidden = false;
    (wrap.querySelector('.primary') || wrap.querySelector('button'))?.focus();
  }
  function closeModal() { modal.hidden = true; }

  function showWin() {
    const winning = game.guesses.find((g) => g.marks.every((m) => m === 'fija'));
    const n = game.guesses.indexOf(winning) + 1;
    const wins = store.get(KEY.wins, 0);
    openModal({
      iconId: 'trophy',
      title: `Adivinaste el número de ${other()}`,
      sub: `Te tomó ${plural(n, 'intento', 'intentos')}. Llevas ${plural(wins, 'partida ganada', 'partidas ganadas')}.`,
      revealDigits: winning.guess,
      actions: [{ label: 'Ver mis intentos' }, { label: 'Jugar otra', primary: true, run: newGame }]
    });
  }

  function showMenu() {
    openModal({
      iconId: 'menu',
      title: 'Opciones',
      body: `<div class="menu-list">
        <button data-act="new">${icon('refresh')}<span><b>Nueva partida</b><small>Te toca otro número y se borran tus intentos.</small></span></button>
        <button data-act="switch">${icon('user')}<span><b>Cambiar de jugador</b><small>Ahora juegas como ${PLAYERS[me]}.</small></span></button>
      </div>`,
      actions: [{ label: 'Cerrar' }]
    });
    $('#modal-body').onclick = (e) => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      closeModal();
      if (b.dataset.act === 'new') confirmNew(); else confirmSwitch();
    };
  }

  function confirmNew() {
    if (!game.guesses.length && !game.answers.length) return newGame();
    openModal({
      iconId: 'refresh',
      title: '¿Empezar otra partida?',
      sub: `Te toca otro número y se borran tus intentos. Avísale a ${other()} para que también empiece otra.`,
      actions: [{ label: 'Cancelar' }, { label: 'Empezar otra', primary: true, run: newGame }]
    });
  }

  function confirmSwitch() {
    openModal({
      iconId: 'user',
      title: '¿Cambiar de jugador?',
      sub: 'Se borra la partida de este celular y vuelves al inicio.',
      actions: [{ label: 'Cancelar' }, {
        label: 'Cambiar', primary: true, run: () => {
          store.del(KEY.me); store.del(KEY.game); me = null; showWelcome();
        }
      }]
    });
  }

  function showHelp() {
    openModal({
      iconId: 'help',
      title: 'Cómo se juega',
      body: `
        <ol>
          <li>Cada quien abre Lanuri en su celular y elige quién es. A cada uno le toca un número de 4 dígitos distintos.</li>
          <li>Por turnos dicen un número para adivinar el del otro. Escríbelo en Adivinar y se anota en tus intentos.</li>
          <li>Toca cada dígito y elige la pista que te dieron:
            <div class="ex"><span class="cell fija">2</span><span class="cell pica">8</span><span class="cell nada">6</span></div>
            azul es en su lugar, rosa es fuera de lugar y gris es no hay.
          </li>
          <li>La tabla junta los dígitos encontrados, los descartados y los que faltan por probar.</li>
          <li>En Responder escribes lo que te dijo el otro y ves qué pistas darle.</li>
          <li>Gana quien tenga primero los 4 dígitos en su lugar.</li>
        </ol>`,
      actions: [{ label: 'Entendido', primary: true }]
    });
  }

  // ---------- Eventos ----------
  $$('.who').forEach((b) => b.addEventListener('click', () => chooseMe(+b.dataset.me)));
  $$('.tabs button').forEach((b) => b.addEventListener('click', () => { closePicker(); setView(b.dataset.tab); }));
  $('#keypad').addEventListener('click', (e) => {
    const b = e.target.closest('.key');
    if (!b || b.disabled) return;
    const k = b.dataset.k;
    if (k === 'del') backspace(); else if (k === 'go') submit(); else pressDigit(k);
  });
  $('#rows').addEventListener('click', (e) => {
    const del = e.target.closest('[data-del]');
    if (del) return deleteRow(+del.dataset.del);
    const cell = e.target.closest('.cell.mark');
    if (!cell) return;
    const row = +cell.closest('.row').dataset.row, i = +cell.dataset.i;
    if (pickTarget && pickTarget.row === row && pickTarget.i === i) return closePicker();
    openPicker(row, i, cell);
  });
  $('#btn-eye').addEventListener('click', toggleHide);
  $('#btn-menu').addEventListener('click', showMenu);
  $('#btn-help').addEventListener('click', showHelp);
  $('#answer-form').addEventListener('submit', answer);
  $('#answer-input').addEventListener('input', (e) => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, LEN); });
  modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !picker.hidden) { closePicker(); return; }
    if (!modal.hidden) { if (e.key === 'Escape') closeModal(); return; }
    if ($('#app').hidden || e.target.matches('input, textarea')) return;
    if (document.body.dataset.view !== 'adivinar' && isMobile()) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^\d$/.test(e.key)) pressDigit(e.key);
    else if (e.key === 'Backspace') backspace();
    else if (e.key === 'Enter') { e.preventDefault(); submit(); }
  });

  start();
})();
