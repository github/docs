// Deliberately tiny: the page only learns that it runs inside the desktop shell.
const { contextBridge } = require('electron');
contextBridge.exposeInMainWorld('workspaceShell', { platform: 'windows-desktop' });
