@echo off
REM Cai dat 1 lan cho Windows. Bam dup chuot vao file nay.
cd /d "%~dp0"
python -m venv .venv || (echo Khong tim thay Python. Cai Python 3.11+ tu python.org va tick "Add to PATH". & pause & exit /b 1)
call .venv\Scripts\activate.bat
python -m pip install --upgrade pip
pip install -r requirements.txt
if not exist .env copy .env.example .env
echo.
echo Cai dat xong. Mo file .env, dan API key (neu co), roi bam dup start_windows.bat
pause
