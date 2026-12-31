import React, { useState, useMemo } from "react";
import { STYLES_CATALOG } from "../data/docsData.js";
import CodeBlock from "./CodeBlock.jsx";

const FILTERS = [
  { id: "all", label: `Tất cả (${STYLES_CATALOG.length})` },
  { id: "vn", label: `Tiếng Việt (${STYLES_CATALOG.filter((s) => s.group === "vn").length})` },
  { id: "intl", label: `Quốc tế & Tài liệu (${STYLES_CATALOG.filter((s) => s.group === "intl").length})` },
  { id: "3d", label: `3D Three.js (${STYLES_CATALOG.filter((s) => s.is3D).length})` },
  { id: "9:16", label: "Ưu tiên dọc 9:16" },
  { id: "16:9", label: "Ưu tiên ngang 16:9" },
];

export default function StyleGallery() {
  const [filter, setFilter] = useState("all");
  const [hoveredId, setHoveredId] = useState(null);
  const [autoAnim, setAutoAnim] = useState(true);
  const [previewStyle, setPreviewStyle] = useState(null);
  const [previewAspect, setPreviewAspect] = useState("9:16");
  const [iframeKey, setIframeKey] = useState(0);
  const [copiedId, setCopiedId] = useState(null);

  const visibleStyles = useMemo(() => {
    return STYLES_CATALOG.filter((s) => {
      if (filter === "all") return true;
      if (filter === "vn") return s.group === "vn";
      if (filter === "intl") return s.group === "intl";
      if (filter === "3d") return s.is3D;
      return s.primaryAspect === filter;
    });
  }, [filter]);

  const openModal = (style) => {
    setPreviewStyle(style);
    setPreviewAspect(style.primaryAspect);
    setIframeKey((k) => k + 1);
  };

  const buildCmd = (s, asp = s.primaryAspect) =>
    `node core/build-film.mjs ${s.id} --aspect ${asp} --fps 30 --workers 4 --voice ${s.defaultVoice} --out out/${s.id}-${asp.replace(":", "x")}.mp4`;

  const copyCommand = async (s) => {
    const cmd = buildCmd(s);
    try {
      await navigator.clipboard.writeText(cmd);
    } catch {
      // ignore
    }
    setCopiedId(s.id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  return (
    <div className="gallery-wrap">
      <div className="gallery-toolbar">
        <div className="filter-pills">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              className={`pill-btn ${filter === f.id ? "active" : ""}`}
              onClick={() => setFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>
        <label className="anim-toggle">
          <input
            type="checkbox"
            checked={autoAnim}
            onChange={(e) => setAutoAnim(e.target.checked)}
          />
          <span>Phát ảnh động (.webp)</span>
        </label>
      </div>

      <div className="style-grid">
        {visibleStyles.map((s) => {
          const showAnim = autoAnim || hoveredId === s.id;
          return (
            <article
              key={s.id}
              className="style-card"
              onMouseEnter={() => setHoveredId(s.id)}
              onMouseLeave={() => setHoveredId(null)}
            >
              <div
                className={`style-thumb ${s.primaryAspect === "9:16" ? "portrait" : "landscape"}`}
                onClick={() => openModal(s)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === "Enter" && openModal(s)}
              >
                <img src={showAnim ? s.anim : s.poster} alt={s.title} loading="lazy" />
                <div className="thumb-badges">
                  <span className="badge badge-dark">{s.primaryAspect}</span>
                  {s.is3D && <span className="badge badge-accent">3D Three.js</span>}
                  <span className="badge badge-soft">{s.duration}s</span>
                </div>
                <div className="thumb-play">▶ Chạy Live Demo</div>
              </div>

              <div className="style-body">
                <div className="style-id-row">
                  <code className="style-code">{s.id}</code>
                  <span className="style-bgm">BGM: {s.bgm}</span>
                </div>
                <h3 className="style-title">{s.title}</h3>
                <p className="style-tagline">{s.tagline}</p>

                <ul className="style-points">
                  {s.highlights.map((h, i) => (
                    <li key={i}>{h}</li>
                  ))}
                </ul>

                <div className="palette-row" title="Bảng màu của style">
                  {s.palette.map((hex) => (
                    <span
                      key={hex}
                      className="swatch"
                      style={{ backgroundColor: hex }}
                      title={hex}
                    />
                  ))}
                </div>

                <div className="style-actions">
                  <button type="button" className="btn btn-primary" onClick={() => openModal(s)}>
                    ▶ Xem trực tiếp
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() => copyCommand(s)}
                  >
                    {copiedId === s.id ? "✓ Đã chép lệnh" : "Chép lệnh CLI"}
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {previewStyle && (
        <div className="modal-backdrop" onClick={() => setPreviewStyle(null)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div>
                <div className="modal-kicker">
                  <code>{previewStyle.id}</code> · {previewStyle.demoTitle}
                </div>
                <h3 className="modal-title">{previewStyle.title}</h3>
              </div>
              <div className="modal-controls">
                <div className="aspect-switch">
                  {["9:16", "16:9"].map((asp) => (
                    <button
                      key={asp}
                      type="button"
                      className={`aspect-btn ${previewAspect === asp ? "active" : ""}`}
                      onClick={() => {
                        setPreviewAspect(asp);
                        setIframeKey((k) => k + 1);
                      }}
                    >
                      {asp}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setIframeKey((k) => k + 1)}
                >
                  ↻ Phát lại
                </button>
                <a
                  href={`${previewStyle.demoUrl}?aspect=${encodeURIComponent(previewAspect)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-outline btn-sm"
                >
                  ↗ Mở tab mới
                </a>
                <button
                  type="button"
                  className="modal-close"
                  onClick={() => setPreviewStyle(null)}
                  aria-label="Đóng"
                >
                  ✕
                </button>
              </div>
            </div>

            <div className={`modal-stage ${previewAspect === "9:16" ? "is-portrait" : "is-landscape"}`}>
              <iframe
                key={`${previewStyle.id}-${previewAspect}-${iframeKey}`}
                src={`${previewStyle.demoUrl}?aspect=${encodeURIComponent(previewAspect)}`}
                title={previewStyle.title}
                className="demo-iframe"
              />
            </div>

            <div className="modal-foot">
              <CodeBlock title="Lệnh xuất MP4 nhanh" code={buildCmd(previewStyle, previewAspect)} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
