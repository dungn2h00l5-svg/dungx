"""Các phép phân tích trên dữ liệu giá & hoa hồng.

Ý tưởng chung: API chỉ ghi 1 dòng/ngày, và nếu bật changes_only thì chỉ ghi những ngày
giá ĐỔI. Vì giá giữa hai mốc chính là giá của mốc trước, ta "lấp" (forward-fill) để có
chuỗi đủ từng ngày, rồi mới tính thống kê. Nếu không lấp, ngày nào giá đứng yên sẽ bị
bỏ sót và trung bình sẽ lệch về phía những ngày có biến động.
"""

from __future__ import annotations

import numpy as np
import pandas as pd

# --------------------------------------------------------------------- chuỗi theo ngày


def daily_series(price_df: pd.DataFrame, item_id: str) -> pd.DataFrame:
    """Chuỗi giá đủ từng ngày của 1 sản phẩm.

    - GIÁ được lấp (forward-fill): tài liệu API nói giá giữa 2 mốc = giá mốc trước.
    - GIÁ GẠCH và CỜ FLASH SALE thì KHÔNG lấp: với changes_only, API chỉ ghi ngày giá đổi, nên một
      flash sale kết thúc mà giá không đổi sẽ không có dòng nào báo. Lấp sẽ biến 1 ngày flash sale
      thành cả tháng. Hai trường này chỉ dùng ở ngày API thật sự ghi nhận (observed=True).
    """
    cols = ["price", "original_price", "discount_percent", "flash_sale", "observed"]
    d = price_df[price_df["item_id"] == str(item_id)].copy()
    if d.empty:
        return pd.DataFrame(columns=cols)
    d["date"] = pd.to_datetime(d["date"])
    d = d.drop_duplicates("date", keep="last").set_index("date").sort_index()
    real = d["recorded_time"].ne("carried_forward") if "recorded_time" in d else pd.Series(True, index=d.index)
    idx = pd.date_range(d.index.min(), d.index.max(), freq="D")
    out = pd.DataFrame(index=idx)
    out["price"] = d["price"].reindex(idx).ffill()
    out["observed"] = real.reindex(idx).fillna(False).astype(bool)
    obs = out["observed"]
    out["original_price"] = d["original_price"].reindex(idx).where(obs)
    out["discount_percent"] = d["discount_percent"].reindex(idx).where(obs)
    out["flash_sale"] = d["flash_sale"].reindex(idx).astype("boolean").where(obs).fillna(False).astype(bool)
    out = out[cols]
    out.index.name = "date"
    return out


def daily_commission(comm_df: pd.DataFrame, item_id: str) -> pd.DataFrame:
    d = comm_df[comm_df["item_id"] == str(item_id)].copy()
    if d.empty:
        return d
    d["date"] = pd.to_datetime(d["date"])
    d = d.drop_duplicates("date", keep="last").set_index("date").sort_index()
    idx = pd.date_range(d.index.min(), d.index.max(), freq="D")
    num = ["seller_rate_pct", "shopee_rate_pct", "total_rate_pct", "seller_com", "shopee_com", "commission",
           "price_snapshot"]
    out = d[num].reindex(idx).ffill()
    for b in ("is_xtra", "is_capped", "normalized"):
        out[b] = d[b].astype("boolean").reindex(idx).ffill().fillna(False).astype(bool)
    out["suspect"] = d["suspect"].reindex(idx).fillna(False).astype(bool)
    out.index.name = "date"
    return out


# ----------------------------------------------------------------------- sự kiện giá


def price_events(daily: pd.DataFrame) -> pd.DataFrame:
    """Các ngày giá thay đổi: giá cũ → giá mới, % thay đổi."""
    if daily.empty:
        return pd.DataFrame(columns=["date", "old_price", "new_price", "change_pct", "flash_sale"])
    p = daily["price"]
    prev = p.shift(1)
    mask = prev.notna() & (p != prev)
    ev = pd.DataFrame({
        "date": daily.index[mask],
        "old_price": prev[mask].values,
        "new_price": p[mask].values,
        "flash_sale": daily["flash_sale"][mask].values,
    })
    ev["change_pct"] = (ev["new_price"] / ev["old_price"] - 1) * 100
    return ev[["date", "old_price", "new_price", "change_pct", "flash_sale"]].reset_index(drop=True)


