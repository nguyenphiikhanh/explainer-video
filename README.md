# Explainer Video

Công cụ dựng video châm biếm & giải thích tiếng Việt **1080p MP4 (`16:9` & `9:16`)** bằng mã nguồn thuần (`HTML5 Canvas`) — **0% Python**, không tốn phí API video/TTS, chạy hoàn toàn cục bộ trên máy.

---

## Tổng quan kiến trúc

Dự án kết hợp **Node.js**, **Headless Chromium**, **FFmpeg** và **VieNeu-TTS-Rust** để biên dịch một cảnh HTML5 Canvas thành video 1080p hoàn chỉnh kèm giọng đọc tiếng Việt 48 kHz, phụ đề `.srt`, hiệu ứng Foley SFX và nhạc nền chuẩn `-14 LUFS`.

| Thành phần | Công cụ / Module | Ghi chú |
| :--- | :--- | :--- |
| **Dựng hình & QA** | HTML5 2D Canvas + [readcheck.mjs](core/render/readcheck.mjs) | Chạy trực tiếp trên Chromium qua `playwright-core` (`node_modules` ~14 MB). Tự kiểm tra tràn lề, chồng chữ và đứng hình ngay trên pixel canvas. |
| **Giọng đọc TTS** | [vieneu-tts.mjs](core/audio/vieneu-tts.mjs) → **VieNeu-TTS-Rust** | Chạy offline thuần Rust (`48 kHz`, mặc định model `q8` GGUF ~186 MB, ~500 MB RAM CPU). Hỗ trợ **33 giọng 3 miền**, nhân bản giọng (voice clone), đổi nhiều giọng trong 1 video, ngữ điệu/cảm xúc và xuất phụ đề `.srt` khớp từng câu. |
| **BGM, Foley & Mix** | [synth-audio.mjs](core/audio/synth-audio.mjs) + [mix-master.mjs](core/audio/mix-master.mjs) | 100% thuần Node.js (`Float64Array`): tổng hợp 14 hiệu ứng Foley SFX, 6 nền BGM, tự động nén nhạc nền khi có giọng đọc (`-9 dB`) và chuẩn hóa `-14 LUFS` qua FFmpeg `loudnorm`. |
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
├── styles/vn-sarcastic-roast/   # Template châm biếm tiếng Việt (STYLE.md + demo/index.html)
├── skills/explainer-video/      # Skill & tài liệu hướng dẫn cho AI agent
└── docs/                        # Tài liệu kiến trúc (ARCHITECTURE.md)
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

### 2. Build & tải model `VieNeu-TTS-Rust` (chỉ làm 1 lần)

Mã nguồn rút gọn của `VieNeu-TTS-Rust` (~2.6 MB, kèm sẵn danh sách 33 giọng) được đặt trong thư mục [`tts/`](tts/Cargo.toml). Chọn 1 trong 3 cách:

```bash
# Cách 1: tự build trực tiếp ngay trong dự án (cần Rust 1.92+) + tải model q8 (~186 MB)
npm run build:tts
npm run tts:download
```

```bash
# Cách 2 (không cần cài Rust): tải binary dựng sẵn vào ~/.vieneu + tải model q8 (~186 MB)
mkdir -p ~/.vieneu
curl -fL https://github.com/vuisme/VieNeu-TTS-Rust/releases/latest/download/vieneu-linux-x86_64.tar.gz \
  | tar -xz --strip-components=1 -C ~/.vieneu
~/.vieneu/vieneu download --model q8
```

