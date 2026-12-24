# 01 · Vietnamese Biting Satire & Roast · Báo Cà Khịa & Bóc Phốt

**Bí Kíp Giàu Nhanh Trong 7 Ngày (Của Thầy)** · 24 seconds · 30 fps · `editorial_pulse` · `16:9` & `9:16`

Phong cách video châm biếm, châm chọc và trêu chọc sắc lẹm bằng tiếng Việt — kết hợp mỹ thuật tranh biếm họa báo giấy in, gạch bút lông đỏ bóc trần nghịch lý, biểu đồ "vả thẳng mặt" và đóng mộc đỏ chấn động đúng nhịp trống.

## Triết lý viết kịch bản châm biếm tiếng Việt (Voice & Roasting Playbook)

1. **Khen đểu trước, vả thật sau (Deadpan Setup → Brutal Twist)**: Mở đầu bằng giọng điệu tỉnh bơ tưởng như đang tin sái cổ lời quảng cáo, ngắt nửa nhịp rồi lật kèo cay nghiệt.
   - *Ví dụ*: `"Thầy không hề nói dối chuyện giàu nhanh. Chỉ quên nói... là ai giàu thôi."`
2. **Dùng chi tiết cụ thể thay vì chửi đổng**: Sự mỉa mai càng sắc khi gắn với con số, mức giá hoặc cảnh đời thực nực cười (`0đ vào cửa → 99 triệu ăn tối học viên tự trả bàn`, `siêu xe thuê 2 tiếng chụp đủ 300 ảnh`).
3. **Nhịp câu ngắn, sắc, ăn khít tiếng mộc (`stamp`)**: Mỗi punchline trên màn hình chỉ gói gọn 4–9 từ. Tận dụng dấu ngoặc kép mỉa mai (`"khai mở tư duy"`, `"năng lượng yếu"`) và dấu ba chấm (`...`) để tạo độ khựng châm chọc.
4. **Sắc nhưng có duyên**: Tập trung mổ xẻ nghịch lý, chiêu trò ("lùa gà", vẽ bánh công sở, sống ảo, thổi phồng công nghệ) — giữ giọng cà khịa thông minh, không sa đà tục tĩu hay công kích cá nhân đời thực.

## Mỹ thuật & Bảng màu (Art Direction)

Nền sân khấu tối màu mực than (`#121015`) kết hợp thẻ giấy báo ngả vàng (`#F5EFE0`) viền đen đậm (`#18161C`) tạo tương phản cực mạnh. Màu xanh ngọc (`#27E6A4`) đại diện cho những "lời hứa màu hồng", còn đỏ bóc phốt (`#FF2E43`) và vàng cảnh báo (`#FFE033`) giữ vai trò gạch xóa, soi kính lúp và đóng mộc vạch trần.

| Thành phần | Mã màu | Vai trò thị giác |
| --- | --- | --- |
| Sân khấu & dải cảnh báo | `#121015` · `#FFE033` | Nền tối sâu kết hợp băng rôn cà khịa chạy ngang |
| Giấy báo & viền mực in | `#F5EFE0` · `#18161C` | Thẻ bằng chứng, bảng biểu đồ, bóng đổ cứng kiểu comic |
| Lời hứa hào nhoáng | `#27E6A4` | Khẩu hiệu quảng cáo "lùa gà", đường tăng tài khoản Thầy |
| Bóc phốt & đóng mộc đỏ | `#FF2E43` | Nét gạch bút lông đỏ, kính lúp soi, mộc đóng chốt hạ |

### Typography tiếng Việt

Luôn dùng font Unicode hỗ trợ đầy đủ dấu tiếng Việt (`Noto Sans`, `Inter`, `Segoe UI`, `Roboto`, `Noto Serif`) qua `st.drawText` / `st.drawParagraph` để dấu sắc, huyền, hỏi, ngã, nặng hiển thị sắc nét tuyệt đối và được `readcheck` kiểm tra tự động trên cả `16:9` lẫn `9:16`. Không dùng bộ chữ vẽ nét thủ công thiếu dấu.

