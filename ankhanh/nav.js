(() => {
  const nav = document.querySelector("nav");
  const show = () => nav.classList.remove("is-hidden");

  // Bỏ qua độ nảy khi cuộn quá đầu hoặc cuối trang trên điện thoại.
  function scrollPosition() {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    return Math.max(0, Math.min(window.scrollY, max));
  }

  let previous = scrollPosition();
  window.addEventListener("scroll", () => {
    const current = scrollPosition();
    if (current === previous) return;
    nav.classList.toggle("is-hidden", current > 0 && current > previous);
    previous = current;
  }, { passive: true });

  // Không đặt lớp phủ ở mép trên để tránh chặn thao tác trên nội dung.
  window.addEventListener("pointermove", (event) => {
    if (event.pointerType === "mouse" && event.clientY <= 24) show();
  });
  nav.addEventListener("focusin", show);
})();
