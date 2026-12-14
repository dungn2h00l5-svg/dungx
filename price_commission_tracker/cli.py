"""Dùng app bằng dòng lệnh (không cần mở trình duyệt) — tiện để chạy tự động mỗi ngày.

Lưu ý: --demo và --key đặt TRƯỚC tên lệnh.

Ví dụ:
  python cli.py --demo fetch --ids 90000000001,90000000002 --days 180 --excel bao_cao.xlsx
  python cli.py fetch --ids 1589295236,45703342049 --days 90 --base-rate 8 --cap 20000
  python cli.py search --keyword "tai nghe"
  python cli.py search --shop 1000000
  python cli.py now --file watchlist.txt                 # giá & hoa hồng HÔM NAY
  python cli.py alerts --days 7                          # cảnh báo từ dữ liệu đã lưu
  python cli.py daily --file watchlist.txt               # việc chạy mỗi sáng: cào + giá hôm nay + cảnh báo + Excel
  python cli.py link --aff-id 17312345678 --sub fb --sub tet2027 --ids "https://shopee.vn/a-i.1.2"
"""

from __future__ import annotations

import argparse
import sys
from datetime import date
from pathlib import Path

import pandas as pd

from tracker import analysis as A
from tracker.affiliate import AffiliateError, build_affiliate_link
from tracker.client import AddLiveTagClient, ApiError
from tracker.demo import DEMO_IDS, DemoClient
from tracker.parse import parse_batch_products, parse_many, summarize_warnings
from tracker.report import build_tables, to_csv_bytes, to_excel_bytes
from tracker.storage import Store
from tracker.utils import load_api_key, parse_inputs

APP_DIR = Path(__file__).resolve().parent

# Windows mặc định in ra console bằng bảng mã cũ → chữ tiếng Việt/emoji có thể làm lệnh lỗi.
for _stream in (sys.stdout, sys.stderr):
    try:
        _stream.reconfigure(encoding="utf-8")
    except (AttributeError, ValueError):
        pass


def make_client(args):
    if args.demo:
        return DemoClient()
    key = load_api_key(args.key)
    if not key:
        sys.exit("Thiếu API key. Đặt biến môi trường ADDLIVETAG_API_KEY, tạo file .env, dùng --key, hoặc --demo.")
    return AddLiveTagClient(key)


def make_store(args) -> Store:
    return Store(APP_DIR / "data" / ("demo.db" if args.demo else "history.db"))


def read_ids(args, fallback_demo: bool = True) -> list[str]:
    raw = getattr(args, "ids", None) or ""
    if getattr(args, "file", None):
        raw += "\n" + Path(args.file).read_text(encoding="utf-8")
    ids = parse_inputs(raw)
    if not ids and args.demo and fallback_demo:
        ids = list(DEMO_IDS)
    return ids


def rate_args(args):
    return {"base_rate": args.base_rate, "cap": args.cap}


def print_table(df: pd.DataFrame, cols: list[str]) -> None:
    with pd.option_context("display.width", 200, "display.max_columns", 20, "display.max_colwidth", 60):
        print(df[[c for c in cols if c in df]].to_string(index=False))


def print_alerts(al: pd.DataFrame) -> None:
    if al.empty:
        print("🔔 Không có cảnh báo nào.")
        return
    print(f"🔔 {len(al)} cảnh báo:")
    for r in al.itertuples():
        when = f"{r.date:%d/%m}" if pd.notna(r.date) else "     "
        print(f"  {r.level} {when}  {r.product_name[:45]:<45}  {r.message}")


# --------------------------------------------------------------------------- các bước dùng chung
def run_history(client, store, ids, args) -> list[str]:
    print(f"📥 Cào lịch sử {len(ids)} sản phẩm, {args.days} ngày…")
    ids, unresolved = client.normalize_inputs(ids)
    for u in unresolved:
        print("⚠ Không tách được item_id, gửi nguyên văn:", u)
    responses = client.history_all(
        ids, type_=args.type, days=args.days, changes_only=not args.full_daily, **rate_args(args),
        progress=lambda d, t: print(f"  {d}/{t}", flush=True),
    )
    batch = parse_many(responses)
    store.save(batch, note="cli-demo" if args.demo else "cli")
    for w in summarize_warnings(batch.warnings):
        print("⚠", w)
    return batch.products["item_id"].tolist()


