@echo off
rem Chạy việc hằng ngày: cào lịch sử + giá hôm nay + cảnh báo + báo cáo Excel vào thư mục reports\
rem Hẹn giờ 8:17 sáng mỗi ngày (chạy 1 lần trong Command Prompt):
rem   schtasks /Create /SC DAILY /ST 08:17 /TN "TheoDoiGiaSanCam" /TR "\"%~f0\""
rem Xoá hẹn giờ:  schtasks /Delete /TN "TheoDoiGiaSanCam" /F
cd /d "%~dp0"
if not exist reports mkdir reports
if not exist watchlist.txt (
  echo Chua co file watchlist.txt. Copy watchlist.example.txt thanh watchlist.txt roi dien link san pham.
  exit /b 1
)
call .venv\Scripts\activate.bat
set PYTHONIOENCODING=utf-8
python cli.py daily --file watchlist.txt >> reports\nhat_ky.txt 2>&1
