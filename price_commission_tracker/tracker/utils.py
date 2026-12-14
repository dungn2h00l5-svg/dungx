"""Tiện ích nhỏ: tách item_id từ link sản phẩm, chia lô, đọc API key."""

from __future__ import annotations

import os
import re
from pathlib import Path
from typing import Iterable, Iterator, Sequence
from urllib.parse import unquote, urljoin, urlparse

# Link đầy đủ có 2 dạng phổ biến:
#   https://shopee.vn/Ten-san-pham-i.<shop_id>.<item_id>
#   https://shopee.vn/product/<shop_id>/<item_id>
_RE_DOT = re.compile(r"-i\.(\d+)\.(\d+)")
_RE_PRODUCT = re.compile(r"/product/(\d+)/(\d+)")
_RE_DIGITS = re.compile(r"^\d{5,}$")


def extract_item_id(text: str) -> str:
    """Trả về item_id nếu nhận ra được, nếu không trả nguyên chuỗi.

    Link rút gọn (s.shopee.vn, vn.shp.ee) không tự tách được ở máy mình, nhưng API
    nhận thẳng URL nên ta cứ gửi nguyên chuỗi đó lên — server sẽ tự giải.
    """
    s = text.strip()
    if _RE_DIGITS.match(s):
        return s
    decoded = unquote(unquote(s))  # link affiliate an_redir chứa link gốc đã mã hoá trong origin_link
    for rx in (_RE_DOT, _RE_PRODUCT):
        m = rx.search(decoded)
        if m:
            return m.group(2)
    return s


def parse_inputs(raw: str | Iterable[str]) -> list[str]:
    """Nhận chuỗi nhiều dòng / dấu phẩy / khoảng trắng → danh sách đầu vào không trùng, giữ thứ tự.

    Phần sau dấu # ở đầu dòng hoặc sau khoảng trắng là ghi chú, bị bỏ qua (dùng cho file watchlist).
    """
    if isinstance(raw, str):
        raw = re.sub(r"(^|\s)#[^\n]*", r"\1", raw)
        parts = re.split(r"[\s,;]+", raw)
    else:
        parts = list(raw)
    seen: set[str] = set()
    out: list[str] = []
    for p in parts:
        p = str(p).strip()
        if not p:
            continue
        v = extract_item_id(p)
        if v not in seen:
            seen.add(v)
            out.append(v)
    return out


def chunked(seq: Sequence, size: int) -> Iterator[Sequence]:
    for i in range(0, len(seq), size):
        yield seq[i : i + size]


def load_api_key(explicit: str | None = None) -> str | None:
    """Thứ tự ưu tiên: tham số truyền vào → biến môi trường ADDLIVETAG_API_KEY → file .env cạnh app."""
    if explicit:
        return explicit.strip() or None
    env = os.environ.get("ADDLIVETAG_API_KEY")
    if env:
        return env.strip() or None
    env_file = Path(__file__).resolve().parent.parent / ".env"
    if env_file.exists():
        for line in env_file.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if line.startswith("ADDLIVETAG_API_KEY="):
                val = line.split("=", 1)[1].strip().strip('"').strip("'")
                return val or None
    return None


# ------------------------------------------------------------------ link rút gọn
SHORT_LINK_HOSTS = {"s.shopee.vn", "vn.shp.ee", "shp.ee", "shope.ee"}


def _host_allowed(host: str | None) -> bool:
    """Chỉ đi theo chuyển hướng tới tên miền của sàn — tránh bị lừa gọi tới máy chủ lạ (SSRF)."""
    if not host:
        return False
    host = host.lower()
    return host in SHORT_LINK_HOSTS or host == "shopee.vn" or host.endswith(".shopee.vn")


def is_short_link(text: str) -> bool:
    try:
        u = urlparse(text.strip())
    except ValueError:
        return False
    return u.scheme in ("http", "https") and (u.hostname or "").lower() in SHORT_LINK_HOSTS


def resolve_short_link(url: str, session, max_hops: int = 5, timeout: float = 10) -> str | None:
    """Đọc header Location của link rút gọn (không tải nội dung trang) cho tới khi thấy item_id."""
    current = url.strip()
    if not is_short_link(current):
        return None
    for _ in range(max_hops):
        found = extract_item_id(current)
        if found.isdigit():
            return found
        if not _host_allowed(urlparse(current).hostname):
            return None
        try:
            resp = session.get(current, allow_redirects=False, timeout=timeout, stream=True,
                               headers={"User-Agent": "Mozilla/5.0"})
            location = resp.headers.get("Location")
            resp.close()
        except Exception:
            return None
        if not location:
            return None
        current = urljoin(current, location)
    found = extract_item_id(current)
    return found if found.isdigit() else None
