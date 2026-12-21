# Thiết kế: Website xe Ford + công cụ báo giá

Ngày: 21/12/2026 · Trạng thái: chờ duyệt

## 1. Mục đích

Một tư vấn bán hàng / đại lý Ford cần:

- **Trang web cho khách**: xem các dòng xe, phiên bản, giá niêm yết, tính năng, khuyến mãi, rồi để lại thông tin để được tư vấn.
- **Công cụ nội bộ tạo báo giá**: thay cho file Excel "THƯ BÁO GIÁ" đang làm tay. Cần tạo nhanh trên điện thoại, số liệu tự tính, xuất PDF / ảnh / Excel để gửi khách qua Zalo.

**Thành công** khi:

- Từ lúc mở điện thoại đến lúc gửi xong báo giá cho khách mất dưới 1 phút.
- Không bao giờ có số sai.
- Đổi giá xe hay phí chỉ cần sửa ở một chỗ.

## 2. Người dùng và quyền

| Vai trò | Đăng nhập | Được làm |
|---|---|---|
| Khách | Không | Xem xe, gửi yêu cầu tư vấn |
| Tư vấn viên | Có | Tạo/sửa/xuất báo giá, xử lý khách để lại thông tin |
| Quản trị | Có | Mọi thứ của tư vấn viên + sửa xe, quà tặng, phí lăn bánh, cài đặt, tài khoản |

- Chỉ người đăng nhập mới tạo và xuất được báo giá (chủ dự án đã chốt).
- Không có đăng ký tài khoản công khai: quản trị tạo tài khoản cho tư vấn viên.
- Mỗi tài khoản có họ tên, SĐT và Zalo để in lên báo giá.
- *(Quyết định của người thiết kế)* Mọi người đăng nhập đều thấy toàn bộ khách và báo giá. Vai trò chỉ dùng để chặn việc sửa danh mục, phí, cài đặt và tài khoản.

## 3. Mục tiêu, không làm, tuyệt đối tránh

**Mục tiêu**

- Trang công khai đẹp, nhanh, ưu tiên điện thoại, chia sẻ link lên Zalo/Facebook có ảnh xem trước.
- Tạo báo giá trên một màn hình, phần lớn số liệu tự điền, dòng nào cũng sửa tay được.
- Báo giá giữ bố cục mẫu hiện tại. Xuất được PNG (gửi Zalo), PDF và Excel.
- Lưu lịch sử báo giá, tìm lại, nhân bản.
- Danh sách khách để lại thông tin, tạo báo giá từ khách bằng một nút.
- Tốn càng ít tiền càng tốt (Supabase gói miễn phí).

**Không làm (bản đầu)**

- Khách tự xuất báo giá hoặc tự xem giá lăn bánh.
- Tài khoản cho khách, thanh toán online, tính trả góp, so sánh xe, lịch lái thử, quản lý tồn kho, đa ngôn ngữ.
- Link xem báo giá online cho khách, gửi tin Zalo tự động (Zalo OA/ZNS).

**Tuyệt đối tránh**

- **Báo giá sai số.** Một con số sai gửi đi là mất tiền hoặc mất uy tín, nên toàn bộ phép tính nằm trong một module duy nhất và có test (§6.4).
- **Lộ dữ liệu nội bộ ra ngoài**: mức giảm giá mặc định, báo giá, SĐT khách. Khách chỉ đọc được những gì được phép (§6.6).
- **Báo giá cũ tự đổi số khi giá xe thay đổi.** Mỗi báo giá lưu bản chụp toàn bộ số liệu.
- **Admin phải mở máy tính mới làm được việc.** Mọi màn hình quản trị phải dùng tốt trên điện thoại.
- **Trang web trông như trang chính thức của Ford Việt Nam.** Đầu trang và chân trang ghi rõ tên đại lý / tư vấn viên.

## 4. Ràng buộc

- **Chi phí:**
  - Supabase gói Free giới hạn 500 MB dữ liệu, 1 GB ảnh, 5 GB băng thông/tháng. Ảnh phải được nén khi tải lên.
  - Supabase Free **tự tạm dừng sau 7 ngày ít hoạt động**, nên cần một tác vụ hằng ngày gọi vào CSDL.
  - Nơi chạy web: xem §8, câu hỏi còn mở.
