"""Dùng app bằng dòng lệnh (không cần mở trình duyệt) — tiện để chạy tự động mỗi ngày.

Ví dụ:
  python cli.py fetch --demo --ids 90000000001,90000000002 --days 180 --excel bao_cao.xlsx
  python cli.py fetch --ids 1589295236,45703342049 --days 90 --base-rate 8 --cap 20000
  python cli.py search --keyword "tai nghe"
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

import pandas as pd

from tracker import analysis as A
from tracker.client import AddLiveTagClient, ApiError
from tracker.demo import DEMO_IDS, DemoClient
from tracker.parse import parse_many, summarize_warnings
from tracker.report import build_tables, to_excel_bytes
from tracker.storage import Store
from tracker.utils import load_api_key, parse_inputs

APP_DIR = Path(__file__).resolve().parent


def make_client(args):
    if args.demo:
        return DemoClient()
    key = load_api_key(args.key)
    if not key:
        sys.exit("Thiếu API key. Đặt biến môi trường ADDLIVETAG_API_KEY, tạo file .env, dùng --key, hoặc --demo.")
    return AddLiveTagClient(key)


def cmd_fetch(args):
    client = make_client(args)
    raw = args.ids or ""
    if args.file:
        raw += "\n" + Path(args.file).read_text(encoding="utf-8")
    ids = parse_inputs(raw) or (DEMO_IDS if args.demo else [])
    if not ids:
        sys.exit("Chưa có sản phẩm nào. Dùng --ids hoặc --file.")
    store = Store(APP_DIR / "data" / ("demo.db" if args.demo else "history.db"))
    print(f"Đang cào {len(ids)} sản phẩm, {args.days} ngày…")
    ids, unresolved = client.normalize_inputs(ids)
    for u in unresolved:
        print("⚠ Không tách được item_id, gửi nguyên văn:", u)
    try:
        responses = client.history_all(
            ids, type_=args.type, days=args.days, changes_only=not args.full_daily,
            base_rate=args.base_rate, cap=args.cap,
            progress=lambda d, t: print(f"  {d}/{t}", flush=True),
        )
    except ApiError as e:
        sys.exit(f"Lỗi API ({e.status_code}): {e}")
    batch = parse_many(responses)
    store.save(batch, note="cli-demo" if args.demo else "cli")
    for w in summarize_warnings(batch.warnings):
        print("⚠", w)
    item_ids = batch.products["item_id"].tolist()
    price, comm, products = store.price(item_ids), store.commission(item_ids), store.products(item_ids)
    ov = A.overview(price, comm, products)
    if not ov.empty:
        cols = ["product_name", "current_price", "min_price", "pct_days_higher", "fake_discount_events",
                "last_commission_vnd", "signal", "score"]
        with pd.option_context("display.width", 200, "display.max_columns", 20):
            print(ov[[c for c in cols if c in ov]].to_string(index=False))
    if args.excel:
        Path(args.excel).write_bytes(to_excel_bytes(build_tables(price, comm, products)))
        print("Đã ghi báo cáo:", args.excel)


def cmd_search(args):
    client = make_client(args)
    res = client.search_products(args.keyword, limit=args.limit)
    for p in res.get("products", []):
        print(f"{p.get('itemId')}\t{p.get('price', 0):>12,.0f} ₫\t{(p.get('commissionRate') or 0) * 100:5.1f}%\t"
              f"{p.get('name', '')[:70]}")


def main(argv=None):
    ap = argparse.ArgumentParser(description="Cào & phân tích lịch sử giá/hoa hồng Sàn Cam (data.addlivetag.com)")
    ap.add_argument("--demo", action="store_true", help="Dùng dữ liệu giả lập, không cần key")
    ap.add_argument("--key", help="API key (ưu tiên hơn biến môi trường)")
    sub = ap.add_subparsers(dest="cmd", required=True)

    f = sub.add_parser("fetch", help="Cào lịch sử giá/hoa hồng và in bảng tổng quan")
    f.add_argument("--ids", help="Danh sách item_id hoặc link, ngăn bằng dấu phẩy")
    f.add_argument("--file", help="File văn bản, mỗi dòng 1 item_id/link")
    f.add_argument("--days", type=int, default=90)
    f.add_argument("--type", choices=["both", "price", "commission"], default="both")
    f.add_argument("--full-daily", action="store_true",
                   help="Lấy đủ từng ngày (mặc định chỉ lấy ngày có thay đổi — nhẹ hơn, tài liệu API khuyên bật)")
    f.add_argument("--base-rate", type=float, help="% HH sàn theo tier của bạn, vd 8")
    f.add_argument("--cap", type=int, help="Trần HH sàn (₫), vd 20000")
    f.add_argument("--excel", help="Ghi báo cáo Excel ra file này")
    f.set_defaults(func=cmd_fetch)

    s = sub.add_parser("search", help="Tìm sản phẩm có hoa hồng theo từ khóa")
    s.add_argument("--keyword", required=True)
    s.add_argument("--limit", type=int, default=20)
    s.set_defaults(func=cmd_search)

    args = ap.parse_args(argv)
    args.func(args)


if __name__ == "__main__":
    main()