def run_current(client, store, ids, args) -> pd.DataFrame:
    print(f"⚡ Lấy giá & hoa hồng hôm nay cho {len(ids)} sản phẩm…")
    ids, _ = client.normalize_inputs(ids)
    res = client.product_batch_all(ids, max_api=args.max_api, **rate_args(args),
                                   progress=lambda d, t: print(f"  {d}/{t}", flush=True))
    cur = parse_batch_products(res["products"])
    if not cur.empty:
        store.save_current(cur)
    print(f"  Có {len(cur)}/{len(ids)} sản phẩm.")
    if res["cooldown_seconds"]:
        print(f"⏸ Sàn đang tạm chặn nguồn → đã DỪNG (đúng hướng dẫn API). Chạy lại sau ~{res['cooldown_seconds']} giây "
              f"cho {len(res['pending']) + len(res['stale'])} sản phẩm còn lại.")
    elif res["pending"]:
        print(f"⏳ {len(res['pending'])} sản phẩm chưa lấy kịp — chạy lại sau ít phút.")
    if res["stale"]:
        print(f"ℹ {len(res['stale'])} sản phẩm dùng bản lưu cũ (stale).")
    for i in res["not_found"]:
        print("✖ Không tìm thấy:", i)
    for e in res["errors"]:
        print("✖ Đầu vào hỏng:", e)
    return cur


# --------------------------------------------------------------------------- lệnh
def cmd_fetch(args):
    client, store = make_client(args), make_store(args)
    ids = read_ids(args)
    if not ids:
        sys.exit("Chưa có sản phẩm nào. Dùng --ids hoặc --file.")
    try:
        item_ids = run_history(client, store, ids, args)
    except ApiError as e:
        sys.exit(f"Lỗi API ({e.status_code}): {e}")
    price, comm, products = store.price(item_ids), store.commission(item_ids), store.products(item_ids)
    ov = A.overview(price, comm, products)
    if not ov.empty:
        print_table(ov, ["product_name", "current_price", "min_price", "pct_days_higher", "fake_discount_events",
                         "last_commission_vnd", "signal", "score"])
    if args.excel:
        Path(args.excel).write_bytes(to_excel_bytes(build_tables(price, comm, products)))
        print("Đã ghi báo cáo:", args.excel)


def cmd_search(args):
    client = make_client(args)
    if not args.keyword and not args.shop:
        sys.exit("Cần --keyword hoặc --shop.")
    try:
        res = client.shop_products(args.shop, limit=args.limit) if args.shop else \
            client.search_products(args.keyword, limit=args.limit)
    except (ApiError, ValueError) as e:
        sys.exit(f"Lỗi: {e}")
    if res.get("warning"):
        print("ℹ", res["warning"])
    for p in res.get("products", []):
        print(f"{p.get('itemId')}\t{p.get('price', 0):>12,.0f} ₫\t{(p.get('commissionRate') or 0) * 100:5.1f}%\t"
              f"{p.get('name', '')[:70]}")


def cmd_now(args):
    client, store = make_client(args), make_store(args)
    ids = read_ids(args)
    if not ids:
        sys.exit("Chưa có sản phẩm nào. Dùng --ids hoặc --file.")
    try:
        cur = run_current(client, store, ids, args)
    except ApiError as e:
        sys.exit(f"Lỗi API ({e.status_code}): {e}")
    if not cur.empty:
        print_table(cur, ["item_id", "product_name", "shop_name", "cat_name", "price", "total_rate_pct", "commission",
                          "data_source"])


def cmd_alerts(args):
    store = make_store(args)
    ids = read_ids(args, fallback_demo=False) or None
    price, comm, products = store.price(ids), store.commission(ids), store.products(ids)
    if price.empty:
        sys.exit("Chưa có dữ liệu lịch sử. Chạy lệnh fetch hoặc daily trước.")
    print_alerts(A.alerts(price, comm, products, store.current(ids), recent_days=args.days, move_pct=args.move_pct))


def cmd_daily(args):
    """Việc chạy mỗi sáng: cào lịch sử ngắn (chỉ ngày có thay đổi) + giá hôm nay + cảnh báo + báo cáo Excel."""
    client, store = make_client(args), make_store(args)
    ids = read_ids(args)
    if not ids:
        sys.exit("Chưa có sản phẩm nào. Tạo file watchlist.txt (mỗi dòng 1 link/item_id) rồi dùng --file.")
    item_ids: list[str] = []
    try:
        item_ids = run_history(client, store, ids, args)
    except ApiError as e:
        print(f"✖ Không cào được lịch sử ({e.status_code}): {e}")
        if e.status_code == 401:
            sys.exit(1)
    if not args.skip_current:
        try:
            run_current(client, store, ids, args)
        except ApiError as e:
            print(f"✖ Không lấy được giá hôm nay ({e.status_code}): {e}")
    ids_for_report = item_ids or None
    price, comm, products = store.price(ids_for_report), store.commission(ids_for_report), store.products(ids_for_report)
    current = store.current(ids_for_report)
    if price.empty:
        sys.exit("Chưa có dữ liệu để phân tích.")
    al = A.alerts(price, comm, products, current, recent_days=args.alert_days, move_pct=args.move_pct)
    print_alerts(al)
    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    today = date.today().isoformat()
    xlsx = out_dir / f"bao_cao_{today}.xlsx"
    xlsx.write_bytes(to_excel_bytes(build_tables(price, comm, products, current, al)))
    (out_dir / f"canh_bao_{today}.csv").write_bytes(to_csv_bytes(al))
    print(f"📄 Đã ghi: {xlsx}  và  {out_dir / f'canh_bao_{today}.csv'}")