- **Tiếng Việt toàn bộ:**
  - Tiền viết dạng `1.699.000.000` (dấu chấm ngăn nghìn).
  - Font phải đủ dấu tiếng Việt, ví dụ Be Vietnam Pro.
- **Người dùng không rành kỹ thuật:**
  - README tiếng Việt hướng dẫn triển khai từng bước.
  - Mọi thứ hằng ngày làm qua giao diện, không phải đụng vào code hay CSDL.

## 5. Các cách đã cân nhắc

1. **Web riêng (Next.js) + Supabase, chạy trên dịch vụ đám mây miễn phí.** Đây là cách được chọn.
   - Gần như không tốn tiền, không phải quản lý máy chủ, mượt trên điện thoại.
   - Đổi lại, phụ thuộc vào giới hạn của gói miễn phí.
2. **Web riêng trên VPS thuê (100–200k/tháng).**
   - Dữ liệu nằm trọn một chỗ.
   - Nhưng phải tự cài đặt, cập nhật, sao lưu: quá sức với người không chuyên.
3. **WordPress + plugin báo giá tự viết.**
   - Trang quản trị quen thuộc.
   - Nhưng màn hình báo giá kém mượt, và phải cập nhật plugin thường xuyên vì bảo mật.

Chủ dự án chọn cách 1: "đẩy lên Vercel, dùng Supabase cho đỡ tốn tiền".

## 6. Thiết kế

### 6.1 Trang công khai

**`/` (Trang chủ)**

- Banner.
- Lưới các dòng xe. Mỗi thẻ có ảnh, tên, "Giá niêm yết từ …", nhãn loại xe và nhiên liệu.
- Bộ lọc nhanh: SUV, bán tải, xe điện, xe thương mại.
- Khối khuyến mãi nổi bật: gom khuyến mãi công khai của các dòng xe đang có khuyến mãi.
- Thông tin liên hệ.

**`/xe/[slug]` (Chi tiết dòng xe)**

- Thư viện ảnh. Bấm chọn màu thì ảnh đổi theo màu.
- Bảng phiên bản kèm giá niêm yết.
- Khuyến mãi trong tháng (nội dung công khai do admin viết).
- Tính năng nổi bật.
- Bảng thông số, mỗi cột là một phiên bản.
- Form "Nhận báo giá", điền sẵn dòng xe đang xem.

**Nút nổi ở mọi trang:** Gọi điện, Zalo (`zalo.me/<sđt>`), Nhận báo giá.

**Form khách**

- Các ô:
  - Họ tên.
  - SĐT: bắt buộc, kiểm tra đúng định dạng số Việt Nam.
  - Dòng xe / phiên bản quan tâm.
  - Tỉnh/thành đăng ký xe.
  - Nhu cầu: báo giá, lái thử hoặc tư vấn trả góp.
  - Ghi chú.
- Gửi xong, web hiện lời cảm ơn kèm nút Zalo.
- Chống spam: ô ẩn bẫy bot, và chặn cùng một SĐT gửi lại trong 10 phút.

**Thông báo khách mới**

- *(Quyết định của người thiết kế)* Gửi email tới các địa chỉ cấu hình trong Cài đặt, qua Resend (miễn phí 3.000 email/tháng). Chỉ bật khi đã có khóa API.
- Ngoài ra, trang quản trị luôn hiện số khách mới chưa xử lý.

**Không hiển thị công khai:**

- Giá lăn bánh.
- Mức giảm giá mặc định.
- Bất kỳ báo giá nào.

**Hiển thị và SEO**

- Trang được dựng sẵn phía máy chủ, có bộ nhớ đệm.
- Admin lưu thay đổi là trang liên quan làm mới ngay.
- Mỗi trang có tiêu đề/mô tả riêng, ảnh Open Graph là ảnh xe.
- Có `sitemap.xml` và `robots.txt`.

### 6.2 Khu quản trị `/admin`

**Đăng nhập** bằng email + mật khẩu (Supabase Auth).

**Tài khoản và mật khẩu** *(quyết định của người thiết kế)*:

- Quản trị tạo tài khoản và đặt mật khẩu ban đầu ngay trong màn hình Tài khoản. Không cần gửi email mời.
- Tư vấn viên quên mật khẩu thì quản trị đặt lại cho họ.
- Lý do: dịch vụ email có sẵn của Supabase chỉ gửi được tới thành viên dự án Supabase. Muốn có nút "Quên mật khẩu" tự phục vụ thì phải cấu hình SMTP riêng (dùng Resend), và README sẽ hướng dẫn cách làm.

