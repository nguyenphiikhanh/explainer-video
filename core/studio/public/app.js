(() => {
  const STYLE_LABELS = {
    tu_nhien: "Tự nhiên",
    doc_truyen: "Đọc truyện",
    tin_tuc: "Tin tức",
  };

  const SAMPLE_SCRIPTS = {
    story:
      "Nam mở một tiệm cà phê nhỏ cuối ngõ, cả tuần đầu chỉ có đúng hai vị khách. Cậu định đóng cửa, nhưng một sáng mưa, bác bảo vệ đối diện ghé mua ly bạc xỉu rồi cười bảo: 'Quán cháu pha thơm lắm, bác chờ từ hôm qua.' Hóa ra, nhiều khi thứ ta cần không phải đám đông, mà là người đầu tiên thật sự thích điều ta làm.",
    satire:
      "Sáng thứ Hai họp kế hoạch ba tiếng để quyết định... thứ Ba sẽ họp tiếp. Slide dài 42 trang, biểu đồ mũi tên bay lên tận sao Hỏa, chỉ thiếu mỗi câu trả lời cho chuyện chiều nay ai làm. Chắc KPI lớn nhất của cuộc họp là kiểm tra xem ghế phòng họp có còn êm không.",
    news:
      "Bản tin nhanh 60 giây: Năm nay, thói quen thanh toán không tiền mặt tại Việt Nam tiếp tục bùng nổ với hơn 80% giao dịch bán lẻ qua QR. Điểm đáng chú ý là các quán ăn nhỏ và chợ truyền thống mới là nhóm chuyển đổi nhanh nhất — giúp chủ quán giảm thất thoát và khách hàng thanh toán chỉ trong 3 giây.",
  };

  const state = {
    voices: [],
    styles: [],
    selectedVoice: "tien_dat",
    selectedStyle: "vn-story-shorts",
    auditionVoiceId: null,
    activeJobId: null,
    activeJobQueued: false,
    eventSource: null,
    statusSource: null,
    systemStatus: null,
    authKey: null,
    studioLoaded: false,
    blobUrl: null,
    srtBlobUrl: null,
    generatedHtml: "",
    running: false,
  };

  const $ = (id) => document.getElementById(id);

  // ==================== THEME ====================
  function initTheme() {
    const saved = localStorage.getItem("studio_theme") || "dark";
    document.documentElement.dataset.theme = saved;
    $("btn-theme").textContent = saved === "dark" ? "☀ Sáng" : "🌙 Tối";
  }

  $("btn-theme").onclick = () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    localStorage.setItem("studio_theme", next);
    $("btn-theme").textContent = next === "dark" ? "☀ Sáng" : "🌙 Tối";
  };

  // ==================== VOICE PICKER ====================
  function getSelectedVoiceObj() {
    return state.voices.find((v) => v.id === state.selectedVoice) || state.voices[0] || null;
  }

  function updateSelectedVoiceChip() {
    const v = getSelectedVoiceObj();
    if (!v) return;
    $("selected-voice-name").textContent = v.name;
    $("selected-voice-id").textContent = v.id;
    $("btn-audition-selected").disabled = !v.previewAudio;
    $("btn-audition-selected").textContent =
      state.auditionVoiceId === v.id && !$("voice-audio").paused ? "⏸ Dừng" : "▶ Nghe thử";
  }

  function playAudition(voiceObj) {
    if (!voiceObj || !voiceObj.previewAudio) return;
    const audio = $("voice-audio");
    const isSame = state.auditionVoiceId === voiceObj.id;
    if (isSame && !audio.paused) {
      audio.pause();
      updateSelectedVoiceChip();
      renderVoices();
      return;
    }
    state.auditionVoiceId = voiceObj.id;
    audio.pause();
    audio.src = voiceObj.previewAudio;
    audio.load();
    audio.play().catch(() => {});
    updateSelectedVoiceChip();
    renderVoices();
  }

  $("voice-audio").addEventListener("ended", () => {
    updateSelectedVoiceChip();
    renderVoices();
  });
  $("voice-audio").addEventListener("pause", () => {
    updateSelectedVoiceChip();
    renderVoices();
  });

  $("btn-audition-selected").onclick = () => {
    const v = getSelectedVoiceObj();
    if (v) playAudition(v);
  };

  function renderVoices() {
    const q = $("voice-search").value.trim().toLowerCase();
    const region = $("filter-region").value;
    const gender = $("filter-gender").value;
    const style = $("filter-style").value;

    const filtered = state.voices.filter((v) => {
      if (region !== "all" && v.region !== region) return false;
      if (gender !== "all" && v.gender !== gender) return false;
      if (style !== "all" && v.style !== style) return false;
      if (q && !v.id.toLowerCase().includes(q) && !v.name.toLowerCase().includes(q)) return false;
      return true;
    });

    $("voice-total").textContent = `(${filtered.length}/${state.voices.length} giọng)`;
    const box = $("voice-list");
    box.innerHTML = "";

    const audio = $("voice-audio");
    for (const v of filtered) {
      const item = document.createElement("div");
      item.className = "voice-item" + (v.id === state.selectedVoice ? " active" : "");
      item.onclick = () => {
        state.selectedVoice = v.id;
        updateSelectedVoiceChip();
        renderVoices();
        updatePromptPreview();
      };

      const info = document.createElement("div");
      info.className = "voice-item-info";
      info.innerHTML = `
        <div class="voice-item-name">${v.featured ? "★ " : ""}${v.name}</div>
        <div class="voice-item-meta">${v.region || "-"} · ${v.gender === "male" ? "Nam" : "Nữ"} · ${STYLE_LABELS[v.style] || v.style}</div>
      `;

      item.appendChild(info);

      if (v.previewAudio) {
        const playBtn = document.createElement("button");
        playBtn.type = "button";
        const isPlayingThis = state.auditionVoiceId === v.id && !audio.paused;
        playBtn.className = "voice-play-mini" + (isPlayingThis ? " playing" : "");
        playBtn.title = `Nghe thử ${v.name}`;
        playBtn.textContent = isPlayingThis ? "⏸" : "▶";
        playBtn.onclick = (e) => {
          e.stopPropagation();
          playAudition(v);
        };
        item.appendChild(playBtn);
      }

      box.appendChild(item);
    }
  }

  // ==================== STYLE PICKER ====================
  function renderStyles() {
    $("style-total").textContent = `(${state.styles.length} style)`;
    $("selected-style-id").textContent = state.selectedStyle;

    const grid = $("style-grid");
    grid.innerHTML = "";
    for (const s of state.styles) {
      const card = document.createElement("div");
      card.className = "style-card" + (s.id === state.selectedStyle ? " active" : "");
      card.onclick = () => {
        state.selectedStyle = s.id;
        if (s.defaultAspect === "9:16" || s.defaultAspect === "16:9") {
          $("opt-aspect").value = s.defaultAspect;
          updateStageAspect();
        }
        renderStyles();
        updatePromptPreview();
      };

      const thumb = document.createElement("div");
      thumb.className = "style-thumb";
      if (s.cardStatic) {
        const img = document.createElement("img");
        img.src = s.cardStatic;
        img.alt = s.title;
        img.loading = "lazy";
        if (s.cardAnim) {
          card.addEventListener("mouseenter", () => {
            img.src = s.cardAnim;
          });
          card.addEventListener("mouseleave", () => {
            img.src = s.cardStatic;
          });
        }
        thumb.appendChild(img);
      }
      const tag = document.createElement("span");
      tag.className = "style-aspect-tag";
      tag.textContent = s.defaultAspect;
      thumb.appendChild(tag);

      const info = document.createElement("div");
      info.className = "style-info";
      info.innerHTML = `
        <div class="style-name" title="${s.title}">${s.title}</div>
        <div class="style-slug">${s.id}</div>
        <div class="swatches">
          ${(s.palette || []).slice(0, 5).map((c) => `<span class="swatch-dot" style="background:${c}"></span>`).join("")}
        </div>
      `;

      card.append(thumb, info);
      grid.appendChild(card);
    }
  }

  // ==================== PROMPT & STATS ====================
  function buildUserCommandText() {
    const content = $("content-input").value.trim() || "[nội dung]";
    return `Sử dụng giọng đọc ${state.selectedVoice} và style ${state.selectedStyle} để tạo video với nội dung:\n${content}`;
  }

  function updatePromptPreview() {
    const previewEl = $("prompt-preview");
    if (previewEl) previewEl.textContent = buildUserCommandText();
    const text = $("content-input").value.trim();
    const words = text ? text.split(/\s+/).length : 0;
    const estSec = words ? Math.max(5, Math.round((words / 2.6) / Number($("opt-speed").value || 1))) : 0;
    if ($("content-stats")) {
      $("content-stats").textContent = `${text.length} ký tự · ${words} từ · ước lượng ~${estSec}s`;
    }
  }

  function updateStageAspect() {
    const stage = $("video-stage");
    const isPortrait = $("opt-aspect").value === "9:16";
    stage.classList.toggle("is-portrait", isPortrait);
    stage.classList.toggle("is-landscape", !isPortrait);
  }

  // ==================== LOGGING & PROGRESS ====================
  function appendLog(text, level = "info") {
    const box = $("log-console");
    const first = box.firstElementChild;
    if (first && first.textContent === "Chờ lệnh tạo video...") {
      box.innerHTML = "";
    }
    const line = document.createElement("div");
    line.className = `log-line ${level}`;
    const time = new Date().toLocaleTimeString("vi-VN", { hour12: false });
    line.textContent = `[${time}] ${text}`;
    box.appendChild(line);
    box.scrollTop = box.scrollHeight;
  }

  function setStepper(stage) {
    const order = ["codex", "tts", "render", "stream"];
    let idx = 0;
    if (stage === "tts" || stage === "audio_mix" || stage === "qa" || stage === "qa_warn" || stage === "inspect") idx = 1;
    else if (stage === "render" || stage === "mux") idx = 2;
    else if (stage === "stream" || stage === "ready" || stage === "done") idx = 3;
    else idx = 0;

    document.querySelectorAll(".step-item").forEach((el, i) => {
      el.classList.remove("active", "done");
      if (stage === "done" || i < idx) el.classList.add("done");
      else if (i === idx) el.classList.add("active");
    });
  }

  function setProgress(percent, detail, stage) {
    $("progress-panel").hidden = false;
    $("progress-pct").textContent = `${percent}%`;
    $("progress-fill").style.width = `${percent}%`;
    $("progress-text").textContent = detail;
    if (stage) setStepper(stage);
  }

  function setBadge(text, kind = "muted") {
    const b = $("stream-state-badge");
    b.textContent = text;
    b.className = `badge badge-${kind}`;
  }

  function setBusy(busy) {
    state.running = busy;
    if (!busy) {
      state.activeJobQueued = false;
      $("queue-notice").hidden = true;
    }
    $("btn-generate").disabled = busy;
    $("btn-demo-stream").disabled = busy;
    $("btn-cancel").hidden = !busy;
  }

  // ==================== GLOBAL SYSTEM BUSY STATUS ====================
  function renderSystemStatus(snap) {
    if (!snap) return;
    state.systemStatus = snap;

    const pill = $("server-busy-pill");
    const banner = $("busy-banner");
    const bannerText = $("busy-banner-text");
    const bannerMeta = $("busy-banner-meta");

    if (!snap.busy) {
      pill.textContent = "● Máy chủ rảnh";
      pill.className = "status-pill ok";
      banner.hidden = true;
      return;
    }

    const waitSuffix = snap.waitingCount > 0 ? ` · ${snap.waitingCount} đang chờ` : "";
    pill.textContent = `⏳ Đang render (${snap.activeCount}/${snap.maxConcurrent}${waitSuffix})`;
    pill.className = "status-pill busy";

    const lead = snap.activeJobs && snap.activeJobs[0];
    const isOwnRunning = state.running && !state.activeJobQueued && lead && state.activeJobId && state.activeJobId.startsWith(lead.id);

    // Show global busy notice to anyone NOT currently the active renderer (including queued users and newly opened tabs)
    if (isOwnRunning) {
      banner.hidden = true;
    } else {
      banner.hidden = false;
      const detail = lead ? `${lead.style} · ${lead.percent}% — ${lead.detail}` : "Đang xử lý video...";
      bannerText.textContent =
        `Hiện có tiến trình đang render (${detail}). Vui lòng chờ đợi — nếu gửi yêu cầu mới, video của bạn sẽ tự động vào hàng đợi và chạy ngay sau khi xong.`;
      bannerMeta.textContent = `Đang chạy: ${snap.activeCount} · Hàng đợi: ${snap.waitingCount}`;
    }
  }

  function connectGlobalStatusStream() {
    if (state.statusSource) state.statusSource.close();
    const es = new EventSource("/api/status/events");
    state.statusSource = es;
    es.addEventListener("status", (ev) => {
      try {
        renderSystemStatus(JSON.parse(ev.data));
      } catch {}
    });
    es.addEventListener("auth_revoked", (ev) => {
      let msg = "Access Key đã bị thu hồi. Vui lòng đăng nhập lại bằng key mới.";
      try {
        msg = JSON.parse(ev.data).message || msg;
      } catch {}
      forceShowLogin(msg);
    });
  }

  function showAuthError(msg) {
    const el = $("auth-error");
    if (!msg) {
      el.hidden = true;
      el.textContent = "";
    } else {
      el.textContent = msg;
      el.hidden = false;
    }
  }

  function forceShowLogin(errorMsg = "") {
    if (state.eventSource) {
      state.eventSource.close();
      state.eventSource = null;
    }
    if (state.statusSource) {
      state.statusSource.close();
      state.statusSource = null;
    }
    state.authKey = null;
    state.studioLoaded = false;
    setBusy(false);
    $("studio-app").hidden = true;
    $("auth-gate").hidden = false;
    $("auth-user-pill").hidden = true;
    showAuthError(errorMsg);
    $("auth-key-input").focus();
  }

  function applyRoleRestrictions(isAdmin) {
    document.querySelectorAll('option[data-admin-only="1"]').forEach((opt) => {
      opt.hidden = !isAdmin;
      opt.disabled = !isAdmin;
    });
    const fpsEl = $("opt-fps");
    if (fpsEl && !isAdmin && Number(fpsEl.value) > 30) {
      fpsEl.value = "30";
    }
    const workersEl = $("opt-workers");
    if (workersEl && !isAdmin && Number(workersEl.value) > 2) {
      workersEl.value = "1";
    }
  }

  function showStudioWorkspace(keyInfo) {
    state.authKey = keyInfo;
    const isAdmin = Boolean(keyInfo && keyInfo.isAdmin);
    applyRoleRestrictions(isAdmin);
    showAuthError("");
    $("auth-gate").hidden = true;
    $("studio-app").hidden = false;
    const pill = $("auth-user-pill");
    const displayName = keyInfo.label ? `${keyInfo.label} (${keyInfo.id})` : keyInfo.id;
    pill.textContent = isAdmin ? `👑 Admin · ${displayName}` : `🔑 ${displayName}`;
    pill.className = isAdmin ? "status-pill busy" : "status-pill";
    pill.hidden = false;
    if (!state.studioLoaded) {
      state.studioLoaded = true;
      loadCatalogAndStart();
    }
  }

  function cleanupPlayerBlobs() {
    if (state.blobUrl) {
      URL.revokeObjectURL(state.blobUrl);
      state.blobUrl = null;
    }
    if (state.srtBlobUrl) {
      URL.revokeObjectURL(state.srtBlobUrl);
      state.srtBlobUrl = null;
    }
    state.generatedHtml = "";
    $("btn-download-mp4").hidden = true;
    $("btn-download-srt").hidden = true;
    $("btn-view-html").hidden = true;
  }

  // ==================== STREAM VIDEO INTO BROWSER BLOB ====================
  async function consumeStreamIntoPlayer(readyPayload) {
    const { streamUrl, srtUrl, htmlUrl, meta } = readyPayload;
    setBadge("Đang stream MP4...", "live");
    setProgress(99, "Đang tải luồng Fragmented MP4 trực tiếp vào bộ nhớ trình duyệt...", "stream");

    try {
      const resp = await fetch(streamUrl, { cache: "no-store" });
      if (!resp.ok) throw new Error(`HTTP ${resp.status} khi đọc stream MP4`);

      const total = Number(resp.headers.get("content-length") || meta.sizeBytes || 0);
      const reader = resp.body.getReader();
      const chunks = [];
      let received = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        received += value.byteLength;
        if (total > 0) {
          const mb = (received / (1024 * 1024)).toFixed(2);
          const totMb = (total / (1024 * 1024)).toFixed(2);
          setProgress(99, `Đang nhận stream MP4: ${mb} / ${totMb} MB...`, "stream");
        }
      }

      const blob = new Blob(chunks, { type: "video/mp4" });
      const blobUrl = URL.createObjectURL(blob);
      state.blobUrl = blobUrl;

      const player = $("video-player");
      $("stage-placeholder").hidden = true;
      player.hidden = false;
      player.src = blobUrl;
      player.load();
      player.play().catch(() => {});

      const fileSlug = `${meta.style || "video"}-${meta.voice || "vi"}-${meta.aspect.replace(":", "x")}.mp4`;
      const dlMp4 = $("btn-download-mp4");
      dlMp4.href = blobUrl;
      dlMp4.download = fileSlug;
      dlMp4.hidden = false;

      if (srtUrl) {
        try {
          const srtResp = await fetch(srtUrl, { cache: "no-store" });
          if (srtResp.ok) {
            const srtText = await srtResp.text();
            state.srtBlobUrl = URL.createObjectURL(new Blob([srtText], { type: "text/plain;charset=utf-8" }));
            const dlSrt = $("btn-download-srt");
            dlSrt.href = state.srtBlobUrl;
            dlSrt.download = fileSlug.replace(/\.mp4$/, ".srt");
            dlSrt.hidden = false;
          }
        } catch {}
      }

      if (htmlUrl) {
        try {
          const htmlResp = await fetch(htmlUrl, { cache: "no-store" });
          if (htmlResp.ok) {
            state.generatedHtml = await htmlResp.text();
            $("btn-view-html").hidden = false;
          }
        } catch {}
      }

      const mbFinal = (blob.size / (1024 * 1024)).toFixed(2);
      $("video-meta").textContent =
        `${meta.aspect} · ${meta.fps}fps · ${meta.duration}s · ${mbFinal} MB · Giọng: ${meta.voice} · Server: 0 B`;
      setProgress(100, `Hoàn tất! Video đang phát từ RAM trình duyệt — Server đã xoá sạch (0 B).`, "done");
      setBadge("✓ Stream xong · Server 0 B", "done");
    } catch (err) {
      appendLog(`✕ Lỗi khi nhận stream MP4: ${err.message}`, "err");
      setBadge("Lỗi stream", "err");
    } finally {
      setBusy(false);
    }
  }

  // ==================== START JOB ====================
  async function startJob(mode) {
    if (state.running) return;
    const content = $("content-input").value.trim();
    if (mode === "codex" && !content) {
      appendLog("Vui lòng nhập nội dung kịch bản trước khi tạo video với Codex.", "warn");
      $("content-input").focus();
      return;
    }

    if (state.eventSource) {
      state.eventSource.close();
      state.eventSource = null;
    }
    cleanupPlayerBlobs();
    $("video-player").pause();
    $("video-player").hidden = true;
    $("stage-placeholder").hidden = false;
    $("log-console").innerHTML = "";

    setBusy(true);
    setBadge(mode === "codex" ? "Codex + MCP đang chạy..." : "Đang render stream...", "live");
    setProgress(2, "Đang gửi yêu cầu tới Mini Studio Backend...", "codex");

    const modelInput = $("opt-codex-model");
    const payload = {
      mode,
      voice: state.selectedVoice,
      style: state.selectedStyle,
      aspect: $("opt-aspect").value,
      fps: Number($("opt-fps").value),
      speed: Number($("opt-speed").value),
      workers: Number($("opt-workers").value),
      content,
      codexModel: modelInput ? modelInput.value.trim() : "",
    };

    try {
      const resp = await fetch("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (resp.status === 401) {
        forceShowLogin("Phiên đăng nhập đã hết hạn hoặc key đã bị thu hồi. Vui lòng đăng nhập lại.");
        return;
      }
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || `HTTP ${resp.status}`);

      state.activeJobId = data.jobId;
      if (data.queued) {
        state.activeJobQueued = true;
        $("queue-notice").hidden = false;
        $("queue-notice-title").textContent = `⏳ Đang xếp hàng chờ đến lượt (vị trí #${data.queuePosition})`;
        $("queue-notice-desc").textContent =
          "Hệ thống đang render một video khác. Yêu cầu của bạn đã được xếp hàng và sẽ tự động chạy ngay khi xong — không cần tải lại trang.";
        setBadge(`⏳ Hàng đợi #${data.queuePosition}`, "warn");
        setProgress(0, `Đang chờ ở vị trí #${data.queuePosition} trong hàng đợi...`, "codex");
      } else {
        state.activeJobQueued = false;
        $("queue-notice").hidden = true;
      }
      if (data.systemStatus) renderSystemStatus(data.systemStatus);
      appendLog(
        data.queued
          ? `Đã tạo phiên #${data.jobId.slice(0, 8)} — đang xếp hàng vị trí #${data.queuePosition} (có tiến trình khác đang render).`
          : `Đã tạo phiên ephemeral #${data.jobId.slice(0, 8)} (${mode}).`,
        data.queued ? "warn" : "info"
      );

      const es = new EventSource(data.eventsUrl);
      state.eventSource = es;

      es.addEventListener("queued", (ev) => {
        const q = JSON.parse(ev.data);
        state.activeJobQueued = true;
        $("queue-notice").hidden = false;
        $("queue-notice-title").textContent = `⏳ Đang xếp hàng chờ đến lượt (vị trí #${q.position}/${q.waitingCount})`;
        $("queue-notice-desc").textContent = q.detail || "Hệ thống đang render video khác, vui lòng chờ đợi...";
        setBadge(`⏳ Hàng đợi #${q.position}`, "warn");
        setProgress(0, q.detail || `Đang chờ ở vị trí #${q.position}...`, "codex");
      });

      es.addEventListener("dequeued", () => {
        state.activeJobQueued = false;
        $("queue-notice").hidden = true;
        setBadge(mode === "codex" ? "Codex + MCP đang chạy..." : "Đang render stream...", "live");
        setProgress(4, "Đã đến lượt! Đang khởi chạy tiến trình tạo video...", "codex");
      });

      es.addEventListener("log", (ev) => {
        const d = JSON.parse(ev.data);
        appendLog(d.text, d.level);
      });

      es.addEventListener("progress", (ev) => {
        const p = JSON.parse(ev.data);
        if (p.stage === "queued") return;
        state.activeJobQueued = false;
        $("queue-notice").hidden = true;
        setProgress(p.percent || 0, p.detail || "", p.stage);
      });

      es.addEventListener("ready", (ev) => {
        const readyPayload = JSON.parse(ev.data);
        consumeStreamIntoPlayer(readyPayload);
      });

      es.addEventListener("consumed", () => {
        setBadge("✓ Đã xoá trên server (0 B)", "done");
        es.close();
        state.eventSource = null;
      });

      es.addEventListener("failed", (ev) => {
        const d = JSON.parse(ev.data);
        setBadge("Thất bại", "err");
        setProgress(100, `Lỗi: ${d.message}`, "codex");
        setBusy(false);
        es.close();
        state.eventSource = null;
      });

      es.addEventListener("cancelled", () => {
        setBadge("Đã huỷ", "muted");
        $("progress-panel").hidden = true;
        setBusy(false);
        es.close();
        state.eventSource = null;
      });

      es.addEventListener("auth_revoked", (ev) => {
        let msg = "Access Key đã bị thu hồi. Vui lòng đăng nhập bằng key mới.";
        try {
          msg = JSON.parse(ev.data).message || msg;
        } catch {}
        forceShowLogin(msg);
      });

      es.onerror = () => {
        if (state.running) {
          appendLog("Mất kết nối SSE tạm thời với backend.", "warn");
        }
      };
    } catch (err) {
      appendLog(`✕ Không thể khởi tạo tác vụ: ${err.message}`, "err");
      setBadge("Lỗi khởi tạo", "err");
      setBusy(false);
    }
  }

  // ==================== WIRE CONTROLS ====================
  const bind = (id, prop, fn) => {
    const el = $(id);
    if (el) el[prop] = fn;
  };

  bind("voice-search", "oninput", renderVoices);
  bind("filter-region", "onchange", renderVoices);
  bind("filter-gender", "onchange", renderVoices);
  bind("filter-style", "onchange", renderVoices);
  bind("content-input", "oninput", updatePromptPreview);
  bind("opt-speed", "onchange", updatePromptPreview);
  bind("opt-aspect", "onchange", updateStageAspect);

  document.querySelectorAll(".chip-btn").forEach((btn) => {
    btn.onclick = () => {
      const key = btn.dataset.sample;
      $("content-input").value = SAMPLE_SCRIPTS[key] || "";
      if (key === "story") state.selectedStyle = "vn-story-shorts";
      if (key === "satire") state.selectedStyle = "vn-cakhia-shorts";
      if (key === "news") state.selectedStyle = "vn-news-brief";
      const st = state.styles.find((s) => s.id === state.selectedStyle);
      if (st && st.defaultAspect) {
        $("opt-aspect").value = st.defaultAspect;
        updateStageAspect();
      }
      renderStyles();
      updatePromptPreview();
    };
  });

  bind("btn-clear-content", "onclick", () => {
    $("content-input").value = "";
    updatePromptPreview();
  });

  bind("btn-copy-prompt", "onclick", async () => {
    const btn = $("btn-copy-prompt");
    try {
      await navigator.clipboard.writeText(buildUserCommandText());
      btn.textContent = "✓ Đã chép";
      setTimeout(() => (btn.textContent = "Chép lệnh"), 1400);
    } catch {}
  });

  bind("btn-generate", "onclick", () => startJob("codex"));
  bind("btn-demo-stream", "onclick", () => startJob("demo-stream"));

  bind("btn-cancel", "onclick", async () => {
    if (!state.activeJobId) return;
    await fetch(`/api/jobs/${state.activeJobId}/cancel`, { method: "POST" }).catch(() => {});
  });

  bind("btn-clear-log", "onclick", () => {
    $("log-console").innerHTML = '<div class="log-line muted">Đã xoá nhật ký.</div>';
  });

  // Modals
  bind("btn-mcp-help", "onclick", () => ($("modal-mcp").hidden = false));
  bind("close-modal-mcp", "onclick", () => ($("modal-mcp").hidden = true));
  bind("modal-mcp", "onclick", (e) => {
    if (e.target === $("modal-mcp")) $("modal-mcp").hidden = true;
  });

  bind("btn-view-html", "onclick", () => {
    $("generated-html-code").textContent = state.generatedHtml || "";
    $("modal-html").hidden = false;
  });
  bind("close-modal-html", "onclick", () => ($("modal-html").hidden = true));
  bind("modal-html", "onclick", (e) => {
    if (e.target === $("modal-html")) $("modal-html").hidden = true;
  });
  bind("btn-copy-html", "onclick", async () => {
    const btn = $("btn-copy-html");
    try {
      await navigator.clipboard.writeText(state.generatedHtml || "");
      btn.textContent = "✓ Đã chép";
      setTimeout(() => (btn.textContent = "Chép HTML"), 1400);
    } catch {}
  });

  // ==================== AUTH CONTROLS ====================
  bind("btn-toggle-key", "onclick", () => {
    const inp = $("auth-key-input");
    if (inp) inp.type = inp.type === "password" ? "text" : "password";
  });

  bind("auth-form", "onsubmit", async (e) => {
    e.preventDefault();
    const key = $("auth-key-input").value.trim();
    if (!key) {
      showAuthError("Vui lòng nhập Access Key.");
      return;
    }
    const submitBtn = $("btn-auth-submit");
    submitBtn.disabled = true;
    submitBtn.textContent = "Đang xác thực key...";
    showAuthError("");
    try {
      const resp = await fetch("/api/auth/login", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        showAuthError(data.error || `Đăng nhập thất bại (HTTP ${resp.status}).`);
        return;
      }
      $("auth-key-input").value = "";
      showStudioWorkspace(data.key);
    } catch (err) {
      showAuthError(`Không thể kết nối máy chủ: ${err.message}`);
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "🔑 Đăng nhập vào Studio";
    }
  });

  bind("btn-logout", "onclick", async () => {
    const ok = window.confirm(
      "Lưu ý: Mỗi Access Key chỉ cho phép đăng nhập 1 lần duy nhất.\n\nNếu bạn đăng xuất, bạn sẽ KHÔNG thể dùng lại key cũ để đăng nhập lại (cần quản trị viên cấp key mới).\n\nBạn có chắc chắn muốn đăng xuất?"
    );
    if (!ok) return;
    await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" }).catch(() => {});
    forceShowLogin("Bạn đã đăng xuất. Vui lòng nhập Access Key mới để đăng nhập lại.");
  });

  // ==================== BOOT ====================
  async function loadCatalogAndStart() {
    try {
      const resp = await fetch("/api/catalog", { cache: "no-store" });
      if (resp.status === 401) {
        forceShowLogin("Vui lòng đăng nhập bằng Access Key hợp lệ.");
        return;
      }
      const data = await resp.json();
      state.voices = data.voices || [];
      state.styles = data.styles || [];

      const pill = $("codex-pill");
      if (data.codex && data.codex.available) {
        pill.textContent = `✓ ${data.codex.version} · MCP Sẵn sàng`;
        pill.classList.add("ok");
      } else {
        pill.textContent = "⚠ Không thấy lệnh codex trong PATH";
        pill.classList.add("warn");
      }
      $("mcp-add-cmd").textContent = data.codexMcpAddCommand || "";

      if (state.voices.length && !state.voices.some((v) => v.id === state.selectedVoice)) {
        state.selectedVoice = state.voices[0].id;
      }
      if (state.styles.length && !state.styles.some((s) => s.id === state.selectedStyle)) {
        state.selectedStyle = state.styles[0].id;
      }

      updateSelectedVoiceChip();
      renderVoices();
      renderStyles();
      updateStageAspect();
      updatePromptPreview();
      if (data.status) renderSystemStatus(data.status);
      connectGlobalStatusStream();
    } catch (err) {
      appendLog(`✕ Không nạp được catalog: ${err.message}`, "err");
    }
  }

  async function boot() {
    initTheme();
    try {
      const resp = await fetch("/api/auth/me", { cache: "no-store" });
      const data = await resp.json();
      if (data && data.authenticated && data.key) {
        showStudioWorkspace(data.key);
      } else {
        forceShowLogin("");
      }
    } catch (err) {
      forceShowLogin(`Không thể kiểm tra trạng thái đăng nhập: ${err.message}`);
    }
  }

  boot();
})();
