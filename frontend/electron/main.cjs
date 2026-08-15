const { app, BrowserWindow, ipcMain, dialog } = require('electron')
const path = require('path')
const fs = require('fs')
const http = require('http')
const { spawn } = require('child_process')

const gotTheLock = app.requestSingleInstanceLock()

if (!gotTheLock) {
  app.quit()
} else {

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.focus()
  }
})

let backendProcess = null
let splashWindow = null
let mainWindow = null
let elevesWindow = null
let isQuitting = false

const BACKEND_PORT = 8001
const BACKEND_HOST = '127.0.0.1'
const BACKEND_READY_TIMEOUT_MS = 90000

// Aligné avec backend/license_check.py et frontend/src/config/license.js
const LICENSE_START = new Date(2026, 5, 2, 0, 0, 0, 0)
const LICENSE_END = new Date(2026, 9, 1, 23, 59, 59, 999)

function isLicenseValid() {
  const now = new Date()
  return now >= LICENSE_START && now <= LICENSE_END
}

function formatLicenseDate(d) {
  const day = String(d.getDate()).padStart(2, '0')
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const year = d.getFullYear()
  return `${day}/${month}/${year}`
}

async function ensureLicenseOrExit() {
  if (isLicenseValid()) return true

  await dialog.showMessageBox({
    type: 'warning',
    buttons: ['Fermer'],
    defaultId: 0,
    noLink: true,
    title: 'Licence expirée',
    message: 'Licence expirée',
    detail:
      'La licence de ce logiciel a expiré ou n\'est pas encore active.\n\n' +
      `Période autorisée : du ${formatLicenseDate(LICENSE_START)} au ${formatLicenseDate(LICENSE_END)}.`
  })
  app.quit()
  return false
}

function getDbPath() {
  const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged
  if (isDev) return null

  const userDataDir = app.getPath('userData')
  return path.join(userDataDir, 'school_management.db')
}

function ensureDbCopied(dbPath) {
  if (!dbPath) return
  if (fs.existsSync(dbPath)) return

  const bundledDb = path.join(process.resourcesPath, 'backend', 'school_management.db')
  if (fs.existsSync(bundledDb)) {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true })
    fs.copyFileSync(bundledDb, dbPath)
  }
}

function getBackendCommand() {
  const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged

  if (isDev) {
    return {
      command: process.platform === 'win32' ? 'python' : 'python3',
      args: ['-m', 'uvicorn', 'backend.main:app', '--host', BACKEND_HOST, '--port', String(BACKEND_PORT)],
      cwd: path.join(__dirname, '..', '..'),
      env: { ...process.env }
    }
  }

  const exeName = process.platform === 'win32' ? 'cia-backend.exe' : 'cia-backend'
  const exePath = path.join(process.resourcesPath, 'backend', exeName)
  return {
    command: exePath,
    args: [],
    cwd: path.join(process.resourcesPath, 'backend'),
    env: { ...process.env, CIA_DB_PATH: getDbPath() }
  }
}

function startBackend() {
  if (backendProcess) return

  const dbPath = getDbPath()
  ensureDbCopied(dbPath)

  const { command, args, cwd, env } = getBackendCommand()
  backendProcess = spawn(command, args, {
    cwd,
    windowsHide: true,
    stdio: 'ignore',
    env
  })

  backendProcess.on('exit', () => {
    backendProcess = null
  })
}

function stopBackend() {
  if (!backendProcess) return
  try {
    backendProcess.kill()
  } catch {
    // ignore
  } finally {
    backendProcess = null
  }
}

function pingBackend() {
  return new Promise((resolve) => {
    const req = http.get(
      { host: BACKEND_HOST, port: BACKEND_PORT, path: '/', timeout: 1000 },
      (res) => {
        res.resume()
        resolve(res.statusCode && res.statusCode < 500)
      }
    )
    req.on('error', () => resolve(false))
    req.on('timeout', () => {
      req.destroy()
      resolve(false)
    })
  })
}

async function waitForBackendReady(timeoutMs = BACKEND_READY_TIMEOUT_MS) {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    if (await pingBackend()) return true
    await new Promise(r => setTimeout(r, 250))
  }
  return false
}

