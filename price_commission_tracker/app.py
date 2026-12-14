"""Ứng dụng web (Streamlit): cào lịch sử giá & hoa hồng Sàn Cam qua API data.addlivetag.com rồi phân tích.

Chạy:  streamlit run app.py
"""

from __future__ import annotations

from pathlib import Path

import pandas as pd
import streamlit as st

from tracker import analysis as A
from tracker import charts as C
from tracker.client import AddLiveTagClient, ApiError
from tracker.demo import DEMO_IDS, DemoClient
from tracker.parse import parse_many, summarize_warnings
from tracker.report import build_tables, to_csv_bytes, to_excel_bytes
from tracker.storage import Store
from tracker.utils import load_api_key, parse_inputs

APP_DIR = Path(__file__).resolve().parent
st.set_page_config(page_title="Theo dõi giá & hoa hồng Sàn Cam", page_icon="📊", layout="wide")


def secret_key() -> str | None:
    try:
        return st.secrets.get("ADDLIVETAG_API_KEY")  # .streamlit/secrets.toml (nếu có)
    except Exception:
        return None


def vnd(v) -> str:
    return "—" if v is None or pd.isna(v) else f"{v:,.0f} ₫".replace(",", ".")


def pct(v, digits=1) -> str:
    return "—" if v is None or pd.isna(v) else f"{v:.{digits}f}%".replace(".", ",")


# ------------------------------------------------------------------ thanh bên
with st.sidebar:
    st.header("⚙️ Cài đặt")
    # Key lưu sẵn (.env / biến môi trường / secrets) chỉ dùng ở phía máy chủ Python, KHÔNG điền vào ô nhập:
    # điền vào ô thì key bị gửi xuống trình duyệt, ai mở app cũng bấm "con mắt" xem được.
    saved_key = load_api_key() or secret_key()
    typed_key = st.text_input("🔑 API key của addlivetag.com", value="", type="password",
                              placeholder="Đã nạp key từ .env" if saved_key else "Dán key vào đây",
                              help="Đăng nhập addlivetag.com → API Key → Tạo Key. Key được gửi trong header "
                                   "X-API-Key, không gắn vào URL.")
    api_key = typed_key.strip() or saved_key
    if saved_key and not typed_key:
        st.caption("✅ Đang dùng key lưu trong file .env / biến môi trường.")
    demo = st.toggle("Chế độ DEMO (dữ liệu giả lập)", value=not bool(api_key),
                     help="Không cần key, không gọi mạng. Số liệu là GIẢ để bạn thử app.")
    st.divider()
    days = st.slider("Số ngày lịch sử", 7, 730, 90, help="API cho tối đa 730 ngày (2 năm).")
    type_label = st.radio("Lấy dữ liệu gì?", ["Giá + hoa hồng", "Chỉ giá", "Chỉ hoa hồng"], horizontal=False)
    type_ = {"Giá + hoa hồng": "both", "Chỉ giá": "price", "Chỉ hoa hồng": "commission"}[type_label]
    changes_only = st.checkbox("Chỉ lấy ngày có thay đổi (nhẹ hơn ~85%)", value=True,
                               help="Tài liệu API khuyên bật. Giá giữa 2 mốc = giá mốc trước nên app tự lấp đủ từng "
                                    "ngày, thống kê giá không đổi. Đổi lại, 'giá gạch ảo' và số ngày flash sale chỉ "
                                    "soi được ở ngày có thay đổi — muốn soi kỹ thì bỏ tick.")
    with st.expander("Tier hoa hồng của bạn (nên khai)"):
        st.caption("% hoa hồng sàn trong lịch sử là của tài khoản mà hệ thống dùng hôm đó, nên có thể "
                   "nhảy lung tung dù sàn không đổi. Khai tier của BẠN để chuỗi được tính lại cho đúng.")
        base_rate = st.number_input("base_rate (% HH sàn của bạn, 0 = không khai)", 0.0, 20.0, 0.0, 0.5)
        cap = st.number_input("cap (trần HH sàn, ₫)", 0, 200000, 40000, 5000)
    st.divider()
    scope = st.radio("Phân tích", ["Lần cào gần nhất", "Tất cả dữ liệu đã lưu"])

