"""Dữ liệu MÔ PHỎNG (demo) có đúng cấu trúc JSON của history.php.

Dùng khi chưa có API key: app vẫn chạy trọn quy trình (gọi → parse → lưu → phân tích)
để bạn hiểu cách hoạt động. Mọi con số ở đây là GIẢ LẬP, không phải giá thật trên sàn.
"""

from __future__ import annotations

import hashlib
import random
import unicodedata
from datetime import date, timedelta

DEMO_CATALOG = [
    # item_id, tên, giá nền, kiểu biến động, % HH seller (Xtra), ngành có HH sàn?
    ("90000000001", "Tai nghe Bluetooth TWS (demo)", 289000, "double_day", 0.03, True),
    ("90000000002", "Áo thun cotton unisex (demo)", 129000, "fake_discount", 0.0, True),
    ("90000000003", "Nồi chiên không dầu 5L (demo)", 1290000, "downtrend", 0.0, True),
    ("90000000004", "Son kem lì (demo)", 159000, "stable", 0.05, True),
    ("90000000005", "Sữa rửa mặt 150ml (demo)", 99000, "volatile", 0.02, True),
    ("90000000006", "Bình giữ nhiệt 500ml (demo)", 189000, "uptrend", 0.0, True),
    ("90000000007", "Chuột không dây (demo)", 149000, "inflated_original", 0.01, True),
    ("90000000008", "Kem chống nắng SPF50 (demo)", 245000, "weekly_flash", 0.04, False),
]
DEMO_IDS = [c[0] for c in DEMO_CATALOG]
ACCOUNT_TIERS = [0.035, 0.05, 0.08, 0.025, 0.04]  # % HH sàn của các tài khoản affiliate bị xoay vòng


def _seed(item_id: str) -> int:
    return int(hashlib.md5(item_id.encode()).hexdigest()[:8], 16)


def _round(v: float) -> int:
    return int(round(v / 1000.0) * 1000)


def _profile(item_id: str):
    for c in DEMO_CATALOG:
        if c[0] == item_id:
            return c
    rng = random.Random(_seed(item_id))
    kind = rng.choice(["double_day", "stable", "volatile", "downtrend", "uptrend", "weekly_flash"])
    return (item_id, f"Sản phẩm demo {item_id}", rng.choice([79000, 149000, 259000, 499000, 899000]), kind,
            rng.choice([0.0, 0.0, 0.02, 0.03]), True)


