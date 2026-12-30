# 04 · Vietnamese Satirical Editorial-Cartoon Shorts (`vn-cakhia-shorts`)

**Kế Hoạch Lương Trăm Triệu · Hẹn Thứ Hai Tuần Sau!** · `9:16` chính (hỗ trợ cả `16:9`) · 30 / 60 fps · `editorial_pulse`

Phiên bản **châm biếm – cà khịa có nhân vật thương hiệu cố định & tương tác hành động cao**, sử dụng bộ lõi đồ họa biếm họa báo chí [satire-kit.js](../../core/runtime/satire-kit.js): nét mực đen đậm (`3.8–4.2px`), nền giấy báo chấm halftone, bóng đổ cứng truyện tranh, **gương mặt Host thương hiệu `CAKHIA_MASCOT` xuyên suốt mọi tập** và hệ thống chuyển động 2-khớp (bước đi, chạy lao tới, giật lùi, đập bàn, vỗ vai, giật mic, ném đạo cụ bay).

---

## 1. Quy tắc Thương hiệu Bắt buộc — Giữ 1 Gương mặt Host Cố định (`CAKHIA_MASCOT`)

Để khán giả nhận diện ngay kênh/thương hiệu trong 0.2 giây đầu trên TikTok / Reels / Shorts, **MỌI video dùng style `vn-cakhia-shorts` PHẢI giữ nguyên gương mặt nhân vật Host thương hiệu `CAKHIA_MASCOT` ("Anh Tư Cà Khịa")** nhập trực tiếp từ `/core/runtime/satire-kit.js`:

- **Nhận diện gương mặt thương hiệu (`brandFace: "cakhia_host"`):**
  - Khuôn mặt góc cạnh có bóng râu nhẹ + má lúm cười nhếch mép đặc trưng.
  - Mái tóc đen chải ngược với **1 chỏm tóc xoăn nổi loạn vẩy sọc vàng dạ quang (`brand_tuft`)**.
  - **Kính nửa gọng góc cạnh tròng vàng dạ quang (`brand_shades`)** trễ nhẹ trên sống mũi để luôn thấy rõ **chân mày nhướng cà khịa & ánh mắt liếc sắc lẹm** qua mép trên kính.
  - Áo khoác mực đen, cổ áo vàng nổi bật và **huy hiệu dấu chấm than đỏ `!`** trên ngực.
- **Cách dùng chuẩn khi tạo video mới:**
  - Dùng thẳng `CAKHIA_MASCOT` hoặc gọi `createBrandHost({ shirt: "#..." })` nếu chỉ muốn đổi màu áo theo chủ đề (hàm `createBrandHost` tự động khóa cứng khuôn mặt, chỏm tóc, kính vàng và biểu cảm thương hiệu).
  - Các nhân vật phụ / đối tượng bị cà khịa (Sếp, Đồng nghiệp, Diễn giả, Khách hàng…) dùng cấu hình nhân vật phụ riêng để tạo độ tương phản với Host thương hiệu.

---

## 2. Quy tắc Hành động & Tương tác Liên tục (Chống đứng yên 1 chỗ!)

Tuyệt đối **không để nhân vật đứng cứng 1 tọa độ X và giữ nguyên 1 tư thế suốt cả cảnh**:

1. **Di chuyển thật trong khung hình (`locomotion`):** Kết hợp `lerp` tọa độ `x` với `locomotion: "walk" | "strut" | "run" | "lunge" | "recoil" | "hop"` (chân 2 khớp tự co gối đánh bước) kèm bụi chân `drawDustPuff` và vệt tốc độ `drawMotionTrail`.
2. **Đổi ít nhất 2–3 nhịp hành động trong mỗi hồi:** Ví dụ *bước lại gần → vỗ vai / chọc tay (`reachTo`) → đối phương giật nảy lùi lại (`recoil`) → vỗ tay mỉa mai (`clap_slow`)*.
3. **Tương tác vật lý trực tiếp qua `reachTo` & chuyền/giật đạo cụ:**
   - Truyền `reachTo: { x, y }` (tọa độ vai, mặt hoặc tay của nhân vật kia) để tay nhân vật vươn chạm thật (chìa ví rỗng sát mũi, vỗ vai, giật mic khỏi tay đối phương, chỉ thẳng mặt).
   - Dùng `drawFlyingProp` cho đạo cụ bay vòng cung giữa hai nhân vật (ném bom `DEADLINE`, tung giấy tờ, chuyền đồ) và `drawActionLines` + `impactShake` tại khoảnh khắc va chạm (đập bàn `table_slam`, giật mic, thả mic nảy sàn).

