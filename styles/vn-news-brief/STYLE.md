# 02 · Vietnamese Editorial News Brief · Bản Tin Nhanh Tòa Soạn

**Bản Tin Nhanh: Kinh Tế Số & Làn Sóng AI Việt Nam** · 28 seconds · 30 fps · `finance_drive` · `16:9` & `9:16`

Phong cách bản tin nhanh báo chí — kết hợp nền giấy in sáng trang nhã, hệ chữ xanh navy điềm tĩnh, đường nhấn đỏ truyền hình (`breaking accent`), biểu đồ cột chuyển động dứt khoát và nhịp dựng gọn sắc cho tin kinh tế, công nghệ, tài chính và chính sách.

## Triết lý viết kịch bản bản tin nhanh (Newsroom Playbook)

1. **Vào thẳng tin chính trong 3 giây đầu (Inverted Pyramid):** Đưa con số hoặc kết luận quan trọng nhất lên màn hình ngay ở giây đầu tiên (`+20,5%`, `39 TỶ USD`), không mở bài rườm rà.
2. **Mỗi hồi đúng 1 lớp thông tin (1 Beat = 1 Insight):** Tin chính → 3 động lực → Biểu đồ xu hướng → Cơ hội vs. Thách thức → Điểm chốt hành động.
3. **Ngắn, trung lập, giàu số liệu:** Mỗi câu đọc `15–23 chữ` tương ứng `4.0–4.8 giây` theo nhịp phát thanh viên tin tức (~4.5 âm tiết/giây), dùng câu khẳng định rõ chủ ngữ và con số cụ thể.
4. **Dấu câu làm nhịp thở biên tập:** Dùng dấu hai chấm (`:`), dấu phẩy gọn và dấu gạch ngang vừa phải để `VieNeu-TTS` giữ nhịp đọc dứt khoát như bản tin thời sự.

## Mỹ thuật & Bảng màu (Art Direction)

Nền giấy báo sáng ngà (`#F6F2E9`) kết hợp vân giấy mịn xác định và khung lưới cột báo mảnh tạo cảm giác sáng, sạch và đáng tin cậy. **Xanh navy đậm (`#0F2342`)** làm màu mực chữ chính và khung tiêu đề; **đỏ bản tin (`#C81E2B`)** đóng vai trò dấu chấm phát sóng, thanh nhấn tiêu đề, cột dữ liệu nổi bật và cảnh báo thách thức.

| Thành phần | Mã màu | Vai trò thị giác |
| --- | --- | --- |
| Nền giấy sáng & thẻ bài | `#F6F2E9` · `#FFFDF9` | Nền giấy báo ấm sáng, thẻ tin sắc nét có viền mảnh |
| Xanh navy chủ đạo | `#0F2342` · `#1E3A66` | Masthead tòa soạn, tiêu đề chính, trục & cột biểu đồ nền |
| Đỏ điểm nhấn bản tin | `#C81E2B` · `#8F121D` | Nhãn `TIN NÓNG`, thanh nhấn, cột đột phá, cảnh báo rủi ro |
| Xanh ngọc & xám mực | `#0D7A6F` · `#4A5568` | Chỉ số tăng trưởng tích cực, chú thích phụ & lưới phụ |

### Typography tiếng Việt

Kết hợp **serif báo chí** (`Noto Serif`, `Georgia`) cho tiêu đề tin lớn, **sans-serif sắc gọn** (`Noto Sans`, `Inter`) cho nội dung/chỉ số và **monospace** (`Noto Sans Mono`) cho nhãn số thứ tự, ngày giờ phát sóng và đơn vị số liệu. Mọi văn bản chính đều vẽ qua `st.drawText` / `st.drawParagraph` / `st.drawChip` để `readcheck` kiểm tra tự động trên cả `16:9` và `9:16`.

## Phân cảnh 5 hồi (Cut Sheet — 28 giây)

| Giây | Hồi | Bố cục & Nhịp dựng |
| --- | --- | --- |
| `0.0–5.5` | **Tiêu Điểm** | Masthead bản tin + nhãn đỏ `TIN NÓNG · 01`, tiêu đề lớn xanh navy gạch nhấn đỏ bên cạnh thẻ KPI đếm số mượt lên **`+20,5%`** (`Tốc độ tăng trưởng / năm`). |
| `5.5–11.0` | **3 Động Lực** | 3 thẻ tin đánh số `01`, `02`, `03` bật nhịp liên tiếp (3 cột ngang ở `16:9`, 3 thẻ xếp dọc gọn ở `9:16`): Thương mại điện tử (`25 TỶ USD`), Thanh toán số (`+48%`), Hạ tầng AI & Cloud (`3×`). |
| `11.0–16.5` | **Biểu Đồ Quy Mô** | Biểu đồ cột tăng trưởng `2021–2025` trên thẻ sáng với đường lưới đứt nét, 4 cột xanh navy và cột đột phá màu đỏ `2025` kèm nhãn **`39 TỶ USD`** + đường xu hướng. |
| `16.5–22.0` | **Cơ Hội & Thách Thức** | Bố cục đối chiếu 2 khối: cột xanh navy **Cơ Hội Mở Rộng** đối lập cột đỏ **Thách Thức Trước Mắt** với các gạch đầu dòng ngắn gọn, dễ đọc. |
| `22.0–28.0` | **Điểm Chốt Bản Tin** | Khối kết luận xanh navy viền nhấn đỏ nổi bật trên nền giấy sáng kèm 3 thẻ hành động ngắn và dòng chốt bản tin hàng ngày. |

## Giọng đọc tiếng Việt & Âm thanh

- **Giọng đọc đề xuất (`VieNeu-TTS-Rust`):** `--voice mai_anh` *(Nữ · Bắc · Phong cách tin tức)*, `--voice thuy_dung` *(Nữ · Nam · Tin tức)* hoặc `--voice minh_duc` / `--voice minh_triet` *(Nam · Tin tức)*. Kết hợp `--speed 1.05 --prosody auto` để giữ nhịp phát thanh sắc gọn.
- **Nhạc nền & Foley:** Mặc định dùng BGM `finance_drive` (nhịp đẩy hiện đại kiểu bản tin tài chính), phối cùng các hiệu ứng gọn sạch: `chime`, `paper_flip`, `data_tick`, `pop`, `click`, `whoosh`, `sub_drop`.
- **Tùy biến sang bản tin khác:** Thay mảng `KPI`, `DRIVERS`, `CHART_DATA`, `PROS`, `CONS`, `TAKEAWAY` và `CAPTIONS` trong [demo/index.html](demo/index.html) để dựng bản tin chứng khoán, lãi suất, công nghệ AI hoặc tổng hợp tin cuối ngày chỉ trong vài phút.
