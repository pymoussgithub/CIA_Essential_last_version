# 🖥️ Application Desktop avec Electron

Ce projet utilise maintenant Electron pour créer une vraie application desktop native.

## 🚀 Démarrage

### Installation des dépendances
```bash
cd frontend
npm install
```

### Développement
```bash
cd frontend
npm run electron
```
Cela lance simultanément :
- Le serveur de développement Vite (port 5173)
- L'application Electron avec DevTools ouvertes

### Production
```bash
cd frontend
npm run dist
```
Cela crée des installateurs natifs pour Windows, macOS et Linux dans le dossier `dist-electron`.

## 📁 Structure

```
electron/
├── main.js              # Processus principal Electron
└── ...

frontend/
├── package.json         # Scripts Electron ajoutés
├── vite.config.js       # Configuration pour Electron
└── ...

electron-builder.json    # Configuration de build
```

## 🎯 Fonctionnalités

- **Interface native** : Fenêtre sans barre de titre navigateur
- **Icône système** : Apparaît dans la barre des tâches/menu démarrer
- **DevTools** : Automatiquement ouvertes en développement
- **Build multiplateforme** : Windows (.exe), macOS (.dmg), Linux (.AppImage)

## 🔧 Scripts disponibles

- `npm run dev` : Serveur Vite seul
- `npm run electron` : Développement avec Electron
- `npm run build` : Build production
- `npm run dist` : Build + création des installateurs