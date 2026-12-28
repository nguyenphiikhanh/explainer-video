# 05 · Vietnamese 3D Satirical Toy-Diorama Shorts (`vn-cakhia-3d`)

**Kế Hoạch Lương Trăm Triệu 3D · Hẹn Thứ Hai Tuần Sau!** · `9:16` chính (hỗ trợ cả `16:9`) · 30 / 60 fps · `editorial_pulse` · **Three.js 3D**

Phiên bản **3D Three.js** phát triển trực tiếp từ `vn-cakhia-shorts`, sử dụng bộ lõi đồ họa 3D biếm họa kiểu **vinyl-toy + viền mực comic** [satire-3d-kit.js](../../core/runtime/satire-3d-kit.js) kết hợp Three.js r170 (`/docs/vendor/three.module.js`, chạy offline 100%, không cần cài thêm package). Mọi nhân vật, đạo cụ và sân khấu đều là mô hình 3D thật có **bóng đổ mềm (`PCFSoftShadowMap`)**, **ánh sáng studio PBR + ACES Filmic**, **viền mực đen inverted-hull (`BackSide`)**, và **camera 3D di chuyển có chiều sâu**.

---

## 1. So sánh với bản 2D `vn-cakhia-shorts`

| Yếu tố | `vn-cakhia-shorts` (2D Canvas) | `vn-cakhia-3d` (Three.js 3D Diorama) |
| :--- | :--- | :--- |
| **Chất liệu & Rendering** | Nét mực đen 2D trên nền giấy báo halftone | **Mô hình 3D vinyl-toy** có **viền mực đen 3D (`addInkOutline`)**, ánh sáng studio PMREM, **đổ bóng mềm thật** trên bệ sân khấu diorama |
| **Góc máy & Chuyển động** | Camera 2D pan/zoom nhẹ | **Camera phối cảnh 3D thật**: xoay orbit lấy chiều sâu, dolly-in cận cảnh, góc nghiêng Dutch tilt, rung chấn 3D khi đóng con dấu đỏ |
| **Nhân vật biếm họa** | Nhân vật 2D góc nghiêng phẳng | **Rig 3D có khớp tay/chân/đầu/mắt**: góc 3/4 sống động, nhãn cầu xoay theo mục tiêu (`lookAt`), mí mắt lờ đờ 3D, lông mày nhướng bất đối xứng, tóc pompadour bóng gel / tóc bù xù OT, kính 3D & cà vạt nổi |
| **Đạo cụ & Ánh sáng** | Đạo cụ vẽ phẳng 2D | **Đạo cụ 3D tương tác vật lý**: mũi tên biểu đồ 3D đâm xuyên khỏi bảng, loa phóng sóng vòng 3D, ví rỗng có ruồi 3D bay vòng, **laptop bốc cháy phát ánh sáng lửa thật lên mặt nhân vật**, bom `DEADLINE` nổ tia lửa, **mic vàng rơi nảy 3D** kèm vòng sóng chấn động |
| **UI & Phụ đề comic** | Tiêu đề đậm, dấu đỏ đóng cộp, sub karaoke comic | **Giữ nguyên 100% nhận diện cà khịa**: nền halftone/hazard 2D phía sau, bong bóng thoại tự bám tọa độ đầu 3D (`drawTrackedComicBubble`), dấu đỏ & phụ đề karaoke đặt cao (`centerY = H - 430`) |

---

## 2. Kiến trúc khung hình chuẩn `9:16` & `16:9`

- **Lớp 1 (Nền 2D Canvas)**: Giấy báo halftone (`#F4ECD8`) hoặc sân khấu tối (`#11131D`) có dải băng cảnh báo vàng chuyển động.
- **Lớp 2 (Sân khấu Three.js alpha trong suốt)**: Bệ diorama 3D (`office` / `stage_dark` / `couch_room`) + nhân vật & đạo cụ 3D render bằng `world.renderToStage(st)` ghép sắc nét ngay lên nền.
- **Lớp 3 (Comic Overlay 2D)**: Tiêu đề (`Y: 150–245` trên `9:16`), bong bóng thoại bám đầu 3D an toàn trong vùng safe, con dấu đỏ đóng cộp (`drawSatireStamp`), chuyển cảnh flash và phụ đề karaoke đặt cao (`Y: 1380–1580` trên `9:16`, không badge, không thanh đáy).

---

## 3. API chính trong `/core/runtime/satire-3d-kit.js`

1. **`createSatire3DWorld(stage, opts)`**:
   - Tạo WebGLRenderer alpha, `ACESFilmicToneMapping`, `PCFSoftShadowMap`, đèn 3 điểm studio + chế độ `setLightingMode(dark)` và `setCamera({ pos, target, fov, roll, shake, t })`.
   - `world.renderToStage(st)` vẽ khung 3D trực tiếp lên `stage.canvas`; `world.project(st, vec3)` chiếu tọa độ 3D ra 2D.
2. **`createSatire3DDiorama(kind)`**:
   - Bệ sân khấu 3D hoàn chỉnh: `office` (bệ gỗ viền mực, poster `KPI X10!`, chậu cây), `stage_dark` (sân khấu tròn viền neon vàng + vạch hazard xoay + giàn đèn), `couch_room` (thảm tròn xanh ngọc + đồng hồ treo tường `23:59`).
3. **`createSatire3DCharacter(charCfg)`**:
   - Giữ nguyên bộ thuộc tính của `satire-kit.js` (`shirt`, `suit`, `tie`, `hairStyle`, `nose`, `glasses`, `eyeBags`, `accent`) và `rig.update({ x, y, z, scale, yaw, mood, pose, speaking, lookAt, reaction, t })`.
   - Trả về 5 neo tọa độ 3D thật `{ rightHand, leftHand, headTop, eyeCenter, chest }` để gắn đạo cụ 3D vào tay và neo bong bóng thoại 2D.
4. **`createSatire3DProp(kind, opts)`**:
   - Đầy đủ 10 đạo cụ 3D: `fake_chart`, `megaphone`, `empty_wallet`, `desk`, `laptop_fire`, `deadline_bomb`, `golden_mic`, `sofa`, `phone_buzz`, `clock_midnight`.
5. **`drawTrackedComicBubble(st, world, anchorVec3, text, opts)`**:
   - Tự chiếu tọa độ 3D sang 2D và kẹp an toàn trong khung hình để không bao giờ đè lên tiêu đề hay phụ đề.

---

## 4. Giọng đọc, BGM & Lệnh kiểm tra / xuất video

- **BGM mặc định:** `editorial_pulse`
- **Giọng đọc đề xuất (`VieNeu-TTS-Rust`):** `adam_bua`, `hai_dang`, `tien_dat`

```bash
# Kiểm tra Readcheck QA tự động cả 16:9 và 9:16:
node core/render/readcheck.mjs vn-cakhia-3d --aspect both

# Xuất video MP4 9:16 có giọng đọc, Foley và âm lượng chuẩn -14 LUFS:
node core/build-film.mjs vn-cakhia-3d \
  --aspect 9:16 \
  --fps 30 \
  --workers 4 \
  --voice adam_bua \
  --prosody expressive \
  --out out/vn-cakhia-3d-9x16.mp4 \
  --poster out/vn-cakhia-3d-poster.webp
```
