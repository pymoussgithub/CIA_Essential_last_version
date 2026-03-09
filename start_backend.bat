@echo off
cd "C:\Users\Py\Desktop\Cia essentiel last\backend"
uvicorn main:app --host 127.0.0.1 --port 8000 --reload
pause