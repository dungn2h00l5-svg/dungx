#!/usr/bin/env bash
# Chạy việc hằng ngày: cào lịch sử + giá hôm nay + cảnh báo + báo cáo Excel vào thư mục reports/
# Hẹn giờ 8:17 sáng mỗi ngày bằng cron (gõ `crontab -e` rồi thêm dòng dưới, sửa đường dẫn cho đúng):
#   17 8 * * * bash /duong/dan/toi/price_commission_tracker/run_daily.sh
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p reports
if [ ! -f watchlist.txt ]; then
  echo "Chưa có watchlist.txt. Chạy: cp watchlist.example.txt watchlist.txt rồi điền link sản phẩm." >&2
  exit 1
fi
source .venv/bin/activate
python cli.py daily --file watchlist.txt >> reports/nhat_ky.txt 2>&1
