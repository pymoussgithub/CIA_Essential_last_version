const { app, BrowserWindow, ipcMain, dialog } = require('electron')
const path = require('path')
const fs = require('fs')

const BACKEND_HOST = '127.0.0.1'
const BACKEND_PORT = 8001

const gotTheLock = app.requestSingleInstanceLock()

if (!gotTheLock) {
  app.quit()
} else {

let mainWinRef = null
let elevesWindow = null

app.on('second-instance', () => {
  if (mainWinRef) {
    if (mainWinRef.isMinimized()) mainWinRef.restore()
    mainWinRef.focus()
  }
})

// Broadcast refresh to all windows
ipcMain.on('refresh-dashboard', () => {
  BrowserWindow.getAllWindows().forEach(win => {
    win.webContents.send('refresh-dashboard')
  })
})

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
  const data = fs.readFileSync(filePath)
  return data.toString('base64')
})

ipcMain.handle('export-database', async () => {
  const result = await dialog.showSaveDialog({
    title: 'Exporter la base de données',
    defaultPath: `cia-essentiel-${new Date().toISOString().slice(0, 10)}.db`,
    filters: [{ name: 'SQLite', extensions: ['db'] }],
  })
  if (result.canceled || !result.filePath) return { ok: false, canceled: true }

  try {
    const res = await fetch(`http://${BACKEND_HOST}:${BACKEND_PORT}/admin/export-database`)
    if (!res.ok) {
      let detail = `Erreur HTTP ${res.status}`
      try {
        const data = await res.json()
        if (data.detail) detail = data.detail
      } catch {
        // ignore
      }
      throw new Error(detail)
    }

    const buffer = Buffer.from(await res.arrayBuffer())
    fs.writeFileSync(result.filePath, buffer)

    await dialog.showMessageBox({
      type: 'info',
      buttons: ['OK'],
      title: 'Export réussi',
      message: 'Base de données exportée',
      detail: result.filePath,
    })
    return { ok: true, path: result.filePath }
  } catch (err) {
    dialog.showErrorBox('Erreur d\'export', err.message || 'Export impossible')
    return { ok: false, error: err.message }
  }
})

// Ouvrir la fenêtre des élèves
ipcMain.on('open-eleves-window', (event, { semaineId }) => {
  if (elevesWindow && !elevesWindow.isDestroyed()) {
    if (elevesWindow.isMinimized()) elevesWindow.restore()
    elevesWindow.focus()
    return
  }

  elevesWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    title: 'Attribution des Niveaux',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, '../frontend/src/preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  })
  elevesWindow.maximize()

  elevesWindow.on('closed', () => { elevesWindow = null })

  const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged

  if (isDev) {
    elevesWindow.loadURL(`http://localhost:5173/#/eleves?semaineId=${semaineId}`)
  } else {
    elevesWindow.loadFile(path.join(__dirname, '../dist/index.html'), {
      hash: `/eleves?semaineId=${semaineId}`
    })
  }
})

// Ouvrir la fiche classe
ipcMain.on('open-fiche-classe', (event, { classeId, semaineId }) => {
  const ficheClasseWin = new BrowserWindow({
    width: 1100,
    height: 700,
    title: 'Fiche Classe',
    center: true,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, '../frontend/src/preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  })
  ficheClasseWin.maximize()

  const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged

  if (isDev) {
    ficheClasseWin.loadURL(`http://localhost:5173/#/fiche-classe?classeId=${classeId}&semaineId=${semaineId}`)
  } else {
    ficheClasseWin.loadFile(path.join(__dirname, '../dist/index.html'), {
      hash: `/fiche-classe?classeId=${classeId}&semaineId=${semaineId}`
    })
  }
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
  win.maximize()
  mainWinRef = win

  const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged

  // En développement, désactiver les avertissements de sécurité
  if (isDev) {
    process.env.ELECTRON_DISABLE_SECURITY_WARNINGS = 'true'
  }

  if (isDev) {
    win.loadURL('http://localhost:5173#/')
  } else {
    win.loadFile(path.join(__dirname, '../dist/index.html'), {
      hash: '/'
    })
  }

if (isDev) {
  win.webContents.openDevTools({ mode: 'detach' })
}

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

} // end single-instance lock