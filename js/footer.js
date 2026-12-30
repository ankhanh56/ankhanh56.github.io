(async () => {
  const footer = document.querySelector('[data-include="footer"]');
  if (!footer) return;

  // Tính đường dẫn từ file JS để dùng được ở mọi cấp thư mục.
  const url = new URL("../components/footer.html", document.currentScript.src);
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    footer.innerHTML = await response.text();
  } catch (error) {
    footer.hidden = true;
    console.error("Không thể tải footer", error);
  }
})();
