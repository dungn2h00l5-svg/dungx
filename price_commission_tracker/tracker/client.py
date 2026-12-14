"""Client gọi API của data.addlivetag.com.

Nguyên lý: trang #price-commission-history không phải trang HTML để "cào" từng dòng,
mà là tài liệu của một API trả JSON. Cách "cào" đúng và bền nhất là gọi thẳng API:
  - không phụ thuộc giao diện web (web đổi giao diện không làm gãy code),
  - dữ liệu đã có cấu trúc (JSON), không phải đoán từ HTML,
  - tôn trọng giới hạn mà nhà cung cấp công bố (rate limit, số sản phẩm/lần).
"""

from __future__ import annotations

import time
from collections import deque
from datetime import date
from typing import Callable, Iterable

import requests

from .utils import chunked, extract_item_id, is_short_link, resolve_short_link

BASE_URL = "https://data.addlivetag.com"
HISTORY_PATH = "/price-tracking/history.php"
PRODUCT_OFFER_PATH = "/offers/product-offer.php"
SHOP_PRODUCTS_PATH = "/offers/shop-products.php"
BATCH_PATH = "/product-data/product-data-batch.php"

MAX_BATCH_ITEMS = 100           # product-data-batch.php: tối đa 100 sản phẩm/request
BATCH_ITEMS_PER_MINUTE = 2000   # đọc cache ~2.000 sản phẩm/phút (gọi nguồn ~300/phút, server tự chặn bằng max_api)

MAX_ITEMS_PER_REQUEST = 50      # history.php: tối đa 50 sản phẩm/request
MAX_POINTS_PER_RESPONSE = 20000  # trần 20.000 điểm/response
MAX_DAYS = 730
ITEMS_PER_MINUTE = 600          # rate limit 600 sản phẩm/phút/IP (đếm theo sản phẩm)

USER_AGENT = "price-commission-tracker/1.0 (study project)"


class ApiError(RuntimeError):
    """Lỗi do API trả về (thiếu key, sai tham số, hết lượt...)."""

    def __init__(self, message: str, status_code: int | None = None, payload: dict | None = None):
        super().__init__(message)
        self.status_code = status_code
        self.payload = payload or {}


class _Throttle:
    """Cửa sổ trượt 60 giây: tổng số sản phẩm gửi đi trong 60s gần nhất không vượt hạn mức."""

    def __init__(self, items_per_minute: int, clock: Callable[[], float], sleep: Callable[[float], None]):
        self.limit = items_per_minute
        self.clock = clock
        self.sleep = sleep
        self.sent: deque[tuple[float, int]] = deque()

    def wait_for(self, n_items: int) -> float:
        waited = 0.0
        n_items = min(n_items, self.limit)
        while True:
            now = self.clock()
            while self.sent and now - self.sent[0][0] >= 60:
                self.sent.popleft()
            used = sum(n for _, n in self.sent)
            if used + n_items <= self.limit:
                self.sent.append((now, n_items))
                return waited
            pause = 60 - (now - self.sent[0][0]) + 0.05
            self.sleep(pause)
            waited += pause


