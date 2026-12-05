const COLOR_META = {
  red: { label: 'Urgente', hex: '#ef4444' },
  yellow: { label: 'Importante', hex: '#f59e0b' },
  green: { label: 'Tranquilo / Motivación', hex: '#10b981' }
};

const SIZE_PX = {
  sm: 64,
  md: 78,
  lg: 96
};

const DEFAULT_BUBBLES = [
  {
    id: 'demo-1',
    title: 'Tarea Urgente',
    details: 'Burbuja roja para tareas críticas o de alta complejidad. ¡Haz clic en Finalizado para verla explotar!',
    color: 'red',
    x: 60,
    y: 70
  },
  {
    id: 'demo-2',
    title: 'Revisar pendientes',
    details: 'Burbuja amarilla para cosas importantes de hoy. Orbi es translúcido tipo glass y compacto para no estorbarte.',
    color: 'yellow',
    x: 160,
    y: 95
  },
  {
    id: 'demo-3',
    title: '¡Bienvenido a Orbi!',
    details: 'Paso a paso se construyen las grandes ideas. Usa el verde para frases de motivación o tareas tranquilas.',
    color: 'green',
    x: 110,
    y: 190
  }
];

let bubbles = [];
let settings = {
  alwaysOnTop: true,
  bubbleSize: 'md',
  glassOpacity: 0.42,
  openAtLogin: true
};
let activeBubbleId = null;
let dragState = null;

const bubblesLayer = document.getElementById('bubbles-layer');
const popLayer = document.getElementById('pop-layer');
const miniPanel = document.getElementById('mini-panel');
const panelTitle = document.getElementById('panel-title');
const panelDetails = document.getElementById('panel-details');
const panelBadge = document.getElementById('panel-badge');
const panelClose = document.getElementById('panel-close');
const panelFinish = document.getElementById('panel-finish');
const trafficDots = Array.from(document.querySelectorAll('.traffic-dot'));

const settingsPanel = document.getElementById('settings-panel');
const settingsClose = document.getElementById('settings-close');
const sizeButtons = Array.from(document.querySelectorAll('#size-picker .seg-btn'));
const opacitySlider = document.getElementById('opacity-slider');
const opacityValue = document.getElementById('opacity-value');
const toggleOnTop = document.getElementById('toggle-ontop');
const toggleAutostart = document.getElementById('toggle-autostart');

const btnAdd = document.getElementById('btn-add');
const btnLayer = document.getElementById('btn-layer');
const btnSettings = document.getElementById('btn-settings');
const btnQuit = document.getElementById('btn-quit');

function currentBubblePx() {
  return SIZE_PX[settings.bubbleSize] || SIZE_PX.md;
}

function playPopSound() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(760, ctx.currentTime + 0.06);
    osc.frequency.exponentialRampToValueAtTime(140, ctx.currentTime + 0.13);

    gain.gain.setValueAtTime(0.25, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.15);
  } catch (_err) {
    // Ignorar si el audio no está disponible
  }
}

function persistBubbles() {
  if (window.bubbleAPI) {
    window.bubbleAPI.saveBubbles(bubbles);
  }
}

function applySettingsToUI() {
  document.body.classList.remove('size-sm', 'size-md', 'size-lg');
  document.body.classList.add(`size-${settings.bubbleSize || 'md'}`);

  const alpha = Number(settings.glassOpacity ?? 0.42);
  document.documentElement.style.setProperty('--glass-alpha', String(alpha));

  const pct = Math.round(alpha * 100);
  opacitySlider.value = String(pct);
  opacityValue.textContent = `${pct}%`;

  sizeButtons.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.size === settings.bubbleSize);
  });

  toggleOnTop.checked = Boolean(settings.alwaysOnTop);
  toggleAutostart.checked = Boolean(settings.openAtLogin);

  btnLayer.classList.toggle('active', Boolean(settings.alwaysOnTop));
  btnLayer.textContent = settings.alwaysOnTop ? '📌' : '🪟';
  btnLayer.title = settings.alwaysOnTop
    ? 'Modo: Siempre encima de tus ventanas (clic para enviar detrás)'
    : 'Modo: Detrás de tus ventanas (clic para fijar siempre encima)';

  syncHitRegions();
}

