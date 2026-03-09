@echo off

REM Backend
start cmd /k "cd backend && uvicorn main:app --reload"

REM Frontend
start cmd /k "cd frontend && npm run dev"

REM Electron
start cmd /k "npx electron ."
