# 03 · Vietnamese Interactive Storytelling Shorts (`vn-story-shorts`)

**Quy Tắc 2 Phút · Chuyện Nhỏ Đổi Thói Quen** · `9:16` chính (hỗ trợ cả `16:9`) · 30 / 60 fps · `bento_warm`

Style kể chuyện đa chủ đề thiết kế ưu tiên cho khung hình dọc **`9:16` (TikTok / YouTube Shorts / Reels)** — xây dựng trên thư viện dùng chung [story-kit.js](../../core/runtime/story-kit.js) với **nhân vật 2D có khớp tay/chân và ánh mắt dõi theo (`lookAt`)**, **đồ vật/sự vật minh họa trực quan xuất hiện thật trong cảnh**, **bối cảnh sống động** và **phụ đề chạy từng từ cỡ lớn đặt cao**.

---

## 1. Ba nguyên tắc vàng bắt buộc khi dựng truyện bằng `vn-story-shorts`

1. **Vẽ đồ vật thật — KHÔNG thay bằng ô chữ (Object-First):**
   - Mọi sự vật, đồ vật xuất hiện trong lời thoại (sách, ly cà phê, laptop, đôi giày, thùng xốp, chuối, trứng, sổ ghi chép, đôi tất, lọ muối vừng, ổ bánh mì, chậu cây, ghế sofa, ô cửa sổ nắng/mưa…) **bắt buộc phải được vẽ minh họa trực quan** bằng `drawProp(...)` trong `story-kit.js` hoặc vẽ bổ sung bằng Canvas 2D — **không** rút gọn thành khung chữ nhật chỉ ghi tên món đồ.
2. **Nhân vật phải tương tác liên tục (Interaction-First):**
   - `drawStoryCharacter(...)` trả về tọa độ thế giới thực `{ frontHand, backHand, headTop, chest, shoulder, eyeCenter }`.
   - Luôn gắn đạo cụ **trực tiếp vào tay nhân vật** (`frontHand`), làm chuyển động **trao đồ từ tay người này sang tay người kia**, **vỗ vai (`pat`)**, **đập tay (`highfive`)**, **ôm (`hug`)**, **ngả người trên sofa (`slump`)**, **quỳ xuống (`kneel`)**, **đẩy vật thể (`push`)**, kèm **ánh mắt dõi theo đối phương/đồ vật (`lookAt`)** và **biểu cảm phụ (`reaction`: `sweat`, `sigh`, `idea`, `heart`, `spark`, `shock`)**.
3. **Bối cảnh có không gian sống (Grounded Stage):**
   - Dùng `drawStoryEnvironment(st, { kind: "room" | "park" | "night_stage", windowTime })` (hoặc vẽ không gian riêng của câu chuyện như phòng bệnh, tiệm bánh, ngã tư mưa) để nhân vật đứng trên sàn nhà/đường phố thật có ánh sáng, cửa sổ, nội thất — không để nhân vật lơ lửng trên nền trống.

---

## 2. Kiến trúc khung hình dọc `9:16` (Gọn sạch cho TikTok / Shorts / Reels)

| Vùng màn hình (`9:16`) | Tọa độ `Y` | Nội dung |
| :--- | :--- | :--- |
| **Header tiêu đề gọn** | `150 – 250` | Chỉ gồm tiêu đề lớn + gạch nhấn ngắn (không đặt badge `"CHUYỆN NGẮN 01/05"` rườm rà) |
| **Sân khấu nhân vật, đồ vật & bối cảnh** | `265 – 1280` | Phòng/công viên/đường phố thật, nhân vật tương tác tay-mắt-đạo cụ và hiệu ứng vật lý (`drawConfettiBurst`, `drawRainOverlay`) |
| **Phụ đề chạy từng từ (Cỡ lớn, đặt cao)** | **`1380 – 1580`** | Phụ đề karaoke chữ to (`56px`, `weight 900`), tách câu ngắn `3–7 từ/khung`, không ghi tên nhân vật vào sub, để trống mép dưới (không vẽ thanh cam chia cảnh) |

---

## 3. Thư viện dùng chung `/core/runtime/story-kit.js`

Mọi câu chuyện mới chỉ cần `import` trực tiếp từ `/core/runtime/story-kit.js`:

