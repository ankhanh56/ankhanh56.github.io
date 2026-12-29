(function () {
  "use strict";

  const doc = document;

  /* ================= 1. MODAL MANAGER ================= */
  let lastFocus = null;

  function openModal(id) {
    const m = doc.getElementById(id);
    if (!m) return;
    lastFocus = doc.activeElement;
    m.classList.add("open");
    m.setAttribute("aria-hidden", "false");
    doc.body.classList.add("no-scroll");
    const closeBtn = m.querySelector(".modal-close");
    if (closeBtn) closeBtn.focus();
  }

  function closeModal(m) {
    m.classList.remove("open");
    if (!doc.querySelector(".modal.open"))
      doc.body.classList.remove("no-scroll");
    if (lastFocus && typeof lastFocus.focus === "function") lastFocus.focus();
    m.setAttribute("aria-hidden", "true");
  }

  doc.addEventListener("click", function (e) {
    const opener = e.target.closest("[data-open]");
    if (opener) {
      e.preventDefault();
      openModal(opener.dataset.open);
      return;
    }
    const closer = e.target.closest("[data-close]");
    if (closer) {
      closeModal(closer.closest(".modal"));
    }
  });

  doc.addEventListener("keydown", function (e) {
    if (e.key === "Escape")
      doc.querySelectorAll(".modal.open").forEach(closeModal);
  });
})();