## Phân cảnh 6 hồi (Cut Sheet — 24 giây)

| Giây | Hồi | Hình ảnh & Nhịp châm biếm |
| --- | --- | --- |
| `0.0–4.0` | **Bẫy Miễn Phí** | Poster quảng cáo `"500 TRIỆU / THÁNG"` lấp lánh bên cạnh Thầy đeo kính râm cười tự mãn. Tới `2.0s`, bút lông đỏ gạch chéo và mộc đỏ giáng xuống: `"CHỈ CẦN... ĐÓNG TIỀN!"`. |
| `4.0–8.5` | **Phễu Lùa Gà 4 Tầng** | 4 bậc thang giá tiền bật lên dồn dập (`0đ` → `2 triệu` → `25 triệu` → `99 triệu`), mỗi tầng kèm chú thích cà khịa bên cạnh thanh `"VÍ CỦA BẠN"` tụt dần về âm. |
| `8.5–13.0` | **Soi Flex Sang Chảnh** | Kính lúp quét lần lượt qua 3 tấm ảnh khoe mẽ (*Siêu xe*, *Biệt thự*, *Học viên chốt đơn*) để lật ra dòng sự thật đóng mộc đỏ bên dưới. |
| `13.0–17.5` | **Ai Mới Là Người Giàu?** | Biểu đồ đối nghịch trên giấy báo: đường xanh **Tài khoản Thầy (`+12 TỶ`)** bay thẳng lên nóc trong khi đường đỏ **Ví học viên (`-99 TRIỆU`)** cắm đầu xuống đáy, kèm nhân vật mặt lạnh bình luận. |
| `17.5–21.0` | **Đổ Lỗi Thần Thánh** | Chia đôi khung truyện tranh: học viên dốc ngược ví rỗng hỏi ngơ ngác, Thầy chỉ tay phán `"TẠI EM CHƯA ĐỦ KHÁT KHAO!"`, mộc đỏ đóng dứt điểm `"TẠI NĂNG LƯỢNG YẾU!"`. |
| `21.0–24.0` | **Chốt Hạ Cay Nghiệt** | Trang nhất báo châm biếm nền đen-vàng-đỏ: `"BÍ KÍP GIÀU NHANH DUY NHẤT: LÀ BÁN KHÓA HỌC DẠY NGƯỜI KHÁC GIÀU NHANH."` Nhân vật bình luận vỗ tay chậm trong khi Thầy ôm tiền chạy mất. |

## Giọng đọc tiếng Việt & Tùy biến nhanh

- **Giọng đọc offline miễn phí (`VieNeu-TTS-Rust` 48 kHz)**: Dùng `node core/audio/vieneu-tts.mjs` (hoặc `node core/cli.mjs voices` để xem 33 giọng 3 miền). Gợi ý hợp style cà khịa: `--voice adam_bua` (nam cà khịa tự nhiên), `--voice hai_dang` (nam sắc gọn), `--voice truc_ly` (nữ Bắc điềm tĩnh), `--voice thuy_dung` (nữ Nam). Có thể chỉnh `--speed 1.06 --prosody expressive` để nhịp cà khịa gắt và gọn hơn, hoặc dùng `--scenes-json` để đổi nhiều giọng trong cùng 1 video.
- **Giọng đọc studio (Vbee / ElevenLabs)**: Có thể dùng `core/audio/openspeaker-tts.mjs` khi cần chất giọng diễn xuất sâu hơn.
- **Đổi sang chủ đề khác**: Thay mảng `TIERS`, `FLEX_CARDS`, `DIALOGUE`, `VERDICT` và `CAPTIONS` trong [demo/index.html](demo/index.html) để chuyển ngay sang châm biếm **"Sếp vẽ bánh công sở"**, **"Trend sống ảo mạng xã hội"** hoặc **"Startup AI thổi phồng"** mà vẫn giữ nguyên cấu trúc 6 hồi và độ an toàn khung hình `16:9` / `9:16`.