**Các màn hình** (dấu ★ là chỉ quản trị mới vào được):

1. **Tổng quan:** số khách mới, 5 báo giá gần nhất, nút lớn "Tạo báo giá".
2. **Báo giá:**
   - Danh sách tìm được theo tên/SĐT khách, số báo giá, tên xe; lọc theo người tạo và theo tháng.
   - Mỗi dòng hiện: số BG, ngày, khách, xe, giá lăn bánh, người tạo.
   - Thao tác: xem/xuất, sửa, nhân bản, xóa.
3. **Tạo/sửa báo giá:** xem §6.3.
4. **Khách hàng:**
   - Danh sách khách để lại thông tin.
   - Trạng thái: Mới / Đã liên hệ / Đã báo giá / Đã chốt / Không mua.
   - Ghi chú nội bộ, nút gọi và Zalo.
   - Nút "Tạo báo giá" điền sẵn khách, xe, tỉnh. Báo giá tạo ra được gắn với khách, và khách tự chuyển sang "Đã báo giá".
5. **★ Xe:**
   - Danh sách dòng xe: kéo thả để sắp thứ tự, bật/tắt hiển thị.
   - Sửa một dòng xe gồm:
     - Thông tin chung: tên, slug, loại xe, nhiên liệu, số chỗ, **nhóm phí** (§6.4), mô tả.
     - Ảnh: tải nhiều ảnh cùng lúc, tự nén, kéo thả thứ tự.
     - Màu: tên, mã màu, ảnh riêng.
     - Phiên bản: tên, giá niêm yết, giá tính lệ phí trước bạ (mặc định bằng giá niêm yết), giảm giá mặc định (chỉ nội bộ), bật/tắt.
     - Tính năng nổi bật.
     - Bảng thông số: các dòng thông số × các cột phiên bản.
     - Khuyến mãi công khai.
     - Quà tặng mặc định.
6. **★ Quà tặng & khuyến mãi:**
   - Danh mục quà, mỗi mục có tên và loại:
     - *Phụ kiện tặng*: in chữ "TẶNG".
     - *Khuyến mãi có trị giá*: in số tiền.
   - Trị giá mặc định.
   - Áp dụng mặc định cho những dòng xe nào.
7. **★ Phí lăn bánh:** bảng nơi đăng ký và nhóm phí (§6.4).
8. **★ Cài đặt:**
   - Thông tin đại lý: tên, hotline, Zalo, địa chỉ, logo.
   - Banner trang chủ: ảnh và dòng chữ.
   - Email nhận thông báo.
   - Mẫu báo giá:
     - Tiêu đề.
     - Lời gửi mặc định ("QUÝ KHÁCH HÀNG").
     - Số ngày hiệu lực (mặc định 7).
     - Ghi chú cuối trang.
     - Nhãn và cột "Chứng từ" của từng dòng phí.
     - Phí dịch vụ đăng ký mặc định (6.000.000).
     - Tỷ lệ bảo hiểm vật chất mặc định.
   - Tài khoản: tạo, khóa, đổi vai trò.
9. **Hồ sơ cá nhân:** họ tên, SĐT, Zalo, đổi mật khẩu.

### 6.3 Màn hình tạo báo giá (quan trọng nhất)

Một trang cuộn dọc, không chia nhiều bước:

```
TẠO BÁO GIÁ                                   BG-2026-0123
Khách: [Anh Minh – 09xx… ▼ / gõ tên]   (để trống = QUÝ KHÁCH HÀNG)
Xe: [Mustang Mach-E ▼]  Phiên bản: [Premium ▼]  Màu: [Đỏ ▼]
Nơi đăng ký: [TP. Hồ Chí Minh ▼]
Giá xe: [2.599.000.000]          Giảm giá: [900.000.000]
Chi phí đăng ký   (dòng nào cũng tự tính, sửa tay được, có nút ↺ tính lại)
  Lệ phí trước bạ ............ 0      Phí biển số ...... 14.000.000
  BH dân sự ............. 530.700      Đăng kiểm ............. 90.000
  [ ] BH vật chất  [1,4]% ......        Phí đường bộ ...... 1.560.000
  DV đăng ký .......... 6.000.000
Đã cọc: [50.000.000]
Quà tặng: [x] Bao da tay lái  [x] Sạc miễn phí 5 năm 50.000.000  [+ thêm]
════════════ thanh dính đáy màn hình ═════════════════
Lăn bánh 1.721.180.700 · Còn lại 1.671.180.700   [Lưu & xem trước]
```

