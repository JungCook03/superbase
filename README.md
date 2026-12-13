# Supabase demo: Auth + Student CRUD

Ứng dụng web thuần HTML/CSS/JavaScript (không cần build) truy cập thẳng Supabase bằng `supabase-js`.

## 1. Supabase là gì?

Supabase là nền tảng Backend-as-a-Service mã nguồn mở, xây trên PostgreSQL.

| Thành phần | Chức năng | Dùng trong demo |
|---|---|---|
| Database | PostgreSQL đầy đủ | Bảng `students` |
| Auth | Đăng ký, đăng nhập, phát hành JWT | Có |
| Data API | Tự sinh REST API từ bảng | Có (qua `supabase-js`) |
| Row Level Security | Phân quyền theo từng dòng | Có |
| Storage | Lưu file | Không |
| Realtime | Đẩy thay đổi dữ liệu theo thời gian thực | Không |
| Edge Functions | Chạy code phía server | Không |

Luồng hoạt động:

```
Trình duyệt (supabase-js)
  ├─ Auth:     email + mật khẩu ──► nhận JWT (access token + refresh token)
  └─ Data API: request + JWT ──► PostgreSQL kiểm tra GRANT + RLS ──► trả dữ liệu
```

Không có server riêng nên **bảo mật nằm ở database**. Publishable key được phép công khai;
thứ bảo vệ dữ liệu là GRANT và RLS. Secret key / `service_role` key bỏ qua RLS, không bao giờ đưa lên web.

## 2. Cài đặt

1. Tạo tài khoản và một project tại https://supabase.com/dashboard.
2. Mở **SQL Editor**, dán toàn bộ nội dung `supabase/schema.sql`, bấm **Run**.
3. Lấy **Project URL** và **publishable key** (nút **Connect** hoặc Project Settings > API Keys), điền vào `config.js`.
4. Trong **Authentication**:
   - *URL Configuration*: đặt **Site URL** là `http://localhost:5500/` và thêm Redirect URL `http://localhost:5500/`.
     Dùng đúng `localhost` (không dùng `127.0.0.1`): ứng dụng tự chuyển `127.0.0.1` sang `localhost`
     để phiên đăng nhập và link xác nhận email luôn khớp.
   - Muốn demo nhanh: tắt **Confirm email** (mục Sign In / Providers > Email) để đăng ký xong đăng nhập ngay.
     Nếu để bật, người dùng phải bấm link trong email; dịch vụ email mặc định của Supabase giới hạn rất chặt.
     Chỉ nên tắt khi học/thử nghiệm.

Tên mục trong Dashboard có thể thay đổi theo thời gian.

## 3. Chạy

```powershell
python -m http.server 5500 --bind 127.0.0.1
```

Mở http://localhost:5500 (đăng nhập; nếu mở 127.0.0.1 sẽ tự chuyển sang localhost). Trang đăng ký riêng: http://localhost:5500/signup.html

## 4. API đã dùng (xem `app.js`, `signup.js`)

| Chức năng | Lời gọi |
|---|---|
| Sign up | `db.auth.signUp({ email, password })` |
| Login | `db.auth.signInWithPassword({ email, password })` |
| Logout | `db.auth.signOut({ scope: "local" })` (chỉ đăng xuất trên trình duyệt này; mặc định `"global"` sẽ đăng xuất mọi thiết bị) |
| Theo dõi phiên | `db.auth.onAuthStateChange(callback)` |
| Create | `db.from("students").insert(student).select()` |
| Read | `db.from("students").select("id, name, subject, score").order("id")` |
| Update | `db.from("students").update(student).eq("id", id).select()` |
| Delete | `db.from("students").delete().eq("id", id).select()` |

## 5. Bảng `students`

| Cột | Kiểu | Ghi chú |
|---|---|---|
| id | bigint | Tự tăng, khóa chính |
| name | text | Bắt buộc, 1-100 ký tự |
| subject | text | Bắt buộc, 1-100 ký tự |
| score | numeric(4,2) | 0 đến 10 |
| user_id | uuid | Người tạo, tự điền bằng `auth.uid()` |
| created_at | timestamptz | Tự điền |

Ghi chú về thiết kế:

- **Mỗi dòng là điểm của một sinh viên ở một môn.** Đề yêu cầu `student (id, name, subject, score)` nên giữ đúng 1 bảng;
  một sinh viên học 3 môn sẽ có 3 dòng (cùng `name`, khác `subject`).
- **`id` do database tự sinh**, là mã của dòng dữ liệu, không phải mã sinh viên do người dùng nhập.
  Dãy số tự tăng dùng chung cho mọi tài khoản, nên mỗi tài khoản sẽ thấy id không liền nhau
  (ví dụ tài khoản B có thể bắt đầu từ 7). Đây là hành vi bình thường của PostgreSQL identity, không phải lỗi.
- **Mỗi tài khoản chỉ xem, sửa, xóa được sinh viên do chính mình tạo.** Đề không bắt buộc điều này;
  demo chọn cách này để minh họa Row Level Security: việc chặn nằm trong database (cột `user_id` + policy),
  nên dù gọi thẳng API bằng publishable key cũng không đọc hay sửa được dữ liệu của người khác.

## 6. Kiểm tra phân quyền

1. Đăng ký tài khoản A, thêm vài sinh viên.
2. Đăng xuất, đăng ký tài khoản B: danh sách phải trống.
3. Đăng nhập lại A: dữ liệu vẫn còn.

## 7. Lỗi thường gặp

| Thông báo | Nguyên nhân |
|---|---|
| `permission denied for table students` | Thiếu GRANT: chạy lại `schema.sql` |
| `Could not find the table 'public.students'` | Chưa chạy SQL, hoặc Data API chưa expose schema `public` |
| `new row violates row-level security policy` | Policy insert không khớp |
| `Email not confirmed` | Chưa bấm link xác nhận |
| `Invalid API key` | Sai URL hoặc key trong `config.js` |

Từ năm 2026, bảng mới trong `public` có thể không được tự động mở cho Data API, nên `schema.sql` cấp GRANT tường minh.
Xem https://supabase.com/changelog/45329-breaking-change-tables-not-exposed-to-data-and-graphql-api-automatically

## Tài liệu

- https://supabase.com/docs/guides/getting-started/api-keys
- https://supabase.com/docs/guides/database/postgres/row-level-security
- https://supabase.com/docs/reference/javascript/introduction
