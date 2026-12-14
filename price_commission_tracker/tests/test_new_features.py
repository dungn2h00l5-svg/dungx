"""Kiểm thử các phần mới: link affiliate, giá hiện tại theo lô, tìm theo shop, cảnh báo, lệnh daily."""

from datetime import date
from urllib.parse import parse_qs, unquote, urlparse

import pandas as pd
import pytest

from tests.test_client import FakeResp, make
from tracker import analysis as A
from tracker.affiliate import AffiliateError, build_affiliate_link, build_sub_id, clean_landing, clean_sub
from tracker.demo import DEMO_IDS, DemoClient, demo_batch_response
from tracker.parse import COMMISSION_COLS, parse_batch_products, parse_many
from tracker.report import build_tables, to_excel_bytes
from tracker.storage import Store


# --------------------------------------------------------------------------- link affiliate
def test_affiliate_link_follows_an_redir_format():
    link = build_affiliate_link("https://shopee.vn/Ao-thun-i.123.456?utm_source=fb&sp_atk=x#top", "17312345678",
                                ["fb", "", "kolA"])
    u = urlparse(link)
    assert (u.scheme, u.netloc, u.path) == ("https", "s.shopee.vn", "/an_redir")
    q = parse_qs(u.query, keep_blank_values=True)
    assert unquote(q["origin_link"][0]) == "https://shopee.vn/Ao-thun-i.123.456"   # sạch, không utm
    assert "%2F" in link and "utm" not in link                                        # landing được mã hoá
    assert q["affiliate_id"] == ["17312345678"]
    assert q["sub_id"] == ["fb--kolA"]                                                # giữ vị trí trống


def test_affiliate_link_without_subs_has_no_sub_id():
    assert "sub_id" not in build_affiliate_link("https://shopee.vn/product/1/2", 99)


@pytest.mark.parametrize("bad", [
    "https://evil.com/a-i.1.2",                     # không phải shopee.vn
    "https://shopee.vn.evil.com/a-i.1.2",           # giả mạo tên miền
    "javascript:alert(1)//shopee.vn/a-i.1.2",       # scheme lạ
    "https://shopee.vn/shop/123",                   # không phải trang sản phẩm
    "",
])
def test_clean_landing_rejects_non_product_links(bad):
    with pytest.raises(AffiliateError):
        clean_landing(bad)


def test_affiliate_id_must_be_digits():
    with pytest.raises(AffiliateError):
        build_affiliate_link("https://shopee.vn/product/1/2", "abc&x=1")


def test_sub_cleaning_removes_separator_and_folds_vietnamese():
    assert clean_sub("tết-2027") == "tet2027"
    assert clean_sub("Đông A & co") == "DongAco"
    assert clean_sub("x" * 80) == "x" * 50
    assert build_sub_id(["a", "", "", "", "", "f"]) == "a"     # tối đa 5, bỏ dấu '-' thừa cuối
    assert build_sub_id(["", "b"]) == "-b"


# --------------------------------------------------------------------------- giá hiện tại theo lô
def _item(i, status="success", price=100000):
    p = {"input": str(i), "itemId": int(i), "status": status, "dataSource": "db"}
    if status in ("success", "stale"):
        p["productInfo"] = {"itemId": int(i), "productName": f"SP {i}", "price": price, "sellerRatePercent": 3,
                            "shopeeRatePercent": 5, "commission": 8000, "catIds": [100000, 100013],
                            "productLink": f"https://shopee.vn/product/1/{i}", "imageUrl": "javascript:alert(1)"}
    return p


def _batch(products, cooldown=0, limited=False):
    return {"status": "success", "products": products,
            "limits": {"sourceRateLimited": limited, "sourceCooldownSeconds": cooldown}}


def test_product_batch_body_and_chunks_of_100():
    ids = [str(1000 + i) for i in range(150)]
    c, s, _ = make([FakeResp(200, _batch([_item(i) for i in ids[:100]])),
                    FakeResp(200, _batch([_item(i) for i in ids[100:]]))])
    res = c.product_batch_all(ids, base_rate=8, cap=20000, max_api=99)
    assert [len(call["json"]["item_ids"]) for call in s.calls] == [100, 50]
    body = s.calls[0]["json"]
    assert body["base_rate"] == 8 and body["cap"] == 20000 and body["max_api"] == 50   # max_api bị kẹp ≤ 50
    assert s.calls[0]["headers"]["X-API-Key"] == "KEY" and s.calls[0]["method"] == "POST"
    assert len(res["products"]) == 150 and not res["pending"] and res["cooldown_seconds"] == 0