def _price_path(item_id: str, start: date, end: date):
    _, _, base, kind, _, _ = _profile(item_id)
    rng = random.Random(_seed(item_id) + 7)
    n = (end - start).days + 1
    factor = 1.0  # lệch ngẫu nhiên quanh giá nền (không cộng dồn để giá không trôi quá xa)
    out = []
    for i in range(n):
        d = start + timedelta(days=i)
        trend = 1.0
        step = (i // 30) * 30  # đổi giá theo bậc mỗi ~30 ngày, như shop thật
        if kind == "downtrend":
            trend = 1.0 - 0.30 * step / max(1, n - 1)
        if kind == "uptrend":
            trend = 1.0 + 0.30 * step / max(1, n - 1)
        if kind == "volatile" and rng.random() < 0.18:
            factor = rng.uniform(0.85, 1.12)
        elif kind not in ("stable", "volatile", "fake_discount") and rng.random() < 0.02:
            factor = rng.uniform(0.93, 1.07)
        regular = base * trend * factor
        price = regular
        original = regular
        flash = False
        if kind == "double_day" and d.day == d.month:
            price, flash = regular * 0.72, True
        if kind == "weekly_flash" and d.weekday() == 4:
            price, flash = regular * 0.85, True
        if kind == "inflated_original":
            original = base * 2.6
        if kind == "fake_discount":
            # 12 ngày trước mỗi ngày đôi: đẩy giá lên 189k; ngày đôi "giảm" về đúng giá cũ, gạch giá 259k
            dd = date(d.year, d.month, d.month) if d.month <= 12 else None
            if dd and 0 < (dd - d).days <= 12:
                price = original = 189000
            elif dd and d == dd:
                price, original, flash = base, 259000, True
        if kind == "double_day" and d.day == d.month:
            original = regular
        out.append((d, _round(price), _round(max(original, price)), flash))
    return out


def _stats_price(points, all_points):
    prices = [p["price"] for p in all_points]
    if not prices:
        return {}
    first, last = prices[0], prices[-1]
    mn, mx = min(prices), max(prices)
    changes = sum(1 for a, b in zip(prices, prices[1:]) if a != b)
    return {
        "min": mn, "max": mx, "avg": round(sum(prices) / len(prices), 2), "first": first, "last": last,
        "minDate": all_points[prices.index(mn)]["date"], "maxDate": all_points[prices.index(mx)]["date"],
        "changeCount": changes, "change": last - first,
        "changePercent": round((last / first - 1) * 100, 2) if first else 0,
        "isLowest": last == mn, "isHighest": last == mx, "dayCount": len(prices),
    }


def demo_history_response(item_ids, type_: str = "both", days: int = 90, date_from=None, date_to=None,
                          changes_only: bool = False, base_rate=None, cap=None, today: date | None = None) -> dict:
    today = today or date.today()
    if date_from and date_to:
        a, b = sorted([date.fromisoformat(str(date_from)), date.fromisoformat(str(date_to))])
    else:
        days = max(1, min(730, int(days)))
        a, b = today - timedelta(days=days - 1), today
    cap_vnd = int(cap) if cap else 40000
    if base_rate is not None:
        br = float(base_rate)
        base_rate_frac = br / 100 if br >= 1 else br
    else:
        base_rate_frac = None

    items, total_points = [], 0
    for raw in item_ids:
        item_id = "".join(ch for ch in str(raw) if ch.isdigit())
        if not item_id:
            items.append({"input": str(raw), "itemId": None, "status": "error", "message": "Đầu vào hỏng"})
            continue
        prof = _profile(item_id)
        _, name, _, _, seller_base, has_shopee = prof
        # lịch sử dài 2 năm, cắt theo khoảng hỏi (để allTime khác range)
        hist_start = today - timedelta(days=729)
        path = [x for x in _price_path(item_id, hist_start, today) if a <= x[0] <= b]
        all_path = _price_path(item_id, hist_start, today)
        item = {"input": str(raw), "itemId": int(item_id), "status": "success" if path else "no_data",
                "product": {"productName": name, "productLink": f"https://shopee.vn/product/1000000/{item_id}",
                            "imageUrl": None, "rating": "4.8",
                            "sales": 500 + _seed(item_id) % 20000}}
        if type_ in ("price", "both"):
            pts, prev = [], None
            for d, price, original, flash in path:
                pts.append({
                    "date": d.isoformat(), "price": price, "originalPrice": original,
                    "discountPercent": round((1 - price / original) * 100) if original > price else 0,
                    "currency": "VND", "flashSale": flash, "stockAvailable": 100,
                    "changed": prev is not None and price != prev,
                    "recordedTime": f"{d.isoformat()} 20:15:02",
                })
                prev = price
            all_prices = [p[1] for p in all_path]
            stats = _stats_price(pts, pts)
            shown = [p for i, p in enumerate(pts) if i == 0 or p["changed"]] if changes_only else pts
            total_points += len(shown)
            item["price"] = {
                "count": len(shown), "points": shown, "stats": stats,
                "allTime": {"currentPrice": all_prices[-1], "minPrice": min(all_prices), "maxPrice": max(all_prices),
                            "avgPrice": round(sum(all_prices) / len(all_prices), 2),
                            "lastPriceUpdate": today.isoformat()},
            }
        if type_ in ("commission", "both"):
            rng = random.Random(_seed(item_id) + 99)
            tier = rng.choice(ACCOUNT_TIERS)
            seller = seller_base
            pts, prev_total = [], None
            seller_changes = shopee_rec_changes = 0
            prev_seller = prev_rec = None
            suspect_idx = len(path) // 2 if item_id == "90000000005" else -1
            for i, (d, price, _, _) in enumerate(path):
                if rng.random() < 0.25:  # hôm nay hệ thống dùng tài khoản khác
                    tier = rng.choice(ACCOUNT_TIERS)
                if seller_base and i == len(path) * 2 // 3:
                    seller = seller_base + 0.01
                rec_rate = tier if has_shopee else 0.0
                if i == suspect_idx:
                    rec_rate = 0.0
                rate = (base_rate_frac if (base_rate_frac is not None and rec_rate > 0) else rec_rate)
                raw_shopee = price * rate
                shopee_com = min(raw_shopee, cap_vnd)
                seller_com = price * seller
                total = round((seller + rate) * 100, 2)
                p = {
                    "date": d.isoformat(), "sellerRate": seller, "shopeeRate": rate,
                    "sellerRatePercent": round(seller * 100, 2), "shopeeRatePercent": round(rate * 100, 2),
                    "totalRatePercent": total, "sellerComFinal": round(seller_com),
                    "shopeeComFinal": round(shopee_com), "commission": round(seller_com + shopee_com),
                    "isXtra": seller > 0, "isCapped": raw_shopee > cap_vnd, "priceSnapshot": price,
                    "changed": prev_total is not None and total != prev_total,
                }
                if i == suspect_idx:
                    p["suspect"] = True
                if base_rate_frac is not None:
                    p["recorded"] = {"shopeeRate": rec_rate, "shopeeRatePercent": round(rec_rate * 100, 2)}
                if prev_seller is not None and seller != prev_seller:
                    seller_changes += 1
                if prev_rec is not None and rec_rate != prev_rec:
                    shopee_rec_changes += 1
                prev_seller, prev_rec, prev_total = seller, rec_rate, total
                pts.append(p)
            shown = [p for i, p in enumerate(pts) if i == 0 or p["changed"]] if changes_only else pts
            total_points += len(shown)
            totals = [p["totalRatePercent"] for p in pts] or [0]
            coms = [p["commission"] for p in pts] or [0]
            comm = {
                "count": len(shown), "points": shown,
                "stats": {"minTotalRatePercent": min(totals), "maxTotalRatePercent": max(totals),
                          "firstTotalRatePercent": totals[0], "lastTotalRatePercent": totals[-1],
                          "minCommission": min(coms), "maxCommission": max(coms), "lastCommission": coms[-1],
                          "changeCount": sum(1 for p in pts if p["changed"]), "dayCount": len(pts),
                          "sellerRateChangeCount": seller_changes,
                          "shopeeRateRecordedChangeCount": shopee_rec_changes},
            }
            if base_rate_frac is None:
                comm["warning"] = ("% HH sàn trong chuỗi là của tài khoản lấy dữ liệu từng ngày — khai base_rate "
                                   "để chuẩn hoá (DEMO)")
            else:
                comm["normalized"] = True
            item["commission"] = comm
        items.append(item)

    resp = {
        "status": "success", "type": type_, "requested": len(item_ids), "returned": len(items),
        "range": {"from": a.isoformat(), "to": b.isoformat(), "days": (b - a).days + 1},
        "changesOnly": bool(changes_only),
        "summary": {"withData": sum(1 for i in items if i["status"] == "success"),
                    "noData": sum(1 for i in items if i["status"] == "no_data"),
                    "invalid": sum(1 for i in items if i["status"] == "error")},
        "limits": {"maxItems": 50, "maxDays": 730, "maxPoints": 20000, "pointsReturned": total_points,
                   "truncated": False, "remaining": 600 - len(item_ids)},
        "items": items,
        "demo": True,
    }
    if base_rate_frac is not None:
        resp["normalized"] = True
    elif type_ in ("commission", "both"):
        resp["notice"] = "Chưa khai base_rate: chuỗi % HH sàn có thể nhảy do hệ thống xoay vòng tài khoản (DEMO)."
    return resp


DEMO_CATEGORIES = {"double_day": ("100013", "Thiết bị điện tử"), "fake_discount": ("100011", "Thời trang nam"),
                   "downtrend": ("100010", "Nhà cửa & đời sống"), "stable": ("100630", "Sắc đẹp"),
                   "volatile": ("100630", "Sắc đẹp"), "uptrend": ("100010", "Nhà cửa & đời sống"),
                   "inflated_original": ("100013", "Thiết bị điện tử"), "weekly_flash": ("100630", "Sắc đẹp")}


def demo_batch_response(item_ids, base_rate=None, cap=None, cache_only=False, max_api=None,
                        today: date | None = None) -> dict:
    """Giả lập product-data-batch.php: giá & hoa hồng HIỆN TẠI."""
    today = today or date.today()
    cap_vnd = int(cap) if cap else 40000
    br = None if base_rate is None else (float(base_rate) / 100 if float(base_rate) >= 1 else float(base_rate))
    products = []
    for raw in item_ids:
        item_id = "".join(ch for ch in str(raw) if ch.isdigit())
        if not item_id:
            products.append({"input": str(raw), "itemId": None, "status": "error", "reason": "invalid_item_id_or_url"})
            continue
        _, name, _, kind, seller, has_shopee = _profile(item_id)
        _, price, _, _ = _price_path(item_id, today - timedelta(days=729), today)[-1]  # khớp với chuỗi lịch sử
        rng = random.Random(_seed(item_id) + int(today.strftime("%j")))
        rate = (br if br is not None else rng.choice(ACCOUNT_TIERS)) if has_shopee else 0.0
        raw_shopee = price * rate
        cat_id, cat_name = DEMO_CATEGORIES.get(kind, ("100000", "Khác"))
        info = {
            "itemId": item_id, "catId": int(cat_id), "catIds": [100000, int(cat_id)], "catName": cat_name,
            "productName": name, "shopName": "Shop demo", "imageUrl": None,
            "productLink": f"https://shopee.vn/product/1000000/{item_id}", "price": price,
            "sales": 500 + _seed(item_id) % 20000, "rating": 4.8,
            "commission": round(price * seller + min(raw_shopee, cap_vnd)),
            "sellerComFinal": round(price * seller), "shopeeComFinal": round(min(raw_shopee, cap_vnd)),
            "sellerRate": seller, "shopeeRate": rate, "sellerRatePercent": round(seller * 100, 2),
            "shopeeRatePercent": round(rate * 100, 2), "totalRatePercent": round((seller + rate) * 100, 2),
            "shopeeRateSource": "request_base_rate" if br is not None else "api_or_db",
            "isXtra": seller > 0, "isCapped": raw_shopee > cap_vnd, "dataSource": "db",
        }
        products.append({"input": str(raw), "itemId": int(item_id), "status": "success", "dataSource": "db",
                         "productInfo": info})
    n = len(products)
    return {"status": "success", "requested": n, "returned": n,
            "summary": {"fromCache": sum(p["status"] == "success" for p in products), "fromApi": 0, "stale": 0,
                        "skipped": 0, "notFound": 0, "invalid": sum(p["status"] == "error" for p in products)},
            "limits": {"maxItems": 100, "maxApiPerRequest": max_api or 20, "apiFetched": 0, "apiRemaining": 300,
                       "dbRemaining": 2000 - n, "sourceRateLimited": False, "sourceCooldownSeconds": 0},
            "products": products, "demo": True}


def _fold(s: str) -> str:
    s = unicodedata.normalize("NFD", s.lower())
    return "".join(ch for ch in s if unicodedata.category(ch) != "Mn").replace("đ", "d")


def demo_search_response(keyword: str) -> dict:
    kw = _fold(keyword or "")
    rows = [c for c in DEMO_CATALOG if kw in _fold(c[1])] or DEMO_CATALOG
    products = []
    for item_id, name, base, _, seller, has_shopee in rows:
        products.append({
            "itemId": int(item_id), "name": name, "link": f"https://shopee.vn/product/1000000/{item_id}",
            "image": None, "commissionRate": round(seller + (0.05 if has_shopee else 0), 4), "price": base,
            "sales": 500 + _seed(item_id) % 20000, "rating": 4.8, "shopId": 1000000, "shopName": "Shop demo",
        })
    return {"status": "success", "dataSource": "demo", "page": 1, "limit": 50, "hasNextPage": False,
            "count": len(products), "products": products}


class DemoClient:
    """Có cùng giao diện với AddLiveTagClient nhưng trả dữ liệu giả lập, không gọi mạng."""

    api_key = None

    def history_all(self, item_ids, *, type_="both", days=90, date_from=None, date_to=None, changes_only=False,
                    base_rate=None, cap=None, progress=None):
        ids = list(item_ids)
        out = []
        for i in range(0, len(ids), 50):
            out.append(demo_history_response(ids[i:i + 50], type_, days, date_from, date_to, changes_only,
                                             base_rate, cap))
            if progress:
                progress(min(i + 50, len(ids)), len(ids))
        return out

    def search_products(self, keyword, *, page=1, limit=50, sort_type=1):
        return demo_search_response(keyword)

    def shop_products(self, shop_id, *, page=1, limit=50, sort_type=1):
        res = demo_search_response("")
        res.update({"shopId": int(shop_id), "shopName": "Shop demo"})
        return res

    def product_batch_all(self, item_ids, *, base_rate=None, cap=None, cache_only=False, max_api=20, max_rounds=3,
                          pause=5, progress=None):
        ids = list(dict.fromkeys(str(i) for i in item_ids))
        found, errors = {}, []
        for i in range(0, len(ids), 100):
            resp = demo_batch_response(ids[i:i + 100], base_rate, cap, cache_only, max_api)
            for p in resp["products"]:
                if p["status"] == "success":
                    found[str(p["itemId"])] = p
                else:
                    errors.append(f"{p['input']}: {p.get('reason')}")
            if progress:
                progress(len(found), len(ids))
        return {"products": found, "pending": [], "stale": [], "not_found": [], "errors": errors,
                "cooldown_seconds": 0, "responses": []}

    def normalize_inputs(self, inputs):
        from .utils import extract_item_id  # demo: không gọi mạng để giải link rút gọn
        ids = list(dict.fromkeys(extract_item_id(x) for x in inputs))
        return ids, [x for x in ids if not x.isdigit()]
