import React, { useState } from "react";

export default function CodeBlock({ code, title = "bash" }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code.trim());
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = code.trim();
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div className="code-card">
      <div className="code-head">
        <span className="code-lang">{title}</span>
        <button type="button" className={`copy-btn ${copied ? "copied" : ""}`} onClick={handleCopy}>
          {copied ? "✓ Đã chép" : "Sao chép"}
        </button>
      </div>
      <pre className="code-pre">
        <code>{code.trim()}</code>
      </pre>
    </div>
  );
}
