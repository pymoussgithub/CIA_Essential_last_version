const { app, BrowserWindow, ipcMain, dialog } = require('electron')
const path = require('path')

// Dialog de confirmation natif
ipcMain.handle('confirm-import-matrix', async (event) => {
  const result = await dialog.showMessageBox({
    type: 'question',
    buttons: ['Annuler', 'Importer'],
    defaultId: 1,
    cancelId: 0,
    title: 'Importer Matrix',
    message: 'Importer un nouveau fichier matrix.xlsx ?',
    detail: 'Les élèves existants seront mis à jour. Les nouveaux élèves seront ajoutés.'
  })
  return result.response === 1
})

// Dialog de sélection de fichier
ipcMain.handle('select-matrix-file', async (event) => {
  const result = await dialog.showOpenDialog({
    title: 'Sélectionner matrix.xlsx',
    filters: [{ name: 'Excel', extensions: ['xlsx', 'xls'] }],
    properties: ['openFile']
  })
  if (result.canceled) return null
  return result.filePaths[0]
})

// Lire le fichier et retourner le contenu en base64
ipcMain.handle('read-file-base64', async (event, filePath) => {
  const fs = require('fs')
  const data = fs.readFileSync(filePath)
  return data.toString('base64')
})

function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    autoHideMenuBar: true,
    webPreferences: {
      nodeIntegration: false, // Désactivé pour la sécurité
      contextIsolation: true, // Activé pour la sécurité
      enableRemoteModule: false, // Désactivé pour la sécurité
      scrollBounce: false,
      preload: path.join(__dirname, '../frontend/src/preload.js')
    }
  })

  // En développement, désactiver les avertissements de sécurité
  if (process.env.NODE_ENV === 'development') {
    process.env.ELECTRON_DISABLE_SECURITY_WARNINGS = 'true'
  }

  win.loadURL('http://localhost:5173')

  // Forcer les styles CSS dans le renderer après chargement
  win.webContents.on('did-finish-load', () => {
    win.webContents.insertCSS(`
      html, body, #root {
        height: 100% !important;
        max-height: 100% !important;
        overflow: hidden !important;
        margin: 0 !important;
        padding: 0 !important;
      }
    `)
    win.webContents.setZoomFactor(1.0)
  })
}

app.whenReady().then(createWindow)

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})