def batch_size_for(days: int, type_: str, changes_only: bool) -> int:
    """Số sản phẩm mỗi lô để không chạm trần 20.000 điểm/response.

    Mỗi sản phẩm có tối đa `days` điểm cho mỗi loại (giá, hoa hồng).
    Ví dụ 730 ngày × 2 loại = 1.460 điểm/sản phẩm → mỗi lô tối đa 13 sản phẩm.
    Bật changes_only thì số điểm ít hơn nhiều nên dùng luôn 50.
    """
    if changes_only:
        return MAX_ITEMS_PER_REQUEST
    n_types = 2 if type_ == "both" else 1
    per_item = max(1, days) * n_types
    return max(1, min(MAX_ITEMS_PER_REQUEST, MAX_POINTS_PER_RESPONSE // per_item))


class AddLiveTagClient:
    def __init__(
        self,
        api_key: str | None,
        base_url: str = BASE_URL,
        session: requests.Session | None = None,
        timeout: float = 30,
        items_per_minute: int = ITEMS_PER_MINUTE,
        max_retries: int = 4,
        clock: Callable[[], float] = time.monotonic,
        sleep: Callable[[float], None] = time.sleep,
    ):
        self.api_key = api_key
        self.base_url = base_url.rstrip("/")
        self.session = session or requests.Session()
        self.timeout = timeout
        self.max_retries = max_retries
        self.sleep = sleep
        self.throttle = _Throttle(items_per_minute, clock, sleep)
        self.batch_throttle = _Throttle(BATCH_ITEMS_PER_MINUTE, clock, sleep)

    # ------------------------------------------------------------------ HTTP
    def _headers(self) -> dict:
        h = {"Accept": "application/json", "User-Agent": USER_AGENT}
        if self.api_key:
            h["X-API-Key"] = self.api_key
        return h

    def _request(self, method: str, path: str, *, params: dict | None = None, json_body: dict | None = None) -> dict:
        url = self.base_url + path
        last_err: Exception | None = None
        for attempt in range(self.max_retries + 1):
            try:
                resp = self.session.request(
                    method, url, params=params, json=json_body, headers=self._headers(), timeout=self.timeout
                )
            except requests.RequestException as e:  # lỗi mạng: thử lại có giãn nhịp
                last_err = e
                self.sleep(min(60, 2 ** attempt))
                continue

            if resp.status_code == 429 or resp.status_code >= 500:
                retry_after = resp.headers.get("Retry-After")
                try:
                    pause = float(retry_after) if retry_after else min(60, 2 ** (attempt + 1))
                except ValueError:
                    pause = min(60, 2 ** (attempt + 1))
                last_err = ApiError(f"HTTP {resp.status_code}", resp.status_code)
                self.sleep(pause)
                continue

            try:
                data = resp.json()
            except ValueError:
                raise ApiError(f"Phản hồi không phải JSON (HTTP {resp.status_code})", resp.status_code)

            if resp.status_code >= 400 or data.get("status") == "error":
                msg = data.get("message") or f"HTTP {resp.status_code}"
                raise ApiError(msg, resp.status_code, data)
            return data

        raise ApiError(f"Gọi API thất bại sau {self.max_retries + 1} lần thử: {last_err}")

    # ------------------------------------------------------------- Đầu vào
    def normalize_inputs(self, inputs: Iterable[str]) -> tuple[list[str], list[str]]:
        """Đổi mọi đầu vào thành item_id. Link rút gọn được giải ở máy mình (API giải chậm, ~30 lượt/phút).

        Trả (danh sách gửi API, danh sách không tách được). Cái không tách được vẫn gửi nguyên văn.
        """
        out, unresolved = [], []
        for raw in inputs:
            v = extract_item_id(raw)
            if not v.isdigit() and is_short_link(v):
                v = resolve_short_link(v, self.session) or v
            if not v.isdigit():
                unresolved.append(raw)
            if v not in out:
                out.append(v)
        return out, unresolved

    # ------------------------------------------------------------- History
    def history(
        self,
        item_ids: list[str],
        *,
        type_: str = "both",
        days: int = 90,
        date_from: date | str | None = None,
        date_to: date | str | None = None,
        changes_only: bool = False,
        base_rate: float | None = None,
        cap: int | None = None,
        no_product: bool = False,
    ) -> dict:
        """Một request tới history.php (≤ 50 sản phẩm)."""
        if not item_ids:
            raise ValueError("Cần ít nhất 1 item_id")
        if len(item_ids) > MAX_ITEMS_PER_REQUEST:
            raise ValueError(f"Tối đa {MAX_ITEMS_PER_REQUEST} sản phẩm/request")
        body: dict = {"item_ids": list(item_ids), "type": type_}
        if date_from and date_to:
            body["from"] = str(date_from)
            body["to"] = str(date_to)
        else:
            body["days"] = int(max(1, min(MAX_DAYS, days)))
        if changes_only:
            body["changes_only"] = 1
        if base_rate is not None:
            body["base_rate"] = base_rate
        if cap is not None:
            body["cap"] = int(cap)
        if no_product:
            body["no_product"] = 1
        self.throttle.wait_for(len(item_ids))
        return self._request("POST", HISTORY_PATH, json_body=body)

    def history_all(
        self,
        item_ids: Iterable[str],
        *,
        type_: str = "both",
        days: int = 90,
        date_from: date | str | None = None,
        date_to: date | str | None = None,
        changes_only: bool = False,
        base_rate: float | None = None,
        cap: int | None = None,
        progress: Callable[[int, int], None] | None = None,
    ) -> list[dict]:
        """Chia danh sách thành nhiều lô vừa trần điểm, gọi lần lượt, trả list response."""
        ids = list(item_ids)
        if date_from and date_to:
            span = abs((date.fromisoformat(str(date_to)) - date.fromisoformat(str(date_from))).days) + 1
        else:
            span = days
        size = batch_size_for(span, type_, changes_only)
        responses = []
        done = 0
        for batch in chunked(ids, size):
            responses.append(
                self.history(
                    list(batch), type_=type_, days=days, date_from=date_from, date_to=date_to,
                    changes_only=changes_only, base_rate=base_rate, cap=cap,
                )
            )
            done += len(batch)
            if progress:
                progress(done, len(ids))
        return responses

    # -------------------------------------------------------------- Offers
    def search_products(self, keyword: str, *, page: int = 1, limit: int = 50, sort_type: int = 1) -> dict:
        """Tìm sản phẩm có hoa hồng theo từ khóa (product-offer.php) để lấy item_id."""
        params = {"keyword": keyword, "page": page, "limit": max(1, min(50, limit)), "sortType": sort_type}
        return self._request("GET", PRODUCT_OFFER_PATH, params=params)

    def shop_products(self, shop_id: int | str, *, page: int = 1, limit: int = 50, sort_type: int = 1) -> dict:
        """Sản phẩm có hoa hồng của MỘT shop (shop-products.php). shopId bắt buộc, > 0."""
        sid = int(str(shop_id).strip())
        if sid <= 0:
            raise ValueError("shopId phải là số dương")
        params = {"shopId": sid, "page": page, "limit": max(1, min(50, limit)), "sortType": sort_type}
        return self._request("GET", SHOP_PRODUCTS_PATH, params=params)

    # ------------------------------------------------------- Giá HIỆN TẠI theo lô
    def product_batch(self, item_ids: list[str], *, base_rate: float | None = None, cap: int | None = None,
                      cache_only: bool = False, max_api: int | None = None) -> dict:
        """Một request tới product-data-batch.php (≤ 100 sản phẩm)."""
        if not item_ids:
            raise ValueError("Cần ít nhất 1 item_id")
        if len(item_ids) > MAX_BATCH_ITEMS:
            raise ValueError(f"Tối đa {MAX_BATCH_ITEMS} sản phẩm/request")
        body: dict = {"item_ids": list(item_ids)}
        if base_rate is not None:
            body["base_rate"] = base_rate
        if cap is not None:
            body["cap"] = int(cap)
        if cache_only:
            body["cache_only"] = 1
        elif max_api is not None:
            body["max_api"] = int(max(0, min(50, max_api)))
        self.batch_throttle.wait_for(len(item_ids))
        return self._request("POST", BATCH_PATH, json_body=body)

    def product_batch_all(self, item_ids: Iterable[str], *, base_rate: float | None = None, cap: int | None = None,
                          cache_only: bool = False, max_api: int = 20, max_rounds: int = 3, pause: float = 5,
                          progress: Callable[[int, int], None] | None = None) -> dict:
        """Lấy giá & hoa hồng HIỆN TẠI cho nhiều sản phẩm, theo đúng chiến lược tài liệu khuyên:

        - lô 100 id/request, mỗi request chỉ cho gọi nguồn tối đa `max_api` sản phẩm;
        - sản phẩm `stale` (bản cũ) / `skipped` (chưa kịp gọi nguồn) gom lại gửi vòng sau;
        - gặp `limits.sourceRateLimited` hoặc `sourceCooldownSeconds > 0` thì DỪNG NGAY vòng quét
          (sàn đang chặn, server tự nghỉ 120 giây) và trả về danh sách còn dở để thử lại sau.
        """
        ids = list(dict.fromkeys(str(i) for i in item_ids))
        found: dict[str, dict] = {}
        not_found: list[str] = []
        errors: list[str] = []
        pending = ids
        cooldown = 0
        responses = []
        for rnd in range(max_rounds):
            retry: list[str] = []
            chunks = [list(c) for c in chunked(pending, MAX_BATCH_ITEMS)]
            for k, chunk in enumerate(chunks):
                resp = self.product_batch(chunk, base_rate=base_rate, cap=cap, cache_only=cache_only, max_api=max_api)
                responses.append(resp)
                for p in resp.get("products", []) or []:
                    key = str(p.get("itemId") or p.get("input"))
                    st = p.get("status")
                    if st in ("success", "stale") and p.get("productInfo"):
                        found[key] = p
                    if st in ("stale", "skipped"):
                        retry.append(key)
                    elif st == "not_found":
                        not_found.append(key)
                    elif st == "error":
                        errors.append(f"{p.get('input')}: {p.get('reason') or p.get('message') or 'đầu vào hỏng'}")
                limits = resp.get("limits") or {}
                if limits.get("sourceRateLimited") or (limits.get("sourceCooldownSeconds") or 0) > 0:
                    cooldown = int(limits.get("sourceCooldownSeconds") or 120)
                    for rest in chunks[k + 1:]:
                        retry.extend(rest)
                    break
                if progress:
                    progress(len(found), len(ids))
            pending = list(dict.fromkeys(retry))
            if not pending or cooldown or cache_only:
                break
            self.sleep(pause)  # rải request ra, đừng dồn dập
        stale_left = [i for i in pending if i in found]
        return {
            "products": found,
            "pending": [i for i in pending if i not in found],
            "stale": stale_left,
            "not_found": list(dict.fromkeys(not_found)),
            "errors": errors,
            "cooldown_seconds": cooldown,
            "responses": responses,
        }