async function updateSettings(partial) {
  settings = { ...settings, ...partial };
  applySettingsToUI();
  if (window.bubbleAPI) {
    settings = await window.bubbleAPI.updateSettings(partial);
    applySettingsToUI();
  }
}

function hasOpenPopover() {
  return !miniPanel.classList.contains('hidden') || !settingsPanel.classList.contains('hidden');
}

function syncHitRegions() {
  if (!window.bubbleAPI) return;
  const elements = document.querySelectorAll('[data-interactive="true"]');
  const regions = [];

  elements.forEach((el) => {
    if (el.classList.contains('hidden')) return;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const pad = 6;
    regions.push({
      left: rect.left - pad,
      right: rect.right + pad,
      top: rect.top - pad,
      bottom: rect.bottom + pad
    });
  });

  window.bubbleAPI.updateHitRegions(regions);
}

function clampPosition(x, y) {
  const size = currentBubblePx();
  const maxX = Math.max(0, window.innerWidth - size - 10);
  const maxY = Math.max(0, window.innerHeight - size - 10);
  return {
    x: Math.min(Math.max(10, x), maxX),
    y: Math.min(Math.max(10, y), maxY)
  };
}

function createPopParticles(centerX, centerY, colorKey) {
  const hex = (COLOR_META[colorKey] || COLOR_META.green).hex;

  const ring = document.createElement('div');
  ring.className = 'pop-ring';
  ring.style.left = `${centerX}px`;
  ring.style.top = `${centerY}px`;
  ring.style.color = hex;
  popLayer.appendChild(ring);
  setTimeout(() => ring.remove(), 500);

  const count = 14;
  for (let i = 0; i < count; i++) {
    const droplet = document.createElement('div');
    droplet.className = 'pop-droplet';
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
    const distance = 55 + Math.random() * 50;
    const size = 6 + Math.random() * 8;

    droplet.style.left = `${centerX}px`;
    droplet.style.top = `${centerY}px`;
    droplet.style.width = `${size}px`;
    droplet.style.height = `${size}px`;
    droplet.style.background = i % 3 === 0 ? '#ffffff' : hex;
    droplet.style.setProperty('--dx', `${Math.cos(angle) * distance}px`);
    droplet.style.setProperty('--dy', `${Math.sin(angle) * distance}px`);

    popLayer.appendChild(droplet);
    setTimeout(() => droplet.remove(), 600);
  }
}

function positionMiniPanel(bubble) {
  const panelW = 286;
  const panelH = 295;
  const bubbleSize = currentBubblePx();
  const gap = 12;

  let left = bubble.x + bubbleSize + gap;
  if (left + panelW > window.innerWidth - 16) {
    left = bubble.x - panelW - gap;
  }
  left = Math.max(16, Math.min(left, window.innerWidth - panelW - 16));

  let top = bubble.y - 16;
  if (top + panelH > window.innerHeight - 16) {
    top = window.innerHeight - panelH - 16;
  }
  top = Math.max(16, top);

  miniPanel.style.left = `${left}px`;
  miniPanel.style.top = `${top}px`;
}

function updatePanelUI(bubble) {
  const meta = COLOR_META[bubble.color] || COLOR_META.green;
  panelTitle.value = bubble.title;
  panelDetails.value = bubble.details;
  panelBadge.textContent = meta.label;
  panelBadge.className = `panel-badge ${bubble.color}`;

  trafficDots.forEach((dot) => {
    dot.classList.toggle('selected', dot.dataset.color === bubble.color);
  });
}

function openMiniPanel(bubbleId) {
  const bubble = bubbles.find((b) => b.id === bubbleId);
  if (!bubble) return;

  closeSettingsPanel();
  activeBubbleId = bubbleId;
  updatePanelUI(bubble);
  positionMiniPanel(bubble);
  miniPanel.classList.remove('hidden');

  document.querySelectorAll('.bubble').forEach((el) => {
    el.classList.toggle('active', el.dataset.id === bubbleId);
  });

  if (window.bubbleAPI) {
    window.bubbleAPI.setInteractiveLock(true);
  }
  syncHitRegions();
}

