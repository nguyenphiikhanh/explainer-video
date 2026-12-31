import React from "react";
import { NAV_SECTIONS, STYLES_CATALOG } from "../data/docsData.js";

export default function Sidebar({ activeId, theme, onToggleTheme, open, onClose }) {
  return (
    <>
      {open && <div className="sidebar-backdrop" onClick={onClose} />}
      <aside className={`sidebar ${open ? "open" : ""}`}>
        <div className="sidebar-brand">
          <img src="./logo.svg" alt="Explainer Video" className="brand-logo" />
          <div>
            <div className="brand-title">Explainer Video</div>
            <div className="brand-sub">Docs · v4.0 · 0% Python</div>
          </div>
        </div>

        <nav className="sidebar-nav" aria-label="Mục lục tài liệu">
          <div className="nav-group-title">Mục lục hướng dẫn</div>
          {NAV_SECTIONS.map((sec) => (
            <a
              key={sec.id}
              href={`#${sec.id}`}
              className={`nav-link ${activeId === sec.id ? "active" : ""}`}
              onClick={onClose}
            >
              <span className="nav-num">{sec.num}</span>
              <span>{sec.label}</span>
            </a>
          ))}
        </nav>

        <div className="sidebar-footer">
          <button type="button" className="theme-btn" onClick={onToggleTheme}>
            {theme === "dark" ? "☀ Chế độ Sáng" : "☾ Chế độ Tối"}
          </button>
          <div className="sidebar-meta">
            <span>{STYLES_CATALOG.length} Style 2D/3D</span>
            <span>·</span>
            <span>33 Giọng VieNeu</span>
          </div>
        </div>
      </aside>
    </>
  );
}
