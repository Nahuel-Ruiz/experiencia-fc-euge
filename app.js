/* CUMPLE DE EUGE // 14.12 — sin dependencias de ejecución. */
(() => {
  'use strict';
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const STORAGE_KEY = 'euge-vip-pass-v1';
  const screens = ['welcome', 'room', 'trivia', 'clues', 'vault', 'final'];
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const freshState = () => ({ checkedIn: false, screen: 'welcome', room: { straightener: false, sneakers: false, clothes: false, bed: 0 }, trivia: false, clues: false, marks: [0, 0, 0, 0, 0, 0], vault: false, muted: false });
  let state = freshState();
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && typeof saved === 'object') {
      state.checkedIn = saved.checkedIn === true;
      for (const item of ['straightener', 'sneakers', 'clothes']) state.room[item] = saved.room?.[item] === true;
      state.room.bed = Math.max(0, Math.min(2, Number(saved.room?.bed) || 0));
      state.trivia = roomComplete() && saved.trivia === true;
      state.clues = state.trivia && saved.clues === true;
      state.vault = state.clues && saved.vault === true;
      state.marks = state.marks.map((_, i) => [0, 1, 2].includes(saved.marks?.[i]) ? saved.marks[i] : 0);
      state.muted = saved.muted === true;
      if (screens.includes(saved.screen)) state.screen = saved.screen;
      if (!state.checkedIn) state.screen = 'welcome';
      else if (state.screen === 'final' && !state.vault) state.screen = 'vault';
      if (screens.indexOf(state.screen) >= 4 && !state.clues) state.screen = 'clues';
      if (screens.indexOf(state.screen) >= 3 && !state.trivia) state.screen = 'trivia';
      if (screens.indexOf(state.screen) >= 2 && !roomComplete()) state.screen = 'room';
    }
  } catch { /* El juego también funciona sin almacenamiento local. */ }
  const save = () => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* Navegación privada. */ } };
  function roomComplete() { return state.room.straightener && state.room.sneakers && state.room.clothes && state.room.bed >= 2; }

  const audioFiles = {
    welcome: 'audio_01_bienvenida.mp3', room: 'audio_02_camarin_inicio.mp3', roomOk: 'audio_03_camarin_ok.mp3',
    trivia: 'audio_04_trivia_inicio.mp3', triviaOk: 'audio_05_trivia_ok.mp3', clues: 'audio_06_pistas_inicio.mp3',
    cluesError: 'audio_07_pistas_error.mp3', cluesOk: 'audio_08_pistas_ok.mp3', vault: 'audio_09_candado.mp3', final: 'audio_10_final.mp3',
    triviaErrorA: 'audio_11_trivia_error_a.mp3', triviaErrorB: 'audio_12_trivia_error_b.mp3', vaultError: 'audio_13_candado_error.mp3'
  };
  const audio = $('#narration'); // Un único reproductor garantiza que no se superpongan audios.
  audio.preload = 'none';
  audio.muted = state.muted;
  let currentAudio = state.screen;
  let audioStarted = false;
  let audioRequest = 0;
  const audioStatus = $('#audio-status');
  function audioMessage(message) { audioStatus.textContent = message; }
  async function playAudio(key) {
    const file = audioFiles[key];
    if (!file) return;
    const request = ++audioRequest;
    currentAudio = key;
    audio.pause();
    audio.currentTime = 0;
    // La versión evita recuperar las narraciones de guía desde una caché anterior.
    audio.src = new URL(`audio/${file}?v=grabaciones-originales-1`, document.baseURI).href;
    audio.muted = state.muted;
    audioStarted = true;
    try {
      await audio.play();
      if (request === audioRequest) audioMessage(state.muted ? 'Audio silenciado.' : 'Narración en reproducción.');
    } catch (error) {
      if (request !== audioRequest || error.name === 'AbortError') return;
      if (error.name === 'NotAllowedError') audioMessage('Tocá Repetir audio para escuchar la narración.');
      else audioMessage('No se pudo cargar la narración. Podés seguir jugando y volver a intentar con Repetir audio.');
    }
  }
  audio.addEventListener('playing', () => $('#audio-dot').classList.toggle('playing', !audio.muted));
  for (const event of ['pause', 'ended', 'error']) audio.addEventListener(event, () => $('#audio-dot').classList.remove('playing'));
  audio.addEventListener('error', () => audioMessage('No se pudo cargar el audio. La experiencia sigue disponible.'));
  $('#audio-toggle').addEventListener('click', () => {
    state.muted = !state.muted;
    audio.muted = state.muted;
    renderAudio(); save();
    $('#audio-dot').classList.toggle('playing', !audio.paused && !state.muted);
    audioMessage(state.muted ? 'Audio silenciado.' : 'Audio activado.');
  });
  $('#audio-replay').addEventListener('click', () => { if (state.checkedIn) playAudio(currentAudio); });
  function renderAudio() {
    const button = $('#audio-toggle');
    button.setAttribute('aria-label', state.muted ? 'Activar audio' : 'Silenciar audio');
    button.setAttribute('aria-pressed', String(state.muted));
    $('use', button).setAttribute('href', state.muted ? '#muted' : '#sound');
    $('#audio-replay').disabled = !state.checkedIn;
  }

  let transitioning = false;
  let transitionTimer = 0;
  function goTo(next) {
    if (transitioning || next === state.screen || !screens.includes(next)) return;
    const permitted = { welcome: true, room: state.checkedIn, trivia: roomComplete(), clues: state.trivia, vault: state.clues, final: state.vault };
    if (!permitted[next]) return;
    transitioning = true;
    // Se inicia dentro del gesto de usuario, antes del fade, para navegadores móviles.
    playAudio(next);
    const previous = document.getElementById(state.screen);
    previous.classList.add('leaving');
    transitionTimer = window.setTimeout(() => {
      previous.hidden = true;
      previous.classList.remove('leaving');
      state.screen = next;
      const incoming = document.getElementById(next);
      incoming.hidden = false;
      renderProgress(); save();
      window.scrollTo({ top: 0, behavior: 'instant' });
      $('h1,h2', incoming)?.focus({ preventScroll: true });
      transitioning = false;
      if (next === 'final') celebrate();
    }, motion.matches ? 0 : 180);
  }
  function renderProgress() {
    const digits = [roomComplete() ? '1' : '_', state.trivia ? '4' : '_', state.clues ? '1' : '_', state.clues ? '2' : '_'];
    const ordinal = ['Primer', 'Segundo', 'Tercer', 'Cuarto'];
    $$('#progress-digits>span').forEach((slot, i) => {
      const changed = slot.textContent !== digits[i];
      slot.textContent = digits[i];
      slot.classList.toggle('unlocked', digits[i] !== '_');
      if (changed && digits[i] !== '_') {
        slot.classList.add('new-digit');
        setTimeout(() => slot.classList.remove('new-digit'), 650);
      }
      slot.setAttribute('aria-label', `${ordinal[i]} dígito ${digits[i] === '_' ? 'pendiente' : digits[i]}`);
    });
    const count = digits.filter(digit => digit !== '_').length;
    $('#progress-label').textContent = state.vault ? 'Acceso concedido' : count ? `${count} de 4 dígitos obtenidos` : 'Todo empieza acá';
    const stage = Math.min(5, screens.indexOf(state.screen) + 1);
    $('#stage-counter').textContent = `0${stage} / 05`;
  }
  function renderWelcome() {
    $('#check-in').hidden = state.checkedIn;
    $('#start-trials').hidden = !state.checkedIn;
    if (state.checkedIn) {
      $('#welcome-description').innerHTML = 'Check-in confirmado. Este pase es solo tuyo.<br>Tu regalo te espera al final de las pruebas.';
      $('#welcome-note').textContent = 'BIENVENIDA AL BACKSTAGE, PROTAGONISTA';
    } else {
      $('#welcome-description').innerHTML = 'Tu backstage de cumpleaños está listo.<br>Entrá, activá el audio y dejate sorprender.';
      $('#welcome-note').textContent = 'CON AUDIO, LA EXPERIENCIA ES MEJOR';
    }
  }
  $('#check-in').addEventListener('click', () => {
    state.checkedIn = true;
    playAudio('welcome');
    renderWelcome(); renderAudio(); save();
    $('#start-trials').focus({ preventScroll: true });
  });
  $('#start-trials').addEventListener('click', () => goTo('room'));
  $('#room-next').addEventListener('click', () => goTo('trivia'));
  $('#trivia-next').addEventListener('click', () => goTo('clues'));
  $('#clues-next').addEventListener('click', () => goTo('vault'));
  $('.brand').addEventListener('click', event => { event.preventDefault(); goTo('welcome'); });

  // Camarín: Pointer Events para mouse/touch/pen; Touch Events como fallback.
  let selectedItem = null;
  const itemNames = { straightener: 'la planchita', sneakers: 'las zapatillas', clothes: 'la ropa' };
  const targetNames = { straightener: 'el cajón del tocador', sneakers: 'el zapatero', clothes: 'el perchero' };
  const roomFeedback = $('#room-feedback');
  function selectItem(item) {
    if (state.room[item]) return;
    selectedItem = selectedItem === item ? null : item;
    $$('.room-object').forEach(button => {
      const selected = button.dataset.item === selectedItem;
      button.classList.toggle('selected', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
    $$('.drop-zone').forEach(zone => zone.classList.toggle('active-target', !!selectedItem && !state.room[zone.dataset.target]));
    roomFeedback.textContent = selectedItem ? `Ahora tocá ${targetNames[selectedItem]} para guardar ${itemNames[selectedItem]}.` : 'Elegí otro objeto, o dale dos toques a la cama.';
  }
  function putAway(item, target) {
    if (state.room[item]) return;
    if (item !== target) {
      roomFeedback.textContent = `Casi. ${itemNames[item][0].toUpperCase() + itemNames[item].slice(1)} va en ${targetNames[item]}.`;
      return;
    }
    state.room[item] = true;
    selectedItem = null;
    roomFeedback.textContent = `¡En su lugar! Guardaste ${itemNames[item]}.`;
    renderRoom(); checkRoom(); save();
  }
  function renderRoom() {
    for (const item of ['straightener', 'sneakers', 'clothes']) {
      const button = $(`[data-item="${item}"]`);
      button.classList.toggle('put-away', state.room[item]);
      button.classList.remove('selected');
      button.setAttribute('aria-pressed', 'false');
      button.disabled = state.room[item];
      const zone = $(`[data-target="${item}"]`);
      zone.classList.toggle('done', state.room[item]);
      zone.classList.remove('active-target', 'drag-over');
      $(`[data-task="${item}"]`).classList.toggle('complete', state.room[item]);
    }
    $('#stored-straightener').setAttribute('visibility', state.room.straightener ? 'visible' : 'hidden');
    $('#stored-shoes').setAttribute('visibility', state.room.sneakers ? 'visible' : 'hidden');
    $('#hung-clothes').setAttribute('visibility', state.room.clothes ? 'visible' : 'hidden');
    const made = state.room.bed >= 2;
    $('#bed').classList.toggle('done', made);
    $('#bed').disabled = made;
    $('#bed-label').textContent = made ? '✓ CAMA LISTA' : `CAMA · ${state.room.bed}/2 TOQUES`;
    $('#bed').setAttribute('aria-label', made ? 'Cama tendida' : `Tender la cama, ${state.room.bed === 0 ? 'primer' : 'segundo'} toque de dos`);
    $('#messy-bed').setAttribute('visibility', made ? 'hidden' : 'visible');
    $('#neat-bed').setAttribute('visibility', made ? 'visible' : 'hidden');
    $('[data-task="bed"]').classList.toggle('complete', made);
    $('#room-success').hidden = !roomComplete();
    $('#room-next').hidden = !roomComplete();
  }
  let roomAwarded = roomComplete();
  function checkRoom() {
    if (!roomComplete() || roomAwarded) return;
    roomAwarded = true;
    roomFeedback.textContent = 'Todo en orden. El camarín está listo para su estrella.';
    playAudio('roomOk');
    renderProgress();
  }
  $$('.drop-zone').forEach(zone => zone.addEventListener('click', () => {
    if (selectedItem) putAway(selectedItem, zone.dataset.target);
    else roomFeedback.textContent = state.room[zone.dataset.target] ? 'Acá ya está todo en su lugar.' : 'Primero tocá un objeto y después su destino.';
  }));
  $('#bed').addEventListener('click', () => {
    if (state.room.bed >= 2) return;
    state.room.bed++;
    if (state.room.bed === 1) roomFeedback.textContent = 'Un toque más y queda de revista.';
    else {
      roomFeedback.textContent = '¡Cama lista! Impecable, como vos.';
      if (!motion.matches) for (let i = 0; i < 9; i++) {
        const star = document.createElement('span');
        star.className = 'bed-spark'; star.textContent = '✦';
        const angle = i / 9 * Math.PI * 2;
        star.style.setProperty('--x', `${Math.cos(angle) * 80}px`);
        star.style.setProperty('--y', `${Math.sin(angle) * 65}px`);
        star.style.color = i % 2 ? '#E87A90' : '#8B1E2B';
        $('#bed-sparks').append(star);
        setTimeout(() => star.remove(), 900);
      }
    }
    renderRoom(); checkRoom(); save();
  });
  $$('.room-object').forEach(button => {
    let drag = null;
    let suppressClickUntil = 0;
    function start(x, y, id) {
      if (state.room[button.dataset.item]) return;
      drag = { x, y, id, moved: false };
    }
    function move(x, y, event) {
      if (!drag) return;
      const dx = x - drag.x, dy = y - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 8) return;
      if (!drag.moved) {
        drag.moved = true;
        selectedItem = button.dataset.item;
        $$('.drop-zone').forEach(zone => zone.classList.toggle('active-target', !state.room[zone.dataset.target]));
      }
      if (event.cancelable) event.preventDefault();
      button.classList.add('dragging');
      button.style.setProperty('--drag-x', `${dx}px`);
      button.style.setProperty('--drag-y', `${dy}px`);
      const under = document.elementFromPoint(x, y)?.closest('.drop-zone');
      $$('.drop-zone').forEach(zone => zone.classList.toggle('drag-over', zone === under));
    }
    function end(x, y, cancelled = false) {
      if (!drag) return;
      const moved = drag.moved;
      drag = null;
      if (moved) {
        suppressClickUntil = performance.now() + 400;
        const destination = document.elementFromPoint(x, y)?.closest('.drop-zone');
        button.classList.remove('dragging');
        button.style.removeProperty('--drag-x'); button.style.removeProperty('--drag-y');
        $$('.drop-zone').forEach(zone => zone.classList.remove('drag-over'));
        if (destination && !cancelled) putAway(button.dataset.item, destination.dataset.target);
        else {
          selectedItem = null;
          selectItem(button.dataset.item);
        }
      }
    }
    button.addEventListener('click', () => { if (performance.now() > suppressClickUntil) selectItem(button.dataset.item); });
    if ('PointerEvent' in window) {
      button.addEventListener('pointerdown', event => {
        if (event.button !== 0) return;
        start(event.clientX, event.clientY, event.pointerId);
        button.setPointerCapture(event.pointerId);
      });
      button.addEventListener('pointermove', event => { if (drag?.id === event.pointerId) move(event.clientX, event.clientY, event); });
      button.addEventListener('pointerup', event => { if (drag?.id === event.pointerId) end(event.clientX, event.clientY); });
      button.addEventListener('pointercancel', event => end(event.clientX, event.clientY, true));
      button.addEventListener('lostpointercapture', event => { if (drag) end(event.clientX, event.clientY, true); });
    } else {
      button.addEventListener('touchstart', event => { const t = event.changedTouches[0]; start(t.clientX, t.clientY, t.identifier); }, { passive: true });
      button.addEventListener('touchmove', event => { const t = [...event.changedTouches].find(touch => touch.identifier === drag?.id); if (t) move(t.clientX, t.clientY, event); }, { passive: false });
      button.addEventListener('touchend', event => { const t = [...event.changedTouches].find(touch => touch.identifier === drag?.id); if (t) end(t.clientX, t.clientY); });
      button.addEventListener('touchcancel', event => { const t = event.changedTouches[0]; end(t.clientX, t.clientY, true); });
    }
  });

  function renderTrivia() {
    $$('.trivia-options button').forEach(button => {
      button.disabled = state.trivia;
      button.classList.toggle('correct', state.trivia && button.dataset.answer === 'c');
      button.classList.remove('wrong');
    });
    $('#trivia-success').hidden = !state.trivia;
    $('#trivia-next').hidden = !state.trivia;
  }
  $$('.trivia-options button').forEach(button => button.addEventListener('click', () => {
    if (state.trivia) return;
    const answer = button.dataset.answer;
    // Cualquier nuevo toque detiene la narración anterior.
    audio.pause();
    $$('.trivia-options button').forEach(option => option.classList.remove('wrong'));
    if (answer !== 'c') {
      button.classList.add('wrong');
      $('#trivia-feedback').textContent = answer === 'a' ? 'Temazo, pero hoy mandás vos. Probá otra.' : 'Casi, pero seguimos buscando...';
      playAudio(answer === 'a' ? 'triviaErrorA' : 'triviaErrorB');
    } else {
      state.trivia = true;
      $('#trivia-feedback').textContent = '';
      playAudio('triviaOk'); renderTrivia(); renderProgress(); save();
    }
  }));

  function renderMarks() {
    $$('.clue-card').forEach((card, index) => {
      const mark = state.marks[index];
      const name = ['Sin marcar', 'Verdadera', 'Trampa'][mark];
      card.classList.toggle('truth', mark === 1); card.classList.toggle('trap', mark === 2);
      $('.clue-status', card).textContent = name.toUpperCase();
      $('.clue-state', card).textContent = ['↗', '✓', '×'][mark];
      card.setAttribute('aria-label', `Pista ${index + 1}, ${name.toLowerCase()}: ${$('.clue-text', card).textContent}`);
    });
  }
  $$('.clue-card').forEach(card => card.addEventListener('click', () => {
    const index = Number(card.dataset.clue);
    state.marks[index] = (state.marks[index] + 1) % 3;
    renderMarks(); save();
  }));
  function renderGifts() {
    $$('#gift-options button').forEach(button => {
      button.disabled = state.clues;
      button.classList.toggle('correct', state.clues && button.dataset.gift === 'bag');
    });
    $('#clues-success').hidden = !state.clues;
    $('#clues-next').hidden = !state.clues;
  }
  $$('#gift-options button').forEach(button => button.addEventListener('click', () => {
    if (state.clues) return;
    $$('#gift-options button').forEach(option => option.classList.remove('wrong'));
    if (button.dataset.gift === 'bag') {
      state.clues = true;
      $('#clues-feedback').textContent = '';
      playAudio('cluesOk'); renderGifts(); renderProgress(); save();
    } else {
      // Reiniciar la animación también al insistir en la misma opción.
      void button.offsetWidth;
      button.classList.add('wrong');
      $('#clues-feedback').textContent = '¡Mmm, no! Caíste en la trampa. Volvé a leer las pistas y descartá las falsas.';
      playAudio('cluesError');
    }
  }));

  let code = '';
  let vaultBusy = false;
  let codeError = false;
  let vaultTimer = 0;
  function renderCode() {
    $$('#vault-display span').forEach((slot, index) => { slot.textContent = code[index] ?? '_'; });
    $('#vault-display').setAttribute('aria-label', `Código ingresado: ${code ? code.split('').join(', ') : 'vacío'}`);
  }
  function pressKey(key) {
    if (vaultBusy || state.screen !== 'vault') return;
    if (codeError) {
      if (key !== 'delete') code = '';
      codeError = false;
      $('#vault-display').classList.remove('error');
      $('#vault-feedback').classList.remove('error');
      $('#vault-feedback').textContent = 'Tu pase tiene todas las respuestas.';
    }
    if (key === 'delete') code = code.slice(0, -1);
    else if (/^\d$/.test(key) && code.length < 4) code += key;
    renderCode();
    if (code.length < 4) return;
    if (code !== '1412') {
      codeError = true;
      $('#vault-display').classList.add('error');
      $('#vault-feedback').classList.add('error');
      $('#vault-feedback').textContent = 'Código incorrecto. Revisá los números que ganaste.';
      playAudio('vaultError');
      if (navigator.vibrate) navigator.vibrate([45, 30, 45]);
      return;
    }
    vaultBusy = true;
    audio.pause();
    state.vault = true; save();
    $('#vault-card').classList.add('opened');
    $('#vault-feedback').textContent = 'Acceso concedido. Esta sorpresa es tuya.';
    $$('#keypad button').forEach(button => { button.disabled = true; });
    vaultTimer = setTimeout(() => goTo('final'), motion.matches ? 120 : 1000);
  }
  $$('#keypad button').forEach(button => button.addEventListener('click', () => pressKey(button.dataset.key)));
  document.addEventListener('keydown', event => {
    if (state.screen !== 'vault' || $('#reset-dialog').open || event.ctrlKey || event.altKey || event.metaKey) return;
    if (/^\d$/.test(event.key)) { event.preventDefault(); pressKey(event.key); }
    if (event.key === 'Backspace' || event.key === 'Delete') { event.preventDefault(); pressKey('delete'); }
  });

  const canvas = $('#confetti');
  const context = canvas.getContext('2d');
  let confettiFrame = 0;
  let particles = [];
  let confettiStart = 0;
  let lastFrame = 0;
  function sizeCanvas() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr);
    context?.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', sizeCanvas);
  function starPath(x, y, size) {
    context.beginPath();
    context.moveTo(x, y - size); context.quadraticCurveTo(x + size * .16, y - size * .16, x + size, y);
    context.quadraticCurveTo(x + size * .16, y + size * .16, x, y + size);
    context.quadraticCurveTo(x - size * .16, y + size * .16, x - size, y);
    context.quadraticCurveTo(x - size * .16, y - size * .16, x, y - size); context.closePath(); context.fill();
  }
  function confettiTick(time) {
    const step = Math.min((time - lastFrame) / 16.67 || 1, 2);
    lastFrame = time;
    context.clearRect(0, 0, innerWidth, innerHeight);
    const age = time - confettiStart;
    particles.forEach(p => {
      p.y += p.speed * step; p.x += Math.sin(time * .001 + p.phase) * .5 * step; p.angle += p.spin * step;
      context.save(); context.translate(p.x, p.y); context.rotate(p.angle);
      context.globalAlpha = Math.max(0, Math.min(1, (6500 - age) / 1300));
      context.fillStyle = p.color;
      if (p.star) starPath(0, 0, p.size); else context.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      context.restore();
    });
    if (age < 6500) confettiFrame = requestAnimationFrame(confettiTick);
    else { context.clearRect(0, 0, innerWidth, innerHeight); particles = []; confettiFrame = 0; }
  }
  function celebrate() {
    if (!context) return;
    cancelAnimationFrame(confettiFrame);
    sizeCanvas();
    if (motion.matches) { context.clearRect(0, 0, innerWidth, innerHeight); return; }
    confettiStart = performance.now(); lastFrame = confettiStart;
    const count = innerWidth < 600 ? 95 : 150;
    particles = Array.from({ length: count }, (_, i) => ({ x: Math.random() * innerWidth, y: -Math.random() * innerHeight - 20, speed: 2.2 + Math.random() * 3.5, size: 4 + Math.random() * 6, angle: Math.random() * Math.PI, spin: (Math.random() - .5) * .06, phase: Math.random() * 6, color: i % 2 ? '#E87A90' : '#8B1E2B', star: i % 3 === 0 }));
    confettiFrame = requestAnimationFrame(confettiTick);
  }
  $('#celebrate-again').addEventListener('click', () => { playAudio('final'); celebrate(); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      audio.pause(); cancelAnimationFrame(confettiFrame);
      context?.clearRect(0, 0, innerWidth, innerHeight);
    }
  });

  $('#reset-pass').addEventListener('click', () => $('#reset-dialog').showModal());
  $('#reset-dialog').addEventListener('close', () => {
    if ($('#reset-dialog').returnValue !== 'reset') return;
    clearTimeout(transitionTimer); clearTimeout(vaultTimer);
    audio.pause(); audio.removeAttribute('src'); audio.load(); audioRequest++;
    state = freshState();
    currentAudio = 'welcome'; audioStarted = false; transitioning = false; roomAwarded = false;
    selectedItem = null; code = ''; vaultBusy = false; codeError = false;
    $('#vault-card').classList.remove('opened'); $('#vault-display').classList.remove('error');
    $('#vault-feedback').classList.remove('error'); $('#vault-feedback').textContent = 'Tu pase tiene todas las respuestas.';
    $$('#keypad button').forEach(button => { button.disabled = false; });
    for (const selector of ['#trivia-feedback', '#clues-feedback']) $(selector).textContent = '';
    $$('#gift-options button').forEach(button => button.classList.remove('wrong'));
    roomFeedback.textContent = 'Elegí por dónde empezar. Acá mandás vos.';
    cancelAnimationFrame(confettiFrame); context?.clearRect(0, 0, innerWidth, innerHeight);
    renderAll(); save(); audioMessage('Pase reiniciado. Tocá Ingresar al backstage para empezar.');
    window.scrollTo({ top: 0, behavior: 'instant' }); $('#welcome-title').focus({ preventScroll: true });
  });
  function renderAll() {
    $$('.screen').forEach(screen => { screen.hidden = screen.id !== state.screen; screen.classList.remove('leaving'); });
    renderWelcome(); renderRoom(); renderTrivia(); renderMarks(); renderGifts(); renderProgress(); renderAudio(); renderCode();
  }
  renderAll();
  if (state.checkedIn && !audioStarted) audioMessage('Tu progreso está guardado. Tocá Repetir audio para escuchar la narración.');
  if (state.screen === 'final') celebrate();
})();