store = Store(APP_DIR / "data" / ("demo.db" if demo else "history.db"))
client = DemoClient() if demo else AddLiveTagClient(api_key or None)

st.title("📊 Theo dõi giá & hoa hồng Sàn Cam")
st.caption("Nguồn: Price & Commission History API của data.addlivetag.com — miễn phí cho học tập, nghiên cứu.")
if demo:
    st.info("🧪 Đang ở **chế độ DEMO**: mọi con số là **giả lập** để bạn làm quen. Nhập API key ở thanh bên "
            "và tắt DEMO để lấy dữ liệu thật.", icon="ℹ️")

if "ids_text" not in st.session_state:
    st.session_state["ids_text"] = "\n".join(DEMO_IDS) if demo else ""
if "last_ids" not in st.session_state:
    st.session_state["last_ids"] = []

tabs = st.tabs(["📘 Nguyên lý", "① Thu thập", "② Tổng quan", "③ Lịch sử giá", "④ Hoa hồng", "⑤ So sánh",
                "⑥ Xuất dữ liệu"])

# ------------------------------------------------------------------ 📘 Nguyên lý
with tabs[0]:
    st.markdown("""
### App này làm gì? (giải thích cho người mới)

**1. "Cào dữ liệu" ở đây nghĩa là gì?**
Có 2 cách lấy dữ liệu từ web:
- **Cào HTML (web scraping):** tải trang web về rồi "bóc" chữ trong đó. Dễ gãy khi web đổi giao diện.
- **Gọi API:** web cung cấp sẵn một "cửa" trả về dữ liệu có cấu trúc (JSON). *API* giống quầy giao dịch:
  bạn đưa phiếu yêu cầu (danh sách sản phẩm, số ngày), quầy trả lại bảng số liệu.

Trang `data.addlivetag.com/#price-commission-history` chính là **tài liệu của một API**, nên app gọi API —
cách đúng, nhanh và bền hơn cào HTML.

**2. Quy trình 4 bước**
1. **Gửi yêu cầu** tới `history.php` kèm *API key* (giống thẻ thành viên để hệ thống biết ai đang gọi).
2. **Nhận JSON** — văn bản có cấu trúc kiểu `{"date": "2026-12-12", "price": 129000}`.
3. **Lưu** vào file SQLite trên máy (một database gói gọn trong 1 file). Cào lại không bị trùng.
4. **Phân tích** bằng pandas (thư viện xử lý bảng của Python) rồi vẽ biểu đồ.

**3. Luật chơi của API (app đã tự tuân thủ)**
- Tối đa **50 sản phẩm/lần gọi**, **730 ngày**, **20.000 điểm dữ liệu/lần** → app tự chia lô.
- Tối đa **600 sản phẩm/phút** → app tự chờ khi gần chạm hạn mức; bị từ chối (HTTP 429) thì nghỉ rồi thử lại.
- Dữ liệu theo **ngày**: mỗi sản phẩm 1 dòng/ngày.

**4. Các phân tích**
| Phân tích | Câu hỏi trả lời |
|---|---|
| Tín hiệu giá | Giá hôm nay rẻ hay đắt so với lịch sử? |
| Nghi giảm giá ảo | Shop có đẩy giá lên rồi "giảm" về giá cũ không? |
| Giá gạch ảo | "Giá gốc" có cao hơn mọi mức từng bán thật không? |
| Hiệu ứng ngày đôi | 11.11, 12.12 có thật sự rẻ hơn tuần trước đó? |
| Hoa hồng | Bán 1 đơn được bao nhiêu tiền? Tỷ lệ có ổn định không? |
| Điểm chọn sản phẩm | Nên ưu tiên quảng bá sản phẩm nào? |
""")