def cmd_link(args):
    links = parse_lines(args.ids, args.file)
    if not links:
        sys.exit("Cần --ids (link, ngăn bằng dấu phẩy) hoặc --file.")
    bad = 0
    for line in links:
        try:
            print(build_affiliate_link(line, args.aff_id, args.sub or []))
        except AffiliateError as e:
            bad += 1
            print(f"✖ {e}", file=sys.stderr)
    if bad:
        sys.exit(1)


def parse_lines(ids: str | None, file: str | None) -> list[str]:
    raw = (ids or "").replace(",", "\n")
    if file:
        raw += "\n" + Path(file).read_text(encoding="utf-8")
    return [x.strip() for x in raw.splitlines() if x.strip()]


def main(argv=None):
    ap = argparse.ArgumentParser(description="Cào & phân tích lịch sử giá/hoa hồng Sàn Cam (data.addlivetag.com)")
    ap.add_argument("--demo", action="store_true", help="Dùng dữ liệu giả lập, không cần key (đặt TRƯỚC tên lệnh)")
    ap.add_argument("--key", help="API key (ưu tiên hơn .env / biến môi trường; đặt TRƯỚC tên lệnh)")
    sub = ap.add_subparsers(dest="cmd", required=True)

    def add_inputs(p):
        p.add_argument("--ids", help="Danh sách item_id hoặc link, ngăn bằng dấu phẩy")
        p.add_argument("--file", help="File văn bản, mỗi dòng 1 item_id/link")

    def add_rates(p):
        p.add_argument("--base-rate", type=float, help="% HH sàn theo tier của bạn, vd 8")
        p.add_argument("--cap", type=int, help="Trần HH sàn (₫), vd 20000")

    def add_history(p, days):
        p.add_argument("--days", type=int, default=days)
        p.add_argument("--type", choices=["both", "price", "commission"], default="both")
        p.add_argument("--full-daily", action="store_true",
                       help="Lấy đủ từng ngày (mặc định chỉ lấy ngày có thay đổi — nhẹ hơn, tài liệu API khuyên bật)")

    f = sub.add_parser("fetch", help="Cào lịch sử giá/hoa hồng và in bảng tổng quan")
    add_inputs(f), add_history(f, 90), add_rates(f)
    f.add_argument("--excel", help="Ghi báo cáo Excel ra file này")
    f.set_defaults(func=cmd_fetch)

    s = sub.add_parser("search", help="Tìm sản phẩm có hoa hồng theo từ khóa hoặc theo shop")
    s.add_argument("--keyword")
    s.add_argument("--shop", help="shopId (dãy số) — liệt kê sản phẩm có hoa hồng của 1 shop")
    s.add_argument("--limit", type=int, default=20)
    s.set_defaults(func=cmd_search)

    n = sub.add_parser("now", help="Giá & hoa hồng HÔM NAY (theo lô 100, tự dừng khi sàn chặn)")
    add_inputs(n), add_rates(n)
    n.add_argument("--max-api", type=int, default=20, help="Số SP tối đa được gọi nguồn mỗi request (≤ 50)")
    n.set_defaults(func=cmd_now)

    a = sub.add_parser("alerts", help="In cảnh báo từ dữ liệu đã lưu")
    add_inputs(a)
    a.add_argument("--days", type=int, default=7, help="Xét bao nhiêu ngày gần nhất")
    a.add_argument("--move-pct", type=float, default=10, help="Ngưỡng tăng/giảm đáng chú ý (%)")
    a.set_defaults(func=cmd_alerts)

    d = sub.add_parser("daily", help="Chạy mỗi sáng: cào + giá hôm nay + cảnh báo + Excel trong thư mục reports/")
    add_inputs(d), add_history(d, 30), add_rates(d)
    d.add_argument("--alert-days", type=int, default=7)
    d.add_argument("--move-pct", type=float, default=10)
    d.add_argument("--max-api", type=int, default=20)
    d.add_argument("--skip-current", action="store_true", help="Bỏ bước lấy giá hôm nay")
    d.add_argument("--out-dir", default=str(APP_DIR / "reports"))
    d.set_defaults(func=cmd_daily)

    lk = sub.add_parser("link", help="Tạo link affiliate an_redir từ link sản phẩm (không gọi API)")
    lk.add_argument("--aff-id", required=True, help="affiliate_id (dãy số)")
    lk.add_argument("--sub", action="append", help="sub_id, lặp lại tối đa 5 lần theo thứ tự sub1..sub5")
    lk.add_argument("--ids", help="Link sản phẩm, ngăn bằng dấu phẩy")
    lk.add_argument("--file", help="File, mỗi dòng 1 link sản phẩm")
    lk.set_defaults(func=cmd_link)

    args = ap.parse_args(argv)
    args.func(args)


if __name__ == "__main__":
    main()