*(macOS / Windows: tải gói tương ứng tại [vuisme/VieNeu-TTS-Rust Releases](https://github.com/vuisme/VieNeu-TTS-Rust/releases/latest), giải nén vào `~/.vieneu` và chạy `vieneu download --model q8`.)*

```bash
# Cách 3 (tuỳ chọn): nối tới server `vieneu serve` / Docker đang chạy sẵn
export VIENEU_SERVER_URL=http://127.0.0.1:8080
```

> Thứ tự tự dò `vieneu`: `VIENEU_BIN` → `tts/target/release/vieneu` → `~/.vieneu/vieneu` → `PATH`. Nếu chưa build/cài `vieneu`, hệ thống vẫn tự fallback sang track câm căn nhịp theo WPM (hoặc truyền `--offline-tts`) để xem trước hình ảnh, chạy QA và test bình thường.

---

## Cách sử dụng

### 1. Xem và chọn giọng đọc (33 giọng 3 miền + giọng nhân bản)

```bash
# Liệt kê toàn bộ 33 giọng dựng sẵn và giọng clone đã lưu
node core/cli.mjs voices

# Lọc theo vùng miền hoặc giới tính
node core/cli.mjs voices --region Nam --gender nu
```

Một số giọng hợp phong cách châm biếm `vn-sarcastic-roast`:
- `adam_bua` *(Bắc · Nam)* — giọng cà khịa tự nhiên, hợp video châm biếm
- `hai_dang` *(Bắc · Nam)* — gọn sắc, rõ chữ
- `truc_ly` / `mai_anh` *(Bắc · Nữ)* — điềm tĩnh / phong cách tin tức
- `thuy_dung` *(Nam · Nữ)* · `quang_son` *(Trung · Nam)*

### 2. Xuất video 1080p hoàn chỉnh bằng 1 lệnh

```bash
# Xuất video 16:9 kèm giọng đọc VieNeu, phụ đề .srt, BGM, Foley SFX và poster WebP
node core/build-film.mjs vn-sarcastic-roast \
  --aspect 16:9 \
  --voice adam_bua \
  --tts-model q8 \
  --prosody expressive \
  --speed 1.06 \
  --out out/roast-16x9.mp4 \
  --poster out/poster.webp

# Hoặc dùng CLI để xuất đồng thời cả 16:9 và 9:16
node core/cli.mjs render vn-sarcastic-roast \
  --aspect both \
  --voice truc_ly \
  --out out/roast.mp4
```

### 3. Xem trước trực tiếp & kiểm tra QA

```bash
# Mở trình xem trước 60fps trên trình duyệt (chuyển nhanh 16:9 <-> 9:16)
npm run serve

# Chạy kiểm tra tràn lề, chồng chữ và chuyển động trên cả 16:9 & 9:16
node core/render/readcheck.mjs vn-sarcastic-roast --aspect both

# Chạy toàn bộ bộ kiểm thử
npm test
```

### 4. Dùng riêng lẻ từng công cụ Audio (TTS đa giọng, Foley, BGM, Mix)

```bash
# Tạo giọng đọc hội thoại nhiều nhân vật + xuất .srt và captions.json
node core/audio/vieneu-tts.mjs \
  --scenes-json '[{"narration":"Vào cửa 0 đồng, ra cửa âm ví.","voice":"adam_bua"},{"narration":"Phễu càng sâu, Thầy càng thương.","voice":"truc_ly","emotion":"vui"}]' \
  --out-wav out/voice.wav \
  --out-srt out/captions.srt \
  --out-json out/captions.json

# Tạo riêng 1 hiệu ứng Foley SFX hoặc nền BGM
node core/audio/synth-audio.mjs --sfx stamp --out out/stamp.wav
node core/audio/synth-audio.mjs --bgm editorial_pulse --duration 24 --out out/bgm.wav

# Trộn giọng đọc + BGM + Foley SFX chuẩn -14 LUFS
node core/audio/mix-master.mjs \
  --duration 24 \
  --bgm editorial_pulse \
  --voice out/voice.wav \
  --events-json '[{"t":0.1,"sfx":"pop"},{"t":2.25,"sfx":"stamp"}]' \
  --out out/mix.wav
```

---

## Template & Tùy biến

- **Template hiện có:** [`vn-sarcastic-roast`](styles/vn-sarcastic-roast/STYLE.md) — phong cách báo châm biếm, gạch bút lông đỏ, phễu 4 tầng và đóng mộc đỏ ([demo/index.html](styles/vn-sarcastic-roast/demo/index.html)).
- **Tùy biến nhanh:** chỉnh kịch bản, phụ đề (`CAPTIONS`), sự kiện âm thanh (`EVENTS`) và dữ liệu từng hồi trong `styles/vn-sarcastic-roast/demo/index.html` (hoặc tạo file HTML mới dùng `ExplainerStage`), sau đó chạy `readcheck.mjs` và `build-film.mjs`.
- **Chi tiết kỹ thuật:** xem thêm [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) và [skills/explainer-video/references/audio-tts-guide.md](skills/explainer-video/references/audio-tts-guide.md).

---

## Giấy phép

Phát hành theo [MIT License](LICENSE). Thành phần `VieNeu-TTS-Rust` trong [`tts/`](tts/LICENSE) phát hành theo [Apache-2.0](tts/LICENSE).
