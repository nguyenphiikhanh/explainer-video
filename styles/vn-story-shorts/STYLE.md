# 03 · Vietnamese Interactive Storytelling Shorts (`vn-story-shorts`)

**Quy Tắc 2 Phút · Chuyện Nhỏ Đổi Thói Quen** · `9:16` chính (hỗ trợ cả `16:9`) · 30 fps · `bento_warm`

Style kể chuyện đa chủ đề thiết kế ưu tiên cho khung hình dọc **`9:16` (TikTok / YouTube Shorts / Reels)** — có hệ thống **nhân vật 2D biểu cảm**, **animation tương tác giữa nhân vật với nhau và với đạo cụ**, chuyển đổi không khí sáng/tối linh hoạt và **phụ đề chạy từng từ đặt cao an toàn** tránh bị che bởi giao diện mạng xã hội.

---

## 1. Kiến trúc khung hình dọc `9:16` (An toàn cho TikTok / Shorts / Reels)

Khung `1080×1920` được chia làm **3 vùng tách biệt rõ ràng** để nhân vật, phụ đề và giao diện nền tảng không bao giờ đè nhau:

| Vùng màn hình (`9:16`) | Tọa độ `Y` | Nội dung |
| :--- | :--- | :--- |
| **Header tiêu đề gọn** | `150 – 250` | Chỉ gồm tiêu đề lớn + đường gạch nhấn gọn (không đặt badge `"CHUYỆN NGẮN 01/05"` rườm rà) |
| **Sân khấu nhân vật & tương tác** | `270 – 1260` | Nhân vật hoạt hình, bóng thoại tương tác, đạo cụ động (chồng việc, đồng hồ cát, domino, bậc thang…) |
| **Phụ đề chạy từng từ (Cỡ lớn, đặt cao)** | **`1380 – 1580`** | Phụ đề karaoke chữ to (`56px` trên `9:16`), tự tách theo mệnh đề ngắn `3–7 từ/khung`, không gắn tên nhân vật, để trống hoàn toàn mép dưới (không vẽ thanh chia cảnh) cho sạch khi đăng TikTok/Shorts |

---

## 2. Hệ thống nhân vật & tương tác đa chủ đề

Trong [demo/index.html](demo/index.html) tích hợp sẵn bộ dựng nhân vật tái sử dụng `drawStoryCharacter(ctx, opts)` áp dụng được cho mọi chủ đề (tâm lý, công sở, chuyện ngụ ngôn, kỹ năng, tài chính, lịch sử, công nghệ):

- **Tùy biến ngoại hình (`character`):** chọn kiểu tóc (`short`, `bob`, `bun`, `parted`), màu áo (`#263147`, `#2A9D8F`, `#FF6B4A`, `#6D597A`…), kính mắt (`glasses: true/false`), màu da.
- **6 sắc thái biểu cảm (`mood`):** `calm` (điềm tĩnh), `happy` (vui vẻ), `worried` (lo lắng/quá tải), `surprised` (ngạc nhiên), `thoughtful` (suy tư), `determined` (quyết tâm) — kèm nháy mắt định kỳ và nhép miệng xác định theo nhịp nói (`speaking: true/false`).
- **7 động tác tương tác (`pose`):** `idle`, `overwhelmed` (giơ tay áp lực), `offer` (đưa đạo cụ sang nhân vật kia), `receive` (đón lấy đạo cụ), `push` (đẩy quân domino/vật thể), `walk` (bước lên bậc thang), `celebrate` (vẫy tay/ăn mừng).
- **Tương tác trực quan đi kèm:**
  - Bong bóng thoại (`drawSpeechBubble`) bật ra đúng phía nhân vật đang nói.
  - Trao tay đạo cụ giữa 2 nhân vật (đồng hồ cát, bóng đèn ý tưởng, quyển sách, tách cà phê…).
  - Nhân vật tác động vật lý trực tiếp vào bối cảnh (đẩy đổ chuỗi domino, bước qua từng mốc ngày).

---

## 3. Phụ đề đẹp, cỡ lớn, chia cụm ngắn & đặt cao (`drawStoryWordCaptions`)

