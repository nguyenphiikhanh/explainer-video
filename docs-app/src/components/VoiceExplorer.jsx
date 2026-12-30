import React, { useState, useMemo, useRef } from "react";
import voiceSamples from "../data/voiceSamples.json";

const STYLE_LABELS = {
  tu_nhien: "Tự nhiên",
  doc_truyen: "Đọc truyện",
  tin_tuc: "Tin tức",
};

export default function VoiceExplorer() {
  const [query, setQuery] = useState("");
  const [region, setRegion] = useState("all");
  const [gender, setGender] = useState("all");
  const [style, setStyle] = useState("all");
  const [copiedId, setCopiedId] = useState(null);

  const [currentVoice, setCurrentVoice] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioErr, setAudioErr] = useState("");

  const audioRef = useRef(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return voiceSamples.filter((v) => {
      if (region !== "all" && v.region !== region) return false;
      if (gender !== "all" && v.gender !== gender) return false;
      if (style !== "all" && v.style !== style) return false;
      if (
        q &&
        !v.id.toLowerCase().includes(q) &&
        !v.name.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [query, region, gender, style]);

  const playVoice = async (voice) => {
    const audio = audioRef.current;
    if (!audio) return;
    setAudioErr("");

    const isSame = currentVoice && currentVoice.id === voice.id;
    if (isSame && !audio.paused) {
      audio.pause();
      setIsPlaying(false);
      return;
    }

    if (!isSame || !audio.src) {
      audio.pause();
      audio.src = voice.audio;
      audio.load();
      setCurrentVoice(voice);
    } else if (audio.ended) {
      audio.currentTime = 0;
    }

    try {
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === "function") {
        await playPromise;
      }
      setIsPlaying(true);
    } catch (err) {
      setIsPlaying(false);
      setAudioErr(
        `Không phát được (${err && err.name ? err.name : "AudioError"}). Hãy thử bấm nút ▶ ngay trên thanh phát bên dưới hoặc mở qua HTTP server (npx serve docs / npm run serve).`
      );
    }
  };

  const playRandomVoice = () => {
    const pool = filtered.length > 0 ? filtered : voiceSamples;
    const candidates =
      pool.length > 1 && currentVoice ? pool.filter((v) => v.id !== currentVoice.id) : pool;
    const picked = candidates[Math.floor(Math.random() * candidates.length)];
    if (picked) playVoice(picked);
  };

  const stopAudio = () => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      try {
        audio.currentTime = 0;
      } catch {
        // ignore if not yet loaded
      }
    }
    setIsPlaying(false);
  };

  const copyFlag = async (id) => {
    try {
      await navigator.clipboard.writeText(`--voice ${id}`);
    } catch {
      // ignore
    }
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1400);
  };

  return (
    <div className="voice-explorer">
      <div className="voice-filters">
        <input
          type="search"
          className="search-input"
          placeholder="Tìm theo tên hoặc mã giọng (vd: hai_dang, adam_bua, thuc_doan)..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select className="select-input" value={region} onChange={(e) => setRegion(e.target.value)}>
          <option value="all">Vùng miền: Tất cả</option>
          <option value="Bắc">Miền Bắc (21)</option>
          <option value="Nam">Miền Nam (10)</option>
          <option value="Trung">Miền Trung (2)</option>
        </select>
        <select className="select-input" value={gender} onChange={(e) => setGender(e.target.value)}>
          <option value="all">Giới tính: Tất cả</option>
          <option value="male">Giọng Nam</option>
          <option value="female">Giọng Nữ</option>
        </select>
        <select className="select-input" value={style} onChange={(e) => setStyle(e.target.value)}>
          <option value="all">Phong cách: Tất cả</option>
          <option value="tu_nhien">Tự nhiên</option>
          <option value="doc_truyen">Đọc truyện</option>
          <option value="tin_tuc">Tin tức</option>
        </select>
      </div>

      <div className="voice-action-bar">
        <div className="voice-count">
          Đang hiển thị <strong>{filtered.length}</strong> / {voiceSamples.length} giọng đọc có mẫu âm thanh nghe thử trực tiếp.
        </div>
        <button type="button" className="btn btn-primary random-voice-btn" onClick={playRandomVoice}>
          🎲 Nghe thử giọng ngẫu nhiên
        </button>
      </div>

      {/* Persistent mounted DOM audio element so click-to-play always satisfies browser autoplay policies */}
      <div className={`now-playing-bar ${currentVoice ? "visible" : "hidden"} ${isPlaying ? "playing" : ""}`}>
        <div className="np-main">
          <div className="np-info">
            {currentVoice && (
              <div className="np-header">
                <span className="np-name">{currentVoice.name}</span>
                <code>{currentVoice.id}</code>
                <span className="vtag">{currentVoice.region}</span>
                <span className="vtag">{currentVoice.gender === "male" ? "Nam" : "Nữ"}</span>
                <span className="vtag vtag-accent">
                  {STYLE_LABELS[currentVoice.style] || currentVoice.style}
                </span>
              </div>
            )}
            <audio
              ref={audioRef}
              controls
              preload="auto"
              className="np-native-audio"
              onPlay={() => {
                setIsPlaying(true);
                setAudioErr("");
              }}
              onPause={() => setIsPlaying(false)}
              onEnded={() => setIsPlaying(false)}
              onError={() => {
                setIsPlaying(false);
                setAudioErr(
                  "Không tải được tệp .mp3 — nếu đang chạy từ file tĩnh, hãy mở bằng `npx serve docs` hoặc `npm run serve` rồi truy cập `/docs/`."
                );
              }}
            />
            {audioErr && <div className="np-err">{audioErr}</div>}
          </div>
        </div>
        {currentVoice && (
          <div className="np-actions">
            <button type="button" className="btn btn-outline btn-sm" onClick={playRandomVoice}>
              🎲 Đổi giọng khác
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => copyFlag(currentVoice.id)}
            >
              {copiedId === currentVoice.id ? "✓ Đã chép" : "Chép --voice"}
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={stopAudio}
              aria-label="Dừng phát"
            >
              ⏹ Dừng
            </button>
          </div>
        )}
      </div>

      <div className="voice-grid">
        {filtered.map((v) => {
          const active = currentVoice && currentVoice.id === v.id;
          const playingThis = active && isPlaying;
          return (
            <div
              key={v.id}
              className={`voice-card ${active ? "active" : ""} ${copiedId === v.id ? "copied" : ""}`}
            >
              <div className="voice-top">
                <span className="voice-name">
                  {v.featured && <span className="voice-star">★</span>} {v.name}
                </span>
                <span className="voice-dur">{v.durationSec}s</span>
              </div>

              <div className="voice-meta-row">
                <code className="voice-id">{v.id}</code>
                <div className="voice-tags">
                  <span className="vtag">{v.region}</span>
                  <span className="vtag">{v.gender === "male" ? "Nam" : "Nữ"}</span>
                  <span className="vtag vtag-accent">{STYLE_LABELS[v.style] || v.style}</span>
                </div>
              </div>

              <div className="voice-card-actions">
                <button
                  type="button"
                  className={`voice-play-btn ${playingThis ? "playing" : ""}`}
                  onClick={() => playVoice(v)}
                >
                  {playingThis ? "⏸ Đang phát" : "▶ Nghe thử"}
                </button>
                <button
                  type="button"
                  className="voice-copy-btn"
                  onClick={() => copyFlag(v.id)}
                >
                  {copiedId === v.id ? "✓ Đã chép" : "Chép cờ"}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
