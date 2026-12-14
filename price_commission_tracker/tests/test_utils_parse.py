from tracker.parse import parse_response, summarize_warnings
from tracker.utils import extract_item_id, parse_inputs

# Ví dụ response lấy đúng từ tài liệu API (rút gọn)
DOC_RESPONSE = {
    "status": "success", "type": "both", "requested": 1, "returned": 1,
    "limits": {"maxItems": 50, "truncated": False},
    "items": [{
        "input": "1589295236", "itemId": 1589295236, "status": "success",
        "product": {"productName": "SP A", "productLink": "https://x", "imageUrl": "i", "rating": "4.80", "sales": 990},
        "price": {
            "points": [
                {"date": "2026-06-25", "price": 175000, "originalPrice": 175000, "discountPercent": 0,
                 "flashSale": False, "changed": False},
                {"date": "2026-06-30", "price": 115100, "changed": True},
            ],
            "allTime": {"currentPrice": 175000, "minPrice": 114000, "maxPrice": 250000, "avgPrice": 179279.19},
        },
        "commission": {
            "points": [{"date": "2026-09-20", "sellerRate": 0.02, "shopeeRate": 0.04, "sellerRatePercent": 2,
                        "shopeeRatePercent": 4, "totalRatePercent": 6, "sellerComFinal": 12234,
                        "shopeeComFinal": 24468, "commission": 36702, "isXtra": True, "isCapped": False,
                        "priceSnapshot": 611712, "changed": True},
                       {"date": "2026-09-21", "sellerRate": 0.02, "shopeeRate": 0.08, "commission": 1,
                        "recorded": {"shopeeRate": 0.035}}],
            "stats": {"sellerRateChangeCount": 0, "shopeeRateRecordedChangeCount": 5},
            "warning": "nhiễu",
        },
    }, {"input": "abc", "itemId": None, "status": "error"}],
}


def test_extract_item_id_formats():
    assert extract_item_id("1589295236") == "1589295236"
    assert extract_item_id("https://shopee.vn/Ao-thun-i.1608621545.43363310862?sp_atk=x") == "43363310862"
    assert extract_item_id("https://shopee.vn/product/1608621545/43363310862") == "43363310862"
    assert extract_item_id("https://s.shopee.vn/abc") == "https://s.shopee.vn/abc"  # để API tự giải


def test_parse_inputs_dedup_and_separators():
    raw = "123456, 123456\nhttps://shopee.vn/x-i.1.987654;  \n 555555"
    assert parse_inputs(raw) == ["123456", "987654", "555555"]


def test_parse_response_tables():
    b = parse_response(DOC_RESPONSE)
    assert list(b.products["item_id"]) == ["1589295236"]
    assert b.products.loc[0, "all_time_min"] == 114000
    assert len(b.price) == 2
    # thiếu originalPrice → dùng chính giá bán, thiếu discountPercent → 0
    assert b.price.loc[1, "original_price"] == 115100
    assert b.price.loc[1, "discount_percent"] == 0
    c = b.commission
    assert c.loc[0, "total_rate_pct"] == 6
    # thiếu xxxPercent → tính từ xxxRate; thiếu totalRatePercent → cộng 2 phần
    assert c.loc[1, "shopee_rate_pct"] == 8
    assert c.loc[1, "total_rate_pct"] == 10
    assert c.loc[1, "recorded_shopee_rate_pct"] == 3.5 and bool(c.loc[1, "normalized"])
    assert any("không hợp lệ" in w for w in b.warnings)


def test_summarize_warnings_groups_same_message():
    out = summarize_warnings(["1: abc", "2: abc", "notice chung", "3: khác"])
    assert "abc (2 sản phẩm)" in out and "notice chung" in out and "3: khác" in out
