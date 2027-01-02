(async () => {
  const footer = document.querySelector('[data-include="footer"]');
  if (!footer) return;

  // Tính đường dẫn từ file JS để dùng được ở mọi cấp thư mục.
  const url = new URL("../components/footer.html", document.currentScript.src);
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    footer.innerHTML = await response.text();
    const year = footer.querySelector("[data-year]");
    const format = new Intl.DateTimeFormat("vi-VN", {
      year: "numeric",
      timeZone: "Asia/Ho_Chi_Minh",
    });
    function updateYear() {
      year.textContent = format.format(new Date());
    }
    updateYear();
    document.addEventListener("visibilitychange", updateYear);
    setInterval(updateYear, 60000);
  } catch (error) {
    footer.hidden = true;
    console.error("Không thể tải footer", error);
  }
})();