def detect_fake_discounts(daily: pd.DataFrame, rise_pct: float = 10, drop_pct: float = 10,
                          window: int = 14, tolerance: float = 0.03) -> pd.DataFrame:
    """Mẫu "tăng giá trước – giảm giá sau".

    Một lần GIẢM ≥ drop_pct% bị đánh dấu khi đủ 3 điều kiện:
      1. trong `window` ngày trước đó có một lần TĂNG ≥ rise_pct%;
      2. đỉnh trước khi giảm cao hơn "giá thường" ≥ rise_pct% (giá thường = trung vị
         30 ngày trước lần tăng — dùng trung vị để vài ngày flash sale không kéo lệch);
      3. giá sau khi "giảm" vẫn không thấp hơn giá thường (cho phép lệch `tolerance`).
    Tức là người mua thấy "giảm 30%" nhưng thực ra chỉ quay về giá cũ.
    Điều kiện 2 giúp KHÔNG bắt nhầm flash sale định kỳ: hết flash sale giá tăng lại
    về giá thường — đó là quay về, không phải đẩy giá lên.
    """
    cols = ["rise_date", "baseline_price", "peak_price", "drop_date", "price_after_drop", "real_saving_pct"]
    ev = price_events(daily)
    if ev.empty:
        return pd.DataFrame(columns=cols)
    rows = []
    rises = ev[ev["change_pct"] >= rise_pct]
    for _, drop in ev[ev["change_pct"] <= -drop_pct].iterrows():
        d = drop["date"]
        cand = rises[(rises["date"] < d) & (rises["date"] >= d - pd.Timedelta(days=window))]
        if cand.empty:
            continue
        r = cand.iloc[0]
        before = daily["price"].loc[r["date"] - pd.Timedelta(days=30): r["date"] - pd.Timedelta(days=1)].dropna()
        if len(before) < 7:
            continue
        baseline = float(before.median())
        peak = drop["old_price"]
        after = drop["new_price"]
        if peak >= baseline * (1 + rise_pct / 100) and after >= baseline * (1 - tolerance):
            rows.append({
                "rise_date": r["date"], "baseline_price": baseline, "peak_price": peak,
                "drop_date": d, "price_after_drop": after,
                "real_saving_pct": (1 - after / baseline) * 100,
            })
    return pd.DataFrame(rows, columns=cols)


def detect_inflated_original(daily: pd.DataFrame, lookback: int = 30, margin: float = 0.05,
                             min_history: int = 7) -> pd.DataFrame:
    """"Giá gạch ảo": giá gốc hiển thị cao hơn MỌI mức giá thực bán trong `lookback` ngày trước.

    Nếu giá gốc 500k nhưng 30 ngày qua chưa ngày nào bán quá 300k, thì "giảm 40%" là
    giảm so với một mức giá chưa từng tồn tại.
    """
    cols = ["date", "price", "original_price", "shown_discount_pct", "max_real_price_before", "inflation_pct"]
    if daily.empty:
        return pd.DataFrame(columns=cols)
    p = daily["price"]
    prior_max = p.shift(1).rolling(lookback, min_periods=min_history).max()
    shown = daily["original_price"] > daily["price"] * 1.001
    flag = shown & prior_max.notna() & (daily["original_price"] > prior_max * (1 + margin))
    out = pd.DataFrame({
        "date": daily.index[flag],
        "price": p[flag].values,
        "original_price": daily["original_price"][flag].values,
        "max_real_price_before": prior_max[flag].values,
    })
    out["shown_discount_pct"] = (1 - out["price"] / out["original_price"]) * 100
    out["inflation_pct"] = (out["original_price"] / out["max_real_price_before"] - 1) * 100
    return out[cols]


