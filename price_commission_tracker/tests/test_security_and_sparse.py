import io

import pandas as pd
from openpyxl import load_workbook

from tracker import analysis as A
from tracker.client import AddLiveTagClient
from tracker.parse import parse_response
from tracker.report import neutralize_formulas, to_excel_bytes
from tracker.utils import extract_item_id, resolve_short_link


class Resp:
    def __init__(self, location=None):
        self.headers = {"Location": location} if location else {}

    def close(self):
        pass


class RedirectSession:
    def __init__(self, chain):
        self.chain = dict(chain)
        self.visited = []

    def get(self, url, **kw):
        assert kw.get("allow_redirects") is False  # không tự đi theo chuyển hướng
        self.visited.append(url)
        return Resp(self.chain.get(url))


def test_an_redir_link_extracts_item_id_without_network():
    url = ("https://s.shopee.vn/an_redir?origin_link=https%3A%2F%2Fshopee.vn%2Fproduct%2F1608621545"
           "%2F43363310862&affiliate_id=123")
    assert extract_item_id(url) == "43363310862"


def test_short_link_resolved_via_location_header():
    s = RedirectSession({"https://s.shopee.vn/AbC": "https://shopee.vn/x-i.1608621545.43363310862?sp=1"})
    assert resolve_short_link("https://s.shopee.vn/AbC", s) == "43363310862"


def test_short_link_never_follows_foreign_host():
    s = RedirectSession({"https://s.shopee.vn/AbC": "http://169.254.169.254/latest/meta-data/"})
    assert resolve_short_link("https://s.shopee.vn/AbC", s) is None
    assert s.visited == ["https://s.shopee.vn/AbC"]  # không gọi tới địa chỉ lạ


def test_non_short_link_not_fetched():
    s = RedirectSession({})
    assert resolve_short_link("https://evil.example/x", s) is None and s.visited == []


def test_normalize_inputs_mixed():
    c = AddLiveTagClient("K", session=RedirectSession({"https://vn.shp.ee/z": "https://shopee.vn/product/1/777777"}))
    ids, bad = c.normalize_inputs(["123456", "https://vn.shp.ee/z", "linh tinh"])
    assert ids == ["123456", "777777", "linh tinh"] and bad == ["linh tinh"]


def test_changes_only_series_carried_to_range_end():
    resp = {"status": "success", "changesOnly": True, "range": {"from": "2026-12-01", "to": "2026-12-14"},
            "items": [{"input": "1", "itemId": 1, "status": "success", "product": {"productLink": "javascript:alert(1)"},
                       "price": {"points": [{"date": "2026-12-01", "price": 100}, {"date": "2026-12-05", "price": 80}],
                                 "allTime": {"lastPriceUpdate": "2026-12-14"}}}]}
    b = parse_response(resp)
    assert b.price["date"].tolist() == ["2026-12-01", "2026-12-05", "2026-12-14"]
    assert b.price["price"].tolist() == [100, 80, 80]
    assert b.products.loc[0, "product_link"] is None  # link javascript: bị bỏ
    d = A.daily_series(b.price, "1")
    assert len(d) == 14 and d["price"].iloc[-1] == 80


def test_no_carry_past_last_source_update():
    resp = {"status": "success", "changesOnly": True, "range": {"from": "2026-12-01", "to": "2026-12-14"},
            "items": [{"input": "1", "itemId": 1, "status": "success",
                       "price": {"points": [{"date": "2026-12-01", "price": 100}],
                                 "allTime": {"lastPriceUpdate": "2026-12-03"}}}]}
    assert parse_response(resp).price["date"].tolist() == ["2026-12-01", "2026-12-03"]


def test_excel_formula_injection_neutralized():
    df = pd.DataFrame({"product_name": ['=HYPERLINK("http://x","bấm")', "Áo thun"], "change_pct": [-5.0, 3.0]})
    assert neutralize_formulas(df)["product_name"].iloc[0].startswith("'=")
    wb = load_workbook(io.BytesIO(to_excel_bytes({"S": df})))
    ws = wb["S"]
    assert ws["A2"].data_type == "s" and ws["B2"].value == -5.0  # chữ, không phải công thức; số âm giữ nguyên


def test_flash_flag_and_original_not_smeared_over_unreported_days():
    df = pd.DataFrame({
        "item_id": "1", "date": pd.to_datetime(["2026-12-01", "2026-12-12", "2026-12-20"]),
        "price": [129000, 129000, 129000], "original_price": [129000, 259000, 129000],
        "discount_percent": [0, 50, 0], "flash_sale": [False, True, False],
        "recorded_time": ["a", "b", "carried_forward"],
    })
    d = A.daily_series(df, "1")
    assert int(d["flash_sale"].sum()) == 1                 # chỉ đúng ngày 12/12
    assert d["original_price"].notna().sum() == 2          # 2 ngày API ghi nhận thật
    assert len(A.detect_inflated_original(d, min_history=3)) == 1
