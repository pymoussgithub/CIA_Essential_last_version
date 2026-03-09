const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('electron', {
  confirmImportMatrix: () => ipcRenderer.invoke('confirm-import-matrix'),
  selectMatrixFile: () => ipcRenderer.invoke('select-matrix-file'),
  readFileBase64: (filePath) => ipcRenderer.invoke('read-file-base64', filePath),
  showImportResultDialog: (inserted, updated) => ipcRenderer.invoke('show-import-result-dialog', inserted, updated)
})