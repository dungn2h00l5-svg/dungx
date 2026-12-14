"""Biến JSON của history.php thành 3 bảng (DataFrame) dễ phân tích.

  products   : mỗi sản phẩm 1 dòng (tên, link, số đã bán, thống kê toàn thời gian…)
  price      : mỗi sản phẩm × mỗi ngày 1 dòng (giá, giá gạch, % giảm, flash sale…)
  commission : mỗi sản phẩm × mỗi ngày 1 dòng (% HH seller, % HH sàn, tiền hoa hồng…)
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime

import pandas as pd

PRODUCT_COLS = [
    "item_id", "input", "status", "product_name", "product_link", "image_url", "rating", "sales",
    "all_time_current", "all_time_min", "all_time_max", "all_time_avg", "last_price_update",
    "seller_rate_change_count", "shopee_rate_recorded_change_count", "commission_warning",
    "normalized", "fetched_at",
]
PRICE_COLS = [
    "item_id", "date", "price", "original_price", "discount_percent", "flash_sale",
    "stock_available", "recorded_time",
]
COMMISSION_COLS = [
    "item_id", "date", "seller_rate_pct", "shopee_rate_pct", "total_rate_pct", "seller_com",
    "shopee_com", "commission", "is_xtra", "is_capped", "price_snapshot", "suspect",
    "recorded_shopee_rate_pct", "normalized",
]


@dataclass
class ParsedBatch:
    products: pd.DataFrame
    price: pd.DataFrame
    commission: pd.DataFrame
    warnings: list[str] = field(default_factory=list)
    meta: list[dict] = field(default_factory=list)


def _num(v, default=None):
    if v is None or v == "":
        return default
    try:
        return float(v)
    except (TypeError, ValueError):
        return default


def _pct(point: dict, pct_key: str, rate_key: str):
    """Ưu tiên trường xxxPercent (vd 4 = 4%), nếu thiếu thì lấy xxxRate (0.04) × 100."""
    v = _num(point.get(pct_key))
    if v is not None:
        return v
    r = _num(point.get(rate_key))
    return None if r is None else round(r * 100, 4)


def _safe_link(v):
    """Chỉ giữ link http(s) — chặn link kiểu javascript:… nếu dữ liệu nguồn bị chèn bậy."""
    return v if isinstance(v, str) and v.lower().startswith(("https://", "http://")) else None


def _carry_forward(rows: list[dict], end: str | None, item_id: str) -> None:
    """Với changes_only=1, API chỉ trả ngày ĐỔI giá. Nếu giá đứng yên tới cuối khoảng hỏi thì điểm cuối
    nằm lùi về quá khứ; thêm 1 dòng ở ngày `end` mang giá của mốc trước (đúng nghĩa tài liệu API:
    "giá giữa hai mốc chính là giá của mốc trước") để chuỗi kéo dài tới hôm nay."""
    mine = [r for r in rows if r["item_id"] == item_id and r.get("date")]
    if not end or not mine:
        return
    last = max(mine, key=lambda r: r["date"])
    if last["date"] < end:
        extra = dict(last, date=end)
        if "recorded_time" in extra:
            extra["recorded_time"] = "carried_forward"
        if "suspect" in extra:
            extra["suspect"] = False
        rows.append(extra)


def parse_response(resp: dict) -> ParsedBatch:
    fetched_at = datetime.now().isoformat(timespec="seconds")
    products, prices, comms, warnings = [], [], [], []

    if resp.get("notice"):
        n = resp["notice"]
        warnings.append(n if isinstance(n, str) else str(n.get("message", n)))
    if resp.get("warning"):
        warnings.append(str(resp["warning"]))
    limits = resp.get("limits") or {}
    if limits.get("truncated"):
        warnings.append(
            "Response chạm trần 20.000 điểm và đã bị cắt bớt — hãy giảm số ngày hoặc số sản phẩm mỗi lần."
        )
    normalized_resp = bool(resp.get("normalized"))
    changes_only = bool(resp.get("changesOnly"))
    range_to = (resp.get("range") or {}).get("to")

    for it in resp.get("items", []) or []:
        item_id = it.get("itemId")
        status = it.get("status", "")
        if item_id is None:
            warnings.append(f"Đầu vào '{it.get('input')}' không hợp lệ ({status}).")
            continue
        item_id = str(item_id)
        prod = it.get("product") or {}
        price = it.get("price") or {}
        comm = it.get("commission") or {}
        all_time = price.get("allTime") or {}
        cstats = comm.get("stats") or {}
        if comm.get("warning"):
            warnings.append(f"{item_id}: {comm['warning']}")

        products.append({
            "item_id": item_id,
            "input": str(it.get("input", item_id)),
            "status": status,
            "product_name": prod.get("productName"),
            "product_link": _safe_link(prod.get("productLink")),
            "image_url": _safe_link(prod.get("imageUrl")),
            "rating": _num(prod.get("rating")),
            "sales": _num(prod.get("sales")),
            "all_time_current": _num(all_time.get("currentPrice")),
            "all_time_min": _num(all_time.get("minPrice")),
            "all_time_max": _num(all_time.get("maxPrice")),
            "all_time_avg": _num(all_time.get("avgPrice")),
            "last_price_update": all_time.get("lastPriceUpdate"),
            "seller_rate_change_count": _num(cstats.get("sellerRateChangeCount")),
            "shopee_rate_recorded_change_count": _num(cstats.get("shopeeRateRecordedChangeCount")),
            "commission_warning": comm.get("warning"),
            "normalized": bool(comm.get("normalized", normalized_resp)),
            "fetched_at": fetched_at,
        })

        for p in price.get("points", []) or []:
            prices.append({
                "item_id": item_id,
                "date": p.get("date"),
                "price": _num(p.get("price")),
                "original_price": _num(p.get("originalPrice"), _num(p.get("price"))),
                "discount_percent": _num(p.get("discountPercent"), 0.0),
                "flash_sale": bool(p.get("flashSale", False)),
                "stock_available": _num(p.get("stockAvailable")),
                "recorded_time": p.get("recordedTime"),
            })

        # chỉ kéo tới ngày cuối mà nguồn còn cập nhật giá (sản phẩm ngừng bán thì không kéo)
        price_end = range_to
        last_upd = all_time.get("lastPriceUpdate")
        if last_upd and range_to and str(last_upd)[:10] < range_to:
            price_end = str(last_upd)[:10]
        if changes_only:
            _carry_forward(prices, price_end, item_id)

        for p in comm.get("points", []) or []:
            rec = p.get("recorded") or {}
            comms.append({
                "item_id": item_id,
                "date": p.get("date"),
                "seller_rate_pct": _pct(p, "sellerRatePercent", "sellerRate"),
                "shopee_rate_pct": _pct(p, "shopeeRatePercent", "shopeeRate"),
                "total_rate_pct": _num(p.get("totalRatePercent")),
                "seller_com": _num(p.get("sellerComFinal")),
                "shopee_com": _num(p.get("shopeeComFinal")),
                "commission": _num(p.get("commission")),
                "is_xtra": bool(p.get("isXtra", False)),
                "is_capped": bool(p.get("isCapped", False)),
                "price_snapshot": _num(p.get("priceSnapshot")),
                "suspect": bool(p.get("suspect", False)),
                "recorded_shopee_rate_pct": _pct(rec, "shopeeRatePercent", "shopeeRate") if rec else None,
                "normalized": bool(rec) or normalized_resp,
            })
        if changes_only:
            _carry_forward(comms, price_end, item_id)

    pdf = pd.DataFrame(products, columns=PRODUCT_COLS)
    prdf = pd.DataFrame(prices, columns=PRICE_COLS)
    cdf = pd.DataFrame(comms, columns=COMMISSION_COLS)
    if not cdf.empty:
        miss = cdf["total_rate_pct"].isna()
        cdf.loc[miss, "total_rate_pct"] = cdf.loc[miss, "seller_rate_pct"].fillna(0) + cdf.loc[miss, "shopee_rate_pct"].fillna(0)
    meta = [{
        "requested": resp.get("requested"),
        "returned": resp.get("returned"),
        "range": resp.get("range"),
        "summary": resp.get("summary"),
        "limits": limits,
    }]
    return ParsedBatch(pdf, prdf, cdf, warnings, meta)


def parse_many(responses: list[dict]) -> ParsedBatch:
    parts = [parse_response(r) for r in responses]
    if not parts:
        return ParsedBatch(
            pd.DataFrame(columns=PRODUCT_COLS), pd.DataFrame(columns=PRICE_COLS), pd.DataFrame(columns=COMMISSION_COLS)
        )

    def cat(frames, cols):
        frames = [f for f in frames if not f.empty]
        return pd.concat(frames, ignore_index=True) if frames else pd.DataFrame(columns=cols)

    return ParsedBatch(
        cat([p.products for p in parts], PRODUCT_COLS),
        cat([p.price for p in parts], PRICE_COLS),
        cat([p.commission for p in parts], COMMISSION_COLS),
        [w for p in parts for w in p.warnings],
        [m for p in parts for m in p.meta],
    )


def summarize_warnings(warnings: list[str]) -> list[str]:
    """Gộp cảnh báo trùng nội dung (API thường lặp 1 câu cho từng sản phẩm)."""
    counts: dict[str, list[str]] = {}
    for w in warnings:
        head, sep, tail = w.partition(": ")
        if sep and head.isdigit():
            counts.setdefault(tail, []).append(head)
        else:
            counts.setdefault(w, [])
    out = []
    for msg, ids in counts.items():
        out.append(f"{msg} ({len(ids)} sản phẩm)" if len(ids) > 1 else (f"{ids[0]}: {msg}" if ids else msg))
    return out


# ---------------------------------------------------------------- giá hiện tại (batch)
CURRENT_COLS = [
    "item_id", "status", "data_source", "product_name", "shop_name", "cat_id", "cat_name", "product_link",
    "image_url", "price", "sales", "rating", "commission", "seller_com", "shopee_com", "seller_rate_pct",
    "shopee_rate_pct", "total_rate_pct", "shopee_rate_source", "is_xtra", "is_capped", "fetched_at",
]


def parse_batch_products(found: dict[str, dict]) -> pd.DataFrame:
    """products{} từ product_batch_all → bảng giá/hoa hồng HIỆN TẠI (mỗi sản phẩm 1 dòng)."""
    now = datetime.now().isoformat(timespec="seconds")
    rows = []
    for key, p in found.items():
        info = p.get("productInfo") or {}
        cat_ids = info.get("catIds") or []
        rows.append({
            "item_id": str(info.get("itemId") or p.get("itemId") or key),
            "status": p.get("status"),
            "data_source": p.get("dataSource") or info.get("dataSource"),
            "product_name": info.get("productName"),
            "shop_name": info.get("shopName"),
            "cat_id": str(info.get("catId") or (cat_ids[-1] if cat_ids else "")) or None,
            "cat_name": info.get("catName"),  # chỉ có ~58% sản phẩm; vắng thì để trống
            "product_link": _safe_link(info.get("productLink")),
            "image_url": _safe_link(info.get("imageUrl")),
            "price": _num(info.get("price")),
            "sales": _num(info.get("sales")),
            "rating": _num(info.get("rating")),
            "commission": _num(info.get("commission")),
            "seller_com": _num(info.get("sellerComFinal")),
            "shopee_com": _num(info.get("shopeeComFinal")),
            "seller_rate_pct": _pct(info, "sellerRatePercent", "sellerRate"),
            "shopee_rate_pct": _pct(info, "shopeeRatePercent", "shopeeRate"),
            "total_rate_pct": _num(info.get("totalRatePercent")),
            "shopee_rate_source": info.get("shopeeRateSource"),
            "is_xtra": bool(info.get("isXtra", False)),
            "is_capped": bool(info.get("isCapped", False)),
            "fetched_at": now,
        })
    df = pd.DataFrame(rows, columns=CURRENT_COLS)
    if not df.empty:
        miss = df["total_rate_pct"].isna()
        df.loc[miss, "total_rate_pct"] = df.loc[miss, "seller_rate_pct"].fillna(0) + df.loc[miss, "shopee_rate_pct"].fillna(0)
    return df