function createSplash() {
  splashWindow = new BrowserWindow({
    width: 460,
    height: 300,
    frame: false,
    resizable: false,
    movable: true,
    alwaysOnTop: true,
    skipTaskbar: false,
    backgroundColor: '#1E3A5F',
    title: 'Cia Essentiel',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false
    }
  })
  splashWindow.loadFile(path.join(__dirname, 'splash.html'))
  splashWindow.on('closed', () => { splashWindow = null })
}

function closeSplash() {
  if (splashWindow && !splashWindow.isDestroyed()) {
    splashWindow.close()
  }
  splashWindow = null
}

ipcMain.on('quit-confirmed', () => {
  isQuitting = true
  app.quit()
})

ipcMain.on('refresh-dashboard', () => {
  BrowserWindow.getAllWindows().forEach(win => {
    win.webContents.send('refresh-dashboard')
  })
})

ipcMain.handle('confirm-import-matrix', async () => {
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

ipcMain.handle('select-matrix-file', async () => {
  const result = await dialog.showOpenDialog({
    title: 'Sélectionner matrix.xlsx',
    filters: [{ name: 'Excel', extensions: ['xlsx', 'xls'] }],
    properties: ['openFile']
  })
  if (result.canceled) return null
  return result.filePaths[0]
})

ipcMain.handle('read-file-base64', async (_event, filePath) => {
  const fs = require('fs')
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

ipcMain.on('open-eleves-window', (_event, { semaineId }) => {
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
      preload: path.join(__dirname, 'preload.cjs'),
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
    elevesWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'), {
      hash: `/eleves?semaineId=${semaineId}`
    })
  }
})

ipcMain.on('open-fiche-classe', (_event, { classeId, semaineId }) => {
  const ficheClasseWin = new BrowserWindow({
    width: 1100,
    height: 700,
    title: 'Fiche Classe',
    center: true,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false
    }
  })
  ficheClasseWin.maximize()

  const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged

  if (isDev) {
    ficheClasseWin.loadURL(`http://localhost:5173/#/fiche-classe?classeId=${classeId}&semaineId=${semaineId}`)
  } else {
    ficheClasseWin.loadFile(path.join(__dirname, '..', 'dist', 'index.html'), {
      hash: `/fiche-classe?classeId=${classeId}&semaineId=${semaineId}`
    })
  }
})

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      enableRemoteModule: false,
      scrollBounce: false,
      preload: path.join(__dirname, 'preload.cjs')
    }
  })

  const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged

  if (isDev) {
    process.env.ELECTRON_DISABLE_SECURITY_WARNINGS = 'true'
    mainWindow.loadURL('http://localhost:5173#/')
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'), { hash: '/' })
  }

  mainWindow.webContents.on('did-finish-load', () => {
    mainWindow.webContents.insertCSS(`
      html, body, #root {
        height: 100% !important;
        max-height: 100% !important;
        overflow: hidden !important;
        margin: 0 !important;
        padding: 0 !important;
      }
    `)
    mainWindow.webContents.setZoomFactor(1.0)
  })

  // Show the main window only once it's painted, then close the splash.
  // ready-to-show fires after first paint => no white flash.
  mainWindow.once('ready-to-show', () => {
    mainWindow.maximize()
    mainWindow.show()
    closeSplash()
  })

  mainWindow.on('close', (event) => {
    if (isQuitting) return
    event.preventDefault()
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('request-quit-confirm')
    }
  })

  mainWindow.on('closed', () => { mainWindow = null })
}

async function bootstrap() {
  if (!(await ensureLicenseOrExit())) return

  createSplash()

  // Spawn the backend in parallel — don't block the UI thread.
  startBackend()

  const ready = await waitForBackendReady()
  if (!ready) {
    closeSplash()
    dialog.showErrorBox(
      'Erreur de démarrage',
      `Le service interne n'a pas répondu après ${Math.round(BACKEND_READY_TIMEOUT_MS / 1000)}s.\n` +
      `L'application va s'ouvrir, mais certaines fonctions risquent de ne pas marcher.`
    )
  }

  createMainWindow()
}

app.whenReady().then(bootstrap)

app.on('before-quit', () => {
  stopBackend()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

} // end single-instance lock