# ------------------------------------------------------------------ ① Thu thập
def add_selected_search():
    picked = st.session_state.get("search_pick", [])
    current = parse_inputs(st.session_state.get("ids_text", ""))
    for label in picked:
        item_id = label.split(" · ")[0]
        if item_id not in current:
            current.append(item_id)
    st.session_state["ids_text"] = "\n".join(current)


with tabs[1]:
    left, right = st.columns([3, 2], gap="large")
    with left:
        st.subheader("Danh sách sản phẩm")
        st.text_area("Dán item_id hoặc link sản phẩm (mỗi dòng 1 cái)", key="ids_text", height=220,
                     help="Ví dụ link: https://shopee.vn/ten-san-pham-i.123456.987654321 → item_id = 987654321")
        raw_ids = parse_inputs(st.session_state["ids_text"])
        st.caption(f"Nhận diện được **{len(raw_ids)}** sản phẩm.")
        go_btn = st.button("🚀 Cào dữ liệu", type="primary", disabled=not raw_ids or (not demo and not api_key))
        if not demo and not api_key:
            st.warning("Chưa có API key: nhập key ở thanh bên, hoặc bật chế độ DEMO.")
    with right:
        st.subheader("Hoặc tìm theo từ khóa")
        kw = st.text_input("Từ khóa (vd: tai nghe, áo thun)", key="kw")
        if st.button("🔍 Tìm sản phẩm có hoa hồng", disabled=not kw or (not demo and not api_key)):
            try:
                res = client.search_products(kw, limit=50)
                st.session_state["search_res"] = res.get("products", [])
                if res.get("stale") or res.get("warning"):
                    st.caption(f"ℹ️ {res.get('warning') or 'Kết quả từ bản lưu cũ (nguồn tạm lỗi).'}")
            except ApiError as e:
                st.error(f"Lỗi API: {e}")
        found = st.session_state.get("search_res", [])
        if found:
            opts = [f"{p['itemId']} · {p.get('name', '')[:60]} · {vnd(p.get('price'))}" for p in found]
            st.multiselect("Chọn sản phẩm để thêm vào danh sách", opts, key="search_pick")
            st.button("➕ Thêm vào danh sách", on_click=add_selected_search)

    if go_btn:
        bar = st.progress(0.0, text="Đang gọi API…")
        try:
            # Link rút gọn s.shopee.vn / vn.shp.ee: tự giải ở máy mình rồi gửi item_id (API khuyên làm vậy)
            ids, unresolved = client.normalize_inputs(raw_ids)
            if unresolved:
                st.warning("Không tự tách được item_id từ: " + ", ".join(unresolved[:5]) +
                           " — vẫn gửi nguyên link để API thử giải.")
            responses = client.history_all(
                ids, type_=type_, days=days, changes_only=changes_only,
                base_rate=base_rate if base_rate > 0 else None, cap=int(cap) if base_rate > 0 else None,
                progress=lambda done, total: bar.progress(done / total, text=f"Đã lấy {done}/{total} sản phẩm"),
            )
            batch = parse_many(responses)
            store.save(batch, note="demo" if demo else "api")
            st.session_state["last_ids"] = batch.products["item_id"].tolist()
            bar.empty()
            ok = int((batch.products["status"] == "success").sum()) if not batch.products.empty else 0
            st.success(f"✅ Xong: {ok}/{len(raw_ids)} sản phẩm có dữ liệu · {len(batch.price):,} điểm giá · "
                       f"{len(batch.commission):,} điểm hoa hồng. Sang tab ② để xem phân tích.")
            uniq = summarize_warnings(batch.warnings)
            if uniq:
                with st.expander(f"⚠️ {len(uniq)} cảnh báo từ API"):
                    for w in uniq:
                        st.write("•", w)
        except ApiError as e:
            bar.empty()
            if e.status_code == 401:
                st.error("🔑 API từ chối vì thiếu/sai API key. Lấy key: đăng nhập addlivetag.com → API Key → "
                         f"Tạo Key.\n\nThông báo gốc: {e}")
            elif e.status_code == 429:
                st.error("⏳ Gọi quá nhanh (vượt 600 sản phẩm/phút). Đợi 1 phút rồi thử lại.")
            else:
                st.error(f"Lỗi API: {e}")

    with st.expander("Nhật ký các lần cào"):
        st.dataframe(store.fetch_log(), hide_index=True)
        if st.button("🗑 Xoá toàn bộ dữ liệu đã lưu" + (" (demo)" if demo else "")):
            store.clear()
            st.session_state["last_ids"] = []
            st.rerun()