def test_product_batch_retries_stale_and_skipped_in_next_round():
    c, s, fc = make([
        FakeResp(200, _batch([_item(1), _item(2, "stale", 90000), _item(3, "skipped"), _item(4, "not_found"),
                              {"input": "abc", "itemId": None, "status": "error", "reason": "invalid_item_id_or_url"}])),
        FakeResp(200, _batch([_item(2, price=95000), _item(3)])),
    ])
    res = c.product_batch_all(["1", "2", "3", "4", "abc"], pause=7)
    assert s.calls[1]["json"]["item_ids"] == ["2", "3"]
    assert 7 in fc.slept                                           # rải request giữa các vòng
    assert set(res["products"]) == {"1", "2", "3"}
    assert res["products"]["2"]["productInfo"]["price"] == 95000   # bản mới thay bản stale
    assert res["not_found"] == ["4"] and res["errors"] == ["abc: invalid_item_id_or_url"]
    assert not res["pending"] and not res["stale"]


def test_product_batch_stops_immediately_on_source_cooldown():
    ids = [str(1000 + i) for i in range(250)]
    c, s, _ = make([FakeResp(200, _batch([_item(i) for i in ids[:60]] + [_item(i, "skipped") for i in ids[60:100]],
                                         cooldown=120, limited=True))])
    res = c.product_batch_all(ids)
    assert len(s.calls) == 1                       # không gọi thêm lô 2, 3 và không sang vòng sau
    assert res["cooldown_seconds"] == 120
    assert len(res["products"]) == 60 and len(res["pending"]) == 190


def test_cache_only_does_not_send_max_api_and_does_not_retry():
    c, s, _ = make([FakeResp(200, _batch([_item(1, "skipped")]))])
    res = c.product_batch_all(["1"], cache_only=True)
    assert s.calls[0]["json"]["cache_only"] == 1 and "max_api" not in s.calls[0]["json"]
    assert len(s.calls) == 1 and res["pending"] == ["1"]


def test_shop_products_requires_positive_shop_id():
    c, s, _ = make([FakeResp(200, {"status": "success", "products": []})])
    with pytest.raises(ValueError):
        c.shop_products(0)
    with pytest.raises(ValueError):
        c.shop_products("abc")
    c.shop_products(" 12345 ", limit=500)
    assert s.calls[0]["params"] == {"shopId": 12345, "page": 1, "limit": 50, "sortType": 1}
    assert s.calls[0]["url"].endswith("/offers/shop-products.php")


def test_parse_batch_products_and_store_current(tmp_path):
    df = parse_batch_products({"1": _item(1)})
    r = df.iloc[0]
    assert r["item_id"] == "1" and r["cat_id"] == "100013" and r["total_rate_pct"] == 8
    assert r["image_url"] is None                  # link javascript: bị loại
    store = Store(tmp_path / "t.db")
    store.save_current(df)
    store.save_current(parse_batch_products({"1": _item(1, price=120000)}))   # ghi đè, không nhân bản
    cur = store.current(["1"])
    assert len(cur) == 1 and cur.iloc[0]["price"] == 120000
    store.clear()
    assert store.current().empty


def test_demo_current_price_matches_history_last_day():
    hist = parse_many(DemoClient().history_all(DEMO_IDS, days=30))
    cur = parse_batch_products(DemoClient().product_batch_all(DEMO_IDS)["products"])
    last = hist.price.sort_values("date").groupby("item_id")["price"].last()
    assert (cur.set_index("item_id")["price"] == last).all()
    assert demo_batch_response(["x"])["products"][0]["status"] == "error"


# --------------------------------------------------------------------------- cảnh báo
def _price_rows(item, prices, start="2026-10-01"):
    days = pd.date_range(start, periods=len(prices), freq="D")
    return pd.DataFrame({"item_id": item, "date": days, "price": prices, "original_price": None,
                         "discount_percent": None, "flash_sale": False, "recorded_time": None})


def _products(*items):
    return pd.DataFrame({"item_id": list(items), "product_name": [f"Tên {i}" for i in items]})