- **Tự tách câu dài theo mệnh đề ngắn `3–7 từ` (`splitWordsIntoShortPages`):** luôn ngắt đúng tại ranh giới dấu câu (`,`, `.`, `!`, `?`, `—`) rồi chia đều các mệnh đề dài — không làm rơi dấu phẩy hay tách dở cụm từ sang khung sau.
- **Chữ cỡ lớn, sạch gọn (không ghi tên nhân vật vào sub):** cỡ chữ mặc định **`56px` (`weight 900`)** trên `9:16` (`46px` trên `16:9`), lược bỏ nhãn tên nhân vật ở góc hộp sub.
- **Chạy từng từ mượt (Word-by-Word Karaoke):**
  - Từ đang đọc được bật nổi bật bằng viên sáng màu **vàng hổ phách** (`#FFB703` → `#FF9F1C`) có hiệu ứng phóng nhẹ (`spring pop`) và nhấc lên `-4px`.
  - Các từ đã đọc giữ màu trắng ngà rõ nét (`#FFFDF8`); các từ sắp đọc giảm độ mờ (`0.46`) giúp mắt bám sát từng chữ.
  - Tự tính trọng số thời gian theo độ dài âm tiết & dấu câu (hoặc nhận thẳng mảng `words: [{ text, start, end }]` nếu có).
- **Nền kính mờ tối thanh lịch (`rgba(22, 29, 47, 0.88)`):** đọc rõ tuyệt đối trên cả nền giấy sáng ấm lẫn nền đêm sâu.
- **Vị trí nâng cao:** mặc định `y = H - 430` ở `9:16` và `y = H - 154` ở `16:9`.

---

## 4. Bảng màu & BGM theo chủ đề

| Thành phần | Mã màu | Vai trò |
| :--- | :--- | :--- |
| Nền sáng kể chuyện | `#FBF7F0` · `#F2EADF` | Hồi mở đầu, sinh hoạt đời thường, kết tích cực |
| Nền đêm tập trung | `#161D2F` · `#222D45` | Hồi suy tư, bước ngoặt, phá vỡ sức ì |
| Điểm nhấn san hô & hổ phách | `#FF6B4A` · `#FFB703` | Từ đang đọc (karaoke), đạo cụ phát sáng, điểm nhấn hành động |
| Xanh ngọc & mực đậm | `#2A9D8F` · `#263147` | Nhân vật thứ hai, tiến bộ tích cực, chữ chính sắc nét |

- **BGM mặc định:** `bento_warm` (gợi ý đổi sang `minimal_pad` cho truyện tâm lý sâu, `editorial_pulse` cho chuyện đời sống/công sở, `finance_drive` cho chủ đề tài chính).
- **Giọng đọc đề xuất (`VieNeu-TTS-Rust`):** `tien_dat` / `hai_dang` (nam ấm tự nhiên), `truc_ly` / `ngoc_huyen` (nữ nhẹ nhàng), `thien_minh` (kể chuyện truyền cảm) — hỗ trợ **đa giọng đọc** cho từng nhân vật qua `CAPTIONS[i].voice`.

---

## 5. Cách tái sử dụng cho câu chuyện mới

1. Nhân bản [demo/index.html](demo/index.html) sang `projects/<ten-truyen>/index.html`.
2. Đổi 2 cấu hình nhân vật (`CHAR_A`, `CHAR_B`), danh sách hồi `SCENES`, mảng câu thoại `CAPTIONS` (gắn riêng `voice` cho từng nhân vật nếu muốn đối thoại 2 giọng) và hiệu ứng `EVENTS`.
3. Chạy `vieneu-tts.mjs` trước để lấy mốc thời gian chuẩn, cập nhật `SCENES`/`CAPTIONS`, chạy `readcheck.mjs --aspect both` rồi xuất MP4 `9:16`:

```bash
node core/build-film.mjs vn-story-shorts \
  --aspect 9:16 \
  --voice hai_dang \
  --prosody expressive \
  --out out/vn-story-shorts-9x16.mp4
```
