(() => {
  "use strict";

  const config = window.NTH_CONFIG || {};
  const grid = document.querySelector("#video-grid");
  const status = document.querySelector("#status");
  const refreshButton = document.querySelector("#refresh");
  const loadMoreButton = document.querySelector("#load-more");
  function setStatus(message, kind = "") {
    status.textContent = message;
    status.className = `status ${kind}`.trim();
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[character]);
  }

  function formatDuration(isoDuration) {
    const match = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(isoDuration || "");
    if (!match) return "";
    const hours = Number(match[1] || 0);
    const minutes = Number(match[2] || 0);
    const seconds = Number(match[3] || 0);
    return hours
      ? `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`
      : `${minutes}:${String(seconds).padStart(2, "0")}`;
  }

  function formatViews(value) {
    const count = Number(value || 0);
    if (count >= 1_000_000) return `${(count / 1_000_000).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} Tr lượt xem`;
    if (count >= 1_000) return `${(count / 1_000).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} N lượt xem`;
    return `${count.toLocaleString("vi-VN")} lượt xem`;
  }

  function createCard(item) {
    const videoId = item.id;
    const title = escapeHtml(item.title || "Video YouTube");
    const channel = escapeHtml(item.channel || "YouTube");
    const thumbnail = "https://i.ytimg.com/vi/" + encodeURIComponent(videoId) + "/hqdefault.jpg";
    const duration = formatDuration(item.duration);
    const views = item.views;
    const safeId = encodeURIComponent(videoId);

    const article = document.createElement("article");
    article.className = "video-card card reveal";
    article.innerHTML = `
      <a class="thumbnail" href="https://www.youtube.com/watch?v=${safeId}" target="_blank" rel="noopener noreferrer" aria-label="Xem ${title} trên YouTube">
        <img src="${escapeHtml(thumbnail)}" alt="" loading="lazy">
        ${duration ? `<span class="duration">${duration}</span>` : ""}
      </a>
      <div class="video-info">
        <span class="channel-avatar" aria-hidden="true">▶</span>
        <div class="video-text">
          <a class="video-title" href="https://www.youtube.com/watch?v=${safeId}" target="_blank" rel="noopener noreferrer">${title}</a>
          <p class="channel-name">${channel}</p>
          ${views ? `<p class="video-meta">${formatViews(views)}</p>` : ""}
        </div>
      </div>`;
    return article;
  }

  const dialog = document.querySelector("#login");
  const form = document.querySelector("#login-form");
  const message = document.querySelector("#login-error");
  const page = document.querySelector("main");
  const logout = document.querySelector("#logout");
  let token = "", expiration, pending, active = false;
  const submit = form.querySelector("button");
  const channel = typeof BroadcastChannel === "function" ? new BroadcastChannel("nth-auth") : null;

  const errors = {
    quota: "YouTube đã hết hạn mức. Vui lòng thử lại sau.",
    denied: "Google từ chối quyền truy cập. Hãy kiểm tra giới hạn API key của Worker trong Google Cloud.",
    key: "Khoá YouTube của máy chủ không hợp lệ.",
    disabled: "Dự án Google Cloud chưa bật YouTube Data API v3.",
    parameters: "YouTube từ chối tham số. Hãy kiểm tra cấu hình playlist.",
    playlist: "Không tìm thấy playlist. Hãy kiểm tra ID hoặc quyền xem trên YouTube.",
    private: "YouTube không cho phép truy cập playlist này.",
    upstream: "Chưa nhận được phản hồi hợp lệ từ YouTube. Hãy thử tải lại."
  };

  async function request(route, body, session = token, signal) {
    const headers = { "Content-Type": "application/json" };
    if (session) headers.Authorization = "Bearer " + session;
    const response = await fetch(config.worker + route, {
      method: "POST", headers, body: JSON.stringify(body || {}),
      cache: "no-store", redirect: "error", credentials: "include", signal
    });
    if (!response.ok) {
      const { code } = await response.json().catch(() => ({}));
      const error = new Error(errors[code] || ({
        401: "Tài khoản hoặc mật khẩu không đúng.",
        429: "Bạn thao tác quá nhanh. Vui lòng thử lại sau một phút.",
        503: "Máy chủ chưa cấu hình xong."
      })[response.status] || "Không tải được dữ liệu. Vui lòng thử lại.");
      error.status = response.status;
      throw error;
    }
    return response.json();
  }

  function lock(reason = "") {
    clearTimeout(expiration);
    pending?.abort();
    pending = null;
    active = false;
    token = "";
    grid.replaceChildren();
    page.hidden = logout.hidden = loadMoreButton.hidden = true;
    message.textContent = reason;
    form.reset();
    if (!dialog.open) dialog.showModal();
  }

  async function load(reset) {
    if (pending || !active) return;
    const job = pending = new AbortController();
    refreshButton.disabled = loadMoreButton.disabled = true;
    setStatus("Đang tải video…");
    try {
      const data = await request(reset ? "/videos" : "/next", {}, token, job.signal);
      if (job !== pending) return;
      if (reset) grid.replaceChildren();
      for (const item of data.items) grid.append(createCard(item));
      loadMoreButton.hidden = !data.hasMore;
      setStatus(grid.children.length ? "Đang hiển thị " + grid.children.length + " video." : "Chưa có video để hiển thị.");
    } catch (error) {
      if (job !== pending) return;
      if (error.status === 401) lock("Phiên đã hết hoặc quyền xem đã thay đổi. Hãy đăng nhập lại.");
      else setStatus(error.status ? error.message : "Không kết nối được máy chủ.", "error");
    } finally {
      if (pending === job) pending = null;
      refreshButton.disabled = loadMoreButton.disabled = false;
    }
  }

  function unlock(result) {
    token = result.token || "";
    active = true;
    if (token) expiration = setTimeout(() => lock("Phiên tạm đã hết hạn."), result.ttl);
    document.querySelector("#session-note").hidden = !token;
    dialog.close();
    page.hidden = logout.hidden = false;
    load(true);
  }

  // Worker kiểm tra cookie HttpOnly. Nếu cookie bị chặn, dùng mã tạm trong RAM.
  async function restore() {
    submit.disabled = true;
    try {
      const result = await request("/session");
      if (result.remembered) unlock(result);
      else lock();
    } catch (error) {
      lock(error.status === 401 ? "" : "Không kiểm tra được phiên. Hãy thử lại.");
    } finally {
      submit.disabled = false;
    }
  }

  form.onsubmit = async event => {
    event.preventDefault();
    if (submit.disabled) return;
    submit.disabled = true;
    message.textContent = "";
    try {
      const result = await request("/login", {
        username: form.elements.username.value.trim().toLowerCase(),
        password: form.elements.password.value,
        remember: true
      });
      unlock(result);
    } catch (error) {
      message.textContent = error.status ? error.message : "Không kết nối được máy chủ.";
    } finally {
      form.elements.password.value = "";
      submit.disabled = false;
    }
  };
  logout.onclick = async () => {
    const session = token;
    lock("Đang đăng xuất…");
    submit.disabled = true;
    try {
      await request("/logout", {}, session);
      channel?.postMessage("logout");
      await restore();
    } catch (error) {
      if (error.status === 401) await restore();
      else {
        message.textContent = "Chưa xác nhận đăng xuất. Hãy kết nối lại hoặc xoá cookie của trang.";
        submit.disabled = false;
      }
    }
  };
  if (channel) channel.onmessage = event => {
    if (event.data === "logout") lock();
  };
  dialog.oncancel = event => event.preventDefault();
  refreshButton.onclick = () => load(true);
  loadMoreButton.onclick = () => load(false);
  window.addEventListener("pagehide", () => lock());
  window.addEventListener("pageshow", event => { if (event.persisted) restore(); });
  if (!/^https:\/\/[a-z0-9.-]+$/i.test(config.worker || "") &&
      !/^http:\/\/127\.0\.0\.1:\d+$/.test(config.worker || "")) {
    lock("Chưa cấu hình địa chỉ máy chủ video.");
    submit.disabled = true;
  } else {
    restore();
  }
})();