function closeMiniPanel() {
  activeBubbleId = null;
  miniPanel.classList.add('hidden');
  document.querySelectorAll('.bubble.active').forEach((el) => el.classList.remove('active'));

  if (!hasOpenPopover() && window.bubbleAPI) {
    window.bubbleAPI.setInteractiveLock(false);
  }
  syncHitRegions();
}

function openSettingsPanel() {
  closeMiniPanel();
  settingsPanel.classList.remove('hidden');
  if (window.bubbleAPI) {
    window.bubbleAPI.setInteractiveLock(true);
  }
  syncHitRegions();
}

function closeSettingsPanel() {
  settingsPanel.classList.add('hidden');
  if (!hasOpenPopover() && window.bubbleAPI) {
    window.bubbleAPI.setInteractiveLock(false);
  }
  syncHitRegions();
}

function popBubble(bubbleId) {
  const bubble = bubbles.find((b) => b.id === bubbleId);
  const el = document.querySelector(`.bubble[data-id="${bubbleId}"]`);
  if (!bubble || !el) return;

  closeMiniPanel();
  playPopSound();

  const rect = el.getBoundingClientRect();
  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;

  el.classList.add('popping');
  createPopParticles(centerX, centerY, bubble.color);

  setTimeout(() => {
    bubbles = bubbles.filter((b) => b.id !== bubbleId);
    persistBubbles();
    renderBubbles();
  }, 270);
}

function renderBubbles() {
  bubblesLayer.innerHTML = '';

  bubbles.forEach((bubble, idx) => {
    const el = document.createElement('div');
    el.className = `bubble ${bubble.color}${bubble.id === activeBubbleId ? ' active' : ''}`;
    el.dataset.id = bubble.id;
    el.dataset.interactive = 'true';
    el.style.left = `${bubble.x}px`;
    el.style.top = `${bubble.y}px`;
    el.style.animationDelay = `${(idx % 5) * 0.6}s`;

    const titleSpan = document.createElement('span');
    titleSpan.className = 'bubble-title';
    titleSpan.textContent = bubble.title || 'Sin título';
    el.appendChild(titleSpan);

    el.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();

      dragState = {
        id: bubble.id,
        el,
        startMouseX: e.clientX,
        startMouseY: e.clientY,
        startBubbleX: bubble.x,
        startBubbleY: bubble.y,
        moved: false
      };

      if (window.bubbleAPI) {
        window.bubbleAPI.setInteractiveLock(true);
      }
    });

    bubblesLayer.appendChild(el);
  });

  syncHitRegions();
}

// Arrastre libre
window.addEventListener('mousemove', (e) => {
  if (!dragState) return;
  const dx = e.clientX - dragState.startMouseX;
  const dy = e.clientY - dragState.startMouseY;

  if (!dragState.moved && Math.hypot(dx, dy) > 5) {
    dragState.moved = true;
    dragState.el.classList.add('dragging');
  }

  if (dragState.moved) {
    const pos = clampPosition(dragState.startBubbleX + dx, dragState.startBubbleY + dy);
    const bubble = bubbles.find((b) => b.id === dragState.id);
    if (bubble) {
      bubble.x = pos.x;
      bubble.y = pos.y;
      dragState.el.style.left = `${pos.x}px`;
      dragState.el.style.top = `${pos.y}px`;
      if (activeBubbleId === bubble.id) {
        positionMiniPanel(bubble);
      }
    }
  }
});

window.addEventListener('mouseup', () => {
  if (!dragState) return;
  const { id, el, moved } = dragState;
  el.classList.remove('dragging');
  dragState = null;

  if (moved) {
    persistBubbles();
    if (!hasOpenPopover() && window.bubbleAPI) {
      window.bubbleAPI.setInteractiveLock(false);
    }
    syncHitRegions();
  } else {
    if (activeBubbleId === id) {
      closeMiniPanel();
    } else {
      openMiniPanel(id);
    }
  }
});

