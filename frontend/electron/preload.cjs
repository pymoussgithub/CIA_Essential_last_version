const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('electron', {
  confirmImportMatrix: () => ipcRenderer.invoke('confirm-import-matrix'),
  selectMatrixFile: () => ipcRenderer.invoke('select-matrix-file'),
  readFileBase64: (filePath) => ipcRenderer.invoke('read-file-base64', filePath),
  showImportResultDialog: (inserted, updated) => ipcRenderer.invoke('show-import-result-dialog', inserted, updated),
  openElevesWindow: (semaineId) => ipcRenderer.send('open-eleves-window', { semaineId }),
  openFicheClasse: (classeId, semaineId) => ipcRenderer.send('open-fiche-classe', { classeId, semaineId }),
  confirmQuit: () => ipcRenderer.send('quit-confirmed'),
  exportDatabase: () => ipcRenderer.invoke('export-database'),
  send: (channel, data) => ipcRenderer.send(channel, data),
  receive: (channel, callback) => {
    const listener = (_, ...args) => callback(...args)
    ipcRenderer.on(channel, listener)
    return () => ipcRenderer.removeListener(channel, listener)
  }
})