**Hành vi**

- **Chọn xe:**
  - Chọn phiên bản thì tự điền giá niêm yết và giảm giá mặc định.
  - Chọn màu thì ảnh xe trên báo giá đổi theo màu, nếu màu đó có ảnh.
- **Chọn khách:** từ danh sách khách, hoặc gõ tên tự do.
- **Nơi đăng ký:** tự nhớ lựa chọn gần nhất của từng người dùng.
- **Ô tiền:**
  - Tự chèn dấu chấm khi gõ.
  - Nhận gõ tắt: `900tr` thành 900.000.000, `1,5ty` thành 1.500.000.000, `500k` thành 500.000.
- **Phí tự tính:**
  - Mỗi dòng phí sửa tay được. Dòng đã sửa tay được đánh dấu, có nút ↺ để quay lại số tự tính.
  - Đổi xe hoặc nơi đăng ký thì các dòng chưa sửa tay tự tính lại.
- **Quà tặng:**
  - Tick sẵn quà mặc định của dòng xe.
  - Sửa được trị giá.
  - Thêm được dòng quà tự do.
- **Lưu:**
  - Lần lưu đầu thì cấp số báo giá `BG-<năm>-<4 số>`, đánh số tăng dần, mỗi năm bắt đầu lại từ đầu.
  - Rời trang khi chưa lưu thì có cảnh báo.
- **Sửa báo giá cũ:**
  - Giữ nguyên số đã lưu.
  - Có nút "Lấy giá hiện tại" để cập nhật theo giá mới.
- **Nhân bản:** tạo báo giá mới với cùng nội dung, chỉ chưa có khách.

**Màn hình xem trước** hiện đúng bản báo giá, kèm các nút:

- **Gửi:** chia sẻ file PNG qua bảng chia sẻ của điện thoại để chọn Zalo. Máy không hỗ trợ thì tải về.
- **Tải ảnh**, **Tải PDF**, **Tải Excel**.
- **Sửa**, **Nhân bản**.

### 6.4 Quy tắc tính tiền

Tất cả là số nguyên VND, làm tròn tới đồng.

**Giá xe**

```
Giá ưu đãi         = Giá xe − Giảm giá
Tổng phí đăng ký   = tổng các dòng phí bên dưới
Giá lăn bánh       = Giá ưu đãi + Tổng phí đăng ký
Còn lại thanh toán = Giá lăn bánh − Đã cọc
```

Quà tặng chỉ để hiển thị, không cộng hay trừ vào tổng.

**Nhóm phí:** mỗi dòng xe thuộc một nhóm phí. Quản trị sửa được các nhóm này. Mỗi nhóm có:

- **Cách tính lệ phí trước bạ (LPTB):**
  - *theo tỉnh × hệ số*: xe con xăng/dầu hệ số 1. Xe bán tải hệ số 0,6.
  - hoặc *tỷ lệ cố định*: xe điện chạy pin 0% (miễn đến hết 2030). Xe chở người 10–16 chỗ 2%.
- **Loại biển số:** "xe con ≤ 9 chỗ (kể cả bán tải)" hoặc "xe khác".
- **Bảo hiểm TNDS:** số tiền khách trả, đã gồm VAT.
- **Phí đăng kiểm.**
- **Phí sử dụng đường bộ 1 năm.**

**Nơi đăng ký:** danh sách quản trị sửa được, mặc định là 34 tỉnh/thành. Mỗi nơi có:

- Tỷ lệ LPTB: Hà Nội 12%, TP.HCM 10%…
- Phí biển số xe con.
- Phí biển số xe khác.

Nếu cần phân biệt thành thị với nông thôn, quản trị thêm dòng riêng, ví dụ "Tỉnh X – khu vực xã".

**Các dòng phí**

| Dòng | Cách tính |
|---|---|
| Lệ phí trước bạ | Giá tính LPTB của phiên bản × tỷ lệ (theo cách tính của nhóm phí) |
| Phí đăng ký biển số | Theo nơi đăng ký × loại biển số của nhóm |
| Bảo hiểm dân sự | Theo nhóm phí |
| Phí đăng kiểm | Theo nhóm phí |
| Bảo hiểm vật chất xe | Mặc định tắt. Khi bật = Giá ưu đãi × tỷ lệ (mặc định trong Cài đặt) |
| Phí sử dụng đường bộ 1 năm | Theo nhóm phí |
| DV đăng ký | Mặc định trong Cài đặt |

