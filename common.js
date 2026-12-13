// Phần dùng chung cho index.html và signup.html

// Luôn dùng "localhost": phiên đăng nhập lưu theo origin (127.0.0.1 và localhost là 2 nơi khác nhau)
// và Redirect URL của link xác nhận email trên Supabase được cấu hình là http://localhost:5500/
if (location.hostname === "127.0.0.1") {
  location.replace(location.href.replace("//127.0.0.1", "//localhost"));
}

const $ = (id) => document.getElementById(id);

function showMessage(text, type = "error") {
  const el = $("message");
  el.textContent = text;
  el.className = type;
  el.hidden = !text;
}

// Khóa nút khi đang gọi mạng để tránh bấm 2 lần, và báo lỗi nếu có exception
async function withBusy(button, task) {
  button.disabled = true;
  try {
    await task();
  } catch (err) {
    showMessage("Lỗi: " + err.message);
  } finally {
    button.disabled = false;
  }
}

// Tạo Supabase client; trả về null (kèm thông báo) nếu chưa sẵn sàng
function createDb() {
  const { url, key } = window.SUPABASE_CONFIG ?? {};
  if (!window.supabase) {
    showMessage("Không tải được thư viện supabase-js. Kiểm tra kết nối mạng.");
    return null;
  }
  if (!url || !key || url.includes("YOUR-") || key.includes("YOUR-")) {
    showMessage("Chưa cấu hình: hãy điền Project URL và publishable key vào file config.js (xem README.md).");
    return null;
  }
  return window.supabase.createClient(url, key);
}
