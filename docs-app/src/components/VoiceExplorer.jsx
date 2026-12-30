import React, { useState, useMemo } from "react";
import { VOICES_LIST } from "../data/docsData.js";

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

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return VOICES_LIST.filter((v) => {
      if (region !== "all" && v.region !== region) return false;
      if (gender !== "all" && v.gender !== gender) return false;
      if (style !== "all" && v.style !== style) return false;
      if (q && !v.id.toLowerCase().includes(q) && !v.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [query, region, gender, style]);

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

      <div className="voice-count">
        Đang hiển thị <strong>{filtered.length}</strong> / {VOICES_LIST.length} giọng đọc — bấm vào từng thẻ để chép nhanh cờ <code>--voice</code>.
      </div>

      <div className="voice-grid">
        {filtered.map((v) => (
          <button
            key={v.id}
            type="button"
            className={`voice-card ${copiedId === v.id ? "copied" : ""}`}
            onClick={() => copyFlag(v.id)}
          >
            <div className="voice-top">
              <span className="voice-name">
                {v.featured && <span className="voice-star">★</span>} {v.name}
              </span>
              <span className="voice-copy">{copiedId === v.id ? "✓ Đã chép" : "Chép"}</span>
            </div>
            <code className="voice-id">{v.id}</code>
            <div className="voice-tags">
              <span className="vtag">{v.region}</span>
              <span className="vtag">{v.gender === "male" ? "Nam" : "Nữ"}</span>
              <span className="vtag vtag-accent">{STYLE_LABELS[v.style] || v.style}</span>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