# ------------------------------------------------------------------ dữ liệu để phân tích
sel = st.session_state["last_ids"] if scope == "Lần cào gần nhất" and st.session_state["last_ids"] else None
products = store.products(sel)
price = store.price(sel)
comm = store.commission(sel)
all_ids = store.products()["item_id"].tolist()
colors = C.color_map(all_ids)
names = {r.item_id: (r.product_name or f"SP {r.item_id}") for r in products.itertuples()}
has_data = not price.empty or not comm.empty


def pick_product(label: str, key: str, source: pd.DataFrame) -> str | None:
    opts = [i for i in products["item_id"] if i in set(source["item_id"])]
    if not opts:
        return None
    return st.selectbox(label, opts, format_func=lambda i: f"{names.get(i, i)}  ({i})", key=key)


def need_data():
    st.info("Chưa có dữ liệu. Vào tab **① Thu thập** và bấm **🚀 Cào dữ liệu**.")


# ------------------------------------------------------------------ ② Tổng quan
with tabs[2]:
    if price.empty:
        need_data()
    else:
        ov = A.overview(price, comm, products)
        k = st.columns(5)
        k[0].metric("Số sản phẩm", len(ov))
        k[1].metric("🟢 Đang rẻ / gần đáy", int(ov["signal"].str.startswith("🟢").sum()))
        k[2].metric("🔴 Đang cao", int(ov["signal"].str.startswith("🔴").sum()))
        k[3].metric("⚠ Nghi giảm giá ảo", int((ov["fake_discount_events"] > 0).sum()),
                    help="Số sản phẩm có ít nhất 1 lần 'tăng trước – giảm sau'.")
        if "last_commission_vnd" in ov:
            k[4].metric("Hoa hồng TB/đơn", vnd(ov["last_commission_vnd"].mean()))
        cfg = {
            "product_name": st.column_config.TextColumn("Sản phẩm", width="large", pinned=True),
            "signal": "Tín hiệu giá",
            "score": st.column_config.ProgressColumn("Điểm chọn SP", min_value=0, max_value=100, format="%.0f",
                                                     help="40% tiền HH/đơn + 30% đã bán + 20% giá ổn định + "
                                                          "10% đánh giá (so trong nhóm đang xem)"),
            "current_price": st.column_config.NumberColumn("Giá hiện tại", format="localized"),
            "min_price": st.column_config.NumberColumn("Thấp nhất", format="localized"),
            "max_price": st.column_config.NumberColumn("Cao nhất", format="localized"),
            "pct_days_higher": st.column_config.NumberColumn("% ngày đắt hơn hôm nay", format="%.0f%%"),
            "change_count": st.column_config.NumberColumn("Lần đổi giá"),
            "volatility_pct": st.column_config.NumberColumn("Biến động", format="%.1f%%"),
            "flash_sale_days": st.column_config.NumberColumn("Ngày flash sale"),
            "fake_discount_events": st.column_config.NumberColumn("⚠ Giảm giá ảo"),
            "inflated_original_days": st.column_config.NumberColumn("⚠ Ngày giá gạch ảo"),
            "last_total_rate_pct": st.column_config.NumberColumn("Tổng % HH", format="%.1f%%"),
            "last_commission_vnd": st.column_config.NumberColumn("HH/đơn (₫)", format="localized"),
            "sales": st.column_config.NumberColumn("Đã bán", format="localized"),
            "product_link": st.column_config.LinkColumn("Link", display_text="mở"),
        }
        st.dataframe(ov, hide_index=True, column_order=list(cfg), column_config=cfg)
        with st.expander("Cách đọc bảng này"):
            st.markdown("""
- **% ngày đắt hơn hôm nay**: 80% nghĩa là trong khoảng đang xem, 80% số ngày giá cao hơn hôm nay → hôm nay rẻ.
- **Tín hiệu giá**: 🟢 gần đáy / rẻ hơn thường lệ · 🟡 bình thường · 🔴 đang ở vùng giá cao (nên chờ) ·
  ⚪ giá gần như không đổi hoặc chưa đủ 7 ngày dữ liệu.
- **Biến động** = độ lệch chuẩn ÷ giá trung bình. Càng cao giá càng "nhảy".
- **⚠ Giảm giá ảo**: số lần giá bị đẩy lên ≥10% rồi trong 14 ngày "giảm" về đúng giá cũ.
- **⚠ Ngày giá gạch ảo**: số ngày "giá gốc" hiển thị cao hơn mọi mức giá bán thật trong 30 ngày trước.
- **Điểm chọn SP** chỉ để xếp hạng *trong nhóm sản phẩm bạn đang xem*, không phải điểm tuyệt đối.
""")
        if "last_total_rate_pct" in ov and ov["last_total_rate_pct"].notna().any():
            st.plotly_chart(C.scatter_price_commission(ov), config={"displayModeBar": False})

