const { app, BrowserWindow, ipcMain, screen, globalShortcut } = require('electron');
const path = require('path');
const fs = require('fs');

// Mejor soporte de transparencia en Linux
if (process.platform === 'linux') {
  app.commandLine.appendSwitch('enable-transparent-visuals');
}

let overlayWindow = null;
let hitRegions = [];
let interactiveLock = false;
let isIgnoringMouse = true;
let pollTimer = null;

