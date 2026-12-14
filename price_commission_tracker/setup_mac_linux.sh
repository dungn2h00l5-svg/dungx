#!/usr/bin/env bash
# Cài đặt 1 lần cho macOS / Linux:  bash setup_mac_linux.sh
set -e
cd "$(dirname "$0")"
python3 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
pip install -r requirements.txt
[ -f .env ] || cp .env.example .env
echo "Cài đặt xong. Dán API key vào file .env (nếu có), rồi chạy: bash start_mac_linux.sh"