def double_day_effect(daily: pd.DataFrame, compare_days: int = 7) -> pd.DataFrame:
    """So giá ngày đôi (9.9, 10.10, 11.11, 12.12…) với trung bình `compare_days` ngày trước đó."""
    cols = ["double_day", "price", "avg_before", "diff_pct"]
    if daily.empty:
        return pd.DataFrame(columns=cols)
    rows = []
    for ts in daily.index:
        if ts.day == ts.month:
            before = daily["price"].loc[ts - pd.Timedelta(days=compare_days): ts - pd.Timedelta(days=1)]
            if len(before.dropna()) < 3:
                continue
            avg = before.mean()
            price = daily.at[ts, "price"]
            rows.append({"double_day": ts, "price": price, "avg_before": avg, "diff_pct": (price / avg - 1) * 100})
    return pd.DataFrame(rows, columns=cols)


# ------------------------------------------------------------------------ tổng hợp


def buy_signal(n_days: int, current: float, minimum: float, avg: float, pct_days_higher: float,
               maximum: float | None = None) -> str:
    if n_days < 7 or pd.isna(current):
        return "⚪ Chưa đủ dữ liệu"
    if maximum is not None and maximum <= minimum * 1.01:
        return "⚪ Giá gần như đứng yên"
    if current <= minimum * 1.02:
        return "🟢 Gần đáy"
    if pct_days_higher >= 70:
        return "🟢 Rẻ hơn thường lệ"
    if pct_days_higher <= 20 and current > avg * 1.05:
        return "🔴 Đang cao, nên chờ"
    return "🟡 Bình thường"


def price_summary(price_df: pd.DataFrame, products_df: pd.DataFrame) -> pd.DataFrame:
    rows = []
    names = products_df.set_index("item_id")["product_name"].to_dict() if not products_df.empty else {}
    for item_id in price_df["item_id"].astype(str).unique():
        d = daily_series(price_df, item_id)
        if d.empty or d["price"].dropna().empty:
            continue
        p = d["price"].dropna()
        cur, mn, mx, avg = p.iloc[-1], p.min(), p.max(), p.mean()
        ev = price_events(d)
        higher = float((p > cur).mean() * 100)
        last_change = ev["date"].max() if not ev.empty else p.index[0]
        fake = detect_fake_discounts(d)
        infl = detect_inflated_original(d)
        rows.append({
            "item_id": item_id,
            "product_name": names.get(item_id) or f"Sản phẩm {item_id}",
            "days": len(p),
            "current_price": cur,
            "min_price": mn,
            "min_date": p.idxmin(),
            "max_price": mx,
            "avg_price": avg,
            "vs_min_pct": (cur / mn - 1) * 100 if mn else np.nan,
            "vs_avg_pct": (cur / avg - 1) * 100 if avg else np.nan,
            "pct_days_higher": higher,
            "change_count": len(ev),
            "volatility_pct": float(p.std(ddof=0) / avg * 100) if avg else np.nan,
            "days_since_change": int((p.index[-1] - last_change).days),
            "flash_sale_days": int(d["flash_sale"].sum()),
            "fake_discount_events": len(fake),
            "inflated_original_days": len(infl),
            "signal": buy_signal(len(p), cur, mn, avg, higher, mx),
        })
    return pd.DataFrame(rows)