**Ca kiểm tra bắt buộc** (chính là mẫu chủ dự án gửi):

| Mục | Giá trị |
|---|---|
| Giá xe | 2.599.000.000 |
| Giảm giá | 900.000.000 |
| Giá ưu đãi | 1.699.000.000 |
| LPTB (xe điện) | 0 |
| Phí biển số | 14.000.000 |
| BH dân sự | 530.700 |
| Đăng kiểm | 90.000 |
| Phí đường bộ | 1.560.000 |
| DV đăng ký | 6.000.000 |
| **Tổng phí** | **22.180.700** |
| **Lăn bánh** | **1.721.180.700** |
| Đã cọc | 50.000.000 |
| **Còn lại** | **1.671.180.700** |

Kèm thêm các ca:

- Xe xăng ở Hà Nội (LPTB 12%).
- Xe bán tải (hệ số 0,6).
- Một dòng phí bị sửa tay.
- Cọc bằng 0.

**Bản chụp:** khi lưu, báo giá ghi lại toàn bộ đầu vào, từng dòng phí (nhãn, số tiền, chứng từ, đã sửa tay hay chưa), tên xe, phiên bản, màu, ảnh, quà tặng, thông tin tư vấn viên và đại lý. Báo giá cũ không bao giờ tự đổi khi giá hay phí thay đổi.

### 6.5 Bản báo giá xuất ra

**Bố cục:** theo đúng thứ tự và màu sắc của mẫu:

1. Thanh tiêu đề vàng "THƯ BÁO GIÁ".
2. "Kính gửi: <TÊN KHÁCH IN HOA / QUÝ KHÁCH HÀNG>".
3. Tên dòng xe (kèm phiên bản, màu).
4. Logo (bên trái) và ảnh xe (bên phải).
5. Hàng cam: GIÁ XE | Giảm giá.
6. Hàng hồng: Giá Xe Ưu Đãi Đặc Biệt.
7. Bảng CHI PHÍ ĐĂNG KÝ XE: VND | Chứng từ.
8. Tổng số tiền đăng ký xe.
9. Khối vàng GIÁ LĂN BÁNH.
10. Đã cọc.
11. Còn lại thanh toán.
12. Hai cột quà tặng: PHỤ KIỆN … TẶNG | khuyến mãi … TRỊ GIÁ.

Số tiền quan trọng in màu đỏ.

**Thêm so với mẫu:**

- Số báo giá và ngày lập ở đầu trang.
- Cuối trang:
  - Tư vấn viên (họ tên, SĐT, Zalo).
  - Tên và địa chỉ đại lý.
  - "Báo giá có hiệu lực đến dd/mm/yyyy".
  - Ghi chú.

**Ẩn bớt khi không cần:**

- Giảm giá bằng 0: ẩn "Giảm giá" và "Giá xe ưu đãi".
- Cọc bằng 0: ẩn "Đã cọc" và "Còn lại thanh toán".
- Không có quà: ẩn khối quà.
- LPTB bằng 0: in "-", và cột chứng từ ghi lý do (ví dụ "Lệ phí trước bạ xe điện 0%").

**Logo:** tải lên trong Cài đặt. Mã nguồn không kèm sẵn logo hay ảnh xe của Ford.

**Cách xuất:** làm hoàn toàn trên trình duyệt, không tốn chi phí máy chủ. Mọi bản xuất dùng chung một mẫu với màn hình xem trước.

- **PNG:** chụp mẫu báo giá ở độ phân giải ×2.
- **PDF:** khổ A4, chứa ảnh PNG ở trên.
  - *(Quyết định của người thiết kế)* Đổi lại, không bôi chọn được chữ trong PDF. Bù lại, file trông y hệt bản ảnh và luôn hiện đúng dấu tiếng Việt.
- **Excel (.xlsx):**
  - Dựng lại bố cục mẫu: gộp ô, tô màu, viền, định dạng `#,##0`, có logo và ảnh xe.
  - Các ô tổng dùng công thức, nên mở Excel ra sửa tiếp được như file cũ.

