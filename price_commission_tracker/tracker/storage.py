"""Lưu dữ liệu đã cào vào SQLite (1 file .db, không cần cài database).

Khoá chính (item_id, date) nên cào lại nhiều lần chỉ ghi đè đúng ngày đó, không nhân
đôi dữ liệu. Chạy định kỳ (vd mỗi ngày) là bạn có kho lịch sử của riêng mình.
"""

from __future__ import annotations

import sqlite3
from pathlib import Path

import pandas as pd

from .parse import COMMISSION_COLS, CURRENT_COLS, PRICE_COLS, PRODUCT_COLS, ParsedBatch

SCHEMA = """
CREATE TABLE IF NOT EXISTS products (
    item_id TEXT PRIMARY KEY, input TEXT, status TEXT, product_name TEXT, product_link TEXT,
    image_url TEXT, rating REAL, sales REAL, all_time_current REAL, all_time_min REAL,
    all_time_max REAL, all_time_avg REAL, last_price_update TEXT, seller_rate_change_count REAL,
    shopee_rate_recorded_change_count REAL, commission_warning TEXT, normalized INTEGER, fetched_at TEXT
);
CREATE TABLE IF NOT EXISTS price (
    item_id TEXT, date TEXT, price REAL, original_price REAL, discount_percent REAL,
    flash_sale INTEGER, stock_available REAL, recorded_time TEXT,
    PRIMARY KEY (item_id, date)
);
CREATE TABLE IF NOT EXISTS commission (
    item_id TEXT, date TEXT, seller_rate_pct REAL, shopee_rate_pct REAL, total_rate_pct REAL,
    seller_com REAL, shopee_com REAL, commission REAL, is_xtra INTEGER, is_capped INTEGER,
    price_snapshot REAL, suspect INTEGER, recorded_shopee_rate_pct REAL, normalized INTEGER,
    PRIMARY KEY (item_id, date)
);
CREATE TABLE IF NOT EXISTS current (
    item_id TEXT PRIMARY KEY, status TEXT, data_source TEXT, product_name TEXT, shop_name TEXT, cat_id TEXT,
    cat_name TEXT, product_link TEXT, image_url TEXT, price REAL, sales REAL, rating REAL, commission REAL,
    seller_com REAL, shopee_com REAL, seller_rate_pct REAL, shopee_rate_pct REAL, total_rate_pct REAL,
    shopee_rate_source TEXT, is_xtra INTEGER, is_capped INTEGER, fetched_at TEXT
);
CREATE TABLE IF NOT EXISTS fetch_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT, fetched_at TEXT DEFAULT CURRENT_TIMESTAMP,
    n_items INTEGER, n_price_points INTEGER, n_commission_points INTEGER, note TEXT
);
"""


class Store:
    def __init__(self, path: str | Path):
        self.path = Path(path)
        self.path.parent.mkdir(parents=True, exist_ok=True)
        with self._conn() as c:
            c.executescript(SCHEMA)

    def _conn(self) -> sqlite3.Connection:
        return sqlite3.connect(self.path)

    @staticmethod
    def _rows(df: pd.DataFrame, cols: list[str]) -> list[tuple]:
        df = df[cols].astype(object).where(df[cols].notna(), None)
        out = []
        for row in df.itertuples(index=False, name=None):
            out.append(tuple(int(v) if isinstance(v, bool) else v for v in row))
        return out

    def _upsert(self, c: sqlite3.Connection, table: str, df: pd.DataFrame, cols: list[str]) -> None:
        if df.empty:
            return
        q = f"INSERT OR REPLACE INTO {table} ({','.join(cols)}) VALUES ({','.join('?' * len(cols))})"
        c.executemany(q, self._rows(df, cols))

    def save(self, batch: ParsedBatch, note: str = "") -> None:
        with self._conn() as c:
            # Giữ lại tên/link cũ nếu lần cào sau dùng no_product (tên trống)
            prods = batch.products.copy()
            if not prods.empty:
                old = pd.read_sql_query("SELECT item_id, product_name, product_link, image_url FROM products", c)
                if not old.empty:
                    prods = prods.merge(old, on="item_id", how="left", suffixes=("", "_old"))
                    for col in ("product_name", "product_link", "image_url"):
                        prods[col] = prods[col].where(prods[col].notna(), prods[f"{col}_old"])
            self._upsert(c, "products", prods, PRODUCT_COLS)
            self._upsert(c, "price", batch.price, PRICE_COLS)
            self._upsert(c, "commission", batch.commission, COMMISSION_COLS)
            c.execute(
                "INSERT INTO fetch_log (n_items, n_price_points, n_commission_points, note) VALUES (?,?,?,?)",
                (len(batch.products), len(batch.price), len(batch.commission), note),
            )

    def save_current(self, df: pd.DataFrame) -> None:
        """Lưu ảnh chụp giá/hoa hồng HIỆN TẠI (ghi đè bản cũ của cùng sản phẩm)."""
        with self._conn() as c:
            self._upsert(c, "current", df, CURRENT_COLS)
            c.execute("INSERT INTO fetch_log (n_items, n_price_points, n_commission_points, note) VALUES (?,?,?,?)",
                      (len(df), 0, 0, "current-batch"))

    def current(self, item_ids: list[str] | None = None) -> pd.DataFrame:
        return self._read("current", item_ids)

    def _read(self, table: str, item_ids: list[str] | None = None) -> pd.DataFrame:
        with self._conn() as c:
            if item_ids:
                q = f"SELECT * FROM {table} WHERE item_id IN ({','.join('?' * len(item_ids))})"
                df = pd.read_sql_query(q, c, params=[str(i) for i in item_ids])
            else:
                df = pd.read_sql_query(f"SELECT * FROM {table}", c)
        for col in ("flash_sale", "is_xtra", "is_capped", "suspect", "normalized"):
            if col in df.columns:
                df[col] = df[col].fillna(0).astype(bool)
        if "date" in df.columns:
            df["date"] = pd.to_datetime(df["date"])
            df = df.sort_values(["item_id", "date"]).reset_index(drop=True)
        return df

    def products(self, item_ids: list[str] | None = None) -> pd.DataFrame:
        return self._read("products", item_ids)

    def price(self, item_ids: list[str] | None = None) -> pd.DataFrame:
        return self._read("price", item_ids)

    def commission(self, item_ids: list[str] | None = None) -> pd.DataFrame:
        return self._read("commission", item_ids)

    def fetch_log(self) -> pd.DataFrame:
        with self._conn() as c:
            return pd.read_sql_query("SELECT * FROM fetch_log ORDER BY id DESC", c)

    def clear(self) -> None:
        with self._conn() as c:
            for t in ("products", "price", "commission", "current", "fetch_log"):
                c.execute(f"DELETE FROM {t}")
