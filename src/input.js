const moves = {
  KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down',
  ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down'
};
const buttons = {
  KeyJ: 'attack', KeyK: 'skill', ShiftLeft: 'guard', ShiftRight: 'guard',
  KeyF: 'guard', KeyC: 'sprint', KeyR: 'heavy', KeyQ: 'ult', Space: 'dash', KeyE: 'heal'
};
const padKeys = ['dash', 'heal', 'attack', 'skill', 'guard', 'heavy', 'sprint', 'ult'];
const hold = new Set(['attack', 'guard', 'sprint']);
const common = ['Escape', 'KeyB', 'KeyM', 'KeyP'];
const touchUI = {
  enter: 'Enter', confirm: 'Enter', left: 'ArrowLeft', right: 'ArrowRight',
  up: 'ArrowUp', down: 'ArrowDown', pause: 'Escape', bag: 'KeyB', map: 'KeyM'
};
const normal = (x, y, dead = 0) => {
  const d = Math.hypot(x, y);
  if (d <= dead) return [0, 0];
  const s = Math.min(1, (d - dead) / (1 - dead)) / d;
  return [x * s, y * s];
};

export function initControls(canvas, api) {
  const screen = document.getElementById('screen') || canvas;
  // Keep sources separate. Releasing one guard key must not release another.
  const down = new Map(), taps = new Set(), fingers = new Map();
  let stick, mouse, lastPad = [], blocked = [], nav = '', repeat = 0;

  function press(id, action) {
    if (hold.has(action)) down.set(id, action);
    // Keep quick punches and parries when the button is released between frames.
    if (!hold.has(action) || action === 'attack' || action === 'guard') taps.add(action);
  }
  function release(id) {
    down.delete(id);
    if (stick?.id === id) {
      if (stick.knob) stick.knob.style.translate = '';
      stick = null;
    }
    const el = fingers.get(id);
    if (el) {
      fingers.delete(id);
      if (![...fingers.values()].includes(el)) el.classList.remove('pressed');
    }
  }
  function clear() {
    for (const id of fingers.keys()) release(id);
    down.clear();
    taps.clear();
    mouse = null;
    blocked = lastPad.slice();
  }

  window.addEventListener('keydown', e => {
    if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
    const mode = api.mode();
    const key = e.code === 'NumpadEnter' ? 'Enter' : e.code;
    if (buttons[key] || moves[key] || common.includes(key) || key === 'Enter') e.preventDefault();
    if (mode === 'menu') {
      if (!e.repeat || key.startsWith('Arrow')) api.key(key === 'Space' ? 'Enter' : key);
      return;
    }
    if (e.repeat) return;
    if (common.includes(key)) return api.key(key);
    if (mode === 'route' && (key.startsWith('Arrow') || key === 'Enter' || key === 'KeyE')) {
      return api.key(key);
    }
    if (moves[key]) down.set(key, moves[key]);
    else if (mode === 'combat' && buttons[key]) press(key, buttons[key]);
  });
  window.addEventListener('keyup', e => release(e.code));
  window.addEventListener('blur', clear);
  document.addEventListener('visibilitychange', () => { if (document.hidden) clear(); });

  function inArena(e) {
    return api.mode() === 'combat' && screen.contains(e.target)
      && !e.target.closest('button,a,input,select,[data-press],#stick,[data-action]');
  }
  function aim(e) {
    const r = canvas.getBoundingClientRect();
    if (r.width && r.height) mouse = [(e.clientX - r.left) * 1280 / r.width, (e.clientY - r.top) * 720 / r.height];
  }
  screen.addEventListener('contextmenu', e => { if (api.mode() === 'combat') e.preventDefault(); });
  screen.addEventListener('mousemove', e => { if (inArena(e)) aim(e); });
  screen.addEventListener('mouseleave', () => { mouse = null; });
  screen.addEventListener('mousedown', e => {
    if (!inArena(e) || (e.button !== 0 && e.button !== 2)) return;
    e.preventDefault();
    aim(e);
    press('mouse' + e.button, e.button === 0 ? 'attack' : 'skill');
  });
  window.addEventListener('mouseup', e => release('mouse' + e.button), true);

  function moveStick(e) {
    if (stick?.id !== e.pointerId) return;
    const r = stick.el.getBoundingClientRect();
    const radius = Math.min(r.width, r.height) * .35;
    if (!radius) return;
    const x = (e.clientX - r.left - r.width / 2) / radius;
    const y = (e.clientY - r.top - r.height / 2) / radius;
    [stick.x, stick.y] = normal(x, y, .12);
    if (stick.knob) {
      const k = radius * stick.el.offsetWidth / r.width;
      stick.knob.style.translate = (k * stick.x) + 'px ' + (k * stick.y) + 'px';
    }
  }
  document.addEventListener('pointerdown', e => {
    const el = e.target.closest('#stick,[data-press]');
    const mode = api.mode();
    if (!el || mode === 'menu' || e.button !== 0) return;
    e.preventDefault();
    mouse = null;
    if (el.id === 'stick' && stick) return;
    const id = e.pointerId;
    fingers.set(id, el);
    el.classList.add('pressed');
    if (el.setPointerCapture && el.hasPointerCapture && e.isTrusted) el.setPointerCapture(id);
    if (el.id === 'stick') {
      stick = { id, el, knob: el.querySelector('i'), x: 0, y: 0 };
      moveStick(e);
      return;
    }
    const action = el.dataset.press;
    if (touchUI[action]) api.key(touchUI[action]);
    else if (mode === 'route' && (action === 'heal' || action === 'attack')) api.key('Enter');
    else if (mode === 'combat' && padKeys.includes(action)) press(id, action);
  }, { passive: false });
  document.addEventListener('pointermove', moveStick);
  for (const evt of ['pointerup', 'pointercancel', 'lostpointercapture'])
    window.addEventListener(evt, e => release(e.pointerId), true);

  function getPad() {
    // Embedding policies may disallow gamepads. Keyboard and touch still work.
    try { return Array.from(navigator.getGamepads?.() || []).find(g => g?.connected !== false && g?.buttons); }
    catch { return null; }
  }
  function pollPad(mode, p, state) {
    const g = getPad();
    if (!g) { lastPad = []; blocked = []; nav = ''; return; }
    const held = g.buttons.map(b => b.pressed || b.value > .5);
    const edge = held.map((on, i) => on && !lastPad[i]);
    lastPad = held;
    blocked = blocked.map((on, i) => on && held[i]);
    const [x, y] = normal(g.axes[0] || 0, g.axes[1] || 0, .22);
    if (edge[9]) return api.key('Escape');
    if (edge[8]) return api.key('KeyB');
    if (mode !== 'combat') {
      if (edge[0]) return api.key('Enter');
      if (edge[1]) return api.key('Escape');
      let dir = held[12] ? 'ArrowUp' : held[13] ? 'ArrowDown' : held[14] ? 'ArrowLeft' : held[15] ? 'ArrowRight' : '';
      if (mode === 'menu') {
        if (edge[4] || edge[5]) return api.key(edge[4] ? 'ArrowLeft' : 'ArrowRight');
        if (!dir && Math.max(Math.abs(x), Math.abs(y)) > .42)
          dir = Math.abs(x) > Math.abs(y) ? (x < 0 ? 'ArrowLeft' : 'ArrowRight') : (y < 0 ? 'ArrowUp' : 'ArrowDown');
      } else {
        state.x += x;
        state.y += y;
      }
      const now = performance.now();
      if (dir && (dir !== nav || now >= repeat)) {
        repeat = now + (dir === nav ? 145 : 365);
        api.key(dir);
      }
      nav = dir;
      return;
    }
    nav = '';
    state.x += x + Number(!!held[15]) - Number(!!held[14]);
    state.y += y + Number(!!held[13]) - Number(!!held[12]);
    const [ax, ay] = normal(g.axes[2] || 0, g.axes[3] || 0, .24);
    if (x || y || ax || ay || held.some(Boolean)) mouse = null;
    if (p && (ax || ay)) {
      state.aimX = Math.max(0, Math.min(1280, p.x + ax * 220));
      state.aimY = Math.max(0, Math.min(720, p.y + ay * 220 / 1.8));
    }
    padKeys.forEach((key, i) => {
      if (!blocked[i] && (hold.has(key) ? held[i] : edge[i])) state[key] = true;
    });
  }

  function read(p) {
    const mode = api.mode();
    const active = new Set(down.values());
    const state = {
      x: Number(active.has('right')) - Number(active.has('left')) + (stick?.x || 0),
      y: Number(active.has('down')) - Number(active.has('up')) + (stick?.y || 0),
      aimX: null, aimY: null
    };
    for (const key of padKeys) state[key] = mode === 'combat' && (active.has(key) || taps.has(key));
    taps.clear();
    if (!document.hidden) pollPad(mode, p, state);
    if (mouse && mode === 'combat') [state.aimX, state.aimY] = mouse;
    [state.x, state.y] = mode === 'menu' ? [0, 0] : normal(state.x, state.y);
    return state;
  }
  return { read, clear };
}
