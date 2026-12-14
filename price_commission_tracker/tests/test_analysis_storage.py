import pandas as pd

from tracker import analysis as A
from tracker.demo import DEMO_IDS, DemoClient
from tracker.parse import parse_many
from tracker.storage import Store


def make_price(prices, start="2026-10-01", item="1", original=None, flash=None):
    dates = pd.date_range(start, periods=len(prices), freq="D")
    return pd.DataFrame({
        "item_id": item, "date": dates, "price": prices,
        "original_price": original if original is not None else prices,
        "discount_percent": 0.0, "flash_sale": flash if flash is not None else [False] * len(prices),
    })


def test_daily_series_forward_fills_sparse_points():
    df = make_price([100, 120]).iloc[[0, 1]].copy()
    df.loc[1, "date"] = pd.Timestamp("2026-10-05")
    d = A.daily_series(df, "1")
    assert list(d["price"]) == [100, 100, 100, 100, 120]
    assert d["observed"].sum() == 2


def test_fake_discount_detected():
    prices = [100] * 30 + [150] * 10 + [100] * 5   # đẩy lên 150 rồi "giảm" về 100
    f = A.detect_fake_discounts(A.daily_series(make_price(prices), "1"))
    assert len(f) == 1
    assert f.iloc[0]["baseline_price"] == 100 and f.iloc[0]["real_saving_pct"] == 0


def test_weekly_flash_sale_is_not_fake_discount():
    prices = [(85 if i % 7 == 4 else 100) for i in range(90)]
    f = A.detect_fake_discounts(A.daily_series(make_price(prices), "1"))
    assert f.empty


def test_real_discount_is_not_flagged():
    prices = [100] * 40 + [70] * 10
    assert A.detect_fake_discounts(A.daily_series(make_price(prices), "1")).empty


def test_inflated_original_price():
    prices = [100] * 40
    original = [100] * 35 + [250] * 5
    infl = A.detect_inflated_original(A.daily_series(make_price(prices, original=original), "1"))
    assert len(infl) == 5 and round(infl.iloc[0]["inflation_pct"]) == 150


def test_double_day_effect():
    prices = [100] * 10 + [70] + [100] * 5            # 2026-11-01 + 10 ngày = 11.11
    dd = A.double_day_effect(A.daily_series(make_price(prices, start="2026-11-01"), "1"))
    assert len(dd) == 1 and round(dd.iloc[0]["diff_pct"]) == -30


def test_buy_signal_rules():
    assert A.buy_signal(3, 100, 90, 100, 50).startswith("⚪")
    assert A.buy_signal(30, 100, 100, 100, 0, 100).startswith("⚪")
    assert A.buy_signal(30, 91, 90, 100, 50, 120).startswith("🟢")
    assert A.buy_signal(30, 120, 90, 100, 10, 125).startswith("🔴")


def test_storage_upsert_no_duplicates_and_demo_roundtrip(tmp_path):
    store = Store(tmp_path / "t.db")
    client = DemoClient()
    for _ in range(2):  # cào 2 lần cùng khoảng → không nhân đôi
        store.save(parse_many(client.history_all(DEMO_IDS[:3], days=60)))
    assert len(store.price()) == 3 * 60
    assert len(store.commission()) == 3 * 60
    ov = A.overview(store.price(), store.commission(), store.products())
    assert len(ov) == 3 and ov["score"].between(0, 100).all()


def test_demo_normalized_when_base_rate_given():
    b = parse_many(DemoClient().history_all(DEMO_IDS[:2], days=30, base_rate=8))
    assert b.commission["normalized"].all()
    assert set(b.commission["shopee_rate_pct"].round(2)) == {8.0}
