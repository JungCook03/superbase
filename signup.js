async function signUp(db) {
  const email = $("email").value.trim();
  const password = $("password").value;
  if (password !== $("password2").value) {
    return showMessage("Hai mật khẩu không giống nhau.");
  }

  const { data, error } = await db.auth.signUp({
    email,
    password,
    // Link trong email xác nhận sẽ quay về trang chính
    options: { emailRedirectTo: new URL("./", location.href).href },
  });
  if (error) return showMessage("Đăng ký thất bại: " + error.message);

  // Có session = project tắt xác nhận email, vào thẳng ứng dụng
  if (data.session) return location.replace("./");

  $("signup-form").reset();
  showMessage("Hãy mở email và bấm link xác nhận. Nếu email đã đăng ký trước đó, hãy đăng nhập luôn.", "success");
}

async function initSignup() {
  const db = createDb();
  if (!db) return;

  // Đang đăng nhập rồi thì không cần đăng ký
  const { data } = await db.auth.getSession();
  if (data.session) return location.replace("./");

  $("signup-form").addEventListener("submit", (e) => {
    e.preventDefault();
    showMessage("");
    withBusy($("signup-btn"), () => signUp(db));
  });
  $("signup-btn").disabled = false;
}

initSignup();