### 3.1. Bộ nhân vật tương tác (`drawStoryCharacter`)
- **Ngoại hình tùy biến:** `hairStyle` (`parted`, `bob`, `bun`), `elder` (tóc bạc + dáng khom nhẹ), `glasses`, `apron` (tạp dề thợ bánh/bán hàng), `shirt`, `collar`, `pants`, `skin`, `accent`.
- **9 sắc thái cảm xúc (`mood`):** `calm`, `happy`, `worried`, `surprised`, `thoughtful`, `determined`, `angry`, `teary` (rơi nước mắt động), `tired`.
- **18 tư thế tương tác (`pose`):** `idle`, `walk`, `run`, `sit`, `slump`, `kneel`, `overwhelmed`, `offer`, `receive`, `hold`, `carry`, `phone`, `point`, `push`, `pat`, `highfive`, `hug`, `celebrate`.
- **Khớp 2 đốt & gắn đạo cụ:** Khớp khuỷu tay & đầu gối tự động giải theo tư thế; trả về `{ frontHand, backHand, headTop, chest, shoulder, eyeCenter }` để gắn trực tiếp sách, ly nước, đồng hồ, điện thoại hoặc điểm chạm high-five/confeti.
- **Dõi mắt (`lookAt: { x, y }`) & Biểu cảm phụ (`reaction`):** `sweat`, `idea`, `spark`, `heart`, `sigh`, `shock`.

### 3.2. Thư viện đồ vật dựng sẵn (`drawProp`)
- **Sinh hoạt & làm việc:** `sofa`, `desk`, `window` (`day`/`sunset`/`rain`/`night`), `laptop`, `phone` (`ringing`), `coffee_mug` (có khói bốc lên), `open_book` (lật trang động), `book_stack`, `stopwatch`.
- **Đời sống & phát triển:** `sneakers`, `plant_pot` (tự lớn và nở hoa theo `progress: 0..1`), `trophy`, `foam_box`, `cardboard_box`, `bread_loaf`, `honey_jar`, `money_bill`.
- **Mở rộng theo câu chuyện:** Khi kịch bản có đồ vật đặc thù chưa có sẵn trong `drawProp` (ví dụ: nải chuối, ổ bánh mì nướng lò, đôi tất len, giường bệnh có chai truyền nước…), hãy vẽ thêm hàm prop minh họa trực quan trong file câu chuyện theo cùng phong cách nét gọn & đổ bóng ấm của `story-kit.js`.

### 3.3. Phụ đề karaoke nâng cao (`drawStoryWordCaptions`)
- Tự tách mệnh đề tự nhiên theo dấu câu (`,`, `.`, `!`, `?`, `:`, `—`), không tách lẻ `“Ừ...`, giữ trọn phép tính (`50.000 × 365 = 18.250.000`) và ngày tháng (`14/3`, `12/10`).
- Đặt cao tại `y = H - 430` (`9:16`) và `y = H - 154` (`16:9`), cỡ chữ `56px` (`9:16`) / `46px` (`16:9`), không có nhãn tên nhân vật.

---

## 4. Quy trình dựng câu chuyện mới & xuất 60 fps

1. Tạo thư mục `projects/<ten-truyen>/` với `scenes.json` (từng câu thoại nguyên văn, có thể gán nhiều giọng `tien_dat`, `truc_ly`, `hai_dang`, `thuc_doan`…).
2. Chạy `node core/audio/vieneu-tts.mjs --scenes-json ...` trước để khóa mốc thời gian từng câu.
3. Tạo `projects/<ten-truyen>/index.html` import từ `/core/runtime/story-kit.js`, đảm bảo **mỗi hồi đều có đồ vật thật + tương tác nhân vật rõ ràng**.
4. Chạy `node core/render/readcheck.mjs projects/<ten-truyen>/index.html --aspect both` cho tới khi `"passed": true`.
5. Trộn master `-14 LUFS` và render MP4 `9:16` (hỗ trợ **60 fps** song song cực nhanh qua `--workers 4`):

```bash
node core/render/render-video.mjs projects/<ten-truyen>/index.html \
  --aspect 9:16 \
  --fps 60 \
  --workers 4 \
  --audio projects/<ten-truyen>/mix.wav \
  --out out/<ten-truyen>-9x16.mp4 \
  --poster out/<ten-truyen>-poster.webp
```