**Tên file:** `BaoGia_<số>_<Xe>_<Khách>`, bỏ dấu.

### 6.6 Dữ liệu và phân quyền

**Các bảng chính**

- `settings`
- `profiles` (vai trò, họ tên, SĐT, Zalo, đang hoạt động)
- `vehicle_categories` (nhóm phí)
- `regions` (nơi đăng ký)
- `models`, `model_images`, `colors`, `variants`
- `gift_items`, cùng liên kết quà mặc định ↔ dòng xe
- `leads`
- `quotes`: các cột để tìm kiếm/liệt kê, kèm một cột JSON chụp toàn bộ báo giá
- bộ đếm số báo giá theo năm

Ảnh lưu trong Supabase Storage. Bố cục bảng chi tiết để người xây dựng quyết.

**Quy tắc phân quyền** (bắt buộc bằng Row Level Security của Postgres):

- **Khách (chưa đăng nhập):**
  - Chỉ đọc dòng xe, phiên bản, màu, ảnh đang bật hiển thị.
  - Chỉ thấy các cột công khai: **không** thấy giảm giá mặc định.
  - Thấy tên các nơi đăng ký.
  - Chỉ **thêm** được khách để lại thông tin, không đọc lại được.
- **Tư vấn viên:** đọc mọi thứ. Thêm/sửa khách và báo giá. Chỉ đọc danh mục xe, phí, cài đặt.
- **Quản trị:** toàn quyền.
- Khóa `service_role` chỉ dùng phía máy chủ, và chỉ để tạo tài khoản.

### 6.7 Lựa chọn kỹ thuật (người thiết kế quyết)

**Công nghệ**

- Next.js (App Router, TypeScript), Tailwind CSS, shadcn/ui.
- `@supabase/ssr`, zod.
- Vitest cho phần tính tiền và định dạng tiền.
- Playwright kiểm thử sơ bộ luồng tạo và xuất báo giá.

**Cách tổ chức**

- Một module tính tiền thuần, dùng chung cho màn hình tạo báo giá, xem trước và mọi bản xuất.
- Ảnh được thu nhỏ còn tối đa 1600px, chuyển WebP ngay trên trình duyệt trước khi tải lên.

**Giữ Supabase không bị tạm dừng:** GitHub Actions chạy hằng ngày, gọi `/api/health`. Trang này truy vấn CSDL, nên chạy được với bất kỳ nơi chạy web nào.

**Dữ liệu mẫu ban đầu** (đánh dấu "cần kiểm tra lại" trong giao diện quản trị cho đến khi quản trị xác nhận):

- Các dòng xe Ford đang bán tại Việt Nam với giá niêm yết công khai mới nhất.
- Nhóm phí.
- 34 tỉnh/thành với tỷ lệ LPTB và phí biển số.
- Các mục quà tặng trong mẫu.
- Cài đặt mặc định lấy từ mẫu.

**README tiếng Việt** hướng dẫn:

1. Tạo dự án Supabase.
2. Chạy migration.
3. Tạo tài khoản quản trị đầu tiên.
4. Đưa web lên mạng.
5. Khai biến môi trường.
6. Gắn tên miền.

## 7. Để lại cho người xây dựng

- Giao diện chi tiết trang công khai: sạch, hiện đại, xanh Ford làm màu nhấn, ưu tiên điện thoại.
- Cấu trúc thư mục, thư viện cụ thể (chụp DOM, tạo PDF, Excel, nén ảnh).
- Bố cục bảng CSDL chi tiết, cách cấu trúc bảng thông số.
- Xe, phiên bản hay quà đã có trong báo giá thì cho ẩn thay vì xóa hẳn.
- Cách chặn gửi trùng.
- Biểu tượng tính năng.

## 8. Câu hỏi còn mở

- **Chạy web ở đâu?**
  - **Vercel gói miễn phí (Hobby) chỉ cho phép dùng cá nhân, phi thương mại.** Web bán xe là thương mại. Dùng Vercel đúng điều khoản phải là gói Pro, 20 USD/tháng.
  - **Netlify gói miễn phí cho phép dùng thương mại**, chạy cùng mã nguồn Next.js.
  - Chờ chủ dự án chọn. Mã nguồn giữ chuẩn Next.js, không dùng tính năng riêng của nền tảng nào, nên đổi nơi chạy sau này không phải sửa code.
