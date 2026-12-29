(function () {
  "use strict";

  const doc = document;

  /* ================= 2. COPY + TOAST ================= */
  const toastEl = doc.getElementById("toast");
  let toastTimer;

  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastEl.classList.remove("show");
    }, 2200);
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      toast("Đã copy: " + text);
    } catch (_) {
      const ta = doc.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      doc.body.appendChild(ta);
      ta.select();
      try {
        if (!doc.execCommand("copy")) throw new Error("Copy failed");
        toast("Đã copy: " + text);
      } catch (__) {
        toast("Không copy được, bạn copy tay nhé: " + text);
      }
      ta.remove();
    }
  }

  doc.addEventListener("click", function (e) {
    const btn = e.target.closest("[data-copy]");
    if (btn) copyText(btn.dataset.copy);
  });

  /* ================= 3. LIVE CLOCK (giờ TP.HCM) ================= */
  const clockEl = doc.getElementById("clock");
  const fmt = new Intl.DateTimeFormat("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    timeZone: "Asia/Ho_Chi_Minh",
  });

  function tick() {
    clockEl.textContent = fmt.format(new Date());
  }

  tick();
  setInterval(tick, 1000);
})();
