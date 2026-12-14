# GrammarLens – kiểm tra chính tả & ngữ pháp, chạy ngoại tuyến

GrammarLens có **bộ máy kiểm tra riêng** (viết bằng JavaScript thuần, chạy ngay trong máy bạn) cho **tiếng Việt và tiếng Anh**. Không cần mạng, không cần tài khoản, không giới hạn số lần, văn bản **không rời khỏi máy**.

Có 2 cách dùng:

1. **Ứng dụng độc lập** (`app/`) – mở file `GrammarLens.html` bằng trình duyệt là dùng được, giống một trang soạn thảo: dán/gõ văn bản → lỗi được gạch chân → bấm để sửa.
2. **Tiện ích trình duyệt** (`extension/`) – gạch chân lỗi ngay khi bạn gõ trong mọi ô văn bản trên web (Gmail, Facebook, Google Forms, Canvas, LinkedIn…).

LanguageTool giờ chỉ là **tuỳ chọn** trong tiện ích (cho hơn 30 ngôn ngữ khác); mặc định không dùng. Từ bản 2.2 có thêm **Trợ lý AI tuỳ chọn** (ChatGPT, Gemini, Claude – dùng khoá API của bạn), cũng tắt sẵn. Bản 2.3 tập trung vào **tiếng Anh**: bắt thêm lỗi hay gặp của người học, ít báo nhầm hơn và trợ lý AI an toàn hơn.

![Ứng dụng GrammarLens](docs/screenshots/07-app.png)

## Mới trong bản 2.3: tiếng Anh – bắt lỗi người học, ít báo nhầm hơn, trợ lý AI an toàn hơn

Bản này chỉ cải thiện **tiếng Anh**; phần tiếng Việt giữ nguyên như bản 2.2.

**Bắt thêm lỗi hay gặp của người học** (tệp mới `engine/src/en-learner.js`):

| Nhóm lỗi | Ví dụ bị gạch chân → gợi ý |
|---|---|
| Chủ ngữ – động từ khi có cụm chen giữa | *The list of items **are*** → *is*; *One of the students **have*** → *has* |
| Thì quá khứ | *Yesterday I **go** to school* → *went*; *born **on** 2004* → *in* |
| “be” + động từ nguyên mẫu, bị động sai | *She **is work** at a bank*; *The accident **was happened*** |
| Liên từ + mệnh đề | ***Because of** the price rose* → *Because*; ***Although** … **but*** |
| Mẫu động từ | *enjoy **to read***, *help **saving***, *suggested **me to***, *explained **me***, *facing **with***, *invested **on*** |
| Lỗi nhỏ hay gặp | *I **have** 21 years old*, *I **very** appreciate*, ***on** next Monday*, ***Its** important*, ***Who's** book*, *will **effect***, ***Peoples***, ***Mostly** of*, ***datas***, *I feel very **boring*** → *bored* |
| Thiếu mạo từ, nối câu bằng dấu phẩy, song song | *I bought **laptop** yesterday*; *It was late**,** we went home* → *; we* / *, so we*; *reading, writing and **to speak*** |

Những câu **đúng** vẫn để yên: giả định cách (*I suggest that he **be***), đảo ngữ (*Had I known…*, *Rarely do…*), *they* số ít, *The data **show***, *Ten thousand dollars **is***. Bộ kiểm thử có thêm 355 câu tiếng Anh đúng để bảo đảm không báo nhầm.

**Ít báo nhầm, gợi ý không làm hỏng câu:** *a **US** company*, *a **URL*** (chữ viết tắt đọc theo chữ cái) không còn bị đòi “an”; *made a decision **that**…* không bị đổi thành *decided*; *by hand / by email / by accident* không bị coi là câu bị động; tên riêng viết hoa giữa câu chỉ được gợi ý tên riêng khác (*Jonh* → *John*). Từ đồng nghĩa hiểu ngữ cảnh hơn: *Please **book** a room* → *reserve*; *Revenue **increased** sharply* (không có tân ngữ) → *rose, grew*.

**Văn phong trang trọng (học thuật):** khi chọn văn phong “Trang trọng”, có thêm gợi ý nâng từ: *get information* → *obtain*, *show that* → *demonstrate*, *look at* → *examine*, *very important* → *crucial*, *big* → *significant*.