# ------------------------------------------------------------------ ③ Lịch sử giá
with tabs[3]:
    if price.empty:
        need_data()
    else:
        item = pick_product("Chọn sản phẩm", "price_pick", price)
        d = A.daily_series(price, item)
        p = d["price"].dropna()
        fake = A.detect_fake_discounts(d)
        infl = A.detect_inflated_original(d)
        cur, mn, mx, avg = p.iloc[-1], p.min(), p.max(), p.mean()
        higher = (p > cur).mean() * 100
        m = st.columns(4)
        m[0].metric("Giá hiện tại", vnd(cur), delta=pct((cur / avg - 1) * 100) + " so với TB",
                    delta_color="inverse")
        m[1].metric("Thấp nhất", vnd(mn), help=f"Ngày {p.idxmin():%d/%m/%Y}")
        m[2].metric("Cao nhất", vnd(mx), help=f"Ngày {p.idxmax():%d/%m/%Y}")
        m[3].metric("Trung bình", vnd(avg))
        st.write(f"👉 **{A.buy_signal(len(p), cur, mn, avg, higher, mx)}** — trong {len(p)} ngày, "
                 f"**{higher:.0f}%** số ngày có giá cao hơn hôm nay.")
        st.plotly_chart(C.price_chart(d, fake, names.get(item, item)), config={"displayModeBar": False})
        if d["observed"].mean() < 0.5:
            st.caption("ℹ️ Dữ liệu dạng *chỉ ngày có thay đổi*: giá đã được lấp đủ từng ngày, còn **giá gạch** và "
                       "**cờ flash sale** chỉ biết ở những ngày API ghi nhận (số ngày flash sale là con số tối thiểu). "
                       "Bỏ tick ô *Chỉ lấy ngày có thay đổi* rồi cào lại nếu cần đủ từng ngày.")

        c1, c2 = st.columns(2)
        with c1:
            st.markdown("**Các lần đổi giá**")
            ev = A.price_events(d)
            st.dataframe(ev.sort_values("date", ascending=False), hide_index=True, height=260, column_config={
                "date": st.column_config.DateColumn("Ngày", format="DD/MM/YYYY"),
                "old_price": st.column_config.NumberColumn("Giá cũ", format="localized"),
                "new_price": st.column_config.NumberColumn("Giá mới", format="localized"),
                "change_pct": st.column_config.NumberColumn("Thay đổi", format="%+.1f%%"),
                "flash_sale": "Flash sale?",
            })
        with c2:
            dd = A.double_day_effect(d)
            st.markdown("**Ngày đôi (9.9, 10.10, 11.11, 12.12…) có rẻ hơn thật không?**")
            if dd.empty:
                st.caption("Khoảng ngày đang xem không có ngày đôi (hoặc thiếu dữ liệu 7 ngày trước đó).")
            else:
                st.write(f"Trung bình, giá ngày đôi **{pct(dd['diff_pct'].mean())}** so với 7 ngày trước đó.")
                st.dataframe(dd, hide_index=True, column_config={
                    "double_day": st.column_config.DateColumn("Ngày đôi", format="DD/MM/YYYY"),
                    "price": st.column_config.NumberColumn("Giá ngày đôi", format="localized"),
                    "avg_before": st.column_config.NumberColumn("TB 7 ngày trước", format="localized"),
                    "diff_pct": st.column_config.NumberColumn("Chênh lệch", format="%+.1f%%"),
                })
        if not fake.empty:
            st.error(f"⚠ **{len(fake)} lần nghi 'tăng giá trước – giảm giá sau'**: giá bị đẩy lên rồi \"giảm\" "
                     "về đúng mức giá thường, nên người mua không thực sự được rẻ hơn.")
            st.dataframe(fake, hide_index=True, column_config={
                "rise_date": st.column_config.DateColumn("Ngày bắt đầu tăng", format="DD/MM/YYYY"),
                "baseline_price": st.column_config.NumberColumn("Giá thường", format="localized"),
                "peak_price": st.column_config.NumberColumn("Giá bị đẩy lên", format="localized"),
                "drop_date": st.column_config.DateColumn("Ngày 'giảm'", format="DD/MM/YYYY"),
                "price_after_drop": st.column_config.NumberColumn("Giá sau 'giảm'", format="localized"),
                "real_saving_pct": st.column_config.NumberColumn("Tiết kiệm thật", format="%.1f%%"),
            })
        if not infl.empty:
            st.warning(f"⚠ **{len(infl)} ngày giá gạch ảo**: giá gốc hiển thị cao hơn mọi mức giá bán thật "
                       "trong 30 ngày trước đó, nên % giảm hiển thị bị thổi phồng.")
            st.dataframe(infl.tail(30), hide_index=True, column_config={
                "date": st.column_config.DateColumn("Ngày", format="DD/MM/YYYY"),
                "price": st.column_config.NumberColumn("Giá bán", format="localized"),
                "original_price": st.column_config.NumberColumn("Giá gạch", format="localized"),
                "shown_discount_pct": st.column_config.NumberColumn("% giảm hiển thị", format="%.0f%%"),
                "max_real_price_before": st.column_config.NumberColumn("Giá thật cao nhất 30 ngày",
                                                                       format="localized"),
                "inflation_pct": st.column_config.NumberColumn("Giá gạch cao hơn", format="%.0f%%"),
            })

