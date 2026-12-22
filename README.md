# Website xe Ford và công cụ báo giá

Trang web giới thiệu xe Ford của đại lý, kèm khu quản trị để tư vấn viên tạo "THƯ BÁO GIÁ" và xuất ra ảnh PNG, PDF, Excel.

- **Trang cho khách:** danh sách xe, trang chi tiết từng xe, form "Nhận báo giá".
- **Khu quản trị:** `https://<địa-chỉ-trang>/admin`. Chỉ nhân viên có tài khoản mới vào được.
- **Chạy bằng gói miễn phí** của Netlify (trang web) và Supabase (dữ liệu, đăng nhập, ảnh).

**Mục lục**

- [Trước khi bắt đầu](#trước-khi-bắt-đầu)
- [Phần A. Triển khai lần đầu (9 bước)](#phần-a-triển-khai-lần-đầu-9-bước)
- [Phần B. Dùng hằng ngày](#phần-b-dùng-hằng-ngày)
- [Phần C. Giới hạn gói miễn phí](#phần-c-giới-hạn-gói-miễn-phí)
- [Phần D. Cho lập trình viên](#phần-d-cho-lập-trình-viên)

## Trước khi bắt đầu

Cần 3 tài khoản, đều có gói miễn phí:

1. **GitHub**: nơi chứa mã nguồn này (gọi là "repo").
2. **Supabase** (supabase.com): cơ sở dữ liệu, đăng nhập, lưu ảnh.
3. **Netlify** (netlify.com): chạy trang web. Nên đăng nhập Netlify bằng chính tài khoản GitHub.

**Cách đọc hướng dẫn.** Khung chữ như dưới đây là "ảnh chụp màn hình bằng chữ". Mũi tên `→` nghĩa là "bấm vào, rồi tới".

```
Supabase → SQL Editor → New query → dán → Run
```

Giao diện của Supabase, Netlify và GitHub thỉnh thoảng đổi chỗ hoặc đổi tên nút. Nếu không thấy đúng chữ trong hướng dẫn, hãy tìm theo **tên cài đặt**, ví dụ "Allow new users to sign up", "service_role", "Environment variables".

---

## Phần A. Triển khai lần đầu (9 bước)

### Bước 1. Tạo dự án Supabase (vùng Singapore)

```
supabase.com → Sign in → New project
  Name ................ ford-website   (tên tùy ý)
  Database Password ... bấm Generate, lưu lại ở nơi an toàn
  Region .............. Singapore
→ Create new project
```

Chờ tới khi dự án báo sẵn sàng.

Sau đó **tắt đăng ký tự do**. Tài khoản nhân viên chỉ do quản trị tạo ngay trong trang web, không ai tự đăng ký được.

```
Supabase → Authentication → Sign In / Providers
  Allow new users to sign up ... TẮT
→ Save
```

### Bước 2. Tạo bảng và dữ liệu mẫu

1. Trên GitHub, mở file `supabase/setup.sql` của repo. Bấm nút **Copy raw file** (hoặc bấm **Raw**, chọn hết rồi copy).
2. Dán vào Supabase và chạy:

   ```
   Supabase → SQL Editor → New query → dán toàn bộ → Run
   ```

3. Thấy báo **Success** là xong.

Lưu ý:

- Chỉ chạy **một lần** trên dự án mới. Nếu báo lỗi có chữ `already exists` thì file này đã được chạy trước đó.
- Sau bước này, **Security Advisor** của Supabase (mục Advisors) sẽ cảnh báo các view tên `public_*`, ví dụ "Security Definer View". **Đây là chủ ý, không cần sửa.** Các view này chỉ đưa ra những cột công khai của dữ liệu đã bật hiển thị, để khách xem được trang web.

### Bước 3. Lấy URL, anon key và service role key

```
Supabase → Project Settings → API
  Project URL ..... (1) dùng cho NEXT_PUBLIC_SUPABASE_URL
  anon  public .... (2) dùng cho NEXT_PUBLIC_SUPABASE_ANON_KEY
  service_role .... (3) bấm Reveal, dùng cho SUPABASE_SERVICE_ROLE_KEY
```

Nếu trang này không còn các khóa trên, hãy tìm theo tên `anon` và `service_role` trong phần cài đặt API của dự án.

Dự án Supabase mới có thể hiện tên khóa kiểu mới: dán khóa `sb_publishable_…` vào `NEXT_PUBLIC_SUPABASE_ANON_KEY`, khóa `sb_secret_…` vào `SUPABASE_SERVICE_ROLE_KEY`. Khóa `sb_secret_…` cũng bí mật như khóa service_role.

> ⚠️ **Khóa service_role là bí mật**: ai có khóa này có toàn quyền với dữ liệu.
> Chỉ dán vào Netlify (Bước 4). Không gửi qua chat, email, Zalo. Không dán vào trình duyệt hay trang web nào khác.

### Bước 4. Netlify: Import từ GitHub → khai biến môi trường → Deploy

**4.1. Nối repo**

```
app.netlify.com → Add new site → Import an existing project
  → GitHub → (cho phép Netlify đọc GitHub) → chọn repo này
```

Giao diện mới của Netlify có thể ghi "project" thay cho "site".

Phần cài đặt build (**Build settings**) để nguyên. Netlify tự đọc từ file `netlify.toml` của repo: lệnh `npm run build`, thư mục `.next`, Node 22.

**4.2. Khai biến môi trường**

```
(màn hình import) → Add environment variables → thêm từng dòng
```

| Tên biến (Key) | Giá trị (Value) |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | (1) Project URL ở Bước 3 |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | (2) khóa anon public |
| `SUPABASE_SERVICE_ROLE_KEY` | (3) khóa service_role (bí mật) |
| `NEXT_PUBLIC_SITE_URL` | **Bắt buộc.** Địa chỉ https cuối cùng của trang, **không có dấu `/` ở cuối**, ví dụ `https://ten-trang.netlify.app`. Dùng cho sơ đồ trang (sitemap) và robots, và làm địa chỉ gốc cho thẻ meta của trang (metadataBase). |
| `RESEND_API_KEY`, `RESEND_FROM` | Không bắt buộc, xem Bước 8. |

**4.3. Deploy**

```
→ Deploy
```

Chờ tới khi bản deploy báo **Published**.

**4.4. Đặt đúng địa chỉ trang**

Lần deploy đầu, Netlify mới cấp địa chỉ dạng `https://<tên>.netlify.app`. Nếu `NEXT_PUBLIC_SITE_URL` chưa đúng địa chỉ này, sửa lại rồi deploy lại:

```
Netlify → (trang của bạn) → Site configuration → Environment variables
  → NEXT_PUBLIC_SITE_URL → https://<tên>.netlify.app → Save
Netlify → Deploys → Trigger deploy → Deploy site
```

Các biến bắt đầu bằng `NEXT_PUBLIC_` được gắn vào trang lúc build, nên **đổi xong phải deploy lại** mới có tác dụng.

**4.5. Kiểm tra bản deploy**

Plugin chạy Next.js trên Netlify (`@netlify/plugin-nextjs`) đã được khai sẵn trong `netlify.toml`. Xem nhật ký deploy có nhắc tới plugin này:

```
Netlify → Deploys → (bản mới nhất) → Deploy log
  tìm dòng có chữ  @netlify/plugin-nextjs
```

Mở `https://<tên>.netlify.app/api/health`:

- Thấy `{"ok":true}`: trang web đã nối được Supabase.
- Thấy `{"ok":false}`: kiểm tra lại 3 biến Supabase ở 4.2, rồi deploy lại.

**4.6. Báo địa chỉ trang cho Supabase**

Để các đường link trong email của Supabase (ví dụ email đặt lại mật khẩu) trỏ về đúng trang:

```
Supabase → Authentication → URL Configuration
  Site URL ... https://<tên>.netlify.app
→ Save
```

### Bước 5. Mở `/admin/thiet-lap` để tạo quản trị

Làm **ngay sau khi deploy**: khi chưa có quản trị nào, người mở trang này đầu tiên sẽ tạo được tài khoản quản trị.

```
Mở https://<tên>.netlify.app/admin/thiet-lap
  Họ tên ...... tên của bạn
  Email ....... email của bạn (ví dụ admin@example.com)
  Mật khẩu .... tối thiểu 8 ký tự
→ Tạo tài khoản quản trị
```

Từ đó về sau trang này chỉ báo **"Đã thiết lập"**. Đăng nhập ở `https://<tên>.netlify.app/admin/dang-nhap`.

### Bước 6. Vào trang Phí lăn bánh và trang Xe, kiểm tra các mục "Cần kiểm tra"

Giá xe và các loại phí trong dữ liệu mẫu được lấy từ nguồn công khai. **Phải đối chiếu với bảng giá của đại lý trước khi dùng thật.** Mục nào cần xem lại có nhãn vàng **"Cần kiểm tra"**.

```
Quản trị → Phí lăn bánh
  hàng có nhãn "Cần kiểm tra" → sửa số nếu cần → Đã kiểm tra → Lưu

Quản trị → Xe → (chọn xe có nhãn "Cần kiểm tra")
  Phiên bản & giá → sửa giá nếu cần → Lưu   (Lưu là xác nhận đã kiểm tra giá)
```

Dữ liệu mẫu **không có ảnh xe và logo** (không dùng ảnh, logo của Ford). Hãy tải ảnh của bạn lên:

```
Quản trị → Xe → (chọn xe) → Ảnh → Tải ảnh lên → Lưu
Quản trị → Cài đặt → Logo / Ảnh banner → Chọn ảnh → Lưu
```

Xe nào chưa bật **Hiển thị** thì khách chưa thấy. Kiểm tra giá xong, bật **Hiển thị trên trang web** rồi Lưu. Cũng trong **Cài đặt**, điền tên đại lý, hotline, Zalo, địa chỉ.

### Bước 7. Đặt `SITE_URL` trong GitHub → Settings → Variables

Supabase miễn phí sẽ **tạm dừng dự án** nếu khoảng một tuần không có hoạt động. Repo có sẵn một tác vụ tự động (workflow "Giữ Supabase thức (keep-alive)") gọi trang `/api/health` mỗi ngày lúc 9:17 sáng giờ Việt Nam để dự án không bị dừng. Tác vụ chỉ chạy khi đã đặt biến `SITE_URL`:

```
GitHub → (repo) → Settings → Secrets and variables → Actions
  → tab Variables → New repository variable
      Name .... SITE_URL
      Value ... https://<tên>.netlify.app
  → Add variable
```

Chạy thử bằng tay một lần:

```
GitHub → (repo) → Actions → Giữ Supabase thức (keep-alive) → Run workflow → Run workflow
```

- Dấu tích xanh: chạy tốt.
- Dấu X đỏ: trang web hoặc Supabase đang lỗi. Mở lần chạy đó để xem, và thử mở `/api/health`.

Nếu repo để **công khai (public)**, GitHub sẽ tự tắt các workflow chạy theo lịch khi repo không có hoạt động gì trong 60 ngày. Khi đó vào tab **Actions**, chọn workflow này và bật lại (**Enable workflow**).

### Bước 8. (Không bắt buộc) Resend: email báo khách, SMTP riêng cho email của Supabase

**8.1. Email báo khi có khách mới gửi form**

```
resend.com → API Keys → Create API key → copy khóa
Netlify → Site configuration → Environment variables
  RESEND_API_KEY ... khóa vừa tạo
  RESEND_FROM ...... địa chỉ gửi đi, thuộc tên miền đã xác minh trong Resend
→ Deploys → Trigger deploy → Deploy site
Quản trị → Cài đặt → Thông báo → Thêm email → Thêm → Lưu
```

Email báo khách mới gửi tới các địa chỉ đã thêm trong **Cài đặt**. Không đặt `RESEND_API_KEY` thì trang web vẫn chạy bình thường, chỉ không gửi email. Khách mới luôn hiện trong mục **Khách**.

**8.2. SMTP riêng cho email quên mật khẩu**

Hiện nay nhân viên quên mật khẩu thì quản trị đặt lại cho họ (**Tài khoản → Đặt lại mật khẩu**), không cần email.

Email do Supabase tự gửi (ví dụ email quên mật khẩu) đi qua dịch vụ gửi có sẵn của Supabase, bị giới hạn rất chặt. Muốn Supabase gửi được email quên mật khẩu tới nhân viên, hãy cài SMTP riêng (có thể dùng SMTP của Resend):

```
Supabase → Authentication → Emails → SMTP Settings
  bật Custom SMTP → điền thông tin máy chủ SMTP → Save
```

### Bước 9. Gắn tên miền

```
Netlify → (trang của bạn) → Domain management → Add a domain → làm theo hướng dẫn
```

Gắn xong tên miền (ví dụ `https://www.ten-mien-cua-ban.vn`), cập nhật địa chỉ mới ở 3 nơi:

1. Netlify: `NEXT_PUBLIC_SITE_URL` (không có dấu `/` ở cuối).
2. Supabase: `Authentication → URL Configuration → Site URL`.
3. GitHub: biến `SITE_URL` (Bước 7).

Rồi deploy lại: `Netlify → Deploys → Trigger deploy → Deploy site`.

---

## Phần B. Dùng hằng ngày

Hướng dẫn nhanh cho tư vấn viên. Đăng nhập ở `/admin/dang-nhap`.

**Tạo và gửi báo giá**

```
Báo giá → Tạo báo giá
  chọn Xe, Nơi đăng ký, điền Khách hàng, Giảm giá, Đã cọc...
→ Lưu & xem trước
→ Gửi  |  Tải ảnh  |  Tải PDF  |  Tải Excel
```

- Số tiền gõ tắt được, ví dụ `900tr`, `1,5ty`.
- Số vô lý (giảm giá lớn hơn giá xe, cọc lớn hơn giá lăn bánh...) sẽ báo lỗi và không lưu được.

**Làm báo giá tương tự**: mở báo giá cũ → **Nhân bản** → sửa → Lưu & xem trước.

**Khách để lại thông tin**: mục **Khách**. Gọi lại cho khách, đổi trạng thái (Mới, Đã liên hệ, Đã báo giá, Đã chốt, Không mua), hoặc bấm **Tạo báo giá** ngay từ khách đó.

**Hồ sơ**: sửa họ tên, SĐT, Zalo của mình, và đổi mật khẩu.

**Dành cho quản trị**

| Mục | Dùng để |
| --- | --- |
| Xe | Thêm, sửa xe, phiên bản, giá, màu, ảnh. Bật/tắt hiển thị. |
| Quà tặng | Danh sách quà tặng, khuyến mãi dùng trong báo giá. |
| Phí lăn bánh | Thuế trước bạ, phí biển số theo nơi đăng ký, các loại phí theo nhóm xe. |
| Cài đặt | Tên đại lý, hotline, Zalo, địa chỉ, logo, banner, email nhận thông báo, nội dung thư báo giá. |
| Tài khoản | Tạo tài khoản tư vấn viên, đổi vai trò, đặt lại mật khẩu. Nhân viên nghỉ thì **Khóa** tài khoản, không xóa. Luôn phải còn ít nhất một quản trị đang hoạt động. |

---

## Phần C. Giới hạn gói miễn phí

Tại thời điểm viết (có thể thay đổi, xem trang giá của từng dịch vụ):

- **Supabase Free**: khoảng 500 MB cơ sở dữ liệu và 1 GB lưu ảnh. Dự án tạm dừng nếu khoảng một tuần không có hoạt động (Bước 7 giúp tránh việc này).
- **Netlify Free**: có hạn mức băng thông và số phút build mỗi tháng.

Ảnh tải lên trong khu quản trị đã được nén nhỏ trước khi lưu.

---

## Phần D. Cho lập trình viên

**Chạy ở máy**

```bash
# Node 22
npm ci
cp .env.example .env.local   # điền khóa của một dự án Supabase
npm run dev                  # http://localhost:3000
```

**Kiểm thử**

```bash
npm test             # unit test (Vitest)
npm run test:db      # test CSDL, cần Postgres 16 chạy ở máy (tự tạo lại CSDL ford_test)
npm run test:e2e     # Playwright; tự bật `npm run dev`. Các test e2e/full/* báo skipped
```

**E2E đầy đủ với Supabase thật**

> ⚠️ Lệnh này **XÓA toàn bộ tài khoản, báo giá và khách** của dự án Supabase đang khai trong `.env.local`.
> Chỉ chạy với một dự án Supabase **riêng để thử**, đã chạy `supabase/setup.sql`. Không bao giờ chạy với dự án thật.

`.env.local` trỏ tới dự án thử đó: các biến của `.env.example`, cộng thêm `E2E_DATABASE_URL`, là chuỗi kết nối Postgres của **chính dự án thử**:

```
Supabase (dự án thử) → Connect → chọn chuỗi kết nối dạng URI → copy
  thay [YOUR-PASSWORD] bằng mật khẩu database của dự án thử
.env.local:
  E2E_DATABASE_URL=postgresql://postgres.<ref>:<mật-khẩu>@<host>:<cổng>/postgres
```

`E2E_DATABASE_URL` chỉ dùng cho lệnh test này. Không đặt biến này trên Netlify.

```bash
E2E_FULL=1 E2E_ALLOW_WIPE=1 npm run test:e2e
```

- `e2e/full/global-setup.ts` dọn dữ liệu trước khi chạy, trong một giao dịch SQL qua `E2E_DATABASE_URL` (`E2E_WIPE_SQL` trong `e2e/full/wipe.ts`). Giữ nguyên xe, phí, quà tặng, cài đặt. Lỗi ở bất kỳ bước nào thì rollback, không xóa gì.
- Từ chối chạy, trước khi kết nối, khi:
  - thiếu `E2E_FULL=1` hoặc `E2E_ALLOW_WIPE=1` trên dòng lệnh (đặt trong `.env.local` không có tác dụng);
  - thiếu `E2E_DATABASE_URL`;
  - `E2E_DATABASE_URL` không cùng dự án với `NEXT_PUBLIC_SUPABASE_URL` (`https://<ref>.supabase.co`): chuỗi kết nối phải có user `postgres.<ref>` hoặc host `db.<ref>.supabase.co`. Supabase chạy ở máy (`localhost`, `127.0.0.1`) thì bỏ qua so mã dự án, nhưng CSDL cũng phải ở máy.
- Chạy lại nhiều lần trên cùng dự án thử được: mỗi lần đều dọn sạch tài khoản (kể cả quản trị cuối cùng), báo giá, khách và bộ đếm số báo giá.
- `e2e/full/auth.spec.ts` chạy trước để tạo quản trị đầu tiên, các file còn lại chạy sau, tuần tự.

**Sửa CSDL**

Sửa file trong `supabase/migrations/` hoặc `supabase/seed.sql`, rồi sinh lại `supabase/setup.sql`:

```bash
npm run db:bundle            # sinh lại setup.sql
npm run db:bundle -- --check # báo lỗi nếu setup.sql chưa cập nhật
```
