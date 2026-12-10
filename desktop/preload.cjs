const { contextBridge, ipcRenderer } = require('electron')

// Expose specific operations, never ipcRenderer, Node, filesystem or shell.
contextBridge.exposeInMainWorld(
  'dietdiaryDesktop',
  Object.freeze({
    platform: 'windows',
    updateStatus: () => ipcRenderer.invoke('dietdiary:update-status'),
    checkUpdate: () => ipcRenderer.invoke('dietdiary:update-check'),
    downloadUpdate: () => ipcRenderer.invoke('dietdiary:update-download'),
    installUpdate: () => ipcRenderer.invoke('dietdiary:update-install'),
    openGoogleLogin: (url) => ipcRenderer.invoke('dietdiary:login', url),
    onAuthCallback: (callback) => {
      const listener = (_event, url) => {
        if (typeof url === 'string') callback(url)
      }
      ipcRenderer.on('dietdiary:auth', listener)
      void ipcRenderer.invoke('dietdiary:auth-ready').catch(() => {})
      return () => ipcRenderer.removeListener('dietdiary:auth', listener)
    },
  }),
)
