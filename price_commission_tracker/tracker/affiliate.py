"""Tạo link affiliate Sàn Cam chuẩn 2026 (cơ chế an_redir) — làm hoàn toàn trên máy, không gọi API.

Quy trình theo hướng dẫn data.addlivetag.com/shopee/aff-link.html:
  1. Landing page SẠCH: https://shopee.vn/product/<shop_id>/<item_id> hoặc https://shopee.vn/<slug>-i.<shop_id>.<item_id>
     (bỏ mọi utm_*, gads_*… — gắn UTM thủ công vào landing là vi phạm policy).
  2. Mã hoá (URL-encode) toàn bộ landing.
  3. https://s.shopee.vn/an_redir?origin_link=<landing đã mã hoá>&affiliate_id=<ID>&sub_id=<sub1-sub2-sub3-sub4-sub5>
  4. sub_id: tối đa 5 vị trí ngăn bằng "-", trong từng sub KHÔNG được có "-", thiếu vị trí thì để trống
     nhưng giữ đúng thứ tự (vd "kolA--fb").
"""

from __future__ import annotations

import re
import unicodedata
from urllib.parse import quote, urlparse

AN_REDIR = "https://s.shopee.vn/an_redir"
_SUB_ALLOWED = re.compile(r"[^A-Za-z0-9_.]")


class AffiliateError(ValueError):
    pass


def clean_landing(product_link: str) -> str:
    """Bỏ query string / fragment; chỉ nhận link sản phẩm trên shopee.vn."""
    u = urlparse((product_link or "").strip())
    host = (u.hostname or "").lower()
    if u.scheme not in ("http", "https") or host not in ("shopee.vn", "www.shopee.vn"):
        raise AffiliateError(f"Không phải link sản phẩm shopee.vn: {product_link!r}")
    path = u.path.rstrip("/")
    if not (re.fullmatch(r"/product/\d+/\d+", path) or re.search(r"-i\.\d+\.\d+$", path)):
        raise AffiliateError(f"Link chưa đúng dạng sản phẩm (/product/<shop>/<item> hoặc -i.<shop>.<item>): {product_link!r}")
    return f"https://shopee.vn{path}"


def clean_sub(value: str) -> str:
    """Sub chỉ giữ chữ không dấu, số, '_' và '.', tối đa 50 ký tự (dấu '-' là ký tự phân cách nên bị bỏ).

    Chữ có dấu được đổi sang không dấu trước ("tết" → "tet", "đông" → "dong") để không mất nghĩa.
    """
    v = unicodedata.normalize("NFD", (value or "").strip().replace("đ", "d").replace("Đ", "D"))
    v = "".join(ch for ch in v if unicodedata.category(ch) != "Mn")
    return _SUB_ALLOWED.sub("", v)[:50]


def build_sub_id(subs: list[str] | tuple[str, ...]) -> str:
    parts = [clean_sub(s) for s in list(subs)[:5]]
    return "-".join(parts).rstrip("-")


def build_affiliate_link(product_link: str, affiliate_id: str | int, subs: list[str] | tuple[str, ...] = ()) -> str:
    aff = str(affiliate_id or "").strip()
    if not aff.isdigit():
        raise AffiliateError("affiliate_id phải là dãy số (xem trong trang Affiliate của bạn).")
    landing = clean_landing(product_link)
    link = f"{AN_REDIR}?origin_link={quote(landing, safe='')}&affiliate_id={aff}"
    sub_id = build_sub_id(subs)
    if sub_id:
        link += f"&sub_id={sub_id}"
    return link
