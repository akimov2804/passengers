(function () {
  'use strict';
  const { LINES, LEVELS, RARES } = window.GameData;
  const CAL = window.CALIB || {};
  const VERSION = '2.0.0';
  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));

  // ---------- данные уровней с калибровкой ----------
  for (const l of LEVELS) {
    const c = CAL[l.id] || {};
    l.need = c.need || Math.ceil(l.n * 0.6);
    l.good = c.good || Math.ceil(l.n * 0.85);
    l.comboGoal = c.combo || 4;
    l.rushNeed = c.rushNeed || Math.ceil(l.n * 1.2);
    l.rushOk = l.rushNeed >= Math.round(l.n * 2 * 0.3);
    if (c.secret) l.secret = c.secret;
    l.botHint = c.hint || [];
  }
  const ROLE = {
    p: { ic: '👉', nm: 'Указатель', d: 'Ставит табличку', long: 'ставит на пол табличку-стрелку и уходит по ней. Все, кто наступит на табличку, повернут туда же' },
    b: { ic: '🚧', nm: 'Стойка', d: 'Ставит ограждение', long: 'ставит стойку ограждения и идёт дальше. Об стойку все разворачиваются, а рядом с турникетом она подпирает его открытым' },
    s: { ic: '⚡', nm: 'Спринтер', d: 'Уводит за собой', long: 'бежит вдвое быстрее и уводит за собой всех, кого догонит' },
    g: { ic: '😤', nm: 'Ворчун', d: 'Рвёт ленту ремонта', long: 'проходит сквозь ленту ремонта и обрывает её целиком, но по пути злит соседей' },
    r: { ic: '🔧', nm: 'Ремонтник', d: 'Открывает служебную дверь', long: 'открывает служебную дверь, в которую упрётся, и проходит. Дальше дверь открыта для всех' },
    k: { ic: '🚩', nm: 'Экскурсовод', d: 'Ведёт группу', long: 'собирает всех, кого встретит, и ведёт группу за собой до самого выхода' },
    m: { ic: '🎻', nm: 'Музыкант', d: 'Останавливает толпу', long: 'играет шесть секунд, и все вокруг останавливаются послушать' },
    c: { ic: '🧹', nm: 'Уборщица', d: 'Моет пол', long: 'моет пол на ходу, и по мокрому все скользят почти вдвое быстрее' },
    e: { ic: '🔄', nm: 'Дежурная', d: 'Разворачивает эскалатор', long: 'дежурная по эскалатору: коснись эскалатора, и он поедет в обратную сторону' }
  };
  const ROLE_ORDER = ['p', 'b', 's', 'g', 'r', 'k', 'm', 'c', 'e'];

  // ---------- сохранение ----------
  const SKEY = 'passengers_save_v1';
  const defSave = () => ({ levels: {}, album: {}, settings: { sound: true, vibro: true, tips: true }, streak: 0, bestStreak: 0,
    daily: { date: '', best: 0, days: 0, last: '' }, shift: { best: 0, bestStage: 0 }, plays: 0,
    weekly: { key: '', best: 0, done: [] }, ach: {}, replays: {}, stats: { saved: 0, rushWins: 0, wins: 0 } });
  let save = defSave();
  function load() {
    try { const s = JSON.parse(localStorage.getItem(SKEY)); if (s) save = Object.assign(defSave(), s); } catch (e) { /* пусто */ }
    save.settings = Object.assign(defSave().settings, save.settings || {});
    const d = defSave();
    for (const k of ['weekly', 'ach', 'replays', 'stats']) save[k] = Object.assign(d[k], save[k] || {});
  }
  function persist() { try { localStorage.setItem(SKEY, JSON.stringify(save)); } catch (e) { /* нет хранилища */ } }
  function lv(id) { return save.levels[id] || (save.levels[id] = { stars: 0, best: 0, secret: false, done: false, rush: false }); }
  function totalStars() { return LEVELS.reduce((s, l) => s + ((save.levels[l.id] && save.levels[l.id].stars) || 0), 0); }
  function doneCount() { return LEVELS.filter(l => save.levels[l.id] && save.levels[l.id].done).length; }
  function secretCount() { return LEVELS.filter(l => save.levels[l.id] && save.levels[l.id].secret).length; }
  function lineUnlocked(line) { return line.secrets ? secretCount() >= line.secrets : totalStars() >= line.unlock; }
  function levelUnlocked(l) {
    const line = LINES.find(x => x.id === l.line);
    if (!lineUnlocked(line)) return false;
    const inLine = LEVELS.filter(x => x.line === l.line);
    const i = inLine.indexOf(l);
    return i === 0 || (save.levels[inLine[i - 1].id] && save.levels[inLine[i - 1].id].done);
  }

  // ---------- звук и вибрация ----------
  let AC = null;
  function audio() {
    if (!save.settings.sound) return null;
    if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
    if (AC.state === 'suspended') AC.resume();
    return AC;
  }
  function tone(freq, dur, type, vol, slide, delay) {
    const ac = audio(); if (!ac) return;
    const t0 = ac.currentTime + (delay || 0);
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq * slide), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol || 0.15, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(ac.destination); o.start(t0); o.stop(t0 + dur + 0.02);
  }
  function noise(dur, vol, freq) {
    const ac = audio(); if (!ac) return;
    const len = Math.floor(ac.sampleRate * dur), buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    f.type = 'lowpass'; f.frequency.value = freq || 900; g.gain.value = vol || 0.1;
    s.buffer = buf; s.connect(f); f.connect(g); g.connect(ac.destination); s.start();
  }
  const SFX = {
    click: () => tone(660, 0.06, 'square', 0.05),
    exit: s => tone(520 * Math.pow(2, Math.min(s, 14) / 12), 0.12, 'triangle', 0.12),
    lost: () => tone(300, 0.3, 'sawtooth', 0.06, 0.5),
    assign: () => { tone(880, 0.07, 'square', 0.06); tone(1320, 0.08, 'square', 0.05, null, 0.06); },
    deny: () => tone(180, 0.15, 'square', 0.06),
    star: i => tone(700 + i * 220, 0.25, 'triangle', 0.15),
    win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.13, null, i * 0.11)),
    fail: () => [392, 330, 262].forEach((f, i) => tone(f, 0.28, 'sine', 0.13, null, i * 0.16)),
    train: () => { noise(1.3, 0.12, 500); tone(880, 0.35, 'sine', 0.05, null, 0.9); tone(698, 0.45, 'sine', 0.05, null, 1.2); },
    ticket: () => tone(1200, 0.05, 'square', 0.04),
    tape: () => noise(0.25, 0.15, 2500),
    combo: () => tone(1568, 0.15, 'triangle', 0.1)
  };
  function vibrate(ms) {
    if (!save.settings.vibro) return;
    try { if (window.AndroidBridge && window.AndroidBridge.vibrate) window.AndroidBridge.vibrate(Array.isArray(ms) ? ms[0] + ms[2] : ms); else if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* нет */ }
  }

  // ---------- навигация ----------
  let current = 'menu';
  function show(name) {
    $$('.screen').forEach(s => s.classList.remove('active'));
    $('#scr-' + name).classList.add('active');
    current = name;
    if (name === 'menu') { renderMenu(); setTimeout(menuDemoStart, 30); }
    if (name === 'map') renderMap();
    if (name === 'album') renderAlbum();
    if (name === 'settings') renderSettings();
  }
  function openModal(id) { $('#' + id).classList.add('on'); }
  function closeModal(id) { $('#' + id).classList.remove('on'); }
  function modalOpen() { return $$('.modal.on').map(m => m.id); }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-go]');
    if (b) { SFX.click(); show(b.dataset.go); }
  });

  // ---------- меню ----------
  function todayKey(d) { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function renderMenu() {
    const albumN = Object.keys(save.album).length;
    $('#menu-stats').innerHTML = `<span>★ ${totalStars()} / ${LEVELS.length * 3}</span><span>Альбом ${albumN}/${RARES.length}</span>` +
      (save.bestStreak ? `<span>🔥 Серия ${save.streak} (рекорд ${save.bestStreak})</span>` : '');
    const shiftOpen = doneCount() >= 4;
    $('#btn-shift').disabled = false;
    $('#shift-sub').textContent = shiftOpen ? (save.shift.bestStage ? `Рекорд: ${save.shift.bestStage} ст., ${fmt(save.shift.best)} очков` : 'Бесконечная цепочка станций') : 'Откроется после 4 станций';
    $('#btn-shift').classList.toggle('locked', !shiftOpen);
    const dOpen = doneCount() >= 2;
    const played = save.daily.date === todayKey();
    const { ev } = weekEvent();
    $('#weekly-sub').textContent = doneCount() >= 6 ? ev.nm + (save.weekly.key === weekKey() && save.weekly.best ? ' • ' + fmt(save.weekly.best) : '') : 'Откроется после 6 станций';
    const achN = ACH.filter(a => save.ach[a.id]).length;
    $('#menu-stats').innerHTML += `<span>🏆 ${achN}/${ACH.length}</span>`;
    $('#daily-sub').textContent = !dOpen ? 'Откроется после 2 станций' : played ? `Сегодня: ${fmt(save.daily.best)} • дней подряд: ${save.daily.days}` : 'Новая станция каждый день' + (save.daily.days ? ` • дней подряд: ${save.daily.days}` : '');
  }
  function fmt(n) { return Math.round(n).toLocaleString('ru-RU'); }

  function roundRect(x, X, Y, W, H, r) {
    x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + W, Y, X + W, Y + H, r); x.arcTo(X + W, Y + H, X, Y + H, r);
    x.arcTo(X, Y + H, X, Y, r); x.arcTo(X, Y, X + W, Y, r); x.closePath();
  }
  void roundRect;

  // ---------- схема ----------
  function starsHtml(n) { let s = ''; for (let i = 0; i < 3; i++) s += i < n ? '★' : '<span class="off">★</span>'; return s; }
  function renderMap() {
    const ts = totalStars();
    $('#map-stars').textContent = '★ ' + ts;
    let html = `<div class="seg"><button class="${mapMode === 'scheme' ? 'on' : ''}" data-mm="scheme">Схема</button><button class="${mapMode === 'list' ? 'on' : ''}" data-mm="list">Список</button></div>`;
    if (mapMode === 'scheme') {
      html += renderScheme() + '<p class="muted small center">Коснись станции. Схему можно двигать пальцем.</p>';
      $('#map-list').innerHTML = html;
      bindMapCommon();
      $$('#map-list .sd').forEach(el => el.addEventListener('click', () => {
        const l = LEVELS.find(x => x.id === +el.dataset.lvl);
        if (!levelUnlocked(l)) { SFX.deny(); toastMenu(lineUnlocked(LINES.find(x => x.id === l.line)) ? 'Сначала пройди предыдущую станцию линии' : 'Линия ещё закрыта'); return; }
        SFX.click(); openIntro(l);
      }));
      const w = $('#map-list .scheme-wrap'); if (w) { w.scrollLeft = (w.scrollWidth - w.clientWidth) / 2; w.scrollTop = (w.scrollHeight - w.clientHeight) / 2; }
      return;
    }
    for (const line of LINES) {
      const lvls = LEVELS.filter(l => l.line === line.id);
      const got = lvls.reduce((s, l) => s + lv(l.id).stars, 0);
      html += `<div class="line-card" style="--c:${line.color}"><div class="line-head"><div class="line-badge" style="background:${line.color}">${line.id}</div><div><h3>${line.name}</h3><p>${line.about}</p></div><div class="prog">★ ${got}/${lvls.length * 3}</div></div><div class="stations">`;
      for (const l of lvls) {
        const s = lv(l.id), un = levelUnlocked(l);
        html += `<div class="st ${s.done ? 'done' : ''} ${un ? '' : 'locked'}" data-lvl="${l.id}"><div class="node"></div><div class="nm">${l.name}</div><div class="badges">${s.secret ? '🔍' : ''}${s.rush ? '🔥' : ''}</div><div class="stars">${starsHtml(s.stars)}</div></div>`;
      }
      html += '</div>';
      if (!lineUnlocked(line)) html += line.secrets ? `<div class="line-lock"><div class="big">🕶️</div><div>Нужно ${line.secrets} секретных целей</div><div class="muted small">Найдено: ${secretCount()}</div></div>` : `<div class="line-lock"><div class="big">🔒</div><div>Нужно ★ ${line.unlock}</div><div class="muted small">Сейчас у тебя ★ ${ts}</div></div>`;
      html += '</div>';
    }
    $('#map-list').innerHTML = html;
    bindMapCommon();
    $$('#map-list .st').forEach(el => el.addEventListener('click', () => {
      const l = LEVELS.find(x => x.id === +el.dataset.lvl);
      if (!levelUnlocked(l)) { SFX.deny(); return; }
      SFX.click(); openIntro(l);
    }));
  }

  function bindMapCommon() {
    $$('#map-list [data-mm]').forEach(b => b.addEventListener('click', () => { mapMode = b.dataset.mm; SFX.click(); renderMap(); }));
  }

  // ---------- интро уровня ----------
  let introRush = false;
  function rolesHtml(roles) {
    return Object.keys(ROLE).filter(k => roles[k]).map(k => `<span>${ROLE[k].ic} ${ROLE[k].nm} × ${roles[k]}</span>`).join('');
  }
  function openIntro(l) {
    const s = lv(l.id), line = LINES.find(x => x.id === l.line);
    introRush = false;
    const secretTx = s.done ? Sim.secretText(l.secret) : '??? Откроется после прохождения';
    const rushAvail = s.done && l.rushOk;
    const card = $('#intro-card');
    const render = () => {
      const need = introRush ? l.rushNeed : l.need, n = introRush ? Math.min(44, l.n * 2) : l.n;
      card.innerHTML = `
        <div class="intro-line"><i style="background:${line.color}"></i>${line.name} • станция ${LEVELS.filter(x => x.line === l.line).indexOf(l) + 1}</div>
        <h2>${l.name}</h2>
        <div class="facts">
          <div class="fact"><b>${need} из ${n}</b><span>нужно вывести</span></div>
          <div class="fact"><b>${Math.round(l.time * (introRush ? 1.25 : 1))} с</b><span>до закрытия</span></div>
          <div class="fact"><b>${starsHtml(s.stars)}</b><span>${s.best ? 'рекорд ' + fmt(s.best) : 'ещё не пройдена'}</span></div>
          <div class="fact"><b>×${l.comboGoal}</b><span>поток для ★</span></div>
        </div>
        <div class="roles-row">${rolesHtml(l.roles)}</div>
        ${l.hint && (save.settings.tips || !s.done) ? `<div class="hint">${l.hint}</div>` : ''}
        <div class="secret"><span class="s-ic">${s.secret ? '🔍' : '🔒'}</span><div><b>Секретная цель</b><br>${secretTx}${s.secret ? ' ✔' : ''}</div></div>
        ${s.done ? `<div class="rush-toggle ${rushAvail ? '' : 'off'}" id="rush-t"><span style="font-size:28px">🔥</span><div class="tx"><b>Час пик ${introRush ? 'ВКЛ' : 'выкл'}</b>${rushAvail ? 'Людей вдвое больше, очки ×2. Провал обнулит серию побед.' : 'На этой станции часа пик не бывает.'}</div><label class="toggle" style="margin:0;padding:0;background:none"><input type="checkbox" ${introRush ? 'checked' : ''} ${rushAvail ? '' : 'disabled'}><i></i></label></div>` : ''}
        <button class="btn big primary" id="intro-go">Поехали</button>
        <button class="btn big" id="intro-close">Назад</button>`;
      const rt = $('#rush-t');
      if (rt && rushAvail) rt.addEventListener('click', e => { e.preventDefault(); introRush = !introRush; SFX.click(); render(); });
      $('#intro-go').onclick = () => { closeModal('m-intro'); startLevel(l, { mode: 'level', rush: introRush }); };
      $('#intro-close').onclick = () => { closeModal('m-intro'); };
    };
    render();
    openModal('m-intro');
  }

  // ---------- игра ----------
  const cv = $('#cv');
  let R3 = null;
  function renderer() {
    if (!R3) R3 = new Renderer3D(cv, { quality: save.settings.quality || 'high' });
    return R3;
  }
  let G = null, ctxG = null, rafId = 0, lastT = 0, speed = 1, paused = false;
  let phase = 'intro', phaseT = 0, hintUntil = 0, radial = null, fates = new Map(), fateT = 0, lastToastAt = 0;
  let tut = null; // пошаговое обучение
  let acc = 0;    // накопитель времени для шага 1/60

  function startLevel(l, opts) {
    const mods = Object.assign({}, opts.mods || {});
    if (opts.rush) mods.rush = true;
    const rarePool = RARES.filter(r => r.line === l.line || (r.line === 0 && Math.random() < 0.15) || r.line < l.line).map(r => r.id);
    const rp = opts.replay;
    const seed = rp ? rp.seed : (Math.random() * 1e9) | 0;
    const pool = rp ? rp.rarePool : rarePool;
    if (rp) Object.assign(mods, rp.mods || {});
    G = Sim.createGame(l, { seed, mods, rarePool: pool, rareChance: 0.05 });
    opts.origMods = opts.origMods || opts.mods || {};
    ctxG = Object.assign({ level: l, need: opts.rush ? l.rushNeed : l.need, good: l.good, combo: l.comboGoal, seed, rarePool: pool, mods, logIdx: 0 }, opts);
    ctxG.resultShown = false;
    if (opts.rush) { ctxG.good = Math.min(G.n, Math.max(ctxG.need + 1, Math.round(l.rushNeed / 0.75))); }
    if (opts.needOverride) ctxG.need = opts.needOverride;
    if (opts.mode === 'daily') ctxG.need = 0;
    phase = 'intro'; phaseT = 0; hintUntil = 0; speed = 1; paused = false; fates = new Map(); fateT = 0;
    closeRadial();
    show('game');
    const line = LINES.find(x => x.id === l.line);
    $('#hud-dot').style.background = line.color;
    $('#hud-name').textContent = l.name;
    const tag = $('#hud-tag');
    tag.className = 'tag'; tag.textContent = '';
    if (opts.rush) { tag.textContent = 'ЧАС ПИК'; tag.className = 'tag on'; }
    if (opts.mode === 'shift') { tag.textContent = 'СМЕНА ' + opts.stage; tag.className = 'tag on'; }
    if (opts.mode === 'daily') { tag.textContent = 'ДНЯ'; tag.className = 'tag on'; }
    if (opts.mode === 'weekly') { tag.textContent = 'СОБЫТИЕ'; tag.className = 'tag on'; }
    if (rp) { tag.textContent = 'ПОВТОР'; tag.className = 'tag on'; }
    acc = 0;
    $('#fl').innerHTML = '';
    buildToolbar();
    renderer().setAmbience(ambience());
    renderer().setGame(G);
    resize();
    SFX.train();
    announce(l.name);
    ambientStart();
    updateRate();
    save.plays++; persist();
    tut = (l.id === 1 && opts.mode === 'level' && !save.tutDone && !rp) ? { step: 0 } : null;
    if (!tut && l.hint && save.settings.tips && !lv(l.id).done && opts.mode === 'level') setTimeout(() => toast(l.hint, 6), 1500);
    cancelAnimationFrame(rafId); lastT = performance.now(); rafId = requestAnimationFrame(loop);
  }

  function buildToolbar() {
    const tb = $('#toolbar');
    let h = '';
    const ks = ROLE_ORDER.filter(k => ctxG.level.roles[k] || G.roles[k]);
    const compact = ks.length > 4;
    for (const k of ks) {
      h += `<button class="role ${G.roles[k] ? '' : 'empty'} ${compact ? 'compact' : ''}" data-role="${k}"><div class="ic">${ROLE[k].ic}</div>${compact ? '' : `<div class="nm">${ROLE[k].nm}</div>`}<div class="ct">${G.roles[k]}</div></button>`;
    }
    h += `<button class="role tool" id="btn-speed"><div class="ic">${speed > 1 ? '⏩' : '▶️'}</div><div class="nm">×${speed}</div></button>`;
    tb.innerHTML = h;
    tb.querySelectorAll('[data-role]').forEach(b => b.addEventListener('click', () => {
      const k = b.dataset.role;
      SFX.click(); toast(`${ROLE[k].ic} ${ROLE[k].nm}: ${ROLE[k].long}.${k === 'e' ? '' : ' Коснись пассажира, чтобы дать роль.'}`, 3.5);
    }));
    $('#btn-speed').addEventListener('click', () => { speed = speed === 1 ? 2 : speed === 2 ? 3 : 1; SFX.click(); buildToolbar(); });
  }

  function resize() {
    const st = $('#stage');
    const w = st.clientWidth, h = st.clientHeight;
    if (R3 && G) R3.resize(w, h, window.devicePixelRatio || 1);
  }
  window.addEventListener('resize', () => { if (current === 'game') resize(); if (current === 'menu') menuResize(); });

  function toast(text, sec) {
    const t = $('#toast'); t.textContent = text; t.classList.add('on');
    lastToastAt = performance.now();
    clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), (sec || 3) * 1000);
  }

  // всплывающий текст над полем
  function floatText(x, y, text, cls, h) {
    if (!R3) return;
    const p = R3.project(x, y, h || 1.0);
    const el = document.createElement('div');
    el.className = 'fl ' + (cls || '');
    el.textContent = text;
    el.style.left = p.x + 'px'; el.style.top = p.y + 'px';
    $('#fl').appendChild(el);
    setTimeout(() => el.remove(), 1200);
  }

  // ---------- цикл ----------
  function loop(now) {
    const realDt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
    if (current !== 'game') return;
    if (!paused) update(realDt);
    if (R3 && G) {
      let focusPath = null, focusId = null;
      if (radial && radial.p) { focusId = radial.p.id; focusPath = radial.preview || Sim.predict(G, radial.p, 80); }
      R3.render({ time: now / 1000, dt: realDt, phase, phaseT, fates, focusPath, focusId, hint: hintUntil > now / 1000 ? ctxG.level.botHint : null, rares: RARES });
      if (radial) positionRadial();
      if (tut) tutFrame();
    }
    rafId = requestAnimationFrame(loop);
  }
  function timeScale() {
    if (tut && tut.freeze) return 0;
    if (radial) return 0;
    return speed;
  }
  function update(dt) {
    phaseT += dt;
    if (phase === 'intro') { if (phaseT > 1.4) { phase = 'play'; phaseT = 0; if (tut) tutStart(); } return; }
    if (phase === 'play') {
      acc += dt * timeScale();
      let n = 0;
      while (acc >= Sim.DT && n++ < 12) {
        if (ctxG.replay) ctxG.logIdx = Sim.applyLog(G, ctxG.replay.log, ctxG.logIdx);
        Sim.step(G); acc -= Sim.DT; handleEvents(); if (G.ended) break;
      }
      if (n >= 12) acc = 0;
      fateT -= dt;
      if (fateT <= 0) {
        fateT = 0.2;
        fates = new Map();
        for (const p of G.pax) if (p.state === 'walk' && p.cy < G.h - 1) fates.set(p.id, Sim.predict(G, p, 70).fate);
      }
      updateHud();
      if (G.ended) { phase = 'outro'; phaseT = 0; closeRadial(); }
    } else if (phase === 'outro') {
      if (phaseT > 1.6 && !ctxG.resultShown) { ctxG.resultShown = true; finishLevel(); }
    }
  }

  function handleEvents() {
    for (const e of G.events) {
      if (e.type === 'saved') {
        SFX.exit(e.streak);
        floatText(e.p.cx, e.p.cy, '+' + e.pts + (e.mult > 1 ? ' ×' + e.mult : ''), e.mult > 1 ? 'gold' : 'green');
        R3.burst(e.p.cx, e.p.cy, e.p.rare ? 0xffd34d : 0x6dff9e, 6);
        if (e.p.rare) {
          const r = RARES.find(x => x.id === e.p.rare);
          if (r && !save.album[r.id]) floatText(e.p.cx, e.p.cy, 'Новый: ' + r.name + '!', 'pink', 1.8);
          vibrate(30);
        }
        if (e.streak === 3 || e.streak === 6 || e.streak === 10) { SFX.combo(); comboBanner(Sim.comboMult(e.streak)); vibrate(15); }
      } else if (e.type === 'lost') {
        SFX.lost(); vibrate(40); R3.shake(0.6);
        floatText(e.p.cx, e.p.cy - 0.5, 'Уехал обратно!', 'red');
      } else if (e.type === 'assign') { SFX.assign(); vibrate(12); buildToolbar(); }
      else if (e.type === 'tape') { if (!G._tapeSfx || G.t - G._tapeSfx > 0.3) { SFX.tape(); G._tapeSfx = G.t; } R3.burst(e.x, e.y, 0xff5a5a, 3); }
      else if (e.type === 'door') { SFX.tape(); floatText(e.x, e.y, 'Открыто!', 'gold'); }
      else if (e.type === 'sign' || e.type === 'barrier') { R3.burst(e.x, e.y, 0x7fb8ff, 6); }
      else if (e.type === 'rotate') { R3.burst(e.x, e.y, 0x7fb8ff, 3); }
      else if (e.type === 'escalator') { floatText(e.x, e.y, 'Разворот!', 'gold'); }
      else if (e.type === 'music') { [523, 659, 784, 659, 523].forEach((f, i) => tone(f, 0.18, 'triangle', 0.05, null, i * 0.2)); }
      else if (e.type === 'follow' && e.leader && e.leader.role === 'k') { floatText(Sim.posOf(e.q).x, Sim.posOf(e.q).y, 'за ним!', 'green small'); }
      else if (e.type === 'ticket') { SFX.ticket(); }
      else if (e.type === 'annoy') { floatText(Sim.posOf(e.q).x, Sim.posOf(e.q).y, 'эй!', 'red small'); }
    }
    G.events.length = 0;
  }
  function comboBanner(m) {
    const b = $('#combo-banner');
    b.textContent = 'ПОТОК ×' + m; b.classList.remove('on'); void b.offsetWidth; b.classList.add('on');
  }

  function updateHud() {
    const need = ctxG.need, n = G.n;
    $('#hud-count').textContent = ctxG.mode === 'daily' ? `${G.saved}/${n} • ${fmt(G.score)}` : `${G.saved} из ${need}`;
    $('#hud-fill').style.width = (100 * G.saved / n) + '%';
    $('#hud-needmark').style.left = need ? (100 * need / n) + '%' : '-10px';
    const rem = Math.max(0, G.time - G.t);
    const tm = $('#hud-time');
    tm.textContent = Math.floor(rem / 60) + ':' + String(Math.floor(rem % 60)).padStart(2, '0');
    tm.classList.toggle('low', rem < 10);
    const mult = Sim.comboMult(G.streak), live = G.t - G.lastExit <= G.comboWindow && G.streak > 0;
    const cb = $('#hud-combo');
    cb.classList.toggle('on', live && mult > 1);
    cb.querySelector('b').textContent = '×' + (live ? mult : 1);
    $('#hud-combo-bar').style.width = live ? (100 * (1 - (G.t - G.lastExit) / G.comboWindow)) + '%' : '0';
    if (ctxG.mode !== 'daily') {
      const s1 = G.saved >= need, s2 = s1 && G.saved >= ctxG.good, s3 = s1 && G.maxCombo >= ctxG.combo;
      const st = $$('#hud-stars i');
      [s1, s2, s3].forEach((v, i) => { if (v && !st[i].classList.contains('on')) { st[i].classList.add('on'); SFX.star(i); } else if (!v) st[i].classList.remove('on'); });
    }
    let danger = 0; for (const f of fates.values()) if (f === 'lost') danger++;
    const dz = $('#hud-danger');
    dz.textContent = danger ? `⚠ ${danger} идут к поезду` : '';
    dz.classList.toggle('on', danger > 0 && phase === 'play');
  }

  // ---------- ввод: тап по пассажиру → меню ролей ----------
  function pickPax(clientX, clientY, filter) {
    const r = cv.getBoundingClientRect();
    const px = clientX - r.left, py = clientY - r.top;
    let best = null, bd = 48;
    for (const p of G.pax) {
      if (!filter(p)) continue;
      const pos = Sim.posOf(p);
      const s = R3.project(pos.x, pos.y, 0.45);
      const d = Math.hypot(s.x - px, s.y - py);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }
  $('#stage').addEventListener('pointerdown', ev => {
    if (!G || phase !== 'play' || paused) return;
    if (ev.target.closest('#radial') || ev.target.closest('#coach .btn')) return;
    audio();
    if (radial) { closeRadial(); if (!tut) return; }
    if (ctxG.replay) return;
    const p = pickPax(ev.clientX, ev.clientY, q => q.state === 'walk');
    if (tut && tut.step === 1 && p !== tut.target) { pulseCoach(); return; }
    if (p) { openRadial(p); return; }
    // табличка: повернуть
    const sg = pickTile(ev.clientX, ev.clientY, (x, y) => G.signs[Sim.key(x, y)] !== undefined, 40);
    if (sg) { Sim.rotateSign(G, sg[0], sg[1]); SFX.click(); vibrate(8); return; }
    // эскалатор: развернуть, если есть дежурная
    const es = pickTile(ev.clientX, ev.clientY, (x, y) => Sim.escalatorAt(G, x, y), 40);
    if (es) {
      if (G.roles.e > 0) { if (Sim.reverseEscalator(G, es[0], es[1])) { SFX.assign(); vibrate(15); toast('Эскалатор развернулся', 1.5); } }
      else if (ctxG.level.roles.e) { toast('Дежурные по эскалатору закончились', 2); SFX.deny(); }
    }
  });
  function pickTile(cx, cy, test, maxD) {
    const r = cv.getBoundingClientRect();
    const px = cx - r.left, py = cy - r.top;
    let best = null, bd = maxD;
    for (let y = 0; y < G.h; y++) for (let x = 0; x < G.w; x++) {
      if (!test(x, y)) continue;
      const s = R3.project(x, y, 0.1);
      const d = Math.hypot(s.x - px, s.y - py);
      if (d < bd) { bd = d; best = [x, y]; }
    }
    return best;
  }

  // скорость выхода из вагонов
  function updateRate() {
    const el = $('#rate'); if (!el || !G) return;
    const labels = ['реже', 'реже', 'обычно', 'чаще', 'чаще'];
    el.querySelector('b').textContent = labels[G.rate];
    el.querySelector('.dots').innerHTML = [0, 1, 2, 3, 4].map(i => `<i class="${i <= G.rate ? 'on' : ''}"></i>`).join('');
    el.classList.toggle('hide', !!ctxG.replay);
  }
  $('#rate-minus').addEventListener('click', e => { e.stopPropagation(); if (G && Sim.setRate(G, G.rate - 1)) { SFX.click(); updateRate(); } });
  $('#rate-plus').addEventListener('click', e => { e.stopPropagation(); if (G && Sim.setRate(G, G.rate + 1)) { SFX.click(); updateRate(); } });

  function totalRoles() { return ROLE_ORDER.filter(k => k !== 'e').reduce((a, k) => a + (G.roles[k] || 0), 0); }
  function openRadial(p) {
    const el = $('#radial');
    if (!totalRoles()) { toast('Роли на этой станции закончились', 2.5); SFX.deny(); return; }
    let h = '';
    const placeOk = Sim.placeable(G, ...Sim.nearTile(p));
    if (G.roles.p > 0 && placeOk) {
      const good = tut ? tutGoodDirs(p) : [];
      const lab = ['↑', '→', '↓', '←'];
      for (let d = 0; d < 4; d++) h += `<button class="rb arr a${d} ${good.indexOf(d) >= 0 ? 'good' : ''}" data-a="p" data-d="${d}">${lab[d]}</button>`;
      h += `<div class="rcap">👉 ×${G.roles.p}</div>`;
    }
    const others = ['b', 's', 'g', 'r', 'k', 'm', 'c'].filter(k => G.roles[k] > 0 && Sim.canAssign(G, p, k));
    if (others.length) h += `<div class="rrow">${others.map(k => `<button class="rb ro" data-a="${k}"><span>${ROLE[k].ic}</span><small>${ROLE[k].nm} ×${G.roles[k]}</small></button>`).join('')}</div>`;
    if (!h) { toast(placeOk ? 'Этому пассажиру нечего поручить' : 'Здесь нельзя ставить табличку: подожди, пока он отойдёт', 2.5); SFX.deny(); return; }
    el.innerHTML = h;
    el.classList.add('on');
    radial = { p };
    SFX.click(); vibrate(8);
    el.querySelectorAll('.rb').forEach(b => {
      if (b.dataset.a === 'p') {
        b.addEventListener('pointerenter', () => { radial && (radial.preview = Sim.previewSign(G, p, +b.dataset.d)); });
        b.addEventListener('pointerleave', () => { radial && (radial.preview = null); });
      }
      b.addEventListener('click', e => {
        e.stopPropagation();
        const a = b.dataset.a;
        const ok = Sim.assign(G, p, a, a === 'p' ? +b.dataset.d : undefined);
        if (!ok) SFX.deny();
        closeRadial();
        if (ok && tut && tut.step === 2) tutNext();
      });
    });
    positionRadial();
    if (tut && tut.step === 1) tutNext();
  }
  function positionRadial() {
    if (!radial) return;
    const p = radial.p;
    if (p.state === 'saved' || p.state === 'lost') { closeRadial(); return; }
    const pos = Sim.posOf(p);
    const s = R3.project(pos.x, pos.y, 0.45);
    const el = $('#radial');
    const st = $('#stage');
    const x = Math.max(80, Math.min(st.clientWidth - 80, s.x));
    const y = Math.max(80, Math.min(st.clientHeight - 130, s.y));
    el.style.left = x + 'px'; el.style.top = y + 'px';
  }
  function closeRadial() { radial = null; const el = $('#radial'); if (el) { el.classList.remove('on'); el.innerHTML = ''; } }

  // ---------- обучение на первой станции ----------
  function tutStart() { tut.step = 0; tut.freeze = true; coach('Пассажиры выходят из поезда и <b>идут сами</b>, как лемминги. Упёрлись в стену — поворачивают, дошли до края — уехали обратно. Доведи их до зелёного <b>ВЫХОДА</b>.', 'Понятно', () => { tut.step = 0.5; tut.freeze = false; hideCoach(); }); }
  function tutFrame() {
    if (tut.step === 0.5) {
      // ждём первого пассажира, который идёт к поезду и уже поднялся наверх
      const p = G.pax.find(q => q.state === 'walk' && fates.get(q.id) === 'lost' && G.t - q.born > 0.8 && Sim.placeable(G, ...Sim.nearTile(q)) && tutGoodDirs(q).length);
      if (p) { tut.target = p; tut.step = 1; tut.freeze = true; coach('Видишь <b style="color:#ff6b6b">красный значок</b>? Этот пассажир свернул не туда и вернётся в поезд. <b>Коснись его.</b>', null); }
    }
    if (tut.step === 1 || tut.step === 2) {
      const pos = Sim.posOf(tut.target);
      const s = R3.project(pos.x, pos.y, 0.45);
      const hand = $('#coach-hand');
      hand.style.display = tut.step === 1 ? 'block' : 'none';
      hand.style.left = s.x + 'px'; hand.style.top = s.y + 'px';
      if (tut.step === 2 && !radial) { tut.step = 1; coach('Коснись пассажира с красным значком.', null); }
    }
  }
  function tutGoodDirs(p) {
    const res = [];
    for (let d = 0; d < 4; d++) if (Sim.previewSign(G, p, d).fate === 'exit') res.push(d);
    return res;
  }
  function tutNext() {
    if (tut.step === 1) { tut.step = 2; coach('Время остановлено. Выбери <b>стрелку к выходу</b> (она светится зелёным). Пассажир поставит на пол табличку и пойдёт по ней, а за ним повернут и остальные.', null, null, true); return; }
    if (tut.step === 2) {
      tut.step = 3; tut.freeze = false; $('#coach-hand').style.display = 'none';
      coach('Отлично! Табличка останется до конца станции. Теперь сам: касайся пассажиров с <b style="color:#ff6b6b">!</b>. Внизу видно, сколько ролей осталось.', 'Играть', () => { hideCoach(); tut = null; });
    }
  }
  function coach(html, btn, cb, top) {
    const c = $('#coach');
    c.innerHTML = `<div class="coach-card ${top ? 'top' : ''}"><div>${html}</div>${btn ? `<button class="btn primary">${btn}</button>` : ''}</div><div id="coach-hand">👆</div>`;
    c.classList.add('on');
    c.classList.toggle('block', !!btn);
    if (btn) c.querySelector('.btn').onclick = e => { e.stopPropagation(); SFX.click(); cb && cb(); };
  }
  function pulseCoach() { const k = $('#coach .coach-card'); if (k) { k.classList.remove('shake'); void k.offsetWidth; k.classList.add('shake'); } SFX.deny(); }
  function hideCoach() { $('#coach').classList.remove('on'); $('#coach').innerHTML = ''; }

  // ---------- живая сцена в меню ----------
  let MR = null, MG = null, MA = null, menuRaf = 0, menuLast = 0;
  function menuResize() {
    if (!MR) return;
    const c = $('#menu3d');
    MR.resize(c.clientWidth, c.clientHeight, window.devicePixelRatio || 1);
  }
  function menuDemoStart() {
    try {
      if (!MR) MR = new Renderer3D($('#menu3d'), { quality: save.settings.quality || 'high' });
    } catch (e) { $('#menu3d').style.display = 'none'; return; }
    const pool = [1, 4, 9, 11, 13, 16];
    const l = LEVELS[pool[Math.floor(Math.random() * pool.length)] - 1];
    MG = Sim.createGame(l, { seed: (Math.random() * 1e9) | 0, rarePool: RARES.map(r => r.id), rareChance: 0.1 });
    MA = (l.botHint || []).map(a => Object.assign({ done: false }, a));
    MR.setAmbience(ambience());
    MR.setGame(MG);
    menuResize();
    MG._phase = 'intro'; MG._pt = 0;
    cancelAnimationFrame(menuRaf); menuLast = performance.now(); menuRaf = requestAnimationFrame(menuLoop);
  }
  function menuLoop(now) {
    if (current !== 'menu') return;
    const dt = Math.min(0.05, (now - menuLast) / 1000); menuLast = now;
    MG._pt += dt;
    if (MG._phase === 'intro' && MG._pt > 1.4) { MG._phase = 'play'; MG._pt = 0; }
    if (MG._phase === 'play') {
      let left = dt;
      while (left > 0) {
        const d = Math.min(1 / 60, left); left -= d;
        for (const a of MA) {
          if (a.done || MG.t < a.after) continue;
          for (const p of MG.pax) if (p.state === 'walk' && !p.role && p.cx === a.x && p.cy === a.y && p.prog < 0.35) { if (Sim.assign(MG, p, a.role, a.dir)) { a.done = true; break; } }
        }
        Sim.step(MG, d); MG.events.length = 0;
      }
      if (MG.ended) { MG._phase = 'outro'; MG._pt = 0; }
    }
    if (MG._phase === 'outro' && MG._pt > 2) { menuDemoStart(); return; }
    MR.render({ time: now / 1000, dt, phase: MG._phase, phaseT: MG._pt, fates: null, rares: RARES, camOrbit: true });
    menuRaf = requestAnimationFrame(menuLoop);
  }

  // ---------- пауза ----------
  $('#btn-pause').addEventListener('click', () => { if (phase === 'play' || phase === 'intro') { paused = true; SFX.click(); openModal('m-pause'); } });
  $('#p-resume').onclick = () => { closeModal('m-pause'); paused = false; lastT = performance.now(); };
  $('#p-restart').onclick = () => { closeModal('m-pause'); restartCurrent(); };
  $('#p-exit').onclick = () => { closeModal('m-pause'); exitGame(); };
  $('#p-hint').onclick = () => {
    closeModal('m-pause'); paused = false; lastT = performance.now();
    const hs = ctxG.level.botHint || [];
    if (!hs.length) { toast('Для этой станции подсказки нет', 2); return; }
    hintUntil = performance.now() / 1000 + 6;
    toast('Жёлтые метки: где поставить роли. Стрелка у 👉 — направление.', 4);
  };
  function restartCurrent() {
    if (ctxG.mode === 'shift') { startShiftStage(); return; }
    startLevel(ctxG.level, ctxG.replay ? { mode: 'level', replay: ctxG.replay, rush: ctxG.rush } : freshOpts());
  }
  function exitGame() {
    cancelAnimationFrame(rafId); G = null; closeRadial(); hideCoach(); tut = null; ambientStop();
    if (ctxG && ctxG.replay) { show('map'); return; }
    if (ctxG && ctxG.mode === 'shift') { shiftOver(true); return; }
    show(ctxG && ctxG.mode === 'level' ? 'map' : 'menu');
  }

  // ---------- конец уровня ----------
  function freshOpts() { return { mode: ctxG.mode, rush: ctxG.rush, stage: ctxG.stage, needOverride: ctxG.needOverride, mods: ctxG.origMods }; }
  function finishLevel() {
    const l = ctxG.level;
    const res = Sim.result(G, ctxG.need, ctxG.good, ctxG.combo);
    ambientStop();
    if (ctxG.replay) {
      $('#result-card').innerHTML = `<h2 class="res-title">Повтор окончен</h2><div class="stat"><span>Вышли</span><b>${res.saved} из ${res.n}</b></div><div class="stat"><span>Очки</span><b>${fmt(res.score)}</b></div>
        <div class="btn-row"><button class="btn" id="r-map">Схема</button><button class="btn primary" id="r-retry">Играть</button></div>`;
      openModal('m-result');
      $('#r-map').onclick = () => { closeModal('m-result'); exitGame(); };
      $('#r-retry').onclick = () => { closeModal('m-result'); startLevel(l, { mode: 'level' }); };
      return;
    }
    save.stats.saved += res.saved;
    if (res.win) { save.stats.wins++; if (ctxG.rush) save.stats.rushWins++; }
    if (save.stats.maxCombo === undefined || res.maxCombo > save.stats.maxCombo) save.stats.maxCombo = res.maxCombo;
    if (res.win && res.lost === 0) save.stats.cleanWin = true;
    const newRares = res.rares.filter(id => !save.album[id]);
    for (const id of res.rares) save.album[id] = (save.album[id] || 0) + 1;
    if (ctxG.mode === 'daily') { checkAch(); return finishDaily(res, newRares); }
    if (ctxG.mode === 'weekly') { checkAch(); return finishWeekly(res, newRares); }
    if (ctxG.mode === 'shift') { checkAch(); return finishShift(res, newRares); }
    const s = lv(l.id);
    const wasBest = s.best;
    const secretHit = Sim.secretOk(l.secret, G, res) && !ctxG.rush;
    const firstWin = res.win && !s.done;
    if (res.win) {
      s.done = true; s.stars = Math.max(s.stars, res.stars); s.best = Math.max(s.best, res.score);
      if (secretHit) s.secret = true;
      if (ctxG.rush) s.rush = true;
      save.streak++; save.bestStreak = Math.max(save.bestStreak, save.streak);
      if (l.id === 1) save.tutDone = true;
      const rp = save.replays[l.id];
      if (!rp || res.score > rp.score) save.replays[l.id] = { seed: ctxG.seed, rarePool: ctxG.rarePool, mods: Object.assign({}, ctxG.origMods, ctxG.rush ? { rush: true } : {}), rush: !!ctxG.rush, log: G.log.slice(0, 400), score: res.score };
    } else {
      save.streak = 0;
    }
    const newAch = checkAch();
    persist();
    if (res.win) { SFX.win(); vibrate(60); } else { SFX.fail(); vibrate([80, 60, 80]); }
    const next = LEVELS[LEVELS.indexOf(l) + 1];
    const nextOk = next && levelUnlocked(next);
    const lineJustUnlocked = LINES.find(ln => ln.unlock && totalStars() >= ln.unlock && totalStars() - (res.win ? Math.max(0, res.stars - 0) : 0) < ln.unlock);
    const card = $('#result-card');
    card.innerHTML = `
      <h2 class="res-title">${res.win ? (res.stars === 3 ? 'Идеальная смена!' : 'Станция закрыта!') : 'Не хватило пассажиров'}</h2>
      <div class="result-stars"><span>★</span><span>★</span><span>★</span></div>
      ${res.win && res.score > wasBest && wasBest > 0 ? '<div class="newbest">Новый рекорд!</div>' : ''}
      <div class="stat"><span>Вышли</span><b>${res.saved} из ${res.n} (нужно ${ctxG.need})</b></div>
      <div class="stat"><span>Почти все вышли (★)</span><b>${res.s2 ? '✔' : res.win ? ctxG.good + '+' : '—'}</b></div>
      <div class="stat"><span>Лучший поток (★ от ×${ctxG.combo})</span><b>${res.maxCombo}${res.s3 ? ' ✔' : ''}</b></div>
      <div class="stat"><span>Очки${ctxG.rush ? ' (час пик ×2)' : ''}</span><b>${fmt(res.score)}</b></div>
      <div class="stat"><span>Секретная цель</span><b>${secretHit ? '🔍 Найдена!' : s.secret ? '✔ ранее' : res.win && !ctxG.rush ? '✖' : '—'}</b></div>
      ${!ctxG.rush && res.win && firstWin ? `<div class="hint">Секретная цель открыта: ${Sim.secretText(l.secret)}</div>` : ''}
      ${newRares.length ? `<div class="newrare">Новые в альбоме:<br>${newRares.map(id => { const r = RARES.find(x => x.id === id); return `<span class="e">${r.e}</span> ${r.name}`; }).join('<br>')}</div>` : ''}
      ${!res.win ? `<div class="hint">${failTip(res)}</div>` : ''}
      ${lineJustUnlocked && res.win ? `<div class="newrare">🚇 Открыта новая ветка: <b>${lineJustUnlocked.name}</b>!</div>` : ''}
      ${res.stars === 3 && res.win ? `<div class="newrare">Значок станции «${l.name}» в коллекции</div>` : ''}
      ${newAch.length ? `<div class="newrare">🏆 ${newAch.map(a => a.nm).join(', ')}</div>` : ''}
      ${save.replays[l.id] ? '<button class="btn big" id="r-replay">▶ Посмотреть лучшее прохождение</button>' : ''}
      <div class="btn-row">
        <button class="btn" id="r-map">Схема</button>
        <button class="btn" id="r-retry">Заново</button>
        ${res.win && nextOk ? '<button class="btn primary" id="r-next">Дальше</button>' : ''}
      </div>`;
    openModal('m-result');
    animStars(res.stars);
    $('#r-map').onclick = () => { closeModal('m-result'); exitGame(); };
    $('#r-retry').onclick = () => { closeModal('m-result'); startLevel(l, freshOpts()); };
    const rb = $('#r-replay'); if (rb) rb.onclick = () => { closeModal('m-result'); const rp = save.replays[l.id]; startLevel(l, { mode: 'level', rush: rp.rush, replay: rp }); };
    const nb = $('#r-next'); if (nb) nb.onclick = () => { closeModal('m-result'); openIntro(next); };
  }
  function failTip(res) {
    if (res.lost > res.n / 2) return 'Многие уехали обратно. Ставь таблички на пути тех, у кого красный «!».';
    if (res.saved + res.lost < res.n) return 'Не успели до закрытия. Попробуй ⏩ ускорение и Спринтера, а турникеты подпирай Стойкой.';
    return 'Подсказка есть в меню паузы: 💡 покажет, где поставить роли.';
  }
  function animStars(n) {
    const sp = $$('#result-card .result-stars span');
    sp.forEach((s, i) => setTimeout(() => { s.classList.add('show'); if (i < n) { s.classList.add('on'); SFX.star(i); vibrate(20); } }, 250 + i * 320));
  }

  // ---------- станция дня ----------
  const DAILY_MODS = [
    { name: 'Обычный день', mods: {} },
    { name: 'Час пик', mods: { rush: true } },
    { name: 'Капризные турникеты', mods: { gateOpenMul: 0.7 } },
    { name: 'Ленивый поток', mods: { spawnMul: 1.25 } },
    { name: 'Редкие гости', mods: { rareMul: 3 } }
  ];
  function dailyPick() {
    const k = todayKey(), seed = k.split('-').join('') | 0;
    const R = Sim.rng(seed * 2654435761 % 4294967296);
    R(); R();
    const l = LEVELS[Math.floor(R() * LEVELS.length)];
    const m = DAILY_MODS[Math.floor(R() * DAILY_MODS.length)];
    return { l, m, k };
  }
  $('#btn-daily').addEventListener('click', () => {
    if (doneCount() < 2) { SFX.deny(); toastMenu('Пройди 2 станции, чтобы открыть станцию дня'); return; }
    SFX.click();
    const { l, m, k } = dailyPick();
    const line = LINES.find(x => x.id === l.line);
    const played = save.daily.date === k;
    $('#confirm-card').innerHTML = `
      <div class="intro-line"><i style="background:${line.color}"></i>Станция дня • ${k.split('-').reverse().join('.')}</div>
      <h2>${l.name}</h2>
      <div class="facts"><div class="fact"><b>${m.name}</b><span>условия дня</span></div><div class="fact"><b>${played ? fmt(save.daily.best) : '—'}</b><span>твой результат</span></div></div>
      <div class="roles-row">${rolesHtml(l.roles)}</div>
      <div class="hint">Здесь нельзя проиграть: считаются только очки. Играй сколько хочешь, в зачёт идёт лучший результат. Заходи каждый день, чтобы не прервать серию.</div>
      <button class="btn big primary" id="d-go">Играть</button>
      ${played ? '<button class="btn big" id="d-share">Поделиться результатом</button>' : ''}
      <button class="btn big" id="d-close">Назад</button>`;
    openModal('m-confirm');
    $('#d-go').onclick = () => { closeModal('m-confirm'); startLevel(l, { mode: 'daily', mods: m.mods, rush: !!m.mods.rush }); };
    $('#d-close').onclick = () => closeModal('m-confirm');
    const sh = $('#d-share'); if (sh) sh.onclick = () => shareDaily();
  });
  function finishDaily(res, newRares) {
    const k = todayKey();
    if (save.daily.date !== k) {
      const y = new Date(); y.setDate(y.getDate() - 1);
      save.daily.days = save.daily.last === todayKey(y) ? save.daily.days + 1 : 1;
      save.daily.last = k; save.daily.date = k; save.daily.best = 0;
    }
    const nb = res.score > save.daily.best;
    save.daily.best = Math.max(save.daily.best, res.score);
    persist();
    SFX.win();
    $('#result-card').innerHTML = `
      <h2 class="res-title">Станция дня</h2>
      ${nb ? '<div class="newbest">Лучший результат за сегодня!</div>' : ''}
      <div class="stat"><span>Очки</span><b>${fmt(res.score)}</b></div>
      <div class="stat"><span>Вышли</span><b>${res.saved} из ${res.n}</b></div>
      <div class="stat"><span>Лучший поток</span><b>×${Sim.comboMult(res.maxCombo)} (${res.maxCombo} подряд)</b></div>
      <div class="stat"><span>Лучшее за сегодня</span><b>${fmt(save.daily.best)}</b></div>
      <div class="stat"><span>Дней подряд</span><b>🔥 ${save.daily.days}</b></div>
      ${newRares.length ? `<div class="newrare">Новые в альбоме: ${newRares.map(id => RARES.find(x => x.id === id).e).join(' ')}</div>` : ''}
      <div class="btn-row"><button class="btn" id="r-menu">Меню</button><button class="btn" id="r-again">Ещё раз</button><button class="btn primary" id="r-share">Поделиться</button></div>`;
    openModal('m-result');
    $('#r-menu').onclick = () => { closeModal('m-result'); cancelAnimationFrame(rafId); G = null; show('menu'); };
    $('#r-again').onclick = () => { closeModal('m-result'); startLevel(ctxG.level, freshOpts()); };
    $('#r-share').onclick = () => shareDaily();
  }
  function shareDaily() {
    const { l, m, k } = dailyPick();
    const text = `🚇 Пассажиры — станция дня ${k.split('-').reverse().join('.')}\n${l.name} (${m.name})\nМой результат: ${fmt(save.daily.best)} очков 🔥 ${save.daily.days} дн. подряд\nСможешь больше?`;
    try {
      if (window.AndroidBridge && window.AndroidBridge.share) { window.AndroidBridge.share(text); return; }
      if (navigator.share) { navigator.share({ text }).catch(() => {}); return; }
      navigator.clipboard.writeText(text).then(() => toastMenu('Результат скопирован'));
    } catch (e) { toastMenu('Не получилось поделиться'); }
  }
  function toastMenu(t) {
    let el = $('#menu-toast');
    if (!el) { el = document.createElement('div'); el.id = 'menu-toast'; el.className = 'toast'; el.style.cssText = 'position:fixed;top:auto;bottom:90px;z-index:99'; document.body.appendChild(el); }
    el.textContent = t; el.classList.add('on'); clearTimeout(el._h); el._h = setTimeout(() => el.classList.remove('on'), 2200);
  }

  // ---------- смена (рогалик) ----------
  const UPGRADES = [
    { id: 'p', ic: '👉', nm: '+1 Указатель', d: 'На каждой станции смены', apply: m => { m.extraRoles.p++; } },
    { id: 'b', ic: '🚧', nm: '+1 Стойка', d: 'На каждой станции смены', apply: m => { m.extraRoles.b++; } },
    { id: 's', ic: '⚡', nm: '+1 Спринтер', d: 'На каждой станции смены', apply: m => { m.extraRoles.s++; } },
    { id: 'g', ic: '😤', nm: '+1 Ворчун', d: 'Пригодится на ночной ветке', apply: m => { m.extraRoles.g++; } },
    { id: 'time', ic: '⏱️', nm: 'Поздний закрыватель', d: 'Станции закрываются на 15% позже', apply: m => { m.timeMul *= 1.15; } },
    { id: 'gate', ic: '🚪', nm: 'Добрые турникеты', d: 'Открыты на 25% дольше', apply: m => { m.gateOpenMul *= 1.25; } },
    { id: 'rare', ic: '💎', nm: 'Удачливый день', d: 'Редкие пассажиры вдвое чаще', apply: m => { m.rareMul *= 2; } },
    { id: 'combo', ic: '🌊', nm: 'Широкий поток', d: 'Окно потока +0,5 с', apply: m => { m.comboWindowAdd += 0.5; } },
    { id: 'calm', ic: '🧘', nm: 'Спокойная платформа', d: 'Пассажиры выходят из вагона реже', apply: m => { m.spawnMul *= 1.12; m.timeMul *= 1.05; } },
    { id: 'ctrl', ic: '🎫', nm: 'Ленивые контролёры', d: 'Ходят вдвое медленнее', apply: m => { m.ctrlMul *= 0.5; } },
    { id: 'score', ic: '💰', nm: 'Премия', d: 'Очки ×1,25 до конца смены', apply: m => { m.scoreMul *= 1.25; } }
  ];
  let SH = null;
  $('#btn-shift').addEventListener('click', () => {
    if (doneCount() < 4) { SFX.deny(); toastMenu('Пройди 4 станции, чтобы открыть смену'); return; }
    SFX.click();
    $('#confirm-card').innerHTML = `
      <h2>Смена</h2>
      <div class="hint">Станции идут одна за другой, и каждая чуть сложнее. После каждой выбираешь одно улучшение из трёх. Один провал, и смена окончена.</div>
      <div class="facts"><div class="fact"><b>${save.shift.bestStage || 0}</b><span>рекорд станций</span></div><div class="fact"><b>${fmt(save.shift.best || 0)}</b><span>рекорд очков</span></div></div>
      <button class="btn big primary" id="s-go">Начать смену</button>
      <button class="btn big" id="s-close">Назад</button>`;
    openModal('m-confirm');
    $('#s-go').onclick = () => { closeModal('m-confirm'); SH = { stage: 1, score: 0, mods: { timeMul: 1, gateOpenMul: 1, rareMul: 1, comboWindowAdd: 0, spawnMul: 1, ctrlMul: 1, extraRoles: { p: 0, b: 0, s: 0, g: 0, r: 0 }, scoreMul: 1 }, ups: [], used: [], R: Math.random }; startShiftStage(true); };
    $('#s-close').onclick = () => closeModal('m-confirm');
  });
  function startShiftStage(newPick) {
    if (newPick || !SH.level) {
      const maxLine = SH.stage <= 3 ? 1 : SH.stage <= 6 ? 2 : SH.stage <= 9 ? 3 : SH.stage <= 12 ? 4 : SH.stage <= 15 ? 5 : 6;
      let pool = LEVELS.filter(l => l.line <= maxLine && SH.used.indexOf(l.id) < 0);
      if (!pool.length) { SH.used = []; pool = LEVELS.filter(l => l.line <= maxLine); }
      SH.level = pool[Math.floor(Math.random() * pool.length)];
      SH.used.push(SH.level.id);
      SH.rush = SH.stage >= 4 && SH.level.rushOk && Math.random() < 0.3;
    }
    const l = SH.level;
    const mods = JSON.parse(JSON.stringify(SH.mods));
    // трудность растёт
    if (SH.stage >= 3) mods.spawnMul *= 0.9;
    if (SH.stage >= 6) mods.timeMul *= 0.9;
    if (SH.stage >= 9) mods.gateOpenMul *= 0.85;
    const need = SH.rush ? l.rushNeed : Math.min(l.good, Math.ceil(l.need * (1 + 0.03 * (SH.stage - 1))));
    startLevel(l, { mode: 'shift', stage: SH.stage, mods, rush: SH.rush, needOverride: need });
  }
  function finishShift(res, newRares) {
    persist();
    if (!res.win) { SFX.fail(); vibrate([80, 60, 80]); SH.score += res.score; return shiftOver(false, res); }
    SFX.win();
    SH.score += res.score;
    const picks = [];
    const pool = UPGRADES.filter(u => !(u.id === 'g' && SH.stage < 6) && !(u.id === 'ctrl' && SH.stage < 6));
    while (picks.length < 3) { const u = pool[Math.floor(Math.random() * pool.length)]; if (picks.indexOf(u) < 0) picks.push(u); }
    $('#shift-card').innerHTML = `
      <h2>Станция ${SH.stage} пройдена!</h2>
      <div class="stat"><span>${ctxG.level.name}</span><b>${res.saved}/${res.n} • +${fmt(res.score)}</b></div>
      <div class="stat"><span>Очки смены</span><b>${fmt(SH.score)}</b></div>
      ${newRares.length ? `<div class="newrare">Новые в альбоме: ${newRares.map(id => RARES.find(x => x.id === id).e).join(' ')}</div>` : ''}
      <p class="muted" style="margin:12px 0 4px">Выбери улучшение:</p>
      ${picks.map((u, i) => `<button class="upg" data-i="${i}"><span class="ic">${u.ic}</span><span><b>${u.nm}</b><span>${u.d}</span></span></button>`).join('')}
      ${SH.ups.length ? `<p class="muted small">Уже взято: ${SH.ups.map(u => u.ic).join(' ')}</p>` : ''}`;
    openModal('m-shift');
    $$('#shift-card .upg').forEach(b => b.onclick = () => {
      const u = picks[+b.dataset.i]; u.apply(SH.mods); SH.ups.push(u); SFX.assign();
      closeModal('m-shift'); SH.stage++; startShiftStage(true);
    });
  }
  function shiftOver(quit, res) {
    const stages = SH.stage - 1;
    const nbS = stages > (save.shift.bestStage || 0), nbP = SH.score > (save.shift.best || 0);
    save.shift.bestStage = Math.max(save.shift.bestStage || 0, stages);
    save.shift.best = Math.max(save.shift.best || 0, SH.score);
    persist();
    $('#result-card').innerHTML = `
      <h2 class="res-title">Смена окончена</h2>
      ${nbS || nbP ? '<div class="newbest">Новый рекорд смены!</div>' : ''}
      ${res ? `<div class="stat"><span>${ctxG.level.name}</span><b>${res.saved} из ${res.n} (нужно ${ctxG.need})</b></div>` : ''}
      <div class="stat"><span>Пройдено станций</span><b>${stages}</b></div>
      <div class="stat"><span>Очки смены</span><b>${fmt(SH.score)}</b></div>
      <div class="stat"><span>Улучшения</span><b>${SH.ups.map(u => u.ic).join(' ') || '—'}</b></div>
      <div class="stat"><span>Рекорд</span><b>${save.shift.bestStage} ст. • ${fmt(save.shift.best)}</b></div>
      <div class="btn-row"><button class="btn" id="r-menu">Меню</button><button class="btn primary" id="r-again">Новая смена</button></div>`;
    openModal('m-result');
    $('#r-menu').onclick = () => { closeModal('m-result'); cancelAnimationFrame(rafId); G = null; show('menu'); };
    $('#r-again').onclick = () => { closeModal('m-result'); $('#btn-shift').click(); };
    void quit;
  }

  // ---------- атмосфера: время суток, сезон, объявления, фон ----------
  function ambience() {
    const d = new Date(), h = d.getHours(), m = d.getMonth();
    const tod = h >= 6 && h < 10 ? 'morning' : h >= 10 && h < 18 ? 'day' : h >= 18 && h < 22 ? 'evening' : 'night';
    return { tod, winter: m === 11 || m <= 1 || (ctxG && ctxG.winter) };
  }
  function announce(name) {
    // «дин-дон» как в метро и подпись
    tone(659, 0.35, 'sine', 0.08, null, 0.2); tone(523, 0.5, 'sine', 0.08, null, 0.55);
    setTimeout(() => { if (current === 'game' && performance.now() - lastToastAt > 2000) toast(`Станция «${name}». Осторожно, двери открываются`, 2.2); }, 300);
    try {
      if (save.settings.sound && window.speechSynthesis && window.SpeechSynthesisUtterance) {
        const u = new SpeechSynthesisUtterance('Станция ' + name);
        u.lang = 'ru-RU'; u.rate = 1.05; u.volume = 0.6;
        speechSynthesis.cancel(); speechSynthesis.speak(u);
      }
    } catch (e) { /* нет синтеза речи */ }
  }
  let amb = null;
  function ambientStart() {
    ambientStop();
    const ac = audio(); if (!ac) return;
    try {
      const len = ac.sampleRate * 2, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
      let last = 0; for (let i = 0; i < len; i++) { last = (last + (Math.random() * 2 - 1) * 0.02) * 0.995; d[i] = last; }
      const src = ac.createBufferSource(); src.buffer = buf; src.loop = true;
      const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 220;
      const g = ac.createGain(); g.gain.value = 0.0001; g.gain.exponentialRampToValueAtTime(0.5, ac.currentTime + 1.5);
      src.connect(f); f.connect(g); g.connect(ac.destination); src.start();
      amb = { src, g };
    } catch (e) { amb = null; }
  }
  function ambientStop() {
    if (!amb) return;
    try { amb.g.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + 0.4); const s = amb.src; setTimeout(() => { try { s.stop(); } catch (e) { /* уже */ } }, 500); } catch (e) { /* нет */ }
    amb = null;
  }

  // ---------- достижения ----------
  const ACH = [
    { id: 'first', ic: '🚇', nm: 'Первая смена', d: 'Пройти любую станцию', ok: () => save.stats.wins >= 1 },
    { id: 'perfect', ic: '⭐', nm: 'Идеально', d: 'Три звезды на станции', ok: () => LEVELS.some(l => lv(l.id).stars === 3) },
    { id: 'clean', ic: '🧘', nm: 'Никто не уехал', d: 'Пройти станцию без потерь', ok: () => !!save.stats.cleanWin },
    { id: 'combo', ic: '🌊', nm: 'Поток ×5', d: 'Десять выходов подряд', ok: () => (save.stats.maxCombo || 0) >= 10 },
    { id: 'thousand', ic: '👥', nm: 'Тысяча пассажиров', d: 'Вывести 1000 человек', ok: () => save.stats.saved >= 1000 },
    { id: 'rush', ic: '🔥', nm: 'Повелитель часа пик', d: 'Пять побед в час пик', ok: () => save.stats.rushWins >= 5 },
    { id: 'collector', ic: '📒', nm: 'Коллекционер', d: '10 редких пассажиров в альбоме', ok: () => Object.keys(save.album).length >= 10 },
    { id: 'album', ic: '👑', nm: 'Весь альбом', d: 'Собрать всех редких пассажиров', ok: () => Object.keys(save.album).length >= RARES.length },
    { id: 'detective', ic: '🔍', nm: 'Сыщик', d: '10 секретных целей', ok: () => secretCount() >= 10 },
    { id: 'shift5', ic: '⏱️', nm: 'Длинная смена', d: 'Пройти 5 станций в Смене', ok: () => (save.shift.bestStage || 0) >= 5 },
    { id: 'shift10', ic: '🏅', nm: 'Ветеран смены', d: 'Пройти 10 станций в Смене', ok: () => (save.shift.bestStage || 0) >= 10 },
    { id: 'daily7', ic: '📅', nm: 'Неделя подряд', d: 'Станция дня 7 дней подряд', ok: () => (save.daily.days || 0) >= 7 },
    { id: 'event', ic: '🎪', nm: 'Участник события', d: 'Сыграть в событие недели', ok: () => (save.weekly.done || []).length >= 1 },
    { id: 'metro2', ic: '🕶️', nm: 'Метро-2 существует', d: 'Открыть секретную линию', ok: () => lineUnlocked(LINES.find(l => l.secrets)) },
    { id: 'allstars', ic: '🏆', nm: 'Отличник', d: 'Три звезды на всех станциях', ok: () => LEVELS.every(l => lv(l.id).stars === 3) }
  ];
  for (const ln of LINES) ACH.splice(ACH.length - 1, 0, { id: 'line' + ln.id, ic: '🟢', col: ln.color, nm: ln.short, d: 'Пройти все станции линии', ok: () => LEVELS.filter(l => l.line === ln.id).every(l => lv(l.id).done) });
  function checkAch() {
    const got = [];
    for (const a of ACH) if (!save.ach[a.id] && a.ok()) { save.ach[a.id] = Date.now(); got.push(a); }
    if (got.length) persist();
    return got;
  }

  // ---------- событие недели ----------
  const EVENTS = [
    { id: 'repair', nm: 'Неделя ремонта', d: 'Турникеты капризничают, а Ворчунов выдают больше.', lvl: 'Динамо', mods: { gateOpenMul: 0.75, extraRoles: { g: 1, b: 1 } } },
    { id: 'ny', nm: 'Новогодняя ночь', d: 'Снег, Дед Мороз и редкие гости втрое чаще.', lvl: 'Измайловская', mods: { rareMul: 3 }, winter: true },
    { id: 'football', nm: 'Футбольный матч', d: 'Болельщики едут на стадион: толпа вдвое больше.', lvl: 'Динамо', mods: { rush: true } },
    { id: 'night', nm: 'Ночное метро', d: 'Последние поезда: станция закрывается раньше.', lvl: 'Маяковская', mods: { timeMul: 0.85, extraRoles: { s: 1 } } },
    { id: 'fest', nm: 'Музыкальный фестиваль', d: 'Музыканты в каждом вагоне.', lvl: 'Площадь Революции', mods: { extraRoles: { m: 3 } } },
    { id: 'tourist', nm: 'Туристический сезон', d: 'Экскурсоводы на работе, туристы повсюду.', lvl: 'Арбатская', mods: { extraRoles: { k: 1 } } }
  ];
  function weekKey(d) {
    d = d || new Date();
    const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day);
    const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
    return t.getUTCFullYear() + '-W' + Math.ceil(((t - y0) / 86400000 + 1) / 7);
  }
  function weekEvent() {
    const k = weekKey(), n = k.split('-W').map(Number);
    const ev = EVENTS[(n[0] * 53 + n[1]) % EVENTS.length];
    const l = LEVELS.find(x => x.name === ev.lvl) || LEVELS[0];
    return { ev, l, k };
  }
  function openWeekly() {
    if (doneCount() < 6) { SFX.deny(); toastMenu('Событие недели откроется после 6 станций'); return; }
    SFX.click();
    const { ev, l, k } = weekEvent();
    const mine = save.weekly.key === k ? save.weekly.best : 0;
    $('#confirm-card').innerHTML = `
      <div class="intro-line">Событие недели • ${k.split('-W')[1]}-я неделя</div>
      <h2>${ev.nm}</h2>
      <p>${ev.d}</p>
      <div class="facts"><div class="fact"><b>${l.name}</b><span>станция</span></div><div class="fact"><b>${mine ? fmt(mine) : '—'}</b><span>твой рекорд недели</span></div></div>
      <div class="hint">Как и в станции дня, проиграть нельзя: считаются очки. Событие меняется каждый понедельник.</div>
      <button class="btn big gold" id="w-go">Играть</button>
      <button class="btn big" id="w-close">Назад</button>`;
    openModal('m-confirm');
    $('#w-go').onclick = () => { closeModal('m-confirm'); startLevel(l, { mode: 'weekly', mods: ev.mods, rush: !!ev.mods.rush, winter: ev.winter }); };
    $('#w-close').onclick = () => closeModal('m-confirm');
  }
  function finishWeekly(res, newRares) {
    const { ev, k } = weekEvent();
    if (save.weekly.key !== k) { save.weekly.key = k; save.weekly.best = 0; }
    if ((save.weekly.done || []).indexOf(k) < 0) save.weekly.done = (save.weekly.done || []).concat(k).slice(-20);
    const nb = res.score > save.weekly.best;
    save.weekly.best = Math.max(save.weekly.best, res.score);
    checkAch(); persist(); SFX.win();
    $('#result-card').innerHTML = `
      <h2 class="res-title">${ev.nm}</h2>
      ${nb ? '<div class="newbest">Рекорд недели!</div>' : ''}
      <div class="stat"><span>Очки</span><b>${fmt(res.score)}</b></div>
      <div class="stat"><span>Вышли</span><b>${res.saved} из ${res.n}</b></div>
      <div class="stat"><span>Рекорд недели</span><b>${fmt(save.weekly.best)}</b></div>
      ${newRares.length ? `<div class="newrare">Новые в альбоме: ${newRares.map(id => RARES.find(x => x.id === id).e).join(' ')}</div>` : ''}
      <div class="btn-row"><button class="btn" id="r-menu">Меню</button><button class="btn primary" id="r-again">Ещё раз</button></div>`;
    openModal('m-result');
    $('#r-menu').onclick = () => { closeModal('m-result'); cancelAnimationFrame(rafId); G = null; show('menu'); };
    $('#r-again').onclick = () => { closeModal('m-result'); startLevel(ctxG.level, freshOpts()); };
  }

  // ---------- схема метро ----------
  // Схематичные трассы линий в координатах 0..100. Кольцо – окружность.
  const SCHEME = {
    1: [[78, 6], [66, 22], [56, 38], [50, 50], [44, 62], [32, 80]],
    3: [[18, 6], [32, 22], [42, 36], [50, 50], [56, 64], [70, 88]],
    4: [[6, 56], [26, 52], [42, 50], [58, 47], [76, 42], [96, 36]],
    5: [[60, 4], [56, 22], [53, 38], [51, 52], [48, 70], [44, 94]],
    6: [[10, 20], [22, 32], [36, 44], [52, 56], [68, 68], [88, 84]],
    7: [[22, 70], [36, 64], [50, 58], [64, 60], [80, 72]]
  };
  function along(pts, t) {
    const seg = []; let L = 0;
    for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(d); L += d; }
    let need = t * L;
    for (let i = 0; i < seg.length; i++) {
      if (need <= seg[i]) { const k = need / seg[i]; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k]; }
      need -= seg[i];
    }
    return pts[pts.length - 1];
  }
  function stationPos(l) {
    const inLine = LEVELS.filter(x => x.line === l.line), i = inLine.indexOf(l), n = inLine.length;
    if (l.line === 2) { const a = -Math.PI / 2 + i / n * Math.PI * 2; return [50 + Math.cos(a) * 24, 50 + Math.sin(a) * 24]; }
    return along(SCHEME[l.line], (i + 0.5) / n);
  }
  let mapMode = 'scheme';
  function renderScheme() {
    const S = 10; // 100 условных единиц → 1000 px
    let lines = '', dots = '', labels = '';
    for (const line of LINES) {
      const un = lineUnlocked(line);
      if (line.secrets && !un) continue;
      const op = un ? 1 : 0.28;
      if (line.id === 2) lines += `<circle cx="${50 * S}" cy="${50 * S}" r="${24 * S}" fill="none" stroke="${line.color}" stroke-width="10" opacity="${op}"/>`;
      else lines += `<polyline points="${SCHEME[line.id].map(p => p[0] * S + ',' + p[1] * S).join(' ')}" fill="none" stroke="${line.color}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" opacity="${op}" ${line.secrets ? 'stroke-dasharray="14 10"' : ''}/>`;
    }
    for (const l of LEVELS) {
      const line = LINES.find(x => x.id === l.line);
      if (line.secrets && !lineUnlocked(line)) continue;
      const [x, y] = stationPos(l).map(v => v * S);
      const st = lv(l.id), un = levelUnlocked(l);
      dots += `<g class="sd ${un ? '' : 'lk'}" data-lvl="${l.id}"><circle cx="${x}" cy="${y}" r="17" fill="transparent"/><circle cx="${x}" cy="${y}" r="${st.done ? 9 : 7}" fill="${st.done ? line.color : '#fff'}" stroke="${line.color}" stroke-width="4"/>${st.stars === 3 ? `<text x="${x}" y="${y + 4}" text-anchor="middle" font-size="10" fill="#ffd34d">★</text>` : ''}</g>`;
      labels += `<text x="${x + 12}" y="${y - 8}" class="sl ${un ? '' : 'lk'}">${l.name.trim()}${st.stars ? ' ' + '★'.repeat(st.stars) : ''}</text>`;
    }
    return `<div class="scheme-wrap"><svg class="scheme" viewBox="0 0 ${100 * S} ${100 * S}" width="${100 * S}" height="${100 * S}">${lines}${dots}${labels}</svg></div>`;
  }

  // ---------- альбом ----------
  let albumTab = 'pax';
  function renderAlbum() {
    const got = Object.keys(save.album).length;
    const badges = LEVELS.filter(l => lv(l.id).stars === 3).length;
    const achN = ACH.filter(a => save.ach[a.id]).length;
    $('#album-count').textContent = albumTab === 'pax' ? got + '/' + RARES.length : albumTab === 'badge' ? badges + '/' + LEVELS.length : achN + '/' + ACH.length;
    let h = `<div class="seg"><button class="${albumTab === 'pax' ? 'on' : ''}" data-tab="pax">Пассажиры</button><button class="${albumTab === 'badge' ? 'on' : ''}" data-tab="badge">Значки</button><button class="${albumTab === 'ach' ? 'on' : ''}" data-tab="ach">Достижения</button></div>`;
    if (albumTab === 'pax') {
      h += '<p class="muted pad">Редкие пассажиры иногда попадаются в толпе. Выведи такого со станции, и он появится здесь.</p><div class="album-grid">' + RARES.map(r => {
        const has = save.album[r.id];
        const ln = LINES.find(x => x.id === r.line);
        return `<div class="rare ${has ? '' : 'locked'}"><div class="e">${r.e}</div><div class="n">${has ? r.name : '???'}</div><div class="d">${has ? r.d + (has > 1 ? ` (×${has})` : '') : (ln ? 'Встречается: ' + ln.short : 'Где угодно, очень редко')}</div></div>`;
      }).join('') + '</div>';
    } else if (albumTab === 'badge') {
      h += '<p class="muted pad">Значок станции дают за три звезды на ней.</p><div class="album-grid badges">' + LEVELS.map(l => {
        const ln = LINES.find(x => x.id === l.line), has = lv(l.id).stars === 3;
        if (ln.secrets && !lineUnlocked(ln)) return '';
        return `<div class="badge ${has ? '' : 'locked'}"><div class="bm" style="--c:${ln.color}">${has ? '★' : ''}</div><div class="n">${l.name.trim()}</div></div>`;
      }).join('') + '</div>';
    } else {
      h += '<div class="ach-list">' + ACH.map(a => `<div class="ach ${save.ach[a.id] ? '' : 'locked'}"><span class="ic" ${a.col ? `style="color:${a.col}"` : ''}>${a.col ? '●' : a.ic}</span><span><b>${a.nm}</b><small>${a.d}</small></span>${save.ach[a.id] ? '<em>✔</em>' : ''}</div>`).join('') + '</div>';
    }
    $('#album-body').innerHTML = h;
    $$('#album-body [data-tab]').forEach(b => b.addEventListener('click', () => { albumTab = b.dataset.tab; SFX.click(); renderAlbum(); }));
  }

  // ---------- экспорт и импорт сохранения ----------
  function exportSave() {
    const code = btoa(unescape(encodeURIComponent(JSON.stringify(save))));
    $('#confirm-card').innerHTML = `<h2>Код сохранения</h2><p class="muted">Скопируй и сохрани где-нибудь. На новом телефоне вставь его в «Загрузить сохранение».</p>
      <textarea id="save-code" readonly>${code}</textarea>
      <div class="btn-row"><button class="btn" id="c-no">Закрыть</button><button class="btn primary" id="c-copy">Скопировать</button></div>`;
    openModal('m-confirm');
    $('#c-no').onclick = () => closeModal('m-confirm');
    $('#c-copy').onclick = () => {
      try {
        if (window.AndroidBridge && window.AndroidBridge.copy) { window.AndroidBridge.copy(code); toastMenu('Скопировано'); return; }
        navigator.clipboard.writeText(code).then(() => toastMenu('Скопировано'), () => { $('#save-code').select(); toastMenu('Выдели текст и скопируй вручную'); });
      } catch (e) { $('#save-code').select(); }
    };
  }
  function importSave() {
    $('#confirm-card').innerHTML = `<h2>Загрузить сохранение</h2><p class="muted">Вставь код сохранения. Текущий прогресс заменится.</p>
      <textarea id="save-in" placeholder="Код сохранения"></textarea>
      <div class="btn-row"><button class="btn" id="c-no">Отмена</button><button class="btn primary" id="c-yes">Загрузить</button></div>`;
    openModal('m-confirm');
    $('#c-no').onclick = () => closeModal('m-confirm');
    $('#c-yes').onclick = () => {
      try {
        const obj = JSON.parse(decodeURIComponent(escape(atob($('#save-in').value.trim()))));
        if (!obj || typeof obj !== 'object' || !obj.levels) throw new Error('bad');
        localStorage.setItem(SKEY, JSON.stringify(obj)); load(); closeModal('m-confirm'); toastMenu('Сохранение загружено'); show('menu');
      } catch (e) { toastMenu('Код не подходит'); SFX.deny(); }
    };
  }

  // ---------- настройки ----------
  function renderSettings() {
    $('#set-sound').checked = save.settings.sound;
    $('#set-vibro').checked = save.settings.vibro;
    $('#set-tips').checked = save.settings.tips;
    $('#set-quality').checked = (save.settings.quality || 'high') === 'high';
    $('#ver').textContent = 'Пассажиры ' + VERSION;
  }
  $('#set-sound').onchange = e => { save.settings.sound = e.target.checked; persist(); SFX.click(); };
  $('#set-vibro').onchange = e => { save.settings.vibro = e.target.checked; persist(); vibrate(30); };
  $('#set-tips').onchange = e => { save.settings.tips = e.target.checked; persist(); };
  $('#set-quality').onchange = e => { save.settings.quality = e.target.checked ? 'high' : 'low'; persist(); toastMenu('Графика изменится после перезапуска игры'); };
  $('#btn-tut').onclick = () => { save.tutDone = false; persist(); SFX.click(); startLevel(LEVELS[0], { mode: 'level' }); };
  $('#btn-export').onclick = () => { SFX.click(); exportSave(); };
  $('#btn-import').onclick = () => { SFX.click(); importSave(); };
  $('#btn-weekly').addEventListener('click', openWeekly);
  $('#btn-reset').onclick = () => {
    $('#confirm-card').innerHTML = `<h2>Сбросить прогресс?</h2><p>Звёзды, альбом, рекорды и серии удалятся без возможности вернуть.</p><div class="btn-row"><button class="btn" id="c-no">Отмена</button><button class="btn primary" id="c-yes">Сбросить</button></div>`;
    openModal('m-confirm');
    $('#c-no').onclick = () => closeModal('m-confirm');
    $('#c-yes').onclick = () => { const st = save.settings; save = defSave(); save.settings = st; persist(); closeModal('m-confirm'); show('menu'); };
  };

  // ---------- кнопка «назад» Android ----------
  window.onAndroidBack = function () {
    const m = modalOpen();
    if (m.length) {
      const id = m[m.length - 1];
      if (id === 'm-pause') { $('#p-resume').click(); return true; }
      if (id === 'm-shift') return true; // выбор обязателен
      if (id === 'm-result') { const b = $('#r-map') || $('#r-menu'); if (b) b.click(); return true; }
      closeModal(id); return true;
    }
    if (current === 'game') { if (phase === 'play' || phase === 'intro') $('#btn-pause').click(); return true; }
    if (current !== 'menu') { show(current === 'map' || current === 'album' || current === 'settings' ? 'menu' : 'menu'); return true; }
    return false;
  };
  // пауза при сворачивании
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && current === 'game' && phase === 'play' && !paused) { paused = true; openModal('m-pause'); }
  });
  window.__game = { get G() { return G; }, startLevel, LEVELS, save: () => save, show };

  load();
  show('menu');
  const boot = document.getElementById('boot'); if (boot) { boot.classList.add('gone'); setTimeout(() => boot.remove(), 600); }
  if (!save.plays) setTimeout(() => toastMenu('Нажми «Играть», чтобы начать с первой станции'), 600);
})();
