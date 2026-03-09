# 🔧 Configuration API Centralisée

## 📡 Configuration réseau

### Backend
- **Port** : `8001`
- **URL** : `http://127.0.0.1:8001`
- **Démarrage** : `uvicorn main:app --host 127.0.0.1 --port 8001`

### Frontend
- **Configuration centralisée** : `src/config.js`
- **Utilisation** : `import { API_URL } from '../config'`
- **Avantages** : Changement de port/URL en un seul endroit

## 🚀 Démarrage

### Terminal 1 - Backend
```bash
cd backend
uvicorn main:app --host 127.0.0.1 --port 8001
```

### Terminal 2 - Frontend
```bash
cd frontend
npm run electron
```

## 📋 Endpoints API

- `GET /` - Status de l'API
- `GET /semaines` - Liste des semaines
- `GET /semaines/{id}/stats` - Statistiques d'une semaine
- `GET /semaines/{id}/ecoles` - Écoles et classes d'une semaine

## ⚙️ Modification du port

Si vous changez le port du backend, modifiez uniquement :
```javascript
// src/config.js
export const API_URL = 'http://127.0.0.1:8001'  // ← Changez ici
```

Tous les appels API se mettront à jour automatiquement ! 🎯