def commission_summary(comm_df: pd.DataFrame) -> pd.DataFrame:
    rows = []
    for item_id in comm_df["item_id"].astype(str).unique():
        d = daily_commission(comm_df, item_id)
        if d.empty:
            continue
        last = d.iloc[-1]

        def changes(s: pd.Series) -> int:
            s = s.dropna().round(3)
            return int((s != s.shift(1)).iloc[1:].sum()) if len(s) > 1 else 0

        seller_ch = changes(d["seller_rate_pct"])
        shopee_ch = changes(d["shopee_rate_pct"])
        normalized = bool(d["normalized"].any())
        noisy = (not normalized) and shopee_ch >= max(3, 2 * seller_ch + 2)
        rows.append({
            "item_id": item_id,
            "last_total_rate_pct": last["total_rate_pct"],
            "last_seller_rate_pct": last["seller_rate_pct"],
            "last_shopee_rate_pct": last["shopee_rate_pct"],
            "last_commission_vnd": last["commission"],
            "avg_commission_vnd": d["commission"].mean(),
            "max_commission_vnd": d["commission"].max(),
            "total_rate_changes": changes(d["total_rate_pct"]),
            "seller_rate_changes": seller_ch,
            "shopee_rate_changes": shopee_ch,
            "xtra_days": int(d["is_xtra"].sum()),
            "capped_days": int(d["is_capped"].sum()),
            "suspect_points": int(d["suspect"].sum()),
            "normalized": normalized,
            "noisy_series": noisy,
        })
    return pd.DataFrame(rows)


def overview(price_df: pd.DataFrame, comm_df: pd.DataFrame, products_df: pd.DataFrame) -> pd.DataFrame:
    """Bảng tổng hợp + điểm chọn sản phẩm (cho người làm affiliate/KOC).

    Điểm (0–100) = 40% tiền hoa hồng/đơn + 30% số đã bán + 20% độ ổn định giá + 10% đánh giá,
    mỗi thành phần quy về thứ hạng phần trăm trong nhóm sản phẩm đang xem.
    """
    ps = price_summary(price_df, products_df)
    if ps.empty:
        return ps
    cs = commission_summary(comm_df) if not comm_df.empty else pd.DataFrame(columns=["item_id"])
    df = ps.merge(cs, on="item_id", how="left")
    if not products_df.empty:
        df = df.merge(products_df[["item_id", "sales", "rating", "product_link"]], on="item_id", how="left")
    else:
        df["sales"] = np.nan
        df["rating"] = np.nan
        df["product_link"] = None

    def rank(s: pd.Series, ascending: bool = True) -> pd.Series:
        s = pd.to_numeric(s, errors="coerce")
        if s.notna().sum() == 0:
            return pd.Series(50.0, index=s.index)
        return (s.rank(pct=True, ascending=ascending) * 100).fillna(50.0)

    df["score"] = (
        0.4 * rank(df.get("last_commission_vnd", pd.Series(np.nan, index=df.index)))
        + 0.3 * rank(df["sales"])
        + 0.2 * rank(df["volatility_pct"], ascending=False)
        + 0.1 * rank(df["rating"])
    ).round(1)
    return df.sort_values("score", ascending=False).reset_index(drop=True)


def price_index(price_df: pd.DataFrame, item_ids: list[str]) -> pd.DataFrame:
    """Chỉ số giá (ngày đầu = 100) để so nhiều sản phẩm khác mức giá trên cùng một trục."""
    frames = {}
    for i in item_ids:
        d = daily_series(price_df, i)
        if d.empty or d["price"].dropna().empty:
            continue
        p = d["price"].dropna()
        frames[str(i)] = p / p.iloc[0] * 100
    return pd.DataFrame(frames)


# ------------------------------------------------------------------------ cảnh báo

def _vnd(v) -> str:
    return f"{v:,.0f} ₫".replace(",", ".")


ALERT_COLS = ["item_id", "product_name", "level", "kind", "message", "date"]
_LEVEL_ORDER = {"⚠": 0, "🟢": 1, "🔴": 2, "💰": 3, "ℹ": 4}