**Trợ lý AI an toàn hơn:** vẫn tắt sẵn và chỉ chạy khi bạn bấm nút; trước khi gửi luôn ghi rõ văn bản sẽ đi tới dịch vụ nào. Gemini là lựa chọn mặc định. Mỗi lần gửi tối đa 2.000 ký tự; chờ quá 45 giây thì dừng. Khi AI lỗi, hết hạn mức (lỗi 429) hoặc mất mạng, GrammarLens tự hiện **bản sửa ngoại tuyến** thay thế. Thay đổi luôn hiện dạng “gạch đỏ – chữ xanh” và **không bao giờ tự áp dụng**. Khoá API chỉ được đọc trong phần nền của tiện ích (service worker), ô nhập khoá chỉ cho ghi, không hiện lại khoá. Ô có `data-grammarlens="off"` và trang bạn đã tắt tiện ích không bao giờ bị gửi lên AI.

![Bắt lỗi người học tiếng Anh](docs/screenshots/17-learner-errors.png)

## Bản 2.2: Trợ lý AI (ChatGPT, Gemini, Claude) – tuỳ chọn

Bộ máy ngoại tuyến vẫn là mặc định. Nếu muốn câu văn **được viết lại thật sự** (không chỉ ghép các gợi ý), bạn có thể bật thêm một trợ lý AI bằng **khoá API của chính bạn**. Khoá API là một “mật khẩu” dài do nhà cung cấp AI cấp để chương trình được gọi dịch vụ của họ; họ tính tiền theo lượng chữ gửi đi.

| Bạn muốn làm gì | Cách dùng |
|---|---|
| Sửa lỗi & viết tự nhiên, trang trọng hơn, thân thiện hơn, ngắn gọn hơn, dễ hiểu hơn, diễn đạt khác (3 cách), dịch Việt ⇄ Anh | **Tiện ích:** bôi đen một đoạn trong ô văn bản → bấm nút **✨ AI** hiện ngay bên cạnh → chọn kiểu. **App:** khung **✨ Trợ lý AI** ở cột phải (bôi đen để chỉ gửi đoạn đó, không bôi đen = cả văn bản). **Popup:** nút **✨ AI** cạnh “Kiểm tra”. |
| Viết lại đúng câu đang có lỗi | Trong thẻ gợi ý của một lỗi: **✨ Viết lại câu bằng AI**. |
| Sửa cả ô văn bản | Bấm nút tròn ở góc ô → **✨ Cải thiện bằng AI** (tiện ích). |
| Thêm từ đồng nghĩa hợp câu | Nhấp đúp một từ → **✨ Thêm gợi ý từ AI** (giữ đúng chữ hoa). |

Kết quả hiện kiểu “gạch đỏ – chữ xanh” kèm **“Đã thay đổi gì”** (giải thích ngắn bằng tiếng Việt); bấm **Thay thế** để áp dụng (Ctrl+Z để hoàn tác) hoặc **Sao chép**. Nếu bạn đã sửa văn bản trong lúc chờ, câu trả lời cũ sẽ không ghi đè.

**Bật trợ lý AI** – Tiện ích: Cài đặt → **Trợ lý AI (tuỳ chọn)**. App: nút **✨ AI** trên thanh trên cùng.

