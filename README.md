# Orbi 🫧

> **Tus prioridades en órbita. Hazlas explotar.**

Orbi es una aplicación de escritorio multiplataforma (Windows, macOS y Linux) hecha con **Electron** que deja burbujas flotantes tipo **glass** sobre tu pantalla para recordarte tus tareas y frases de motivación, usando los colores de un **semáforo**.

## ✨ Funciones

- **Burbujas glass compactas:** translúcidas para ver lo que hay detrás. Tamaño **S / M / L** y transparencia ajustable (18% – 85%).
- **Colores de semáforo:**
  - 🔴 **Rojo:** urgente / crítico
  - 🟡 **Amarillo:** importante
  - 🟢 **Verde:** tranquilo o frase de motivación
- **Arrastra** las burbujas a cualquier lugar; los clics en zonas vacías pasan a tus otros programas.
- **Minipestaña:** clic en una burbuja para leer y editar título, detalles y color.
- **Finalizado 💥:** la burbuja explota con partículas y sonido.
- **Encima o detrás de tus ventanas:** botón `📌` / `🪟` o `Ctrl + Shift + P`.
- **Inicio automático** al encender la computadora (configurable en `⚙`).
- **Guardado automático** de burbujas, posiciones y ajustes.

## ⌨️ Atajos

| Atajo | Acción |
| :--- | :--- |
| `Ctrl + Shift + B` (`Cmd` en Mac) | Ocultar / mostrar burbujas |
| `Ctrl + Shift + P` (`Cmd` en Mac) | Alternar encima / detrás de ventanas |
| `Esc` | Cerrar minipestaña o ajustes |

## 🚀 Instalación

Requisitos: [Node.js](https://nodejs.org) 20 o superior.

```bash
git clone https://github.com/ixenbrandonestiben-lang/orbi.git
cd orbi
npm install
npm start
```

### Acceso directo en Windows

```bash
npm run instalar:windows
```

Crea el ícono **Orbi** en tu Escritorio y en el menú Inicio.

### Linux

Electron necesita algunas librerías del sistema:

```bash
sudo apt install -y libnss3 libasound2t64
```

## 🗂️ Estructura

```
orbi/
├── src/
│   ├── main.js        # Proceso principal: ventana overlay, ajustes, inicio automático
│   ├── preload.js     # Puente seguro entre Electron y la interfaz
│   ├── index.html     # Capas, minipestaña, ajustes y dock
│   ├── styles.css     # Estilo glass y animaciones
│   └── renderer.js    # Burbujas, arrastre, edición y explosión
├── scripts/
│   ├── generar-icono.mjs     # Genera instalador/orbi.png y orbi.ico
│   └── instalar-windows.ps1  # Accesos directos en Windows
├── instalador/        # Íconos de la app
└── iniciar.ps1        # Lanzador sin consola para Windows
```

## 🌿 Ramas y contribución

Consulta [CONTRIBUTING.md](CONTRIBUTING.md) para el flujo `main` / `dev` / `feature/*` y la convención de commits.

## 📄 Licencia

[MIT](LICENSE)
