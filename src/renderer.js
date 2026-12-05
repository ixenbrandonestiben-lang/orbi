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

