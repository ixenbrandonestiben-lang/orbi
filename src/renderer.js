const COLOR_META = {
  red: { label: 'Urgente', hex: '#ef4444' },
  yellow: { label: 'Importante', hex: '#f59e0b' },
  green: { label: 'Tranquilo / Motivación', hex: '#10b981' }
};

const DEFAULT_BUBBLES = [
  {
    id: 'demo-1',
    title: 'Tarea Urgente',
    details: 'Esta es una burbuja roja para tareas críticas o de alta complejidad. ¡Haz clic en Finalizado para verla explotar!',
    color: 'red',
    x: 80,
    y: 90
  },
  {
    id: 'demo-2',
    title: 'Revisar pendientes',
    details: 'Burbuja amarilla para cosas importantes que debes hacer hoy. Puedes arrastrarme a cualquier rincón de tu pantalla.',
    color: 'yellow',
    x: 220,
    y: 120
  },
  {
    id: 'demo-3',
    title: '¡Tú puedes!',
    details: 'Paso a paso se construyen las grandes ideas. Usa el verde para frases de motivación o tareas tranquilas.',
    color: 'green',
    x: 150,
    y: 250
  }
];

let bubbles = [];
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
const btnAdd = document.getElementById('btn-add');
const btnQuit = document.getElementById('btn-quit');

function persistBubbles() {
  if (window.bubbleAPI) {
    window.bubbleAPI.saveBubbles(bubbles);
  }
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

function positionMiniPanel(bubble) {
  const panelW = 290;
  const panelH = 295;
  const bubbleSize = 112;
  const gap = 14;

  let left = bubble.x + bubbleSize + gap;
  if (left + panelW > window.innerWidth - 16) {
    left = bubble.x - panelW - gap;
  }
  left = Math.max(16, Math.min(left, window.innerWidth - panelW - 16));

  let top = bubble.y - 20;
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

  if (window.bubbleAPI) {
    window.bubbleAPI.setInteractiveLock(false);
  }
  syncHitRegions();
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
  if (activeBubbleId) {
    popBubble(activeBubbleId);
  }
});

// Cerrar minipestaña con Escape
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && activeBubbleId) {
    closeMiniPanel();
  }
});

window.addEventListener('resize', syncHitRegions);

// Inicializar
async function init() {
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
