"""Xuất báo cáo Excel nhiều sheet (dùng chung cho app và dòng lệnh)."""

from __future__ import annotations

import io

import pandas as pd

from . import analysis as A

OVERVIEW_LABELS = {
    "item_id": "item_id", "product_name": "Tên sản phẩm", "signal": "Tín hiệu giá", "score": "Điểm chọn SP (0-100)",
    "current_price": "Giá hiện tại", "min_price": "Giá thấp nhất", "min_date": "Ngày thấp nhất",
    "max_price": "Giá cao nhất", "avg_price": "Giá trung bình", "vs_min_pct": "% cao hơn đáy",
    "vs_avg_pct": "% so với TB", "pct_days_higher": "% số ngày giá cao hơn hôm nay",
    "change_count": "Số lần đổi giá", "volatility_pct": "Độ biến động (%)",
    "days_since_change": "Số ngày từ lần đổi giá cuối", "flash_sale_days": "Số ngày flash sale",
    "fake_discount_events": "Số lần nghi giảm giá ảo", "inflated_original_days": "Số ngày giá gạch ảo",
    "last_total_rate_pct": "Tổng % HH hiện tại", "last_seller_rate_pct": "% HH người bán",
    "last_shopee_rate_pct": "% HH sàn", "last_commission_vnd": "Hoa hồng/đơn (₫)",
    "avg_commission_vnd": "Hoa hồng TB/đơn (₫)", "capped_days": "Số ngày chạm trần HH",
    "suspect_points": "Điểm dữ liệu nghi hỏng", "noisy_series": "Chuỗi HH sàn nhiễu?",
    "sales": "Đã bán", "rating": "Đánh giá", "product_link": "Link", "days": "Số ngày dữ liệu",
}


ALERT_LABELS = {"item_id": "item_id", "product_name": "Tên sản phẩm", "level": "Mức", "kind": "Loại",
                "message": "Nội dung", "date": "Ngày"}
CURRENT_LABELS = {
    "item_id": "item_id", "status": "Trạng thái", "data_source": "Nguồn", "product_name": "Tên sản phẩm",
    "shop_name": "Shop", "cat_id": "Mã ngành", "cat_name": "Ngành hàng", "product_link": "Link", "image_url": "Ảnh",
    "price": "Giá hiện tại", "sales": "Đã bán", "rating": "Đánh giá", "commission": "Hoa hồng/đơn (₫)",
    "seller_com": "HH người bán (₫)", "shopee_com": "HH sàn (₫)", "seller_rate_pct": "% HH người bán",
    "shopee_rate_pct": "% HH sàn", "total_rate_pct": "Tổng % HH", "shopee_rate_source": "Nguồn % sàn",
    "is_xtra": "Có Xtra?", "is_capped": "Chạm trần?", "fetched_at": "Lúc lấy",
}


def build_tables(price_df: pd.DataFrame, comm_df: pd.DataFrame, products_df: pd.DataFrame,
                 current_df: pd.DataFrame | None = None, alerts_df: pd.DataFrame | None = None
                 ) -> dict[str, pd.DataFrame]:
    """Các sheet của báo cáo. `current_df` (giá hiện tại) và `alerts_df` (cảnh báo) là tuỳ chọn."""
    ov = A.overview(price_df, comm_df, products_df)
    names = products_df.set_index("item_id")["product_name"].to_dict() if not products_df.empty else {}
    events, fakes, infl, dd = [], [], [], []
    for i in price_df["item_id"].astype(str).unique():
        d = A.daily_series(price_df, i)
        for frame, store in ((A.price_events(d), events), (A.detect_fake_discounts(d), fakes),
                             (A.detect_inflated_original(d), infl), (A.double_day_effect(d), dd)):
            if not frame.empty:
                frame = frame.copy()
                frame.insert(0, "product_name", names.get(i, i))
                frame.insert(0, "item_id", i)
                store.append(frame)

    def cat(x):
        return pd.concat(x, ignore_index=True) if x else pd.DataFrame()

    price_named = price_df.merge(products_df[["item_id", "product_name"]], on="item_id", how="left") \
        if not products_df.empty else price_df
    comm_named = comm_df.merge(products_df[["item_id", "product_name"]], on="item_id", how="left") \
        if not products_df.empty else comm_df
    tables = {}
    if alerts_df is not None:
        tables["Canh_bao"] = alerts_df.rename(columns=ALERT_LABELS)
    tables["Tong_quan"] = ov.rename(columns=OVERVIEW_LABELS)
    if current_df is not None and not current_df.empty:
        tables["Gia_hien_tai"] = current_df.rename(columns=CURRENT_LABELS)
    return tables | {
        "Gia_theo_ngay": price_named,
        "Hoa_hong_theo_ngay": comm_named,
        "Su_kien_doi_gia": cat(events),
        "Nghi_giam_gia_ao": cat(fakes),
        "Gia_gach_ao": cat(infl),
        "Ngay_doi": cat(dd),
    }


def neutralize_formulas(df: pd.DataFrame) -> pd.DataFrame:
    """Chống "formula injection": chữ bắt đầu bằng = + - @ (vd tên sản phẩm "=HYPERLINK(...)") sẽ bị
    Excel hiểu là CÔNG THỨC khi mở file. Thêm dấu ' phía trước để Excel coi là chữ thường."""
    df = df.copy()
    for c in df.columns:
        if df[c].dtype == object or pd.api.types.is_string_dtype(df[c]):
            df[c] = df[c].map(lambda v: "'" + v if isinstance(v, str) and v[:1] in ("=", "+", "-", "@", "\t", "\r")
                              else v)
    return df


def to_csv_bytes(df: pd.DataFrame) -> bytes:
    return neutralize_formulas(df).to_csv(index=False).encode("utf-8-sig")


def to_excel_bytes(tables: dict[str, pd.DataFrame]) -> bytes:
    buf = io.BytesIO()
    with pd.ExcelWriter(buf, engine="openpyxl") as xw:
        for sheet, df in tables.items():
            df = neutralize_formulas(df)
            for c in df.columns:
                if pd.api.types.is_datetime64_any_dtype(df[c]):
                    df[c] = df[c].dt.date
            (df if not df.empty else pd.DataFrame({"(trống)": []})).to_excel(xw, sheet_name=sheet[:31], index=False)
            ws = xw.sheets[sheet[:31]]
            for col in ws.columns:
                width = max(len(str(c.value)) if c.value is not None else 0 for c in list(col)[:200])
                ws.column_dimensions[col[0].column_letter].width = min(45, max(10, width + 2))
            ws.freeze_panes = "A2"
    return buf.getvalue()