def alerts(price_df: pd.DataFrame, comm_df: pd.DataFrame, products_df: pd.DataFrame,
           current_df: pd.DataFrame | None = None, recent_days: int = 7, move_pct: float = 10.0) -> pd.DataFrame:
    """Những điều ĐÁNG CHÚ Ý trong `recent_days` ngày gần nhất — để xem nhanh mỗi sáng.

    🟢 giá thấp nhất trong dữ liệu / giảm mạnh · 🔴 tăng mạnh · ⚠ vừa có "giảm giá ảo"
    💰 % hoa hồng NGƯỜI BÁN đổi (chỉ số này không bị nhiễu do xoay tài khoản) · ℹ giá live lệch giá lịch sử.
    """
    names = products_df.set_index("item_id")["product_name"].to_dict() if not products_df.empty else {}
    rows: list[dict] = []

    def add(item, level, kind, msg, when):
        rows.append({"item_id": item, "product_name": names.get(item) or f"SP {item}", "level": level,
                     "kind": kind, "message": msg, "date": when})

    for item in price_df["item_id"].astype(str).unique():
        d = daily_series(price_df, item)
        p = d["price"].dropna()
        if len(p) < 2:
            continue
        last, cur = p.index[-1], p.iloc[-1]
        cutoff = last - pd.Timedelta(days=recent_days)
        before = p[p.index <= cutoff]
        fake = detect_fake_discounts(d)
        recent_fake = fake[fake["drop_date"] > cutoff] if not fake.empty else fake
        for _, f in recent_fake.iterrows():
            add(item, "⚠", "fake_discount",
                f"Nghi giảm giá ảo: đẩy lên {_vnd(f['peak_price'])} rồi 'giảm' về {_vnd(f['price_after_drop'])} "
                f"(giá thường {_vnd(f['baseline_price'])})", f["drop_date"])
        if len(before) >= 14 and cur < before.min():
            add(item, "🟢", "new_low", f"Giá thấp nhất trong dữ liệu: {_vnd(cur)} (trước đó thấp nhất {_vnd(before.min())})",
                last)
        if not before.empty:
            ref = before.iloc[-1]
            chg = (cur / ref - 1) * 100 if ref else 0
            # Vừa "giảm giá ảo" thì cú giảm đó không phải rẻ thật → không báo 🟢 giảm mạnh
            if chg <= -move_pct and recent_fake.empty:
                add(item, "🟢", "drop", f"Giảm {abs(chg):.0f}% trong {recent_days} ngày: {_vnd(ref)} → {_vnd(cur)}", last)
            elif chg >= move_pct:
                add(item, "🔴", "rise", f"Tăng {chg:.0f}% trong {recent_days} ngày: {_vnd(ref)} → {_vnd(cur)}", last)

    if comm_df is not None and not comm_df.empty:
        for item in comm_df["item_id"].astype(str).unique():
            dc = daily_commission(comm_df, item)
            s = dc["seller_rate_pct"].dropna()
            if len(s) < 2:
                continue
            cutoff = s.index[-1] - pd.Timedelta(days=recent_days)
            before = s[s.index <= cutoff]
            if not before.empty and round(before.iloc[-1], 3) != round(s.iloc[-1], 3):
                word = "tăng" if s.iloc[-1] > before.iloc[-1] else "giảm"
                add(item, "💰", "seller_rate", f"% hoa hồng người bán {word}: {before.iloc[-1]:g}% → {s.iloc[-1]:g}%",
                    s.index[-1])

    if current_df is not None and not current_df.empty:
        last_hist = {i: daily_series(price_df, i)["price"].dropna() for i in current_df["item_id"].astype(str)}
        for r in current_df.itertuples():
            h = last_hist.get(str(r.item_id))
            if h is None or h.empty or pd.isna(r.price) or not h.iloc[-1]:
                continue
            diff = (r.price / h.iloc[-1] - 1) * 100
            if abs(diff) >= 5:
                add(str(r.item_id), "ℹ", "live_vs_history",
                    f"Giá hôm nay {_vnd(r.price)} lệch {diff:+.0f}% so với giá lịch sử gần nhất {_vnd(h.iloc[-1])}",
                    pd.Timestamp(str(r.fetched_at)[:10]) if r.fetched_at else None)

    out = pd.DataFrame(rows, columns=ALERT_COLS)
    if not out.empty:
        out = out.sort_values(["level", "date"], key=lambda c: c.map(_LEVEL_ORDER) if c.name == "level" else c,
                              ascending=[True, False]).reset_index(drop=True)
    return out