---

## 3. Bố cục khung hình dọc `9:16` (Giữ nguyên gọn sạch)

- **Header (`Y: 150–245`)**: Tiêu đề đậm không chân + gạch đỏ nhấn gọn (không badge `"01/05"`).
- **Sân khấu biếm họa (`Y: 265–1280`)**: Host thương hiệu `CAKHIA_MASCOT` di chuyển và tương tác trực tiếp với nhân vật phụ + đạo cụ thật, kết hợp con dấu đỏ (`drawSatireStamp`) và bong bóng thoại bóng cứng (`drawComicBubble`).
- **Phụ đề karaoke đặt cao (`Y: 1380–1580`, `centerY = H - 430`)**: Cỡ `56px` (`weight 900`), tự tách câu ngắn `3–7 từ/khung`, **không ghi tên nhân vật vào sub**, **không vẽ thanh cam đáy màn hình**.

---

## 4. API chính trong `/core/runtime/satire-kit.js`

1. **`CAKHIA_MASCOT` & `createBrandHost(outfitOverrides)`** — Nhân vật Host thương hiệu bắt buộc.
2. **`drawSatireCharacter(ctx, charCfg, opts)`** — trả về `{ frontHand, backHand, headTop, eyeCenter, chest, shoulder }`:
   - `locomotion`: `stand`, `walk`, `strut`, `run`, `lunge`, `recoil`, `hop`, `slump`.
   - `mood`: `smug`, `wink`, `deadpan`, `side_eye`, `fake_smile`, `rage`, `nervous`, `jaw_drop`, `eyeroll`, `happy`.
   - `pose`: `walk_talk`, `poke`, `shoulder_tap`, `snatch`, `table_slam`, `push_away`, `whisper_roast`, `clap_slow`, `wave_bye`, `arms_crossed`, `double_facepalm`, `smug_point`, `facepalm`, `shrug`, `mic_drop`, `flex`, `offer`, `receive`, `hold`, `phone`, `slump`, `celebrate`, `idle`.
   - `reachTo`: `{ x, y }` tọa độ thế giới để tay trước vươn tới chính xác (2-bone IK).
   - `actionPhase`: `0..1` điều khiển nhịp đập bàn (`table_slam`) hoặc vươn giật đồ (`snatch`).
   - `reaction`: `vein`, `dots`, `sweat_flood`, `question_rain`, `spark_fake`, `shock_bolts`.
3. **Hiệu ứng tương tác & đạo cụ:**
   - `drawDustPuff`, `drawActionLines`, `drawMotionTrail`, `drawFlyingProp`.
   - `drawSatireProp`: `fake_chart`, `megaphone`, `empty_wallet`, `laptop_fire`, `deadline_bomb`, `golden_mic`, `clock_midnight`, `sofa`, `desk`, `phone_buzz`.
   - `drawSatireStamp`, `drawComicBubble`, `drawSatireWordCaptions`.

---

## 5. Giọng đọc, BGM & Lệnh xuất video

- **BGM mặc định:** `editorial_pulse` (tiết tấu nhanh, dí dỏm — có thể đổi sang `finance_drive` cho chủ đề startup/làm giàu).
- **Giọng đọc đề xuất (`VieNeu-TTS-Rust`):** `adam_bua`, `hai_dang`, `tien_dat`.

```bash
node core/build-film.mjs vn-cakhia-shorts \
  --aspect 9:16 \
  --fps 30 \
  --workers 4 \
  --voice adam_bua \
  --prosody expressive \
  --out out/vn-cakhia-shorts-9x16.mp4 \
  --poster out/vn-cakhia-shorts-poster.webp
```