| Dịch vụ | Lấy khoá ở đâu | Model mặc định (đổi được) |
|---|---|---|
| ChatGPT (OpenAI) | [platform.openai.com/api-keys](https://platform.openai.com/api-keys) | `gpt-5.4-mini` |
| Gemini (Google) | [aistudio.google.com/apikey](https://aistudio.google.com/apikey) | `gemini-3.8-flash` |
| Claude (Anthropic) | [console.anthropic.com/settings/keys](https://console.anthropic.com/settings/keys) | `claude-opus-5-5` |
| Máy chủ tương thích OpenAI (Ollama, LM Studio, OpenRouter…) | Không cần khoá với Ollama trên máy bạn | `llama3.2` tại `http://localhost:11434/v1` |

Dán khoá → bấm **Kiểm tra kết nối** (gửi một câu thử “She go to school yesterday.”) → thấy “Kết nối tốt” là xong.

| Thẻ AI (tiện ích) | Cài đặt AI |
|---|---|
| ![Thẻ trợ lý AI](docs/screenshots/11-ai-card.png) | ![Cài đặt trợ lý AI](docs/screenshots/12-ai-options.png) |

![App: khung Trợ lý AI](docs/screenshots/13-app-ai.png)

**Quyền riêng tư của phần AI:** tắt sẵn. Chỉ khi bạn bấm một nút ✨, **đúng đoạn đã chọn** (không phải cả trang) mới được gửi tới dịch vụ bạn chọn, bằng khoá của bạn; GrammarLens không có máy chủ riêng. Khoá chỉ lưu trong trình duyệt của bạn. Đoạn văn được bọc trong thẻ `<text>` và AI được dặn không làm theo lệnh nằm trong đoạn đó.

Ghi chú kỹ thuật: gọi thẳng API bằng `fetch` (không dùng SDK vì tiện ích và app không có bước build). OpenAI: Chat Completions + `response_format` JSON schema; Gemini: `generateContent` + `responseMimeType: application/json`; Claude: Messages API + `output_config` (effort thấp, JSON schema) và tự chuyển model khi bị từ chối (`fallbacks`). Mã nằm ở `ai/ai.js`.

## Bản 2.1: câu văn tự nhiên hơn + từ đồng nghĩa

| Tính năng | Cách dùng | Ví dụ |
|---|---|---|
| **Từ đồng nghĩa hợp ngữ cảnh** | **Nhấp đúp** vào một từ (trong app hoặc bất kỳ ô văn bản nào trên web) → thẻ tím hiện các từ thay thế, chia theo loại từ (danh từ, động từ, tính từ…). Bấm một từ để thay. | `important → significant, crucial, vital…`; `improved → enhanced, boosted` (tự chia đúng thì); `an important point → a significant point` (tự sửa a/an); `quan trọng → thiết yếu, trọng yếu…` |
| **Viết lại cả câu** | Câu có từ hai gợi ý trở lên được ghép thành một câu hoàn chỉnh, hiện kiểu “gạch đỏ – chữ xanh”. Bấm **Dùng câu này** để sửa cả câu một lần. | `In order to make a decision, I did a mistake.` → `To decide, I made a mistake.` |
| **Câu tự nhiên hơn (tiếng Anh)** | Bật sẵn. | Diễn đạt dài dòng (`due to the fact that → because`, ~110 mẫu); kết hợp từ sai mà người Việt hay dùng (`do a mistake → make`, `strong rain → heavy`, `discuss about → discuss`, ~80 mẫu); `very tired → exhausted`; `I am agree → I agree`; `look forward to see → seeing`; lặp từ gần nhau (gợi ý từ đồng nghĩa). |
| **Câu tự nhiên hơn (tiếng Việt)** | Bật sẵn. | Từ viết tắt kiểu tin nhắn (`ko, dc, mn, ntn…` ~50 từ); thừa từ (`rất là`, `tất cả mọi`, `tái … lại`, `ngày càng … hơn`); câu thiếu chủ ngữ (`Qua bài này đã cho thấy…`); `được diễn ra → diễn ra`; bị động `được … bởi` → `do … `; thêm cặp từ hay nhầm (`thăm quan → tham quan`, `dành chiến thắng → giành`, `cập nhập → cập nhật`…). |
| **Văn phong trang trọng** | Chọn “Văn phong: Trang trọng” (app) hoặc trong Cài đặt (tiện ích). | `don't → do not`, `gonna → going to`, `a lot of → many/much`, câu mở đầu bằng `But → However,`. |
| **Câu bị động** | Bật “Soát kỹ”. | `The report was written by John.` → `John wrote the report.` |
| **Độ dễ đọc** (chỉ app) | Thanh dưới cùng: điểm 0–100, độ dài câu trung bình; câu quá dài (>35 từ tiếng Anh, >55 tiếng tiếng Việt) được tô nền vàng/đỏ. | `Độ dễ đọc: 76/100 · Dễ đọc · TB 9 từ/câu` |

| Từ đồng nghĩa (tiện ích) | Viết lại câu (tiện ích) |
|---|---|
| ![Từ đồng nghĩa](docs/screenshots/08-synonyms.png) | ![Viết lại câu](docs/screenshots/09-rewrite.png) |

![Ứng dụng: thẻ gợi ý và mục Viết lại câu](docs/screenshots/10-app-rewrite.png)

### Học từ các ứng dụng khác

| Ứng dụng | Cách họ làm | GrammarLens 2.1 làm theo cách nào |
|---|---|---|
| [Grammarly](https://www.grammarly.com/features) | Gợi ý cho câu rõ ràng, gọn hơn; viết lại cả câu; chọn mục tiêu/giọng văn. | Mục **Viết lại câu**, luật “dài dòng”, chọn **văn phong trang trọng**. |
| [LanguageTool](https://addons.mozilla.org/firefox/addon/languagetool) | Gợi ý từ đồng nghĩa cho từ dùng lặp, diễn đạt gọn, cách nói trang trọng hơn. | **Nhấp đúp xem từ đồng nghĩa**, cảnh báo lặp từ, bảng từ suồng sã → trang trọng. |
| [ProWritingAid](https://prowritingaid.com/writer-software) | Báo câu bị động, trạng từ yếu, lặp từ, điểm dễ đọc. | Câu bị động → chủ động, `very + tính từ` → tính từ mạnh, lặp từ, **độ dễ đọc**. |
| [Hemingway Editor](https://hemingwayapp.com/help/docs/highlighted-issues) | Tô màu câu khó đọc / rất khó đọc, chấm điểm theo trình độ. | Tô nền **câu quá dài** (vàng/đỏ) và điểm dễ đọc 0–100. |

Khác biệt: mọi thứ chạy **ngoại tuyến, dựa trên quy tắc + từ điển** (không gửi văn bản lên máy chủ AI), và có luật riêng cho lỗi của người Việt và cho tiếng Việt.

## Bộ máy kiểm tra (`engine/`)

| Nhóm | Bắt được gì (ví dụ) |
|---|---|
| Chính tả tiếng Anh | Từ điển ~90.000 từ (Hunspell en_US, đã gồm các dạng số nhiều, chia động từ) + tần suất từ để xếp gợi ý: `recieve → receive`, `untill → until`, `alot → a lot`, `teh → the`, tên riêng viết thường `monday → Monday`. |
| Ngữ pháp tiếng Anh | Khoảng 50 quy tắc: chia động từ (`She go → goes`, `I has → have`, `They was → were`), `a/an`, số ít/số nhiều (`two cat → cats`, `every days → day`), thì hoàn thành/bị động (`have went → gone`, `was wrote → written`), `could of → could have`, danh từ không đếm được (`informations`, `an advice`), so sánh kép (`more better`), lỗi hay gặp của người Việt (`I am agree`, `There have many…`, `very like`, `Although… but…`), từ dễ nhầm (`your/you're`, `its/it's`, `their/there`, `then/than`, `for you help → your help`…). |
| Tiếng Việt | Kiểm tra từng âm tiết theo luật chính tả: dấu thanh sai với vần (`hõc → học`), đặt dấu sai chỗ, `c/k`, `g/gh`, `ng/ngh`, gõ Telex/VNI sót (`vieejt → việt`), từ hay nhầm (`sử lý → xử lý`, `giử gìn → giữ gìn`, `sẳn sàng → sẵn sàng`, `chia sẽ → chia sẻ`…), lặp từ, đoạn viết không dấu. |
| Chung | Khoảng trắng thừa, dấu câu dính chữ hoặc thừa cách, viết hoa đầu câu, lặp dấu câu. |
| Nhận diện ngôn ngữ | Tự nhận ra từng đoạn (thậm chí từng câu) là tiếng Việt hay tiếng Anh, nên văn bản trộn hai thứ tiếng vẫn kiểm tra đúng. |

Tốc độ: nạp từ điển ~0,15 giây một lần; kiểm tra 35.000 ký tự khoảng 70 ms.

## 1. Ứng dụng độc lập

**Cách mở:** tải `dist/grammarlens-app-2.3.0.zip` → giải nén → bấm đúp `GrammarLens/GrammarLens.html` (Chrome, Edge, Cốc Cốc, Firefox, Safari đều được). Không cần cài đặt, không cần mạng.

- Gạch chân màu: đỏ = chính tả, cam = ngữ pháp, xanh = văn phong. Bấm vào chữ bị gạch → thẻ gợi ý; hoặc bấm nút gợi ý trong danh sách bên phải.
- Sửa xong vẫn **Ctrl+Z** để hoàn tác. Nút “Áp dụng mọi gợi ý đầu tiên” sửa tất cả một lần.
- **Nhấp đúp** vào một từ → từ đồng nghĩa; mục **Viết lại câu** ở cột phải; chọn **Văn phong** Thông thường/Trang trọng; điểm **độ dễ đọc** ở thanh dưới.
- Lọc theo loại lỗi, **Bỏ qua**, **Từ điển cá nhân** (tên riêng, thuật ngữ như NEU, FDI…).
- Mở/tải file `.txt` (Ctrl+O / Ctrl+S, hoặc kéo-thả file vào ô soạn thảo), sao chép, đếm từ/câu/thời gian đọc.
- Tự lưu văn bản và từ điển trong trình duyệt (`localStorage`). Giao diện tiếng Việt/tiếng Anh, chế độ “Soát kỹ”, chọn ngôn ngữ thủ công.

## 2. Tiện ích trình duyệt

| Tính năng | Mô tả ngắn |
|---|---|
| Gạch chân khi gõ | Chạy trên ô văn bản thường (`textarea`) và trình soạn thảo phong phú (`contenteditable` – loại ô cho phép in đậm, chèn ảnh như Gmail). |
| Thẻ gợi ý | Bấm vào chữ bị gạch chân → lời giải thích + nút sửa. **Ctrl+Z** vẫn hoàn tác được. |
| Nút đếm lỗi | Nút tròn nhỏ ở góc ô văn bản: ✓ xanh = không lỗi, số = số lỗi. Bấm để xem **danh sách lỗi**. |
| Từ đồng nghĩa | **Nhấp đúp** vào một từ trong ô văn bản → thẻ tím với các từ thay thế hợp ngữ cảnh (tắt được trong Cài đặt). |
| Viết lại câu | Thẻ gợi ý của câu có nhiều lỗi hiện thêm “Cả câu sau khi sửa” + nút **Dùng câu này**. |
| Văn phong | Cài đặt → “Văn phong mong muốn”: Thông thường / Trang trọng. |
| Bảng điều khiển (popup) | Biểu tượng trên thanh công cụ (hoặc **Alt+Shift+G**): bật/tắt, tắt riêng trang hiện tại, ô **Kiểm tra nhanh**. |
| Menu chuột phải | Bôi đen đoạn văn → chuột phải → “Kiểm tra đoạn đã chọn bằng GrammarLens”. |
| Từ điển cá nhân, tắt quy tắc, tắt trang | Như bản 1.0. |
| Bộ máy kiểm tra (Cài đặt) | **GrammarLens tích hợp – ngoại tuyến (mặc định)** · LanguageTool miễn phí · LanguageTool Premium · Máy chủ LanguageTool riêng. Khi dùng LanguageTool, đoạn tiếng Việt và mọi lần mất mạng vẫn tự chuyển sang bộ máy tích hợp (nút tròn có viền nét đứt). |

Người đang dùng bản 1.0 với “máy chủ miễn phí” sẽ được **tự chuyển sang bộ máy tích hợp** khi cập nhật; ai đã tự chọn Premium/máy chủ riêng thì giữ nguyên.

| Thẻ gợi ý | Danh sách lỗi | Popup |
|---|---|---|
| ![Thẻ gợi ý](docs/screenshots/02-card.png) | ![Danh sách lỗi](docs/screenshots/03-panel.png) | ![Popup](docs/screenshots/04-popup.png) |

### Cài đặt (khoảng 1 phút)

**Chrome, Edge, Cốc Cốc, Brave, Opera**
1. Tải `dist/grammarlens-chrome-2.3.0.zip` rồi **giải nén** ra một thư mục (ví dụ `Documents/GrammarLens`). Đừng xoá thư mục này sau khi cài.
2. Mở `chrome://extensions` (Edge: `edge://extensions`, Cốc Cốc: `coccoc://extensions`).
3. Bật **Chế độ dành cho nhà phát triển** (Developer mode) – công tắc góc phải trên.
4. Bấm **Tải tiện ích đã giải nén** (Load unpacked) → chọn thư mục vừa giải nén (có file `manifest.json`).
5. Bấm biểu tượng mảnh ghép 🧩 → ghim 📌 GrammarLens lên thanh công cụ.

> Cập nhật từ bản 1.0: giải nén đè lên thư mục cũ, vào `chrome://extensions` bấm ↻ (Tải lại) ở thẻ GrammarLens.

**Firefox (115 trở lên)**
1. Mở `about:debugging#/runtime/this-firefox` → **Tải tiện ích bổ sung tạm thời** (Load Temporary Add-on…).
2. Chọn `dist/grammarlens-firefox-2.3.0.zip`.
3. Nếu chưa thấy gạch chân: `about:addons` → GrammarLens → tab **Quyền** → bật “Truy cập dữ liệu cho mọi trang web”.

Không muốn GrammarLens chạy ở một ô cụ thể (khi bạn tự làm web): thêm thuộc tính `data-grammarlens="off"` vào ô đó.

## Quyền riêng tư
- Mặc định mọi thứ chạy trong trình duyệt của bạn: **không gửi văn bản đi đâu**.
- Chỉ khi bạn tự chọn LanguageTool miễn phí/Premium trong Cài đặt, nội dung ô đang gõ (trừ đoạn tiếng Việt) mới được gửi tới máy chủ LanguageTool.
- Trợ lý AI (tắt sẵn): chỉ khi bạn bấm nút ✨, đoạn đã chọn mới được gửi tới ChatGPT/Gemini/Claude hoặc máy chủ bạn tự cấu hình. Chính sách lưu dữ liệu là của nhà cung cấp đó.
- Cài đặt, từ điển, khoá API chỉ lưu trong trình duyệt (`chrome.storage.local` / `localStorage`). Đừng dùng khoá API trên máy dùng chung.

## Giới hạn hiện tại
- Bộ máy tích hợp chỉ có **tiếng Việt và tiếng Anh**. Ngữ pháp tiếng Việt (cấu trúc câu) chưa kiểm tra; tiếng Việt chủ yếu là chính tả, dấu và từ hay nhầm.
- Bộ máy dựa trên quy tắc, nên không “hiểu nghĩa” như AI: lỗi cần hiểu ngữ cảnh rộng (ví dụ chia thì theo cả đoạn văn) có thể bị bỏ sót. “Viết lại câu” chỉ ghép các gợi ý đã có; muốn diễn đạt lại theo ý mới thì bật **Trợ lý AI**.
- Trợ lý AI: cần mạng và khoá API (có thể mất phí); tối đa 2.000 ký tự mỗi lần; AI đôi khi sửa sai hoặc đổi ý – hãy đọc phần “gạch đỏ – chữ xanh” trước khi bấm Thay thế. Tên model của nhà cung cấp thay đổi theo thời gian; nếu báo “không tìm thấy model”, nhập tên model mới trong Cài đặt. Ollama chạy trên máy cần cho phép trang gọi tới (biến môi trường `OLLAMA_ORIGINS`).
- Từ đồng nghĩa: không phải từ nào cũng thay được trong mọi câu – hãy đọc lại câu sau khi thay. Tiếng Anh có ~600 mục chọn lọc + ~9.600 từ từ WordNet; tiếng Việt ~350 nhóm từ chọn lọc. Popup “Kiểm tra nhanh” chưa có nhấp đúp xem từ đồng nghĩa.
- Tiện ích không chạy trong Google Docs/Slides/Sheets (vẽ chữ bằng canvas) và ô một dòng (`<input>`); không chạy trên trang `chrome://…`.
- Đã kiểm thử tự động trên Chromium; Firefox chưa thử thực tế.

## Cấu trúc mã nguồn

```
grammarlens/
├── engine/                 ← bộ máy kiểm tra (dùng chung cho app và tiện ích)
│   ├── data/en.js, vi.js   dữ liệu từ điển đã nén (sinh bởi tools/build_engine_data.py)
│   ├── data/thes-core.js   từ đồng nghĩa chọn lọc (Anh + Việt)
│   ├── data/thes-en.js     từ đồng nghĩa tiếng Anh từ WordNet (sinh bởi tools/build_thesaurus.py)
│   ├── src/core.js         tách từ, tách câu, tiện ích chung
│   ├── src/en-spell.js     chính tả tiếng Anh + gợi ý sửa
│   ├── src/en-grammar.js   quy tắc ngữ pháp tiếng Anh
│   ├── src/en-learner.js   lỗi hay gặp của người học tiếng Anh (chủ ngữ – động từ, thì, mẫu động từ, mạo từ…)
│   ├── src/en-style.js     câu tự nhiên: dài dòng, kết hợp từ, văn phong trang trọng, bị động, lặp từ
│   ├── src/vi.js           chính tả tiếng Việt (âm tiết, dấu, Telex, từ hay nhầm)
│   ├── src/vi-style.js     tiếng Việt: viết tắt, thừa từ, thiếu chủ ngữ, “được … bởi”
│   ├── src/common.js       khoảng trắng, dấu câu, viết hoa
│   ├── src/synonyms.js     tra từ đồng nghĩa theo ngữ cảnh (GLEngine.synonyms)
│   ├── src/engine.js       nhận diện ngôn ngữ + ghép kết quả (GLEngine.check, GLEngine.stats)
│   └── test/run.cjs        293 bài kiểm thử (+ test/clean-en.txt: 355 câu đúng)
├── ai/ai.js                ← trợ lý AI tuỳ chọn (OpenAI, Gemini, Claude, máy chủ tương thích OpenAI) · ai/test.cjs
├── app/                    ← ứng dụng độc lập (index.html, app.css, app.js)
├── extension/              ← tiện ích (Manifest V3); src/engine/ và src/ai/ là bản sao của engine/ và ai/
├── tools/
│   ├── build.py            đồng bộ engine vào tiện ích + đóng gói dist/*.zip
│   ├── build_engine_data.py sinh engine/data từ Hunspell, wordfreq, LemmInflect
│   ├── build_thesaurus.py  sinh engine/data/thes-en.js từ WordNet 3.0
│   └── test/               app.cjs (kiểm thử app) · e2e.cjs (kiểm thử tiện ích) · ai-mock.cjs (AI giả lập)
├── THIRD_PARTY_NOTICES.md  giấy phép dữ liệu bên thứ ba
└── dist/                   file zip sẵn để dùng
```

Cách dùng bộ máy trong mã khác (trình duyệt, Web Worker hay Node.js):

```js
// nạp lần lượt: data/en.js, data/vi.js, data/thes-core.js, data/thes-en.js,
// src/core.js, en-spell.js, en-grammar.js, en-learner.js, en-style.js, vi.js, vi-style.js, common.js, synonyms.js, engine.js
const result = GLEngine.check('She go to school. Tôi cần sử lý việc này.', { language: 'auto', uiLang: 'vi', tone: 'default' });
// result.matches: [{ offset, length, message, replacements: [{ value }], rule: { id, issueType }, rewrite? }, …]
// result.rewrites: [{ offset, length, original, value }]   – câu viết lại hoàn chỉnh
GLEngine.synonyms('This is an important point.', 11, 20, { uiLang: 'vi' });
// → { word: 'important', groups: [{ label: 'tính từ', items: ['significant', 'crucial', …], edits: [{ offset, length, value }] }] }
GLEngine.stats(text, { uiLang: 'vi' }); // → { words, sentences, avgSentence, score, level, long: [...] }
```

## Dành cho người phát triển

```bash
node engine/test/run.cjs          # 293 bài kiểm thử bộ máy
node ai/test.cjs                  # 51 bài kiểm thử trợ lý AI (giả lập, không cần khoá)
node tools/test/app.cjs           # kiểm thử ứng dụng độc lập (Playwright + Chromium)
node tools/test/e2e.cjs           # kiểm thử tiện ích, không cần Internet
python3 tools/build.py            # đồng bộ engine vào tiện ích + tạo dist/*.zip
```

Muốn sinh lại dữ liệu từ điển: cài `wordfreq` và `lemminflect` (Python), tải gói npm `dictionary-en`, rồi chạy `python3 tools/build_engine_data.py <thư mục dictionary-en>`. Từ đồng nghĩa WordNet: tải dữ liệu `wordnet` của NLTK rồi chạy `python3 tools/build_thesaurus.py <thư mục corpora/wordnet>`.

## Giấy phép dữ liệu
Từ điển tiếng Anh: Hunspell en_US / SCOWL (MIT và BSD). Tần suất từ: wordfreq (CC BY-SA 4.0). Dạng từ tiếng Anh: LemmInflect (MIT). Từ đồng nghĩa tiếng Anh: Princeton WordNet 3.0 (giấy phép WordNet, cho phép dùng và phân phối tự do). Chi tiết: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). GrammarLens là dự án độc lập, không liên kết với LanguageTool.
