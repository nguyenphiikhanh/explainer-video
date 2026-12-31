import React, { useState, useEffect } from "react";
import Sidebar from "./components/Sidebar.jsx";
import StyleGallery from "./components/StyleGallery.jsx";
import VoiceExplorer from "./components/VoiceExplorer.jsx";
import CodeBlock from "./components/CodeBlock.jsx";
import { NAV_SECTIONS, STYLES_CATALOG, BGM_LIST, FOLEY_SFX, AGENT_PROMPTS } from "./data/docsData.js";

export default function App() {
  const [activeId, setActiveId] = useState("overview");
  const [theme, setTheme] = useState("light");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [installTab, setInstallTab] = useState("prebuilt");

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length > 0) setActiveId(visible[0].target.id);
      },
      { rootMargin: "-18% 0px -65% 0px", threshold: 0.05 }
    );
    NAV_SECTIONS.forEach((s) => {
      const el = document.getElementById(s.id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, []);

  return (
    <div className="docs-shell">
      <header className="mobile-bar">
        <button
          type="button"
          className="menu-btn"
          onClick={() => setSidebarOpen((v) => !v)}
          aria-label="Mở mục lục"
        >
          ☰ Mục lục
        </button>
        <span className="mobile-title">Explainer Video Docs</span>
        <button
          type="button"
          className="menu-btn"
          onClick={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
        >
          {theme === "dark" ? "☀" : "☾"}
        </button>
      </header>

      <Sidebar
        activeId={activeId}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <main className="docs-main">
        {/* ======================== 01 · TỔNG QUAN ======================== */}
        <section id="overview" className="doc-section hero-section">
          <div className="kicker">Tài liệu dự án · 0% Python · Chạy cục bộ 100%</div>
          <h1 className="hero-title">Explainer Video Studio</h1>
          <p className="hero-lead">
            Hệ thống dựng video kể chuyện, châm biếm, bản tin &amp; phim tài liệu <strong>2D/3D 1080p MP4</strong> (
            <code>9:16</code> &amp; <code>16:9</code>, 30/60 fps) bằng mã nguồn thuần <strong>HTML5 Canvas + Three.js</strong>, tích hợp sẵn giọng đọc tiếng Việt <strong>VieNeu-TTS-Rust 48 kHz</strong> và trộn âm thanh chuẩn <code>-14 LUFS</code>.
          </p>

          <div className="stat-grid">
            <div className="stat-card">
              <div className="stat-val">{STYLES_CATALOG.length}</div>
              <div className="stat-label">Style Demo 2D &amp; 3D</div>
            </div>
            <div className="stat-card">
              <div className="stat-val">33</div>
              <div className="stat-label">Giọng đọc 3 miền</div>
            </div>
            <div className="stat-card">
              <div className="stat-val">0%</div>
              <div className="stat-label">Không cần Python</div>
            </div>
            <div className="stat-card">
              <div className="stat-val">60 fps</div>
              <div className="stat-label">Render song song 4 luồng</div>
            </div>
          </div>

          <h2 className="sub-heading">Luồng xử lý từ mã cảnh đến video MP4</h2>
          <div className="pipeline-grid">
            <div className="pipe-step">
              <span className="pipe-num">1</span>
              <h3>Kịch bản &amp; Giọng đọc</h3>
              <p>
                <code>core/audio/vieneu-tts.mjs</code> gọi <strong>VieNeu-TTS-Rust</strong> tổng hợp giọng 48 kHz, xuất <code>voice.wav</code> và mốc thời gian chính xác tới mili-giây (<code>captions.json</code>, <code>.srt</code>).
              </p>
            </div>
            <div className="pipe-step">
              <span className="pipe-num">2</span>
              <h3>Dựng cảnh &amp; Kiểm tra QA</h3>
              <p>
                Cảnh Canvas/Three.js nhận thời gian thuần xác định <code>window.seekTo(t)</code>. <code>readcheck.mjs</code> tự quét pixel trong Chromium để phát hiện tràn lề, chồng chữ và đứng hình.
              </p>
            </div>
            <div className="pipe-step">
              <span className="pipe-num">3</span>
              <h3>Trộn BGM &amp; Foley (-14 LUFS)</h3>
              <p>
                <code>synth-audio.mjs</code> và <code>mix-master.mjs</code> tổng hợp 6 nền BGM + 14 Foley SFX bằng Node.js thuần, tự ducking <code>-9 dB</code> khi có giọng nói và chuẩn hóa <code>-14 LUFS</code>.
              </p>
            </div>
            <div className="pipe-step">
              <span className="pipe-num">4</span>
              <h3>Render 1080p MP4</h3>
              <p>
                <code>render-video.mjs</code> hỗ trợ <code>--workers 4</code> chia đoạn song song trên Headless Chrome và ghép không mất dữ liệu bằng FFmpeg <code>libx264</code> + <code>AAC 48 kHz</code>.
              </p>
            </div>
          </div>

          <div className="table-wrap">
            <table className="doc-table">
              <thead>
                <tr>
                  <th>Thư mục</th>
                  <th>Vai trò chính</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><code>styles/</code></td>
                  <td>{STYLES_CATALOG.length} template sẵn có (5 style Tiếng Việt + 6 style 3D, Tài liệu, Lịch sử &amp; Nghệ thuật quốc tế), mỗi style gồm <code>style.json</code>, <code>STYLE.md</code>, <code>demo/index.html</code>.</td>
                </tr>
                <tr>
                  <td><code>core/runtime/</code></td>
                  <td>Bộ lõi dựng cảnh: <code>stage.js</code>, <code>motion.js</code>, <code>cinema.js</code>, <code>story-kit.js</code>, <code>satire-kit.js</code>, <code>satire-3d-kit.js</code>.</td>
                </tr>
                <tr>
                  <td><code>core/audio/</code></td>
                  <td>Adapter <code>vieneu-tts.mjs</code>, tổng hợp nhạc/Foley <code>synth-audio.mjs</code> và trộn master <code>mix-master.mjs</code>.</td>
                </tr>
                <tr>
                  <td><code>core/render/</code></td>
                  <td>Máy chủ tĩnh, trình chạy Chromium, kiểm tra bố cục <code>readcheck.mjs</code> và xuất video <code>render-video.mjs</code>.</td>
                </tr>
                <tr>
                  <td><code>tts/</code></td>
                  <td>Mã nguồn rút gọn VieNeu-TTS-Rust (2.6 MB + 33 hồ sơ giọng preset).</td>
                </tr>
                <tr>
                  <td><code>docs-app/</code> &amp; <code>docs/</code></td>
                  <td>Mã nguồn React + Vite và bản build tĩnh của trang tài liệu này kèm {STYLES_CATALOG.length} demo chạy trực tiếp.</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* ======================== 02 · THƯ VIỆN STYLE ======================== */}
        <section id="styles" className="doc-section">
          <div className="section-head">
            <span className="section-num">02</span>
            <div>
              <h2>Thư viện {STYLES_CATALOG.length} Style Demo trực quan</h2>
              <p className="section-desc">
                Bấm vào bất kỳ thẻ nào để <strong>chạy trực tiếp demo Canvas / Three.js</strong> ngay trên trình duyệt và chuyển đổi tức thì giữa tỷ lệ dọc <code>9:16</code> và ngang <code>16:9</code>.
              </p>
            </div>
          </div>

          <StyleGallery />
        </section>

        {/* ======================== 03 · CÀI ĐẶT & VIENEU-TTS ======================== */}
        <section id="setup" className="doc-section">
          <div className="section-head">
            <span className="section-num">03</span>
            <div>
              <h2>Cài đặt &amp; VieNeu-TTS-Rust</h2>
              <p className="section-desc">
                Yêu cầu: <strong>Node.js 20+</strong>, <strong>FFmpeg</strong> (có <code>libx264</code>, <code>libwebp</code>, <code>loudnorm</code>) và <strong>Google Chrome / Chromium</strong>. Không cần Python.
              </p>
            </div>
          </div>

          <CodeBlock
            title="Bước 1 · Cài đặt phụ thuộc Node.js (~14 MB)"
            code={`cd explainer-video
npm install`}
          />

          <h3 className="sub-heading">Bước 2 · Cài đặt giọng đọc VieNeu-TTS-Rust</h3>
          <div className="tabs">
            <button
              type="button"
              className={`tab-btn ${installTab === "prebuilt" ? "active" : ""}`}
              onClick={() => setInstallTab("prebuilt")}
            >
              Cách 1: Tải binary dựng sẵn (Nhanh nhất)
            </button>
            <button
              type="button"
              className={`tab-btn ${installTab === "cargo" ? "active" : ""}`}
              onClick={() => setInstallTab("cargo")}
            >
              Cách 2: Tự build Rust (CPU / CUDA)
            </button>
            <button
              type="button"
              className={`tab-btn ${installTab === "enhanced" ? "active" : ""}`}
              onClick={() => setInstallTab("enhanced")}
            >
              Tải model Enhanced (Gated)
            </button>
          </div>

          {installTab === "prebuilt" && (
            <CodeBlock
              title="Tải binary Linux + model q8 (~186 MB)"
              code={`curl -fL https://github.com/vuisme/VieNeu-TTS-Rust/releases/latest/download/vieneu-linux-x86_64.tar.gz \\
  | tar -xz --strip-components=1 -C tts

# Tải model mặc định q8 GGUF (chạy nhanh trên CPU)
npm run tts:download`}
            />
          )}

          {installTab === "cargo" && (
            <CodeBlock
              title="Biên dịch trực tiếp từ mã nguồn trong tts/ (Rust 1.92+)"
              code={`# Bản CPU mặc định (AVX2 / NEON)
npm run build:tts

# Hoặc bật tăng tốc GPU NVIDIA CUDA
cargo build --release --manifest-path tts/Cargo.toml --bin vieneu --features cuda

# Tải model q8
npm run tts:download`}
            />
          )}

          {installTab === "enhanced" && (
            <div className="callout">
              <p>
                Model <code>enhanced</code> (<code>blaze-voice-ai/vienue-v3-turbo-enhanced</code>) là <strong>Gated Repo</strong> trên HuggingFace: bạn cần bấm <strong>Accept</strong> trên trang repo, tạo token quyền <strong>Read</strong> rồi tải vào <code>./tts</code>:
              </p>
              <CodeBlock
                title="Tải & chạy thử model Enhanced"
                code={`./tts/vieneu download --home ./tts --model enhanced --hf-token hf_YOUR_TOKEN

# Kiểm tra trạng thái model đã cài
./tts/vieneu info --home ./tts

# Chạy đọc thử 1 câu
./tts/vieneu speak -t "Xin chào từ model Enhanced." --home ./tts --model enhanced --voice hai_dang -o test.wav`}
              />
            </div>
          )}
        </section>

        {/* ======================== 04 · 33 GIỌNG ĐỌC & ÂM THANH ======================== */}
        <section id="voices" className="doc-section">
          <div className="section-head">
            <span className="section-num">04</span>
            <div>
              <h2>33 Giọng đọc 3 miền, BGM &amp; Foley SFX</h2>
              <p className="section-desc">
                Nghe thử trực tiếp từng giọng đọc hoặc bấm <strong>Nghe thử giọng ngẫu nhiên</strong>, sau đó chép cờ <code>--voice</code> dùng ngay.
              </p>
            </div>
          </div>

          <VoiceExplorer />

          <CodeBlock
            title="Lọc nhanh giọng đọc ngay trên Terminal"
            code={`# Xem toàn bộ 33 giọng preset & giọng clone
npm run tts:voices

# Lọc thêm theo vùng miền / giới tính / phong cách
npm run tts:voices -- --region Nam
npm run tts:voices -- --gender female
npm run tts:voices -- --style doc_truyen`}
          />

          <div className="two-col">
            <div className="panel-card">
              <h3>6 nền nhạc BGM thuần Node.js</h3>
              <ul className="compact-list">
                {BGM_LIST.map((b) => (
                  <li key={b.id}>
                    <code>{b.id}</code> — {b.desc}
                  </li>
                ))}
              </ul>
            </div>
            <div className="panel-card">
              <h3>14 hiệu ứng Foley SFX</h3>
              <div className="sfx-grid">
                {FOLEY_SFX.map((fx) => (
                  <div key={fx.id} className="sfx-item">
                    <code>{fx.id}</code>
                    <span>{fx.desc}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ======================== 05 · LỆNH CLI & XUẤT MP4 ======================== */}
        <section id="cli" className="doc-section">
          <div className="section-head">
            <span className="section-num">05</span>
            <div>
              <h2>Lệnh CLI &amp; Xuất Video 1080p MP4</h2>
              <p className="section-desc">
                Luôn dùng <code>core/build-film.mjs</code> để xuất video hoàn chỉnh có đủ giọng đọc, nhạc nền, Foley SFX và phụ đề <code>.srt</code>.
              </p>
            </div>
          </div>

          <div className="callout callout-warn">
            <strong>Lưu ý hay gặp:</strong> <code>core/render/render-video.mjs</code> chỉ render phần hình (không tự tạo TTS, trừ khi bạn truyền <code>--audio mix.wav</code>). Để xuất trọn gói có tiếng, hãy dùng <strong><code>core/build-film.mjs</code></strong>!
          </div>

          <CodeBlock
            title="Xuất video 1 lệnh trọn gói (30 fps hoặc 60 fps song song 4 luồng)"
            code={`# 1. Xuất Short dọc 9:16 cà khịa 30fps bằng 4 tiến trình song song
node core/build-film.mjs vn-cakhia-shorts \\
  --aspect 9:16 --fps 30 --workers 4 \\
  --voice adam_bua --prosody expressive \\
  --out out/cakhia-9x16.mp4 --poster out/cakhia-poster.webp

# 2. Xuất video 3D 60fps bằng model Enhanced & giọng tien_dat
node core/build-film.mjs vn-cakhia-3d \\
  --aspect 9:16 --fps 60 --workers 4 \\
  --tts-model enhanced --voice tien_dat \\
  --out out/cakhia-3d-60fps.mp4

# 3. Xuất bản tin ngang 16:9 bằng giọng mai_anh
node core/build-film.mjs vn-news-brief \\
  --aspect 16:9 --fps 30 --workers 4 \\
  --voice mai_anh --out out/news-16x9.mp4`}
          />

          <CodeBlock
            title="Kiểm tra chất lượng (QA), xem trước & build lại Docs"
            code={`# Kiểm tra tràn lề, chồng chữ và chuyển động trên cả 16:9 và 9:16
node core/render/readcheck.mjs vn-cakhia-shorts --aspect both

# Đồng bộ lại toàn bộ demo + ảnh preview webp vào docs/
npm run docs:sync

# Chạy dev server hoặc build lại trang React Docs này ra docs/
npm run docs:dev
npm run docs:build`}
          />
        </section>

        {/* ======================== 06 · LÊN KỊCH BẢN & TẠO STYLE ======================== */}
        <section id="authoring" className="doc-section">
          <div className="section-head">
            <span className="section-num">06</span>
            <div>
              <h2>Lên kịch bản &amp; Tạo Style mới</h2>
              <p className="section-desc">
                Quy trình chuẩn 5 bước để đảm bảo lời thoại khớp khung hình đến từng mili-giây và nhân vật tương tác sống động.
              </p>
            </div>
          </div>

          <div className="rules-grid">
            <div className="rule-card">
              <h3>1. Tạo giọng đọc trước, dựng cảnh sau</h3>
              <p>
                Chạy <code>vieneu-tts.mjs --scenes-json</code> trước để khóa <code>duration</code> và từng mốc <code>start/end</code> trong <code>captions.json</code>. Sau đó mới ghép mốc thời gian vào <code>SCENES</code> và <code>CAPTIONS</code>.
              </p>
            </div>
            <div className="rule-card">
              <h3>2. Đồ vật thật &amp; Nhân vật tương tác</h3>
              <p>
                Dùng <code>story-kit.js</code> / <code>satire-kit.js</code> / <code>satire-3d-kit.js</code>: vẽ đồ vật thật (sách, ly cà phê, thùng xốp, ví rỗng, laptop cháy) gắn trực tiếp vào tọa độ <code>frontHand</code> của nhân vật thay vì dùng ô chữ đơn điệu.
              </p>
            </div>
            <div className="rule-card">
              <h3>3. Thuần xác định theo thời gian <code>t</code></h3>
              <p>
                Tuyệt đối không dùng <code>Math.random()</code> hay <code>Date.now()</code>. Dùng <code>createRng(seed)</code> và <code>noise2D()</code> để render song song <code>--workers 4</code> ghép nối hoàn hảo từng khung hình.
              </p>
            </div>
            <div className="rule-card">
              <h3>4. Khung hình 9:16 sạch gọn</h3>
              <p>
                Phụ đề karaoke cỡ lớn <code>56px</code> đặt cao tại <code>H - 430</code> (tránh UI TikTok/Shorts), tự tách cụm 3–7 từ, không badge tiêu đề phụ trên đầu, không tên nhân vật trên sub và không thanh cam dưới đáy.
              </p>
            </div>
          </div>

          <CodeBlock
            title="Cấu trúc 3 tệp của một Style mới trong styles/<ten-style>/"
            code={`styles/my-custom-style/
├── style.json         # Metadata: id, bảng màu palette, bgm, supports: ["9:16", "16:9"]
├── STYLE.md           # Quy ước mỹ thuật, nhịp dựng và hướng dẫn cho AI Agent
└── demo/
    └── index.html     # Cảnh HTML5 Canvas / Three.js hỗ trợ cả 9:16 và 16:9`}
          />
        </section>

        {/* ======================== 07 · AI AGENTS ======================== */}
        <section id="agents" className="doc-section">
          <div className="section-head">
            <span className="section-num">07</span>
            <div>
              <h2>Tích hợp Google Antigravity, Claude Code &amp; Codex</h2>
              <p className="section-desc">
                Repo đóng gói sẵn Skill (<code>skills/explainer-video/SKILL.md</code>), <code>AGENTS.md</code> và MCP server <code>core/mcp/server.mjs</code>.
              </p>
            </div>
          </div>

          <CodeBlock
            title="Cài đặt nhanh cho từng AI Agent"
            code={`# Google Antigravity (cài trực tiếp làm plugin + side pane Explainer Studio)
agy plugin install .

# Claude Code (gắn skill + tùy chọn MCP server)
mkdir -p ~/.claude/skills
ln -s "$PWD/skills/explainer-video" ~/.claude/skills/explainer-video
claude mcp add explainer-studio -- node "$PWD/core/mcp/server.mjs"

# OpenAI Codex / Cursor + MCP Server
mkdir -p ~/.codex/skills
ln -s "$PWD/skills/explainer-video" ~/.codex/skills/explainer-video
codex mcp add explainer_video_studio -- node "$PWD/core/mcp/server.mjs"

# Chạy Mini Studio Web UI (Codex + MCP · stream MP4 không lưu đĩa)
npm run studio:key:create -- --admin --label "Admin"
npm run studio`}
          />

          <h3 className="sub-heading">Prompt mẫu bấm sao chép dùng ngay</h3>
          <div className="prompt-stack">
            {AGENT_PROMPTS.map((item) => (
              <CodeBlock key={item.title} title={item.title} code={item.prompt} />
            ))}
          </div>
        </section>

        <footer className="docs-footer">
          <span>Explainer Video Studio · MIT License · VieNeu-TTS-Rust (Apache-2.0)</span>
          <a href="#overview">↑ Về đầu trang</a>
        </footer>
      </main>
    </div>
  );
}