# ------------------------------------------------------------------ ④ Hoa hồng
with tabs[4]:
    if comm.empty:
        need_data() if not has_data else st.info("Lần cào này không lấy hoa hồng (chọn 'Giá + hoa hồng').")
    else:
        item = pick_product("Chọn sản phẩm", "comm_pick", comm)
        dc = A.daily_commission(comm, item)
        cs = A.commission_summary(comm[comm["item_id"] == item]).iloc[0]
        if cs["noisy_series"]:
            st.warning(f"⚠ Chuỗi **% HH sàn** đổi {cs['shopee_rate_changes']} lần, trong khi % HH người bán chỉ "
                       f"đổi {cs['seller_rate_changes']} lần. Nhiều khả năng do hệ thống xoay vòng tài khoản có "
                       "tier khác nhau, không phải sàn đổi thật. Khai **base_rate** ở thanh bên rồi cào lại.")
        elif cs["normalized"]:
            st.success("✅ Chuỗi hoa hồng đã được chuẩn hoá theo tier bạn khai (base_rate).")
        m = st.columns(4)
        m[0].metric("Tổng % hoa hồng", pct(cs["last_total_rate_pct"]))
        m[1].metric("% người bán (Xtra)", pct(cs["last_seller_rate_pct"]))
        m[2].metric("% sàn", pct(cs["last_shopee_rate_pct"]))
        m[3].metric("Tiền hoa hồng/đơn", vnd(cs["last_commission_vnd"]),
                    help="= giá × % người bán + min(giá × % sàn, trần)")
        if cs["capped_days"]:
            st.caption(f"ℹ️ {cs['capped_days']} ngày hoa hồng sàn chạm trần (cap) — giá cao nên % sàn bị giới hạn.")
        st.plotly_chart(C.commission_rate_chart(dc, names.get(item, item)), config={"displayModeBar": False})
        st.plotly_chart(C.commission_vnd_chart(dc, names.get(item, item)), config={"displayModeBar": False})
        with st.expander("Bảng hoa hồng theo ngày"):
            st.dataframe(dc.reset_index(), hide_index=True)

