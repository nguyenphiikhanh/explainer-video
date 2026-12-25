# 04 · Vietnamese Satirical Editorial-Cartoon Shorts (`vn-cakhia-shorts`)

**Kế Hoạch Lương Trăm Triệu · Hẹn Thứ Hai Tuần Sau!** · `9:16` chính (hỗ trợ cả `16:9`) · 30 / 60 fps · `editorial_pulse`

Phiên bản **châm biếm – cà khịa** phát triển từ `vn-story-shorts`, sử dụng bộ lõi đồ họa biếm họa báo chí [satire-kit.js](../../core/runtime/satire-kit.js): nét mực đen đậm (`3.5–4.2px`), nền giấy báo chấm halftone, bóng đổ cứng kiểu truyện tranh, nhân vật phóng đại biểu cảm cà khịa cùng kho đạo cụ châm biếm đặc trưng (ví rỗng bay ruồi, biểu đồ vẽ tay bay lên trời, laptop bốc cháy, bom deadline, con dấu đỏ đóng cộp).

---

## 1. Khác biệt cốt lõi so với `vn-story-shorts`

| Yếu tố | `vn-story-shorts` (Kể chuyện ấm áp) | `vn-cakhia-shorts` (Châm biếm – Cà khịa) |
| :--- | :--- | :--- |
| **Nét vẽ & Chất liệu** | Nét mềm, đổ bóng mờ ấm trên giấy kem (`#FBF7F0`) | **Nét mực đen đậm (`#111827`, `4px`)**, nền giấy báo **halftone** (`#F4ECD8`), **bóng đổ cứng kiểu comic** |
| **Bảng màu nhấn** | San hô ấm (`#FF6B4A`) · Hổ phách (`#FFB703`) · Ngọc (`#2A9D8F`) | **Vàng dạ quang (`#FACC15`)** · **Đỏ cảnh báo (`#EF4444`)** · **Mực đen tuyền (`#111827`)** |
| **Nhân vật** | Dễ thương, thân thiện, mắt tròn hiền | **Biếm họa phóng đại**: lông mày nhướng cà khịa (`smug`), mắt liếc ngang (`side_eye`), mí mắt lờ đờ (`deadpan`), bọng mắt OT (`eyeBags`), cà vạt quá khổ/xộc xệch, mũi khoằm/dài |
| **Động tác & FX** | Vỗ vai, trao quà, ôm, đập tay | **`facepalm` (vỗ trán bất lực)**, **`smug_point` (chỉ tay diễn giả)**, **`shrug` (nhún vai)**, **`mic_drop` (thả mic)**, gân máu nổ (`vein`), dấu đỏ đóng cộp (`drawSatireStamp`) |
| **Đạo cụ đặc trưng** | Sách, ly cà phê, chậu cây, hộp quà | **Ví rỗng bay ruồi (`empty_wallet`)**, **biểu đồ vẽ bay khỏi khung (`fake_chart`)**, **laptop bốc cháy (`laptop_fire`)**, **bom `DEADLINE` (`deadline_bomb`)**, **loa phóng thanh (`megaphone`)** |
| **Phụ đề karaoke** | Hộp kính tối bo mềm, viên sáng hổ phách | Hộp mực đen viền **vàng dạ quang**, bóng cứng đỏ; **từ đang đọc nghiêng nhẹ kiểu comic**, tự bật **đỏ gắt** với con số & câu cảm thán (`!`, `?`) |

---

## 2. Kiến trúc khung hình dọc `9:16` (Giữ nguyên bố cục gọn sạch)

- **Header (`Y: 150–245`)**: Tiêu đề đậm không chân + gạch đỏ nhấn gọn (không badge `"01/05"`).
- **Sân khấu biếm họa (`Y: 265–1280`)**: Nhân vật cà khịa tương tác trực tiếp với đối phương và đạo cụ thật, kết hợp con dấu đỏ (`drawSatireStamp`) và bong bóng thoại bóng cứng (`drawComicBubble`).
- **Phụ đề karaoke đặt cao (`Y: 1380–1580`, `centerY = H - 430`)**: Cỡ `56px` (`weight 900`), tự tách câu ngắn `3–7 từ/khung`, **không ghi tên nhân vật vào sub**, **không vẽ thanh cam đáy màn hình**.

---

## 3. API chính trong `/core/runtime/satire-kit.js`

1. **`drawSatireCharacter(ctx, charCfg, opts)`** — trả về `{ frontHand, backHand, headTop, eyeCenter, chest }`:
   - `charCfg`: `shirt`, `suit` (vest sếp/diễn giả có cà vạt to), `tie`, `hairStyle` (`pompadour`, `messy`, `bald_shine`, `bob`, `parted`), `nose` (`hooked`, `long`, `round`), `eyeBags`, `glasses`, `accent`.
   - `mood`: `smug`, `deadpan`, `side_eye`, `fake_smile`, `rage`, `nervous`, `jaw_drop`, `eyeroll`, `happy`.
   - `pose`: `smug_point`, `facepalm`, `shrug`, `mic_drop`, `flex`, `side_lean`, `offer`, `receive`, `hold`, `phone`, `slump`, `celebrate`, `idle`.
   - `reaction`: `vein` (nổ gân), `dots` (`...` cạn lời), `sweat_flood` (mồ hôi chảy ròng), `question_rain` (`???`), `spark_fake`.
2. **`drawSatireProp(ctx, kind, x, y, opts)`**:
   - `fake_chart`, `megaphone`, `empty_wallet`, `laptop_fire`, `deadline_bomb`, `golden_mic`, `clock_midnight`, `sofa`, `desk`, `phone_buzz`.
3. **`drawSatireStamp(st, text, x, y, opts)`**:
   - Đóng cộp con dấu đỏ nghiêng có lực nảy (`"ẢO TƯỞNG"`, `"HẸN THỨ HAI"`, `"NÓI HAY LÀM ĐÂU?"`, `"LƯƠNG 5 CỦ"`…).
4. **`drawSatireWordCaptions(st, t, cues)`**:
   - Phụ đề karaoke kiểu comic đặt cao, tự bật đỏ nhấn mạnh cho số liệu và câu cà khịa.

---

## 4. Giọng đọc, BGM & Lệnh xuất video

- **BGM mặc định:** `editorial_pulse` (tiết tấu nhanh, dí dỏm — có thể đổi sang `finance_drive` cho chủ đề startup/làm giàu/bán khóa học).
- **Giọng đọc đề xuất (`VieNeu-TTS-Rust`):** `adam_bua` (giọng châm biếm cà khịa đặc trưng), `hai_dang` (sắc nét, lanh lợi), `tien_dat` (tỉnh bơ dí dỏm).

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