// Edición en vivo dentro de la minipestaña
panelTitle.addEventListener('input', () => {
  const bubble = bubbles.find((b) => b.id === activeBubbleId);
  if (!bubble) return;
  bubble.title = panelTitle.value;
  const el = document.querySelector(`.bubble[data-id="${bubble.id}"] .bubble-title`);
  if (el) el.textContent = bubble.title || 'Sin título';
  persistBubbles();
});

panelDetails.addEventListener('input', () => {
  const bubble = bubbles.find((b) => b.id === activeBubbleId);
  if (!bubble) return;
  bubble.details = panelDetails.value;
  persistBubbles();
});

trafficDots.forEach((dot) => {
  dot.addEventListener('click', () => {
    const bubble = bubbles.find((b) => b.id === activeBubbleId);
    if (!bubble) return;
    bubble.color = dot.dataset.color;
    updatePanelUI(bubble);
    const el = document.querySelector(`.bubble[data-id="${bubble.id}"]`);
    if (el) {
      el.classList.remove('red', 'yellow', 'green');
      el.classList.add(bubble.color);
    }
    persistBubbles();
  });
});

panelClose.addEventListener('click', closeMiniPanel);
panelFinish.addEventListener('click', () => {
  if (activeBubbleId) popBubble(activeBubbleId);
});

// Ajustes
sizeButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    updateSettings({ bubbleSize: btn.dataset.size });
  });
});

opacitySlider.addEventListener('input', () => {
  const alpha = Number(opacitySlider.value) / 100;
  updateSettings({ glassOpacity: alpha });
});

toggleOnTop.addEventListener('change', () => {
  updateSettings({ alwaysOnTop: toggleOnTop.checked });
});

toggleAutostart.addEventListener('change', () => {
  updateSettings({ openAtLogin: toggleAutostart.checked });
});

settingsClose.addEventListener('click', closeSettingsPanel);

// Controles del dock
btnAdd.addEventListener('click', () => {
  const size = currentBubblePx();
  const offset = (bubbles.length * 24) % 160;
  const pos = clampPosition(
    Math.round(window.innerWidth / 2 - size / 2 + offset - 50),
    Math.round(window.innerHeight / 2 - size / 2 + offset - 50)
  );

  const newBubble = {
    id: `b-${Date.now()}`,
    title: 'Nueva tarea',
    details: '',
    color: 'yellow',
    x: pos.x,
    y: pos.y
  };

  bubbles.push(newBubble);
  persistBubbles();
  renderBubbles();
  openMiniPanel(newBubble.id);
  panelTitle.focus();
  panelTitle.select();
});

btnLayer.addEventListener('click', () => {
  updateSettings({ alwaysOnTop: !settings.alwaysOnTop });
});

btnSettings.addEventListener('click', () => {
  if (settingsPanel.classList.contains('hidden')) {
    openSettingsPanel();
  } else {
    closeSettingsPanel();
  }
});

btnQuit.addEventListener('click', () => {
  if (window.bubbleAPI) window.bubbleAPI.quitApp();
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (activeBubbleId) closeMiniPanel();
    if (!settingsPanel.classList.contains('hidden')) closeSettingsPanel();
  }
});

window.addEventListener('resize', syncHitRegions);

async function init() {
  if (window.bubbleAPI) {
    const loadedSettings = await window.bubbleAPI.loadSettings();
    if (loadedSettings) settings = { ...settings, ...loadedSettings };
    window.bubbleAPI.onSettingsChanged((next) => {
      settings = { ...settings, ...next };
      applySettingsToUI();
    });
  }
  applySettingsToUI();

  const saved = window.bubbleAPI ? await window.bubbleAPI.loadBubbles() : null;
  if (saved && saved.length > 0) {
    bubbles = saved;
  } else {
    bubbles = DEFAULT_BUBBLES.map((b) => ({ ...b }));
    persistBubbles();
  }
  renderBubbles();
}

init();
