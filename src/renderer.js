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
