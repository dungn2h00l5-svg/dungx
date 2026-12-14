import pytest

from tracker.client import AddLiveTagClient, ApiError, batch_size_for


class FakeResp:
    def __init__(self, status, data, headers=None):
        self.status_code, self._data, self.headers = status, data, headers or {}

    def json(self):
        return self._data


class FakeSession:
    def __init__(self, responses):
        self.responses = list(responses)
        self.calls = []

    def request(self, method, url, params=None, json=None, headers=None, timeout=None):
        self.calls.append({"method": method, "url": url, "params": params, "json": json, "headers": headers})
        return self.responses.pop(0)


class FakeClock:
    def __init__(self):
        self.t = 0.0
        self.slept = []

    def clock(self):
        return self.t

    def sleep(self, s):
        self.slept.append(s)
        self.t += s


OK = {"status": "success", "items": []}


def make(responses, **kw):
    fc = FakeClock()
    s = FakeSession(responses)
    c = AddLiveTagClient("KEY", session=s, clock=fc.clock, sleep=fc.sleep, **kw)
    return c, s, fc


def test_batch_size_respects_point_cap():
    assert batch_size_for(90, "both", False) == 50
    assert batch_size_for(730, "both", False) == 13      # 20000 // 1460
    assert batch_size_for(730, "price", False) == 27
    assert batch_size_for(730, "both", True) == 50


def test_history_all_splits_batches_and_sends_key():
    ids = [str(100000 + i) for i in range(30)]
    c, s, _ = make([FakeResp(200, OK)] * 3)
    c.history_all(ids, days=730, type_="both")
    assert [len(call["json"]["item_ids"]) for call in s.calls] == [13, 13, 4]
    assert s.calls[0]["headers"]["X-API-Key"] == "KEY"
    assert s.calls[0]["json"]["days"] == 730 and s.calls[0]["method"] == "POST"


def test_optional_params_only_when_given():
    c, s, _ = make([FakeResp(200, OK)])
    c.history(["123456"], changes_only=True, base_rate=8, cap=20000, date_from="2026-07-01", date_to="2026-09-22")
    body = s.calls[0]["json"]
    assert body["changes_only"] == 1 and body["base_rate"] == 8 and body["cap"] == 20000
    assert body["from"] == "2026-07-01" and "days" not in body


def test_throttle_waits_when_over_600_items_per_minute():
    c, s, fc = make([FakeResp(200, OK)] * 13)
    ids = [str(100000 + i) for i in range(650)]
    c.history_all(ids, days=30)          # 13 lô × 50 = 650 sản phẩm > 600/phút
    assert sum(fc.slept) >= 59           # phải chờ ~1 phút trước lô thứ 13


def test_retry_on_429_then_success():
    c, s, fc = make([FakeResp(429, {}, {"Retry-After": "3"}), FakeResp(200, OK)])
    assert c.history(["123456"])["status"] == "success"
    assert 3 in fc.slept and len(s.calls) == 2


def test_401_raises_with_message():
    c, s, _ = make([FakeResp(401, {"status": "error", "message": "Thiếu API Key"})])
    with pytest.raises(ApiError) as e:
        c.history(["123456"])
    assert e.value.status_code == 401 and "API Key" in str(e.value)


def test_more_than_50_in_one_request_rejected():
    c, _, _ = make([])
    with pytest.raises(ValueError):
        c.history([str(i) for i in range(51)])