# ------------------------------------------------------------------ ⑤ So sánh
with tabs[5]:
    if price.empty:
        need_data()
    else:
        opts = products["item_id"].tolist()
        chosen = st.multiselect("Chọn sản phẩm để so sánh (tối đa 8 cho dễ nhìn)", opts, default=opts[:5],
                                format_func=lambda i: names.get(i, i), max_selections=8)
        if chosen:
            idx = A.price_index(price, chosen)
            st.plotly_chart(C.index_chart(idx, names, colors), config={"displayModeBar": False})
            st.caption("Chỉ số 100 = giá ngày đầu. 120 nghĩa là đắt hơn 20% so với ngày đầu. Quy về cùng mốc để "
                       "so sản phẩm 100 nghìn với sản phẩm 1 triệu trên một trục.")
            rows = []
            for i in chosen:
                dd = A.double_day_effect(A.daily_series(price, i))
                if not dd.empty:
                    rows.append({"Sản phẩm": names.get(i, i), "Số ngày đôi": len(dd),
                                 "Chênh lệch TB so với 7 ngày trước": dd["diff_pct"].mean()})
            if rows:
                st.markdown("**Hiệu ứng ngày đôi theo sản phẩm**")
                st.dataframe(pd.DataFrame(rows), hide_index=True, column_config={
                    "Chênh lệch TB so với 7 ngày trước": st.column_config.NumberColumn(format="%+.1f%%")})

# ------------------------------------------------------------------ ⑥ Xuất dữ liệu
with tabs[6]:
    if price.empty and comm.empty:
        need_data()
    else:
        tables = build_tables(price, comm, products)
        st.download_button("⬇️ Tải báo cáo Excel (7 sheet)", to_excel_bytes(tables),
                           file_name="bao_cao_gia_hoa_hong.xlsx", type="primary",
                           mime="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
        c = st.columns(2)
        c[0].download_button("⬇️ Giá theo ngày (CSV)", to_csv_bytes(price),
                             file_name="gia_theo_ngay.csv", mime="text/csv")
        c[1].download_button("⬇️ Hoa hồng theo ngày (CSV)", to_csv_bytes(comm),
                             file_name="hoa_hong_theo_ngay.csv", mime="text/csv")
        st.caption("Các sheet: " + ", ".join(tables))
