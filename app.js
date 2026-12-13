let db = null;        // Supabase client
let userId = null;    // người đang đăng nhập
let editingId = null; // id sinh viên đang sửa (null = đang thêm mới)

function renderSession(session) {
  const newUserId = session?.user.id ?? null;
  $("auth-view").hidden = !!session;
  $("app-view").hidden = !session;
  $("user-bar").hidden = !session;
  $("user-email").textContent = session?.user.email ?? "";

  
  if (newUserId === userId) return;
  userId = newUserId;
  resetStudentForm();
  $("student-rows").replaceChildren();
  if (userId) {
    showMessage("");
    $("auth-form").reset();
    loadStudents();
  }
}

async function login(email, password) {
  const { error } = await db.auth.signInWithPassword({ email, password });
  if (error) showMessage("Đăng nhập thất bại: " + error.message);
}

async function logout() {
  // scope "local": chỉ đăng xuất trên trình duyệt này.
  // Mặc định của signOut() là "global", sẽ đăng xuất luôn mọi thiết bị khác của tài khoản.
  const { error } = await db.auth.signOut({ scope: "local" });
  if (error) return showMessage("Đăng xuất thất bại: " + error.message);
  showMessage("Đã đăng xuất.", "success");
}

async function loadStudents() {
  const requestedBy = userId;
  const { data, error } = await db
    .from("students")
    .select("id, name, subject, score")
    .order("id");
  if (requestedBy !== userId) return; // đã logout / đổi tài khoản trong lúc chờ
  if (error) return showMessage("Không tải được danh sách: " + error.message);
  renderStudents(data);
}

function renderStudents(students) {
  const tbody = $("student-rows");
  tbody.replaceChildren();

  if (students.length === 0) {
    const td = tbody.insertRow().insertCell();
    td.colSpan = 5;
    td.className = "empty";
    td.textContent = "Chưa có sinh viên nào.";
    return;
  }

  for (const s of students) {
    const tr = tbody.insertRow();
    // textContent (không dùng innerHTML) để tránh XSS
    for (const value of [s.id, s.name, s.subject, s.score]) {
      tr.insertCell().textContent = value;
    }
    const actions = tr.insertCell();
    actions.className = "actions";

    const edit = document.createElement("button");
    edit.type = "button";
    edit.textContent = "Sửa";
    edit.className = "secondary";
    edit.onclick = () => startEdit(s);

    const del = document.createElement("button");
    del.type = "button";
    del.textContent = "Xóa";
    del.className = "danger";
    del.onclick = () => withBusy(del, () => deleteStudent(s));

    actions.append(edit, del);
  }
}

function startEdit(student) {
  editingId = student.id;
  $("name").value = student.name;
  $("subject").value = student.subject;
  $("score").value = student.score;
  $("form-title").textContent = `Sửa sinh viên #${student.id}`;
  $("save-btn").textContent = "Cập nhật";
  $("cancel-btn").hidden = false;
  $("name").focus();
}

function resetStudentForm() {
  editingId = null;
  $("student-form").reset();
  $("form-title").textContent = "Thêm sinh viên";
  $("save-btn").textContent = "Thêm";
  $("cancel-btn").hidden = true;
}

async function saveStudent() {
  const student = {
    name: $("name").value.trim(),
    subject: $("subject").value.trim(),
    score: Number($("score").value),
  };
  if (!student.name || !student.subject) {
    return showMessage("Họ tên và môn học không được để trống.");
  }

  // Ghi nhớ bản ghi đang lưu: trong lúc chờ mạng, người dùng có thể bấm "Sửa" dòng khác
  const targetId = editingId;
  const isEdit = targetId !== null;
  // .select() trả về các dòng bị tác động; RLS chặn thì mảng rỗng chứ không báo lỗi
  const query = isEdit
    ? db.from("students").update(student).eq("id", targetId)
    : db.from("students").insert(student);
  const { data, error } = await query.select();

  if (error) return showMessage("Không lưu được: " + error.message);

  // Chỉ xóa form nếu nó vẫn đang hiển thị đúng bản ghi vừa lưu
  if (editingId === targetId) resetStudentForm();

  if (data.length === 0) {
    // Thường do bản ghi đã bị xóa (ví dụ ở tab khác): thoát chế độ sửa và tải lại danh sách
    showMessage("Không có bản ghi nào được lưu. Sinh viên này có thể đã bị xóa.");
  } else {
    showMessage(isEdit ? "Đã cập nhật." : "Đã thêm sinh viên.", "success");
  }
  await loadStudents();
}

async function deleteStudent(student) {
  if (!confirm(`Xóa sinh viên "${student.name}"?`)) return;
  const { data, error } = await db.from("students").delete().eq("id", student.id).select();
  if (error) return showMessage("Không xóa được: " + error.message);

  if (editingId === student.id) resetStudentForm();
  showMessage(data.length === 0 ? "Không có bản ghi nào bị xóa." : "Đã xóa.",
    data.length === 0 ? "error" : "success");
  await loadStudents();
}

function init() {
  db = createDb();
  if (!db) return;

  $("auth-form").addEventListener("submit", (e) => {
    e.preventDefault();
    showMessage("");
    withBusy(e.submitter, () => login($("email").value.trim(), $("password").value));
  });
  $("logout-btn").addEventListener("click", (e) => withBusy(e.target, logout));
  $("student-form").addEventListener("submit", (e) => {
    e.preventDefault();
    withBusy($("save-btn"), saveStudent);
  });
  $("cancel-btn").addEventListener("click", resetStudentForm);

  // Không hiện form đăng nhập ở đây: renderSession sẽ hiện đúng màn hình
  // khi biết đã có phiên hay chưa, tránh form login nháy lên với người đã đăng nhập.
  // Chạy cho cả phiên đã lưu (INITIAL_SESSION), đăng nhập và đăng xuất.
  // setTimeout: không gọi API Supabase trực tiếp trong callback này (có thể bị treo).
  db.auth.onAuthStateChange((_event, session) => {
    setTimeout(() => renderSession(session), 0);
  });
}

init();
