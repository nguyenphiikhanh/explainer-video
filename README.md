# Explainer Video

Công cụ dựng video kể chuyện, châm biếm, tin tức & tài liệu 2D/3D **1080p MP4 (`16:9` & `9:16`, 30/60 fps)** bằng mã nguồn thuần (`HTML5 Canvas` + `Three.js`) — **0% Python**, không tốn phí API video/TTS, chạy hoàn toàn cục bộ trên máy.

> **Trang tài liệu tương tác (React Docs):** Bản build tĩnh nằm sẵn tại [`docs/index.html`](docs/index.html) (mã nguồn React + Vite tại [`docs-app/`](docs-app/)) — xem live 11 style `9:16 ↔ 16:9`, lọc 33 giọng đọc và copy lệnh nhanh (`npm run serve` rồi mở `http://127.0.0.1:4173/docs/`).

---

## Mục lục

1. [Thư viện 11 Style Demo dựng sẵn](#thư-viện-11-style-demo-dựng-sẵn)
2. [Tổng quan kiến trúc](#tổng-quan-kiến-trúc)
3. [Cài đặt](#cài-đặt)
4. [Cách sử dụng CLI](#cách-sử-dụng-cli)
5. [Hướng dẫn lên kịch bản & âm thanh](#hướng-dẫn-lên-kịch-bản--âm-thanh)
6. [Hướng dẫn tạo Style mới & tùy biến](#hướng-dẫn-tạo-style-mới--tùy-biến)
7. [Sử dụng với Google Antigravity, Claude Code & OpenAI Codex](#sử-dụng-với-google-antigravity-claude-code--openai-codex)
8. [Giấy phép](#giấy-phép)

---

## Thư viện 11 Style Demo dựng sẵn

Toàn bộ 11 style đều hỗ trợ **cả hai tỷ lệ `9:16` và `16:9`**, render xác định theo thời gian và chạy thử trực tiếp bằng `node core/build-film.mjs <style-id> --out out/demo.mp4`.

### 1. Bộ 5 Style Tiếng Việt (Kể chuyện, Cà khịa 2D/3D, Châm biếm & Bản tin)

<table>
  <tr>
    <td align="center" width="33%" valign="top">
      <a href="styles/vn-cakhia-3d/demo/index.html"><img src="docs/cards/vn-cakhia-3d-anim.webp" alt="vn-cakhia-3d" width="220" /></a><br />
      <b><code>vn-cakhia-3d</code></b><br />
      <sub>3D Toy-Diorama Cà khịa · Three.js · <code>9:16</code> / <code>16:9</code></sub><br />
      <sub><a href="styles/vn-cakhia-3d/STYLE.md">STYLE.md</a> · <a href="styles/vn-cakhia-3d/demo/index.html">Demo HTML</a></sub>
    </td>
    <td align="center" width="33%" valign="top">
      <a href="styles/vn-cakhia-shorts/demo/index.html"><img src="docs/cards/vn-cakhia-shorts-anim.webp" alt="vn-cakhia-shorts" width="220" /></a><br />
      <b><code>vn-cakhia-shorts</code></b><br />
      <sub>Biếm họa báo chí Cà khịa 2D · <code>9:16</code> / <code>16:9</code></sub><br />
      <sub><a href="styles/vn-cakhia-shorts/STYLE.md">STYLE.md</a> · <a href="styles/vn-cakhia-shorts/demo/index.html">Demo HTML</a></sub>
    </td>
    <td align="center" width="33%" valign="top">
      <a href="styles/vn-story-shorts/demo/index.html"><img src="docs/cards/vn-story-shorts-anim.webp" alt="vn-story-shorts" width="220" /></a><br />
      <b><code>vn-story-shorts</code></b><br />
      <sub>Kể chuyện tương tác ấm áp · <code>9:16</code> / <code>16:9</code></sub><br />
      <sub><a href="styles/vn-story-shorts/STYLE.md">STYLE.md</a> · <a href="styles/vn-story-shorts/demo/index.html">Demo HTML</a></sub>
    </td>
  </tr>
</table>

<table>
  <tr>
    <td align="center" width="50%" valign="top">
      <a href="styles/vn-sarcastic-roast/demo/index.html"><img src="docs/cards/vn-sarcastic-roast-anim.webp" alt="vn-sarcastic-roast" width="380" /></a><br />
      <b><code>vn-sarcastic-roast</code></b><br />
      <sub>Châm biếm sắc bén, gạch bút đỏ & đóng mộc · <code>16:9</code> / <code>9:16</code></sub><br />
      <sub><a href="styles/vn-sarcastic-roast/STYLE.md">STYLE.md</a> · <a href="styles/vn-sarcastic-roast/demo/index.html">Demo HTML</a></sub>
    </td>
    <td align="center" width="50%" valign="top">
      <a href="styles/vn-news-brief/demo/index.html"><img src="docs/cards/vn-news-brief-anim.webp" alt="vn-news-brief" width="380" /></a><br />
      <b><code>vn-news-brief</code></b><br />
      <sub>Bản tin nhanh giấy sáng, xanh navy + đỏ · <code>16:9</code> / <code>9:16</code></sub><br />
      <sub><a href="styles/vn-news-brief/STYLE.md">STYLE.md</a> · <a href="styles/vn-news-brief/demo/index.html">Demo HTML</a></sub>
    </td>
  </tr>
</table>

### 2. Bộ 6 Style 3D, Tài liệu, Lịch sử & Nghệ thuật quốc tế

<table>
  <tr>
    <td align="center" width="50%" valign="top">
      <a href="styles/fern-3d-crime-room/demo/index.html"><img src="docs/cards/fern-3d-crime-room-anim.webp" alt="fern-3d-crime-room" width="380" /></a><br />
      <b><code>fern-3d-crime-room</code></b><br />
      <sub>Hiện trường 3D isometric phong cách Fern · Three.js · <code>16:9</code> / <code>9:16</code></sub><br />
      <sub><a href="styles/fern-3d-crime-room/STYLE.md">STYLE.md</a> · <a href="styles/fern-3d-crime-room/demo/index.html">Demo HTML</a></sub>
    </td>
    <td align="center" width="50%" valign="top">
      <a href="styles/ai-risk-creature-fable/demo/index.html"><img src="docs/cards/ai-risk-creature-fable-anim.webp" alt="ai-risk-creature-fable" width="380" /></a><br />
      <b><code>ai-risk-creature-fable</code></b><br />
      <sub>Ngụ ngôn thí nghiệm tư duy · Three.js + Cel · <code>16:9</code> / <code>9:16</code></sub><br />
      <sub><a href="styles/ai-risk-creature-fable/STYLE.md">STYLE.md</a> · <a href="styles/ai-risk-creature-fable/demo/index.html">Demo HTML</a></sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%" valign="top">
      <a href="styles/dayone-docu-essay/demo/index.html"><img src="docs/cards/dayone-docu-essay-anim.webp" alt="dayone-docu-essay" width="380" /></a><br />
      <b><code>dayone-docu-essay</code></b><br />
      <sub>Tiểu luận mực đen trắng & điểm nhấn đỏ thẫm · <code>16:9</code> / <code>9:16</code></sub><br />
      <sub><a href="styles/dayone-docu-essay/STYLE.md">STYLE.md</a> · <a href="styles/dayone-docu-essay/demo/index.html">Demo HTML</a></sub>
    </td>
    <td align="center" width="50%" valign="top">
      <a href="styles/infographics-flat-motion/demo/index.html"><img src="docs/cards/infographics-flat-motion-anim.webp" alt="infographics-flat-motion" width="380" /></a><br />
      <b><code>infographics-flat-motion</code></b><br />
      <sub>Infographic phẳng rực rỡ kiểu The Infographics Show · <code>16:9</code> / <code>9:16</code></sub><br />
      <sub><a href="styles/infographics-flat-motion/STYLE.md">STYLE.md</a> · <a href="styles/infographics-flat-motion/demo/index.html">Demo HTML</a></sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%" valign="top">
      <a href="styles/stick-qa-history/demo/index.html"><img src="docs/cards/stick-qa-history-anim.webp" alt="stick-qa-history" width="380" /></a><br />
      <b><code>stick-qa-history</code></b><br />
      <sub>Lịch sử hỏi–đáp người que kiểu History Matters · <code>16:9</code> / <code>9:16</code></sub><br />
      <sub><a href="styles/stick-qa-history/STYLE.md">STYLE.md</a> · <a href="styles/stick-qa-history/demo/index.html">Demo HTML</a></sub>
    </td>
    <td align="center" width="50%" valign="top">
      <a href="styles/teded-editorial-cutout/demo/index.html"><img src="docs/cards/teded-editorial-cutout-anim.webp" alt="teded-editorial-cutout" width="380" /></a><br />
      <b><code>teded-editorial-cutout</code></b><br />
      <sub>Hoạt hình cắt giấy sách tranh kiểu TED-Ed · <code>16:9</code> / <code>9:16</code></sub><br />
      <sub><a href="styles/teded-editorial-cutout/STYLE.md">STYLE.md</a> · <a href="styles/teded-editorial-cutout/demo/index.html">Demo HTML</a></sub>
    </td>
  </tr>
</table>

> Xem bảng chỉ mục ngắn gọn tại [`styles/INDEX.md`](styles/INDEX.md) hoặc mở trang tài liệu React tại [`docs/index.html`](docs/index.html) để chạy live từng demo ngay trên trình duyệt.

---

## Tổng quan kiến trúc

Dự án kết hợp **Node.js**, **Headless Chromium**, **FFmpeg** và **VieNeu-TTS-Rust** để biên dịch một cảnh HTML5 Canvas thành video 1080p hoàn chỉnh kèm giọng đọc tiếng Việt 48 kHz, phụ đề `.srt`, hiệu ứng Foley SFX và nhạc nền chuẩn `-14 LUFS`.

| Thành phần | Công cụ / Module | Ghi chú |
| :--- | :--- | :--- |
| **Dựng hình & QA** | HTML5 2D Canvas + [readcheck.mjs](core/render/readcheck.mjs) | Chạy trực tiếp trên Chromium qua `playwright-core` (`node_modules` ~14 MB). Tự kiểm tra tràn lề, chồng chữ và đứng hình ngay trên pixel canvas. |
| **Giọng đọc TTS** | [vieneu-tts.mjs](core/audio/vieneu-tts.mjs) → **VieNeu-TTS-Rust** | Chạy offline thuần Rust (`48 kHz`, mặc định model `q8` GGUF ~186 MB, ~500 MB RAM CPU). Hỗ trợ **33 giọng 3 miền**, nhân bản giọng, đổi nhiều giọng trong 1 video, ngữ điệu/cảm xúc và xuất `.srt` khớp từng cảnh. |
| **BGM, Foley & Mix** | [synth-audio.mjs](core/audio/synth-audio.mjs) + [mix-master.mjs](core/audio/mix-master.mjs) | 100% thuần Node.js (`Float64Array`): tổng hợp 14 hiệu ứng Foley SFX, 6 nền BGM, tự nén nhạc nền khi có giọng đọc (`-9 dB`) và chuẩn hóa `-14 LUFS` qua FFmpeg `loudnorm`. |
| **Xuất MP4 & WebP** | [render-video.mjs](core/render/render-video.mjs) → **FFmpeg** | Chụp từng khung hình theo thời gian xác định (`window.seekTo(t)`), xuất H.264 MP4, poster WebP và animated WebP. |

```text
Cảnh HTML (16:9 & 9:16, window.seekTo(t))
   ├──► core/render/readcheck.mjs    (Kiểm tra bố cục, chồng chữ & chuyển động trong Chromium)
   ├──► core/audio/vieneu-tts.mjs    (VieNeu-TTS-Rust 48kHz -> voice.wav + captions.srt/json)
   ├──► core/audio/mix-master.mjs    (Node.js BGM + 14 Foley SFX + ducking -9dB -> -14 LUFS)
   └──► core/render/render-video.mjs (Headless Chrome + FFmpeg -> 1080p MP4 + WebP)
```

### Cấu trúc thư mục

```text
explainer-video/
├── core/
│   ├── cli.mjs                  # CLI chính (render, voices, list, studio)
│   ├── build-film.mjs           # Pipeline 1 lệnh: QA -> TTS -> Mix -> MP4
│   ├── audio/
│   │   ├── vieneu-tts.mjs       # Adapter gọi VieNeu-TTS-Rust (worker / HTTP) + xuất SRT
│   │   ├── synth-audio.mjs      # Tổng hợp 14 Foley SFX + 6 BGM bằng Node.js thuần
│   │   ├── mix-master.mjs       # Trộn giọng + BGM + SFX + ducking + -14 LUFS
│   │   └── openspeaker-tts.mjs  # Adapter TTS cloud tùy chọn (ElevenLabs/Vbee/MiniMax)
│   ├── render/                  # Static server, Chromium launcher, readcheck QA, render MP4/WebP
│   ├── runtime/                 # Stage Canvas, camera, chuyển động và bộ vẽ phụ đề
│   ├── mcp/                     # MCP server cho Antigravity / Claude Code
│   └── tests/                   # Bộ kiểm thử tự động (npm test)
├── tts/                         # Mã nguồn rút gọn VieNeu-TTS-Rust (2.6 MB + 33 giọng dựng sẵn)
├── styles/                      # 9 template 2D & 3D (5 style Tiếng Việt + 4 style 3D/Tài liệu quốc tế)
├── docs-app/                    # Mã nguồn trang tài liệu React + Vite (build ra docs/)
├── skills/explainer-video/      # Skill & tài liệu hướng dẫn cho AI agent
└── docs/                        # Bản build tĩnh trang tài liệu React + 9 live demos + preview cards
```

---

## Cài đặt

### 1. Yêu cầu hệ thống
- **Node.js 20+**
- **FFmpeg** (có `libx264`, `libwebp`, `loudnorm`)
- **Google Chrome** hoặc **Chromium** cài sẵn trên máy (tự dò tự động, hoặc đặt biến `CHROME_PATH`)
- **Không cần Python** (không cần NumPy, SciPy, Pillow hay PyTorch).

```bash
cd explainer-video
npm install
```

### 2. Cài đặt `VieNeu-TTS-Rust` & tải model `q8` (bắt buộc để MP4 có giọng đọc)

Mã nguồn rút gọn của `VieNeu-TTS-Rust` (~2.6 MB, kèm sẵn 33 giọng) nằm tại [`tts/`](tts/Cargo.toml). Chọn **1 trong 3 cách** dưới đây (chỉ cần làm 1 lần):

```bash
# Cách 1 (nhanh nhất, không cần cài Rust): tải binary dựng sẵn vào tts/ + tải model q8 (~186 MB)
curl -fL https://github.com/vuisme/VieNeu-TTS-Rust/releases/latest/download/vieneu-linux-x86_64.tar.gz \
  | tar -xz --strip-components=1 -C tts
npm run tts:download
```

*(macOS / Windows: tải gói tương ứng tại [vuisme/VieNeu-TTS-Rust Releases](https://github.com/vuisme/VieNeu-TTS-Rust/releases/latest), giải nén vào `tts/` hoặc `~/.vieneu` rồi chạy `npm run tts:download`.)*

```bash
# Cách 2: tự biên dịch từ mã nguồn trong tts/ (cần Rust 1.92+) + tải model q8
npm run build:tts
npm run tts:download
```

```bash
# Cách 3: nối tới server `vieneu serve` / Docker đang chạy sẵn
export VIENEU_SERVER_URL=http://127.0.0.1:8080
```

> Thứ tự tự dò `vieneu`: `VIENEU_BIN` → `tts/target/release/vieneu` → `tts/vieneu` → `~/.vieneu/vieneu` → `PATH`.
> Nếu chưa cài binary/model mà chạy `build-film.mjs`, lệnh sẽ báo lỗi rõ ràng thay vì âm thầm xuất MP4 không tiếng (muốn cố tình xuất bản câm chỉ có BGM/SFX để test hình ảnh thì thêm `--offline-tts` hoặc `--no-voice`).

---

## Cách sử dụng CLI

### 1. Xem và chọn giọng đọc (33 giọng 3 miền + giọng nhân bản)

```bash
# Xem toàn bộ danh sách 33 giọng dựng sẵn và giọng clone đã lưu
npm run tts:voices

# Lọc thêm theo vùng miền / giới tính / phong cách
npm run tts:voices -- --region Nam
npm run tts:voices -- --gender female
npm run tts:voices -- --style doc_truyen

# Hoặc gọi trực tiếp qua CLI
node core/cli.mjs voices --region Nam --gender female
```

Một số giọng hợp phong cách châm biếm `vn-sarcastic-roast`:
- `adam_bua` *(Bắc · Nam)* — giọng cà khịa tự nhiên, hợp video châm biếm
- `hai_dang` *(Bắc · Nam)* — gọn sắc, rõ chữ
- `truc_ly` / `mai_anh` *(Bắc · Nữ)* — điềm tĩnh / phong cách tin tức
- `thuy_dung` *(Nam · Nữ)* · `quang_son` *(Trung · Nam)*

### 2. Xuất video 1080p có giọng đọc bằng 1 lệnh

```bash
# Xuất video 16:9 kèm giọng đọc VieNeu, phụ đề .srt, BGM, Foley SFX và poster WebP
node core/build-film.mjs vn-sarcastic-roast \
  --aspect 16:9 \
  --fps 30 --workers 4 \
  --voice adam_bua \
  --tts-model q8 \
  --prosody expressive \
  --speed 1.06 \
  --out out/roast-16x9.mp4 \
  --poster out/poster.webp

# Hoặc xuất video dọc 9:16 theo style kể chuyện / cà khịa (hỗ trợ 30fps hoặc 60fps, model q8/base/enhanced)
node core/build-film.mjs vn-cakhia-shorts \
  --aspect 9:16 \
  --fps 30 --workers 4 \
  --voice hai_dang \
  --tts-model enhanced \
  --out out/cakhia-9x16.mp4

# Hoặc dùng CLI để xuất đồng thời cả 16:9 và 9:16
node core/cli.mjs render vn-sarcastic-roast \
  --aspect both \
  --voice truc_ly \
  --out out/roast.mp4
```

### 3. Xem trước trực tiếp, QA & dùng riêng từng công cụ Audio

```bash
# Xem trước 60fps trên trình duyệt (chuyển nhanh 16:9 <-> 9:16)
npm run serve

# Kiểm tra tràn lề, chồng chữ và chuyển động trên cả 16:9 & 9:16
node core/render/readcheck.mjs vn-sarcastic-roast --aspect both

# Chạy toàn bộ bộ kiểm thử
npm test

# Tạo giọng đọc hội thoại nhiều nhân vật + xuất .srt và captions.json
node core/audio/vieneu-tts.mjs \
  --scenes-json '[{"narration":"Vào cửa 0 đồng, ra cửa âm ví.","voice":"adam_bua"},{"narration":"Phễu càng sâu, Thầy càng thương.","voice":"truc_ly","emotion":"vui"}]' \
  --out-wav out/voice.wav \
  --out-srt out/captions.srt \
  --out-json out/captions.json

# Tạo riêng 1 hiệu ứng Foley SFX / BGM và trộn chuẩn -14 LUFS
node core/audio/synth-audio.mjs --sfx stamp --out out/stamp.wav
node core/audio/mix-master.mjs \
  --duration 24 \
  --bgm editorial_pulse \
  --voice out/voice.wav \
  --events-json '[{"t":0.1,"sfx":"pop"},{"t":2.25,"sfx":"stamp"}]' \
  --out out/mix.wav
```

---

## Hướng dẫn lên kịch bản & âm thanh

### 1. Công thức kịch bản giữ chân người xem (20–45 giây)

Chia video thành **4–6 hồi (`SCENES`)**, mỗi hồi **3.5–5.0 giây**:

1. **Hồi 1 — Hook (`0–3.5s`):** Vào thẳng nghịch lý, con số gây sốc hoặc lời hứa quá đà — không mở bài kiểu *"Chào mừng các bạn..."*.
2. **Hồi 2–5 — Phơi bày / Phân tích (mỗi hồi `3.5–5s`):** Mỗi hồi chỉ đưa **1 ý chính + 1 con số hoặc ví dụ cụ thể** (`0đ → 99 triệu`, `xe thuê 2 tiếng chụp 300 ảnh`).
3. **Hồi cuối — Chốt hạ (`3–4s`):** Một câu đúc kết ngắn, sắc, ăn khớp cú đóng mộc (`stamp`) hoặc `sub_drop`.

**Quy tắc viết câu đọc tiếng Việt (`CAPTIONS`):**
- Mỗi câu dài **12–20 chữ** để giọng đọc rơi đúng vào `3.5–4.5s` (tốc độ tự nhiên ~4–4.5 âm tiết/giây).
- Dùng dấu câu (`...`, `?`, `!`, `—`) để `--prosody expressive` tự tạo nhịp khựng và nhấn giọng.
- Hỗ trợ tag biểu cảm/ngắt nghỉ của `VieNeu-TTS-Rust` ngay trong lời thoại: `[cười]`, `[thở dài]`, `[hắng giọng]`, `[nghỉ 0.5s]` *(nếu muốn đọc nguyên văn dấu ngoặc vuông thì viết `\[như thế này]`)*.

### 2. Khai báo kịch bản, đa giọng đọc & Foley trong file HTML

Trong file cảnh (tham khảo [styles/vn-sarcastic-roast/demo/index.html](styles/vn-sarcastic-roast/demo/index.html)), khai báo `SCENES`, `CAPTIONS` và `EVENTS`. `build-film.mjs` sẽ tự đọc `CAPTIONS` (khớp đúng từng mốc `start`) để sinh giọng đọc từng hồi:

```js
const SCENES = [
  { id: "hook", title: "Mở màn", start: 0.0, end: 4.0 },
  { id: "twist", title: "Sự thật", start: 4.0, end: 8.5 },
  { id: "verdict", title: "Chốt hạ", start: 8.5, end: 12.0 },
];

// Có thể gắn riêng voice / emotion / speed cho từng hồi để tạo hội thoại nhiều nhân vật
const CAPTIONS = [
  { start: 0.15, end: 3.85, voice: "adam_bua", text: "Công ty bảo anh em là gia đình. Nghe ấm lòng chưa?" },
  { start: 4.15, end: 8.35, voice: "truc_ly", emotion: "vui", text: "OT cuối tuần không lương — vì gia đình ai lại tính tiền." },
  { start: 8.65, end: 11.85, voice: "adam_bua", text: "Cắt thưởng cuối năm: chúc cả nhà giữ vững tinh thần!" },
];

const EVENTS = [
  { t: 0.1, sfx: "pop", gain: 0.7 },
  { t: 4.0, sfx: "paper_flip", gain: 0.75 },
  { t: 8.5, sfx: "whoosh", gain: 0.72 },
  { t: 10.8, sfx: "stamp", gain: 0.95 },
];

const stage = new ExplainerStage({
  id: "my-roast",
  title: "Gia Đình Công Sở",
  duration: 12,
  fps: 30,
  bgm: "editorial_pulse",
  captions: CAPTIONS,
  events: EVENTS,
});
stage.meta.narration = CAPTIONS.map((c) => c.text).join(" ");
```

### 3. Danh sách Foley SFX & BGM sẵn có

- **14 Foley SFX (`core/audio/synth-audio.mjs`):** `whoosh` (chuyển cảnh), `pop` (bật thẻ/icon), `click` (bấm UI), `keystroke` (gõ phím), `marker` (gạch bút lông), `riser` (tăng kịch tính), `sub_drop` (dập bass/twist), `chime` (thông báo/số đẹp), `radar_ping` (quét/soi), `paper_flip` (lật báo), `data_tick` (nhảy số liệu), `glitch` (nhiễu lỗi), `shutter` (chụp ảnh), `stamp` (đóng mộc đỏ).
- **6 nền BGM (`bgm`):** `editorial_pulse` (báo châm biếm/giải thích), `bento_warm` (hiện đại tươi sáng), `finance_drive` (tài chính/tốc độ), `cyber_grid` (công nghệ/AI), `docu_drone` (điều tra/căng thẳng), `minimal_pad` (tối giản/chiêm nghiệm), hoặc `none`.

*(Xem chi tiết thêm tại [skills/explainer-video/references/director-playbook.md](skills/explainer-video/references/director-playbook.md) và [skills/explainer-video/references/audio-tts-guide.md](skills/explainer-video/references/audio-tts-guide.md).)*

---

## Hướng dẫn tạo Style mới & tùy biến

### 1. Cấu trúc một Style

Mỗi style nằm trong `styles/<ten-style>/` gồm đúng 3 file:

```text
styles/my-custom-style/
├── style.json         # Metadata: id, tên, bảng màu palette, bgm mặc định, supports: ["16:9", "9:16"]
├── STYLE.md           # Tài liệu mỹ thuật, nhịp dựng và quy ước kịch bản (để người & AI agent đọc)
└── demo/
    └── index.html     # File cảnh HTML5 Canvas mẫu chạy được cả 16:9 và 9:16
```

### 2. Quy trình tạo Style mới (4 bước)

Tham khảo trực tiếp template chuẩn [styles/vn-sarcastic-roast/STYLE.md](styles/vn-sarcastic-roast/STYLE.md) và [styles/vn-sarcastic-roast/demo/index.html](styles/vn-sarcastic-roast/demo/index.html):

```bash
# Bước 1: Nhân bản từ template mẫu vn-sarcastic-roast
cp -R styles/vn-sarcastic-roast styles/vn-tech-explain

# Bước 2: Chỉnh sửa style.json (đổi id, title, palette, bgm), STYLE.md và demo/index.html

# Bước 3: Xem trước live 60fps & kiểm tra tự động tràn lề / chồng chữ cả 16:9 và 9:16
npm run serve
node core/render/readcheck.mjs vn-tech-explain --aspect both

# Bước 4: Xuất thử MP4 có giọng đọc
node core/build-film.mjs vn-tech-explain --voice hai_dang --out out/tech-explain.mp4
```

### 3. 4 nguyên tắc bắt buộc khi viết cảnh Canvas

1. **Thuần xác định theo thời gian `t`:** Hàm `stage.start((t, st) => { ... })` phải trả về đúng 1 khung hình duy nhất với mỗi giá trị `t`. **Tuyệt đối không dùng `Math.random()` hay `Date.now()`** — hãy dùng `createRng(seed)` và `noise2D(x, y, seed)` từ `core/runtime/motion.js`.
2. **Tự co giãn cả `16:9` và `9:16`:** Luôn dựa vào `st.isPortrait`, `st.W`, `st.H` và vùng an toàn `st.safe` (`left`, `right`, `top`, `bottom`, `w`, `h`) thay vì hardcode tọa độ pixel cố định.
3. **Đăng ký chữ để QA tự động:** Vẽ mọi tiêu đề, số liệu, nhãn, phụ đề bằng `st.drawText(...)`, `st.drawParagraph(...)`, `st.drawChip(...)` và `drawStyledCaptions(...)` (từ `core/runtime/cinema.js`) để `readcheck.mjs` tự phát hiện tràn khung và chồng chữ.
4. **Chống cảm giác slide tĩnh:** Dùng `st.useCamera({ zoom, x, y, shake, t }, () => { ... })`, chuyển động lò xo `spring()`, `Easing` và chuyển cảnh `drawCutTransition(...)` ở các mốc đổi hồi.

> **Lưu ý:** Bộ test mặc định [run-all-tests.mjs](core/tests/run-all-tests.mjs) hiện kiểm tra số lượng style đang là `1` (`vn-sarcastic-roast`). Khi thêm style mới vào `styles/`, hãy cập nhật số lượng kiểm tra tương ứng trong `testStylesCatalogAndDeterminism()` (hoặc đặt dự án lẻ ngoài thư mục `styles/` rồi truyền đường dẫn trực tiếp `node core/build-film.mjs path/to/index.html --out out/video.mp4`).

---

## Sử dụng với Google Antigravity, Claude Code & OpenAI Codex

Repo đã đóng gói sẵn skill ([skills/explainer-video/SKILL.md](skills/explainer-video/SKILL.md)), hướng dẫn agent ([AGENTS.md](AGENTS.md)), plugin manifest ([plugin.json](plugin.json)) và MCP server ([core/mcp/server.mjs](core/mcp/server.mjs)).

### 1. Kết nối vào từng công cụ

#### Google Antigravity
Cài trực tiếp repo làm plugin (tự nạp Skill, nút mở side-pane **Explainer Studio** qua [mcp_config.json](mcp_config.json) và quy trình tạo video):

```bash
cd explainer-video
agy plugin install .
```

Hoặc mở trực tiếp thư mục `explainer-video` trong Antigravity — agent sẽ tự đọc `AGENTS.md` và `skills/explainer-video/SKILL.md`.

#### Claude Code
Gắn skill vào thư mục skills của Claude Code (và tuỳ chọn thêm MCP server để duyệt style):

```bash
cd explainer-video
mkdir -p ~/.claude/skills
ln -s "$PWD/skills/explainer-video" ~/.claude/skills/explainer-video

# (Tuỳ chọn) Thêm MCP Explainer Studio
claude mcp add explainer-studio -- node "$PWD/core/mcp/server.mjs"
```

#### OpenAI Codex (và Cursor)
Gắn skill vào `~/.codex/skills` và nối trực tiếp MCP Server vào Codex CLI:

```bash
cd explainer-video
mkdir -p ~/.codex/skills
ln -s "$PWD/skills/explainer-video" ~/.codex/skills/explainer-video

# Nối MCP server vào Codex CLI (list_explainer_styles, get_style_spec, list_voices, measure_tts_timing, validate_scene_html, submit_scene_html)
codex mcp add explainer_video_studio -- node "$PWD/core/mcp/server.mjs"
```

#### Mini Studio Web UI (Codex + MCP · Stream MP4 không lưu trên server)
Chạy giao diện Mini Studio trên trình duyệt để chọn **33 giọng đọc** (có nghe thử), chọn **9 style**, nhập nội dung kịch bản và stream trực tiếp video **MP4 (`+faststart`)** về trình duyệt (0 file lưu trên server):

```bash
cd explainer-video

# 1. Tạo Access Key đăng nhập (mỗi key chỉ được đăng nhập 1 lần trên 1 máy)
npm run studio:key:create -- --admin --label "Admin"   # Key Admin (mở khoá 60 FPS & 4 luồng render)
npm run studio:key:create -- --label "Khách A"         # Key thường (tối đa 30 FPS & 2 luồng)

# 2. Chạy Mini Studio (mặc định http://127.0.0.1:4177)
npm run studio

# Hoặc chạy chế độ production tối ưu cho VPS 2 vCPU / 12 GB RAM:
FFMPEG_PRESET=veryfast STUDIO_MAX_CONCURRENT=1 STUDIO_HOST=0.0.0.0 STUDIO_PORT=4177 npm run studio
```

**Quản lý Access Key đăng nhập Mini Studio** (lưu mã hoá SHA-256 tại `.studio/keys.json`, không commit lên Git):

```bash
# Tạo key mới (tuỳ chọn --admin, nhãn người dùng và số ngày hết hạn)
npm run studio:key:create -- --admin --label "Admin"   # Quyền Admin: mở khoá 60 FPS & 4 luồng render
npm run studio:key:create -- --label "Khách A" --days 30

# Xem danh sách các key đang hoạt động (chưa dùng + đang đăng nhập)
npm run studio:key:list
npm run studio:key:list -- --signed-in   # Chỉ xem các key đang có phiên đăng nhập
npm run studio:key:list -- --all         # Xem cả key đã đăng xuất / hết hạn

# Xoá / thu hồi key theo ID hoặc chuỗi key (đăng xuất ngay lập tức không cần restart server)
npm run studio:key:delete -- k_a1b2c3d4
```

**Cơ chế bảo mật & vận hành Mini Studio:**
- **Khoá 1 máy / 1 lần đăng nhập:** Mỗi Access Key chỉ cho phép đăng nhập **1 lần duy nhất**. Ngay lần đăng nhập đầu tiên, server cấp cookie `HttpOnly` gắn chặt với trình duyệt đó và đánh dấu key đã sử dụng — nếu đem key sang máy/trình duyệt khác nhập lại sẽ bị từ chối (`403`). Xoá key bằng `studio:key:delete` sẽ lập tức thu hồi phiên đang mở.
- **Hàng đợi & báo bận trực tiếp:** Mặc định chỉ chạy 1 tiến trình render cùng lúc (`STUDIO_MAX_CONCURRENT=1`). Khi có người đang render, mọi tab đang mở lập tức hiện banner báo bận và tự động xếp yêu cầu mới vào hàng đợi (cập nhật thứ tự `#1`, `#2` theo thời gian thực).
- **Không lưu file trên server:** Mini Studio chạy `codex exec --ephemeral --sandbox read-only --json` nối kèm MCP `explainer_video_studio`, render trong RAM (`/dev/shm`), stream MP4 thẳng về trình duyệt (`?consume=1`) và giải phóng 100% RAM server ngay khi phát xong.

### 2. Prompt mẫu để ra lệnh cho Agent

**Tạo video châm biếm 16:9 YouTube từ chủ đề mới:**
```text
Dùng skill explainer-video theo style vn-sarcastic-roast, hãy lên kịch bản 6 hồi dài 24 giây (16:9) châm biếm "văn hóa OT công sở không lương", xuất ra thư mục projects/ot-cong-so/index.html. Chạy readcheck cả 16:9 và 9:16 đến khi pass, rồi render MP4 có giọng đọc VieNeu (--voice adam_bua --prosody expressive) vào out/ot-16x9.mp4.
```

**Tạo Short 9:16 TikTok / Reels đối đáp 2 giọng đọc:**
```text
Dùng explainer-video (style vn-sarcastic-roast) tạo video dọc 9:16 dài 24 giây bóc phốt trend "khởi nghiệp AI chỉ cần 1 prompt". Gán giọng adam_bua cho lời dẫn cà khịa và truc_ly cho lời phản biện trong CAPTIONS, chạy readcheck QA và xuất out/ai-roast-9x16.mp4.
```

**Yêu cầu Agent tạo hẳn một Style mới:**
```text
Dựa theo cấu trúc của styles/vn-sarcastic-roast, hãy tạo một style mới tên styles/vn-news-brief (phong cách bản tin nhanh nền giấy sáng, bảng màu xanh navy + đỏ nhấn, dùng bgm finance_drive) gồm đủ style.json, STYLE.md và demo/index.html hỗ trợ 16:9 & 9:16. Chạy readcheck và render thử với giọng mai_anh.
```

---

## Giấy phép

Phát hành theo [MIT License](LICENSE). Thành phần `VieNeu-TTS-Rust` trong [`tts/`](tts/LICENSE) phát hành theo [Apache-2.0](tts/LICENSE).