def test_alerts_new_low_drop_and_rise():
    price = pd.concat([
        _price_rows("low", [100] * 40 + [80] * 3),
        _price_rows("up", [100] * 40 + [130] * 3),
        _price_rows("flat", [100] * 43),
    ])
    al = A.alerts(price, pd.DataFrame(), _products("low", "up", "flat"), recent_days=7)
    kinds = set(zip(al["item_id"], al["kind"]))
    assert ("low", "new_low") in kinds and ("low", "drop") in kinds
    assert ("up", "rise") in kinds
    assert not (al["item_id"] == "flat").any()
    assert al.iloc[0]["level"] == "🟢"                     # sắp xếp: 🟢 trước 🔴


def test_alerts_fake_discount_suppresses_green_drop():
    prices = [100] * 40 + [150] * 5 + [100] * 3          # đẩy lên rồi "giảm" về giá cũ
    al = A.alerts(_price_rows("f", prices), pd.DataFrame(), _products("f"), recent_days=7)
    assert list(al["kind"]) == ["fake_discount"]


def test_alerts_seller_rate_change_and_live_price_gap():
    price = _price_rows("a", [100000] * 30)
    comm = pd.DataFrame({"item_id": "a", "date": pd.date_range("2026-10-01", periods=30, freq="D"),
                         "seller_rate_pct": [3.0] * 25 + [5.0] * 5, "shopee_rate_pct": 5.0, "total_rate_pct": 8.0,
                         "commission": 8000, "seller_com": 3000, "shopee_com": 5000, "is_xtra": True,
                         "is_capped": False, "price_snapshot": 100000, "suspect": False,
                         "recorded_shopee_rate_pct": None, "normalized": False}, columns=COMMISSION_COLS)
    current = pd.DataFrame({"item_id": ["a"], "price": [80000.0], "fetched_at": ["2026-10-30T08:00:00"]})
    al = A.alerts(price, comm, _products("a"), current, recent_days=7)
    msgs = dict(zip(al["kind"], al["message"]))
    assert "3% → 5%" in msgs["seller_rate"]
    assert "-20%" in msgs["live_vs_history"] and "80.000 ₫" in msgs["live_vs_history"]


def test_report_has_alert_and_current_sheets():
    c = DemoClient()
    b = parse_many(c.history_all(DEMO_IDS[:3], days=60))
    cur = parse_batch_products(c.product_batch_all(DEMO_IDS[:3])["products"])
    al = A.alerts(b.price, b.commission, b.products, cur)
    tables = build_tables(b.price, b.commission, b.products, cur, al)
    assert list(tables)[:3] == ["Canh_bao", "Tong_quan", "Gia_hien_tai"]
    assert "Giá hiện tại" in tables["Gia_hien_tai"].columns
    assert to_excel_bytes(tables)[:2] == b"PK"
    assert list(build_tables(b.price, b.commission, b.products))[0] == "Tong_quan"   # cách gọi cũ vẫn chạy


# --------------------------------------------------------------------------- dòng lệnh
def test_cli_daily_demo_writes_reports(tmp_path, monkeypatch, capsys):
    import cli
    monkeypatch.setattr(cli, "APP_DIR", tmp_path)          # không đụng vào data/ thật
    cli.main(["--demo", "daily", "--days", "60", "--out-dir", str(tmp_path / "rep")])
    out = capsys.readouterr().out
    today = date.today().isoformat()
    assert (tmp_path / "rep" / f"bao_cao_{today}.xlsx").exists()
    assert (tmp_path / "rep" / f"canh_bao_{today}.csv").exists()
    assert "Có 8/8 sản phẩm" in out


def test_cli_link_exit_code(capsys):
    import cli
    cli.main(["link", "--aff-id", "123", "--sub", "fb", "--ids", "https://shopee.vn/product/1/2"])
    assert capsys.readouterr().out.startswith("https://s.shopee.vn/an_redir?")
    with pytest.raises(SystemExit) as e:
        cli.main(["link", "--aff-id", "123", "--ids", "https://evil.com/a-i.1.2"])
    assert e.value.code == 1


def test_watchlist_comments_are_ignored():
    from tracker.utils import parse_inputs
    text = "# danh sách\nhttps://shopee.vn/a-i.1.234  # áo\n  # bỏ dòng này 999\n567,\n"
    assert parse_inputs(text) == ["234", "567"]
