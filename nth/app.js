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
  let token = "", expiration, pending;

  async function request(route, body, session = token, signal) {
    const headers = { "Content-Type": "application/json" };
    if (session) headers.Authorization = "Bearer " + session;
    const response = await fetch(config.worker + route, {
      method: "POST", headers, body: JSON.stringify(body || {}),
      cache: "no-store", redirect: "error", credentials: "omit", signal
    });
    if (!response.ok) {
      const error = new Error(({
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
    token = "";
    grid.replaceChildren();
    page.hidden = logout.hidden = loadMoreButton.hidden = true;
    message.textContent = reason;
    form.reset();
    if (!dialog.open) dialog.showModal();
  }

  async function load(reset) {
    if (pending || !token) return;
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
      if (error.status === 401) lock("Phiên đã hết hạn. Hãy đăng nhập lại.");
      else setStatus(error.status ? error.message : "Không kết nối được máy chủ.", "error");
    } finally {
      if (pending === job) pending = null;
      refreshButton.disabled = loadMoreButton.disabled = false;
    }
  }

  form.onsubmit = async event => {
    event.preventDefault();
    const button = form.querySelector("button");
    if (button.disabled) return;
    button.disabled = true;
    message.textContent = "";
    try {
      const result = await request("/login", {
        username: form.elements.username.value.trim().toLowerCase(),
        password: form.elements.password.value
      });
      token = result.token;
      expiration = setTimeout(() => lock("Phiên đã hết hạn."), result.ttl);
      dialog.close();
      page.hidden = logout.hidden = false;
      load(true);
    } catch (error) {
      message.textContent = error.status ? error.message : "Không kết nối được máy chủ.";
    } finally {
      form.elements.password.value = "";
      button.disabled = false;
    }
  };
  logout.onclick = () => {
    const session = token;
    lock();
    request("/logout", {}, session).catch(() => {
      if (!token) message.textContent = "Đã ẩn video. Máy chủ chưa xác nhận đăng xuất.";
    });
  };
  dialog.oncancel = event => event.preventDefault();
  refreshButton.onclick = () => load(true);
  loadMoreButton.onclick = () => load(false);
  window.addEventListener("pagehide", () => lock());
  lock();
  if (!/^https:\/\/[a-z0-9.-]+$/i.test(config.worker || "") &&
      !/^http:\/\/127\.0\.0\.1:\d+$/.test(config.worker || "")) {
    message.textContent = "Chưa cấu hình địa chỉ máy chủ video.";
    form.querySelector("button").disabled = true;
  }
})();

