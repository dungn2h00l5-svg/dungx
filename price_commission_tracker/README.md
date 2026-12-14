# 📊 Theo dõi giá & hoa hồng Sàn Cam

App lấy **lịch sử giá và hoa hồng** của sản phẩm Sàn Cam qua
[Price & Commission History API](https://data.addlivetag.com/#price-commission-history) của data.addlivetag.com,
lưu dữ liệu vào máy, rồi **phân tích** giúp bạn:

- biết giá hôm nay **rẻ hay đắt** so với lịch sử;
- phát hiện **giảm giá ảo** (đẩy giá lên trước rồi mới "giảm") và **giá gạch ảo**;
- xem **ngày đôi** (11.11, 12.12…) có rẻ hơn thật không;
- theo dõi **hoa hồng** (bán 1 đơn được bao nhiêu tiền) và chấm **điểm chọn sản phẩm** cho người làm affiliate;
- lấy **giá & hoa hồng hôm nay** (kèm shop, ngành hàng), tìm sản phẩm theo **từ khóa** hoặc **theo shop**;
- nhận **cảnh báo** mỗi sáng: giá đáy mới, giảm/tăng mạnh, vừa có "giảm giá ảo", % hoa hồng người bán đổi;
- tạo **link affiliate** chuẩn `an_redir` hàng loạt;
- **chạy tự động mỗi ngày** và xuất báo cáo Excel.

> ⚠️ Dữ liệu API **miễn phí cho học tập, nghiên cứu, công cụ nội bộ — không dùng thương mại** (điều khoản của data.addlivetag.com).

![Tổng quan](docs/tong_quan.png)

![Link affiliate](docs/link_affiliate.png)

---

## 1. Nguyên lý (cho người mới)

### "Cào dữ liệu" có 2 cách

| Cách | Hoạt động | Ưu / nhược |
|---|---|---|
| **Cào HTML** (web scraping) | Tải trang web về, "bóc" chữ trong mã HTML | Web đổi giao diện là code gãy; dễ vi phạm điều khoản |
| **Gọi API** | Gửi yêu cầu tới một địa chỉ mà bên cung cấp **mở sẵn** để trả dữ liệu | Dữ liệu có cấu trúc, ổn định, có luật chơi rõ ràng |

Trang `#price-commission-history` là **tài liệu của một API**, không phải bảng số liệu để bóc. Vì vậy app này
"cào" bằng cách **gọi API**, đúng cách mà nhà cung cấp hướng dẫn.

### Vài từ cần biết

- **API** (giao diện lập trình): như quầy giao dịch. Bạn đưa *phiếu yêu cầu* (danh sách sản phẩm, số ngày), quầy
  trả lại *bảng số liệu*. Ví dụ: hỏi "giá sản phẩm 1589295236 trong 90 ngày" → nhận 90 dòng giá.
- **JSON**: định dạng chữ mà máy dễ đọc, ví dụ `{"date": "2026-12-12", "price": 129000}`.
- **API key**: giống thẻ thành viên, để hệ thống biết ai đang gọi và chia hạn mức. Từ 01/10/2026 API này **bắt buộc** key.
- **Rate limit** (hạn mức): số lượt được gọi mỗi phút. Ở đây: 600 sản phẩm/phút. Vượt → bị từ chối (mã lỗi **429**).
- **HTTP status code**: mã trả lời của máy chủ. 200 = thành công, 401 = thiếu/sai key, 429 = gọi quá nhanh.
- **SQLite**: một database gói gọn trong **1 file** (`data/history.db`), không cần cài gì thêm.
- **pandas**: thư viện Python xử lý bảng số liệu (giống Excel nhưng bằng code).
- **Streamlit**: thư viện biến code Python thành **trang web** chạy trên máy bạn.

### Dữ liệu đi qua 4 bước

```
 Bạn nhập item_id/link
        │
        ▼
 ① GỌI API  ── POST https://data.addlivetag.com/price-tracking/history.php
        │       header: X-API-Key: <key>      body: {"item_ids":[...], "type":"both", "days":90, "changes_only":1}
        ▼
 ② ĐỌC JSON ── tách thành 3 bảng: sản phẩm · giá theo ngày · hoa hồng theo ngày      (tracker/parse.py)
        ▼
 ③ LƯU      ── ghi vào SQLite; khoá (item_id, ngày) nên cào lại không bị trùng      (tracker/storage.py)
        ▼
 ④ PHÂN TÍCH ─ lấp đủ từng ngày, tính chỉ số, phát hiện bất thường, vẽ biểu đồ     (tracker/analysis.py)
```

### Luật chơi của API — app đã tự tuân thủ

| Luật (theo tài liệu) | App xử lý thế nào |
|---|---|
| Tối đa **50 sản phẩm/lần gọi** | Tự chia thành nhiều lô |
| Tối đa **20.000 điểm dữ liệu/lần** | Tự giảm cỡ lô (730 ngày × 2 loại → 13 sản phẩm/lô) |
| **600 sản phẩm/phút** | Đếm trong cửa sổ 60 giây, gần chạm thì tự chờ |
| Bị **429** / lỗi máy chủ | Nghỉ rồi thử lại (tối đa 5 lần, giãn dần) |
| `changes_only=1` nên bật | Bật mặc định; app tự lấp các ngày giá đứng yên |
| % HH sàn nhiễu do **xoay vòng tài khoản** | Cảnh báo + cho khai `base_rate`, `cap` để chuẩn hoá |
| Link rút gọn giải chậm (~30 lượt/phút) | Tự giải link `s.shopee.vn`/`vn.shp.ee` ở máy mình rồi gửi item_id |
| Giá hiện tại: **100 sản phẩm/request**, mỗi request gọi nguồn tối đa `max_api` (mặc định 20) | Tự chia lô 100; sản phẩm `stale`/`skipped` gom lại gửi vòng sau, nghỉ 5 giây giữa các vòng |
| Gặp `sourceRateLimited` / `sourceCooldownSeconds > 0` → **dừng ngay** | Dừng cả vòng quét, báo còn bao nhiêu sản phẩm và chờ bao lâu rồi thử lại |
| Tìm theo shop: `shopId` bắt buộc, > 0 | Kiểm tra trước khi gọi, báo lỗi dễ hiểu |

### Vì sao phải "lấp từng ngày"?

Với `changes_only=1`, API chỉ trả những ngày **giá đổi**. Ví dụ 90 ngày mà giá chỉ đổi 4 lần → nhận 5 dòng.
Tài liệu nói rõ: *giá giữa hai mốc chính là giá của mốc trước*. App lấp lại thành đủ 90 ngày rồi mới tính
trung bình, nếu không thì trung bình sẽ lệch về những ngày có biến động.

---

## 2. Các phân tích (và cách tính)

| Chỉ số | Cách tính (bằng lời) |
|---|---|
| **% ngày đắt hơn hôm nay** | Trong khoảng đang xem, bao nhiêu % số ngày có giá cao hơn giá hôm nay. 80% → hôm nay rẻ. |
| **Tín hiệu giá** | 🟢 giá ≤ đáy +2% hoặc rẻ hơn ≥70% số ngày · 🔴 đắt hơn ≥80% số ngày và cao hơn TB 5% · 🟡 còn lại · ⚪ giá đứng yên / chưa đủ 7 ngày |
| **Độ biến động** | Độ lệch chuẩn ÷ giá trung bình. Càng cao giá càng "nhảy". |
| **⚠ Giảm giá ảo** | Một lần giảm ≥10% bị đánh dấu khi: trong 14 ngày trước đó giá bị đẩy lên ≥10% so với *giá thường* (trung vị 30 ngày trước), và giá sau khi giảm **không thấp hơn** giá thường. Flash sale định kỳ không bị bắt nhầm. |
| **⚠ Giá gạch ảo** | Giá gốc hiển thị cao hơn **mọi** mức giá bán thật trong 30 ngày trước (+5%) → % giảm bị thổi phồng. |
| **Ngày đôi** | Giá ngày 9.9, 10.10, 11.11, 12.12… so với trung bình 7 ngày trước đó. |
| **Hoa hồng/đơn** | giá × % người bán (Xtra, không trần) + min(giá × % sàn, trần `cap`). |
| **Chuỗi HH nhiễu?** | % HH sàn đổi nhiều hơn hẳn % HH người bán → nhiều khả năng do xoay tài khoản, không phải sàn đổi thật. |
| **Điểm chọn SP (0–100)** | 40% tiền HH/đơn + 30% số đã bán + 20% giá ổn định + 10% đánh giá, xếp hạng **trong nhóm đang xem**. |

### Cảnh báo (tab ② và lệnh `alerts` / `daily`)

Chỉ xét **N ngày gần nhất** (mặc định 7) để trả lời: *sáng nay có gì cần để ý?*

| Ký hiệu | Khi nào bật |
|---|---|
| 🟢 Giá đáy mới | Giá mới nhất thấp hơn **mọi** mức giá trước đó (cần ≥ 14 ngày dữ liệu) |
| 🟢 Giảm mạnh / 🔴 Tăng mạnh | Giá đổi ≥ 10% so với N ngày trước. Nếu cú giảm là "giảm giá ảo" thì **không** báo 🟢 |
| ⚠ Nghi giảm giá ảo | Vừa có một lần "đẩy lên rồi giảm về giá cũ" trong N ngày |
| 💰 HH người bán đổi | % hoa hồng **người bán** (Xtra) đổi — chỉ số này không bị nhiễu do xoay tài khoản |
| ℹ Giá hôm nay lệch | Giá lấy bằng nút ⚡ lệch ≥ 5% so với giá lịch sử gần nhất |

Các ngưỡng (10%, 14 ngày, 30 ngày…) là giả định hợp lý để học tập, chỉnh được trong `tracker/analysis.py`.

### Link affiliate (tab ⑥ và lệnh `link`)

Theo hướng dẫn *aff-link* của data.addlivetag.com, làm **ngay trên máy, không gọi API**:

```
https://s.shopee.vn/an_redir?origin_link=<link sản phẩm SẠCH, đã mã hoá>&affiliate_id=<dãy số>&sub_id=<sub1-sub2-sub3-sub4-sub5>
```

- **Link sạch**: chỉ nhận `shopee.vn/product/<shop>/<item>` hoặc `shopee.vn/<tên>-i.<shop>.<item>`, bỏ hết `?utm_...`
  (gắn UTM vào landing là vi phạm chính sách). Link sang tên miền khác bị từ chối.
- **sub_id**: tối đa 5 nhãn, ngăn bằng `-`. Trong từng nhãn app tự bỏ dấu `-`, dấu cách, và đổi chữ có dấu thành
  không dấu (`tết` → `tet`). Nhãn trống vẫn giữ chỗ: `fb--kolA` = sub1 *fb*, sub2 trống, sub3 *kolA*.

---

## 3. Cài đặt và chạy

Cần **Python 3.11 trở lên** ([python.org](https://www.python.org/downloads/), Windows nhớ tick *Add to PATH*).

**Windows:** bấm đúp `setup_windows.bat` (1 lần) → bấm đúp `start_windows.bat`.

**macOS / Linux:**

```bash
bash setup_mac_linux.sh
```

```bash
bash start_mac_linux.sh
```

Trình duyệt sẽ mở `http://localhost:8501`.

### Lần đầu: dùng chế độ DEMO

Chưa có key vẫn chạy được: bật **Chế độ DEMO** ở thanh bên → tab **① Thu thập** → **🚀 Cào lịch sử**
(và thử **⚡ Lấy giá & HH hôm nay**).
Dữ liệu demo là **giả lập** (tên sản phẩm có chữ "(demo)"), được thiết kế để mỗi kiểu phân tích đều có ví dụ.

### Dùng dữ liệu thật

1. Đăng nhập **addlivetag.com → API Key → Tạo Key**.
2. Mở file `.env` (tạo từ `.env.example` khi chạy setup), dán: `ADDLIVETAG_API_KEY=key_của_bạn`.
3. Chạy lại app, tắt DEMO, dán item_id hoặc link sản phẩm (hoặc tìm theo từ khóa / shopId), bấm **🚀 Cào lịch sử**.

### Dòng lệnh (không cần trình duyệt, tiện chạy tự động mỗi ngày)

`--demo` và `--key` phải đặt **trước** tên lệnh (`fetch`, `now`…).

| Lệnh | Làm gì |
|---|---|
| `fetch` | Cào lịch sử, in bảng tổng quan, `--excel` để ghi báo cáo |
| `now` | Giá & hoa hồng **hôm nay** theo lô (tự dừng khi sàn chặn) |
| `search` | Tìm sản phẩm có hoa hồng: `--keyword "tai nghe"` hoặc `--shop <shopId>` |
| `alerts` | In cảnh báo từ dữ liệu đã lưu (`--days 7`) |
| `daily` | Việc mỗi sáng = cào 30 ngày gần nhất + giá hôm nay + cảnh báo + Excel/CSV vào `reports/` |
| `link` | Tạo link affiliate: `--aff-id`, `--sub` (lặp tối đa 5 lần), `--ids` hoặc `--file` |

```bash
python cli.py --demo fetch --days 180 --excel bao_cao.xlsx
```

```bash
python cli.py --demo daily
```

```bash
python cli.py link --aff-id 17312345678 --sub fb --sub tet2027 --ids "https://shopee.vn/product/123/456"
```

```bash
python cli.py fetch --ids 1589295236,45703342049 --days 90 --base-rate 8 --cap 20000 --excel bao_cao.xlsx
```

```bash
python cli.py search --keyword "tai nghe"
```

### Chạy tự động mỗi sáng

1. Copy `watchlist.example.txt` thành `watchlist.txt`, mỗi dòng 1 link/item_id (dòng bắt đầu bằng `#` là ghi chú).
2. Thử chạy tay một lần: Windows bấm đúp `run_daily_windows.bat`; macOS/Linux `bash run_daily.sh`.
   Kết quả nằm trong thư mục `reports/`: `bao_cao_<ngày>.xlsx`, `canh_bao_<ngày>.csv`, nhật ký `nhat_ky.txt`.
3. Hẹn giờ (máy phải đang bật lúc đó):

**Windows** (*Task Scheduler* — trình hẹn giờ có sẵn của Windows), mở Command Prompt trong thư mục app rồi chạy:

```bat
schtasks /Create /SC DAILY /ST 08:17 /TN "TheoDoiGiaSanCam" /TR "\"%cd%\run_daily_windows.bat\""
```

**macOS / Linux** (*cron* — trình hẹn giờ của hệ thống): gõ `crontab -e`, thêm dòng sau (sửa đường dẫn):

```bash
17 8 * * * bash /duong/dan/toi/price_commission_tracker/run_daily.sh
```

Lần đầu nên cào dài một lần (`python cli.py fetch --file watchlist.txt --days 365`) để có đủ lịch sử; từ đó
`daily` chỉ cần lấy 30 ngày gần nhất, dữ liệu cũ đã nằm trong SQLite.

### Kiểm thử

```bash
python -m pytest -q
```

Trên GitHub, mỗi lần đẩy code hoặc mở pull request, **GitHub Actions** (máy chủ chạy thử tự động của GitHub) chạy
toàn bộ kiểm thử + thử lệnh `daily` bằng dữ liệu demo — không cần key, không gọi mạng
(`.github/workflows/price-tracker-tests.yml`).

---

## 4. Bảo mật — đã xử lý những gì

| Rủi ro | Cách app xử lý |
|---|---|
| Lộ API key qua URL (`&key=` bị ghi vào lịch sử trình duyệt, log máy chủ) | Luôn gửi key trong header `X-API-Key`, không gắn vào URL |
| Lộ key lên trình duyệt | Key trong `.env` chỉ dùng ở phía Python, **không** điền sẵn vào ô nhập |
| Lỡ đẩy key lên GitHub | `.env` và `secrets.toml` nằm trong `.gitignore` |
| Link rút gọn bị lừa chuyển tới máy chủ lạ (SSRF) | Chỉ đọc header chuyển hướng, chỉ đi theo tên miền của sàn |
| Link độc `javascript:` trong dữ liệu nguồn | Chỉ giữ link `http(s)://` |
| Chèn công thức Excel (tên SP bắt đầu bằng `=`) | Thêm dấu `'` trước chữ bắt đầu bằng `= + - @` khi xuất Excel/CSV |
| Câu lệnh SQL bị chèn | Dùng tham số `?`, không ghép chuỗi |
| Tên sản phẩm chứa ký tự định dạng / link giả | Escape ký tự markdown trước khi hiện cảnh báo trên app |
| Link affiliate trỏ sang trang lạ | Chỉ nhận link sản phẩm `shopee.vn`, `affiliate_id` phải là số, sub bị lọc ký tự |
| `watchlist.txt`, báo cáo lộ lên GitHub | `reports/` và `watchlist.txt` nằm trong `.gitignore` |

**Lưu ý khi chia sẻ:** app chạy trên máy bạn (`localhost`). Nếu đưa lên mạng cho người khác dùng, ai mở app cũng
gọi API bằng key của bạn → cần thêm đăng nhập, hoặc để mỗi người tự dán key của họ.

---

## 5. Giới hạn cần biết

- Độ phân giải là **ngày**: đổi giá nhiều lần trong ngày chỉ còn lần cuối. Flash sale vài giờ có thể bị bỏ sót.
- Chế độ mặc định *chỉ ngày có thay đổi* cho thống kê giá **giống hệt** chế độ đủ từng ngày (đã kiểm tra trên dữ liệu demo:
  84 dòng thay vì 720), nhưng **giá gạch** và **cờ flash sale** chỉ biết ở ngày giá đổi. Muốn soi "giá gạch ảo" kỹ,
  bỏ tick ô đó (hoặc dùng `--full-daily` ở dòng lệnh).
- Kho lịch sử là của data.addlivetag.com: sản phẩm họ chưa theo dõi sẽ trả `no_data`.
- "Giảm giá ảo", "giá gạch ảo" là **dấu hiệu để kiểm tra thêm**, không phải kết luận pháp lý.
- Khi không khai `base_rate`, % HH sàn trong lịch sử là của tài khoản hệ thống dùng hôm đó (3,5% / 5% / 8%…).
- Giá hôm nay (nút ⚡) có thể là bản lưu cũ (`stale`) khi nguồn tạm lỗi; app ghi rõ số sản phẩm như vậy.
- Lịch chạy tự động chỉ chạy khi máy bật. Muốn chạy kể cả khi tắt máy cần một máy chủ luôn bật (VPS…).

## 6. Cấu trúc thư mục

```
app.py              giao diện web (Streamlit)
cli.py              bản dòng lệnh
tracker/client.py   gọi API: lịch sử, giá hiện tại theo lô, tìm theo từ khóa/shop; chia lô, hạn mức, thử lại
tracker/parse.py    JSON → bảng; lấp điểm cuối khi changes_only
tracker/storage.py  lưu SQLite (lịch sử + ảnh chụp giá hôm nay)
tracker/analysis.py các phép phân tích + cảnh báo
tracker/affiliate.py tạo link affiliate an_redir
tracker/charts.py   biểu đồ Plotly
tracker/report.py   xuất Excel/CSV
tracker/demo.py     dữ liệu giả lập cùng cấu trúc JSON
tests/              52 bài kiểm thử tự động
run_daily_windows.bat / run_daily.sh   chạy việc hằng ngày (dùng với Task Scheduler / cron)
watchlist.example.txt                  mẫu danh sách sản phẩm theo dõi
```
