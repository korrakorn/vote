// วาด QR ของหน้าที่กำหนด + เตือนถ้าเปิดจากไฟล์ในเครื่อง
function drawPosterQR(page) {
  const base = (typeof SITE_URL !== "undefined" && SITE_URL) ? SITE_URL.replace(/\/?$/, "/") : location.href;
  const url = new URL(page, base).href;
  const qr = qrcode(0, "M");
  qr.addData(url);
  qr.make();
  document.getElementById("qr").innerHTML = qr.createSvgTag({ cellSize: 8, margin: 0, scalable: true });
  document.getElementById("url").textContent = url.replace(/^https?:\/\//, "");
  if (url.startsWith("file:")) document.getElementById("warn").hidden = false;
}
