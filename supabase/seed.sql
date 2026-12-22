-- seed.sql: dữ liệu mẫu ban đầu (chạy một lần trên dự án Supabase mới, sau 0001-0003).
-- Mọi dòng có needs_review = true: chủ đại lý phải rà lại trong khu quản trị trước khi dùng thật.
-- Nguồn tra cứu ghi ở comment cạnh từng giá trị (ngày truy cập 2026-12-21). Không tự bịa giá:
-- giá nào không xác nhận được bằng nguồn năm 2026 thì published = false.

-- =============================================================================
-- Cài đặt (singleton id = 1; 0001 không tạo sẵn dòng này)
-- =============================================================================

insert into public.settings (id, dealer_name, hotline, zalo, address, banner_title, banner_subtitle, quote_footer_note, fee_labels)
values (1, 'Tư vấn bán hàng Ford', null, null, null,
        'Xe Ford chính hãng', 'Xem xe, nhận báo giá lăn bánh nhanh từ tư vấn bán hàng Ford',
        'Giá và chương trình ưu đãi có thể thay đổi theo từng thời điểm. Vui lòng liên hệ tư vấn viên để xác nhận.',
        '{"registration_tax": {"label": "Thuế trước bạ", "document": "Biên lai lệ phí trước bạ"}, "plate": {"label": "Phí đăng ký biển số", "document": "Cấp biển số"}, "civil_insurance": {"label": "Bảo hiểm dân sự", "document": "Hóa đơn bản chính"}, "inspection": {"label": "Phí đăng kiểm", "document": "Hóa đơn bản chính"}, "physical_insurance": {"label": "Bảo hiểm vật chất xe", "document": ""}, "road": {"label": "Phí sử dụng đường bộ 1 năm", "document": "Biên lai lệ phí bản chính"}, "service": {"label": "DV đăng ký", "document": "Đăng ký xe"}}'::jsonb)
on conflict (id) do update set
  dealer_name = excluded.dealer_name,
  banner_title = excluded.banner_title,
  banner_subtitle = excluded.banner_subtitle,
  quote_footer_note = excluded.quote_footer_note,
  fee_labels = excluded.fee_labels;


-- =============================================================================
-- Nhóm phí (vehicle_categories)
-- Nguồn:
--  * TNDS bắt buộc: Nghị định 67/2023/NĐ-CP, biểu phí gộp VAT 10%: xe dưới 6 chỗ không kinh doanh 480.700
--    (437.000 + VAT), 6-11 chỗ 873.400 (794.000 + VAT), pickup/van chở người và hàng 437.000 + VAT = 480.700.
--    https://www.chubb.com/vn-vn/assurance/products/automobile-ctpl.html và https://momo.vn/bao-hiem-o-to/bat-buoc (truy cập 2026-12-21).
--    GHI CHÚ CHO CHỦ ĐẠI LÝ: seed dùng 530.700 theo brief/mẫu báo giá của chủ dự án, nhưng các nguồn trên ghi 480.700 (gộp VAT)
--    cho xe dưới 6 chỗ và pickup. Cần rà lại số TNDS thực tế đại lý đang thu.
--    Xe 6-9 chỗ: 873.400 (đã xác minh). Xe bán tải, xe điện, 10-16 chỗ: 530.700 (số của dòng đầu, chưa xác minh riêng).
--  * Phí đường bộ 1.560.000/năm: xe chở người dưới 10 chỗ đăng ký tên cá nhân (130.000/tháng),
--    https://thuvienphapluat.vn/hoi-dap-phap-luat/xe-cho-nguoi-duoi-10-cho-co-muc-thu-phi-su-dung-duong-bo-la-bao-nhieu-138066097.html (truy cập 2026-12-21).
--  * Đăng kiểm 90.000: số của chủ dự án (brief); tìm kiếm chưa xác nhận được.
--  * Xe bán tải (đường bộ) và xe 10-16 chỗ (TNDS, đăng kiểm, đường bộ): KHÔNG xác minh được, dùng số của dòng đầu (rà lại).
-- =============================================================================

insert into public.vehicle_categories (id, name, lptb_mode, lptb_multiplier, lptb_fixed_rate, lptb_zero_note, plate_class, civil_insurance_fee, inspection_fee, road_fee_year, sort_order, needs_review) values
  ('fac65bd5-b5ee-577d-8c03-e76e285d3a0f', 'Xe con dưới 6 chỗ (xăng/dầu)', 'province', 1, 0, null, 'car', 530700, 90000, 1560000, 1, true),
  ('62a26576-0a4c-5ab6-808e-9df700c550c1', 'Xe con 6–9 chỗ (xăng/dầu)', 'province', 1, 0, null, 'car', 873400, 90000, 1560000, 2, true),
  ('2f629ae1-a7ad-509a-83ee-341a881c7909', 'Xe bán tải', 'province', 0.6, 0, null, 'car', 530700, 90000, 1560000, 3, true),
  ('ba3db819-f9a3-564e-a4b7-c356b82a83c2', 'Xe điện chạy pin', 'fixed', 1, 0, 'Thuế trước bạ xe điện 0%', 'car', 530700, 90000, 1560000, 4, true),
  ('4eb4d16a-178f-58ac-9fa1-5dc9cb57de1a', 'Xe chở người 10–16 chỗ', 'fixed', 1, 0.02, null, 'other', 530700, 90000, 1560000, 5, true);

-- =============================================================================
-- Nơi đăng ký: 34 tỉnh/thành sau sáp nhập 2025
-- Nguồn LPTB: Nghị định 10/2022/NĐ-CP (Hà Nội, Hải Phòng, Quảng Ninh, Lạng Sơn, Cao Bằng, Sơn La, Lào Cai, Cần Thơ 12%; Hà Tĩnh 11%; còn lại 10%) - số của brief.
-- Phí biển số: Thông tư 60/2023/TT-BTC (khu vực I: Hà Nội, TP.HCM 20.000.000 ô tô con / 500.000 xe khác; nơi khác 1.000.000 / 200.000) - số của brief.
-- Tìm kiếm ngày 2026-12-21 KHÔNG xác nhận được hai nhóm số trên; mọi dòng needs_review = true. Sau sáp nhập, mức theo địa bàn cũ
-- của từng tỉnh có thể khác (tỉnh gộp từ nhiều tỉnh): chủ đại lý cần rà lại.
-- =============================================================================

insert into public.regions (name, lptb_rate, plate_fee_car, plate_fee_other, sort_order, needs_review) values
  ('Hà Nội', 0.12, 20000000, 500000, 1, true),
  ('TP. Hồ Chí Minh', 0.1, 20000000, 500000, 2, true),
  ('Hải Phòng', 0.12, 1000000, 200000, 3, true),
  ('Đà Nẵng', 0.1, 1000000, 200000, 4, true),
  ('Cần Thơ', 0.12, 1000000, 200000, 5, true),
  ('Huế', 0.1, 1000000, 200000, 6, true),
  ('An Giang', 0.1, 1000000, 200000, 7, true),
  ('Bắc Ninh', 0.1, 1000000, 200000, 8, true),
  ('Cà Mau', 0.1, 1000000, 200000, 9, true),
  ('Cao Bằng', 0.12, 1000000, 200000, 10, true),
  ('Đắk Lắk', 0.1, 1000000, 200000, 11, true),
  ('Điện Biên', 0.1, 1000000, 200000, 12, true),
  ('Đồng Nai', 0.1, 1000000, 200000, 13, true),
  ('Đồng Tháp', 0.1, 1000000, 200000, 14, true),
  ('Gia Lai', 0.1, 1000000, 200000, 15, true),
  ('Hà Tĩnh', 0.11, 1000000, 200000, 16, true),
  ('Hưng Yên', 0.1, 1000000, 200000, 17, true),
  ('Khánh Hòa', 0.1, 1000000, 200000, 18, true),
  ('Lai Châu', 0.1, 1000000, 200000, 19, true),
  ('Lâm Đồng', 0.1, 1000000, 200000, 20, true),
  ('Lạng Sơn', 0.12, 1000000, 200000, 21, true),
  ('Lào Cai', 0.12, 1000000, 200000, 22, true),
  ('Nghệ An', 0.1, 1000000, 200000, 23, true),
  ('Ninh Bình', 0.1, 1000000, 200000, 24, true),
  ('Phú Thọ', 0.1, 1000000, 200000, 25, true),
  ('Quảng Ngãi', 0.1, 1000000, 200000, 26, true),
  ('Quảng Ninh', 0.12, 1000000, 200000, 27, true),
  ('Quảng Trị', 0.1, 1000000, 200000, 28, true),
  ('Sơn La', 0.12, 1000000, 200000, 29, true),
  ('Tây Ninh', 0.1, 1000000, 200000, 30, true),
  ('Thái Nguyên', 0.1, 1000000, 200000, 31, true),
  ('Thanh Hóa', 0.1, 1000000, 200000, 32, true),
  ('Tuyên Quang', 0.1, 1000000, 200000, 33, true),
  ('Vĩnh Long', 0.1, 1000000, 200000, 34, true);

-- =============================================================================
-- Dòng xe và phiên bản (id cố định để specs tham chiếu được)
-- Giá là giá niêm yết (chưa gồm lăn bánh), có thể khác giữa các nguồn vài triệu: chủ đại lý cần đối chiếu bảng giá chính hãng.
-- =============================================================================

-- Giá 2.599.000.000: mẫu báo giá của chủ dự án (xác nhận). LƯU Ý: nguồn https://nguoiquansat.vn / https://vietbao.vn/giam-12-ty-dong-trong-nam-2026-ford-mach-e-con-gia-1399-ty-dong-618085.html (truy cập 2026-12-21)
-- cho biết giá niêm yết giảm còn 1.699.000.000 từ 01/04/2026 (đại lý có nơi bán 1.399.000.000). Cần chủ dự án xác nhận lại.
-- Thông số: https://baonghean.vn/en/print/10307054.html (truy cập 2026-12-21)
insert into public.models (id, slug, name, tagline, body_type, fuel, seats, category_id, description, highlights, specs, hero_image_url, published, sort_order, needs_review)
values ('34c1fa8e-ef0a-5fb9-b346-40208fd9be9b', 'mustang-mach-e', 'Mustang Mach-E', 'SUV điện thuần', 'suv', 'electric', 5, 'ba3db819-f9a3-564e-a4b7-c356b82a83c2', 'SUV điện thuần của Ford, một phiên bản Premium AWD tại Việt Nam.',
  '[{"title": "Hai mô-tơ điện, dẫn động AWD", "text": "Công suất 395 mã lực, mô-men xoắn 676 Nm."}, {"title": "Pin 88 kWh", "text": "Quãng đường di chuyển khoảng 550 km theo chuẩn WLTP."}, {"title": "Thuế trước bạ 0%", "text": "Xe điện chạy pin hiện được miễn lệ phí trước bạ."}]'::jsonb,
  '[{"group": "Vận hành", "label": "Hệ truyền động", "values": {"d7669507-90cf-5f76-a981-f23dfc18cd02": "2 mô-tơ điện, dẫn động 4 bánh (AWD)"}}, {"group": "Vận hành", "label": "Công suất", "values": {"d7669507-90cf-5f76-a981-f23dfc18cd02": "395 mã lực"}}, {"group": "Vận hành", "label": "Mô-men xoắn", "values": {"d7669507-90cf-5f76-a981-f23dfc18cd02": "676 Nm"}}, {"group": "Pin", "label": "Dung lượng pin", "values": {"d7669507-90cf-5f76-a981-f23dfc18cd02": "88 kWh"}}, {"group": "Pin", "label": "Quãng đường (WLTP)", "values": {"d7669507-90cf-5f76-a981-f23dfc18cd02": "550 km"}}, {"group": "Kích thước", "label": "Số chỗ ngồi", "values": {"d7669507-90cf-5f76-a981-f23dfc18cd02": "5"}}]'::jsonb,
  null, true, 1, true);
insert into public.variants (id, model_id, name, list_price, lptb_base_price, default_discount, published, sort_order, needs_review) values
  ('d7669507-90cf-5f76-a981-f23dfc18cd02', '34c1fa8e-ef0a-5fb9-b346-40208fd9be9b', 'Premium AWD', 2599000000, 2599000000, 0, true, 1, true);

-- Giá: https://vietbao.vn/cap-nhat-bang-gia-xe-hang-ford-moi-nhat-thang-122026-618400.html (bảng giá tháng 12/2026, truy cập 2026-12-21)
-- Nguồn duy nhất xác nhận; Platinum 916 triệu (tháng 11/2026) chưa nhập.
insert into public.models (id, slug, name, tagline, body_type, fuel, seats, category_id, description, highlights, specs, hero_image_url, published, sort_order, needs_review)
values ('4fa24776-a9d3-58da-a999-f0cd5a3b4c57', 'territory', 'Territory', 'SUV 5 chỗ', 'suv', 'gasoline', 5, 'fac65bd5-b5ee-577d-8c03-e76e285d3a0f', 'SUV 5 chỗ cỡ C của Ford, động cơ xăng 1.5L, hộp số tự động.',
  '[{"title": "SUV 5 chỗ cỡ C", "text": "Phù hợp gia đình, đi phố và đường dài."}, {"title": "Động cơ xăng 1.5L, số tự động", "text": "Các phiên bản Trend, Titanium, Titanium X đều dùng 1.5 AT."}, {"title": "Nhiều phiên bản", "text": "Từ bản Trend đến Titanium X để chọn theo ngân sách."}]'::jsonb,
  '[{"group": "Vận hành", "label": "Động cơ / hộp số", "values": {"f49d9220-0632-5620-9d86-908433167fc8": "1.5L xăng, tự động", "0c8c3c9f-651d-5fea-8f60-353cedf95e52": "1.5L xăng, tự động", "01660b3a-7b6f-52c6-8af0-ca12c75574d1": "1.5L xăng, tự động"}}, {"group": "Kích thước", "label": "Số chỗ ngồi", "values": {"f49d9220-0632-5620-9d86-908433167fc8": "5", "0c8c3c9f-651d-5fea-8f60-353cedf95e52": "5", "01660b3a-7b6f-52c6-8af0-ca12c75574d1": "5"}}]'::jsonb,
  null, true, 2, true);
insert into public.variants (id, model_id, name, list_price, lptb_base_price, default_discount, published, sort_order, needs_review) values
  ('f49d9220-0632-5620-9d86-908433167fc8', '4fa24776-a9d3-58da-a999-f0cd5a3b4c57', 'Trend 1.5 AT', 739000000, 739000000, 0, true, 1, true),
  ('0c8c3c9f-651d-5fea-8f60-353cedf95e52', '4fa24776-a9d3-58da-a999-f0cd5a3b4c57', 'Titanium 1.5 AT', 819000000, 819000000, 0, true, 2, true),
  ('01660b3a-7b6f-52c6-8af0-ca12c75574d1', '4fa24776-a9d3-58da-a999-f0cd5a3b4c57', 'Titanium X 1.5 AT', 875000000, 875000000, 0, true, 3, true);

-- Giá Wildtrak/Stormtrak/Raptor: https://oto.com.vn/bang-gia-xe-o-to-ford-moi-nhat (bảng giá tháng 12/2026, truy cập 2026-12-21). Raptor 2.0L: một nguồn khác ghi 1.307 tỷ (bonbanh.com), lấy 1.299.000.000 theo oto.com.vn.
-- XLS 4x2 707 / XLS 4x4 776 / Sport 864 triệu: https://baoquocte.vn/cap-nhat-bang-gia-xe-hang-ford-moi-nhat-thang-9-2026-441825.html (bảng giá tháng 8/2026, truy cập 2026-12-21)
-- Bảng tháng 12 ghi Ranger khởi điểm 726 triệu nên 3 giá trên đã lỗi thời: published = false.
insert into public.models (id, slug, name, tagline, body_type, fuel, seats, category_id, description, highlights, specs, hero_image_url, published, sort_order, needs_review)
values ('79dfde0c-e174-5fb7-9db5-1b3bbef43795', 'ranger', 'Ranger', 'Bán tải', 'pickup', 'diesel', 5, '2f629ae1-a7ad-509a-83ee-341a881c7909', 'Dòng xe bán tải của Ford, gồm các bản Wildtrak, Stormtrak và Raptor.',
  '[{"title": "Xe bán tải 5 chỗ", "text": "Thùng sau tiện chở hàng, khoang lái dùng cho gia đình."}, {"title": "Động cơ 2.0L hoặc 3.0L V6 diesel", "text": "Tùy phiên bản; bản Raptor có tùy chọn 2.0L và 3.0L."}, {"title": "Dẫn động 4x4", "text": "Các phiên bản đang niêm yết đều là 4x4 số tự động."}]'::jsonb,
  '[{"group": "Vận hành", "label": "Động cơ / hộp số / dẫn động", "values": {"52f5f3b1-b140-5e0f-b967-19bf1edda39a": "2.0L, tự động, 4x2", "71a928f9-62fb-58ab-a636-d05f8a75377a": "2.0L, tự động, 4x4", "466dbe07-841a-5542-bce4-f1d44001ab68": "2.0L, tự động, 4x4", "fe665c5c-e9e0-5b83-9f14-9871b73f33da": "2.0L, tự động, 4x4", "63ec753d-f594-5073-b52c-fdb42a391bcb": "2.0L, tự động, 4x4", "3a8cdf6a-2820-5507-a2c0-80f56793186f": "3.0L V6 diesel, tự động, 4x4", "62ccd070-2cd6-53da-a585-c7078d8d3ea0": "2.0L, tự động, 4WD", "3eaaa05f-27ce-5971-bf06-4dd560321fd5": "3.0L, tự động, 4WD"}}]'::jsonb,
  null, true, 3, true);
insert into public.variants (id, model_id, name, list_price, lptb_base_price, default_discount, published, sort_order, needs_review) values
  ('52f5f3b1-b140-5e0f-b967-19bf1edda39a', '79dfde0c-e174-5fb7-9db5-1b3bbef43795', 'XLS 2.0L AT 4x2', 707000000, 707000000, 0, false, 1, true),
  ('71a928f9-62fb-58ab-a636-d05f8a75377a', '79dfde0c-e174-5fb7-9db5-1b3bbef43795', 'XLS 2.0L AT 4x4', 776000000, 776000000, 0, false, 2, true),
  ('466dbe07-841a-5542-bce4-f1d44001ab68', '79dfde0c-e174-5fb7-9db5-1b3bbef43795', 'Sport 2.0L AT 4x4', 864000000, 864000000, 0, false, 3, true),
  ('fe665c5c-e9e0-5b83-9f14-9871b73f33da', '79dfde0c-e174-5fb7-9db5-1b3bbef43795', 'Wildtrak 2.0L AT 4x4', 973000000, 973000000, 0, true, 4, true),
  ('63ec753d-f594-5073-b52c-fdb42a391bcb', '79dfde0c-e174-5fb7-9db5-1b3bbef43795', 'Stormtrak 2.0L AT 4x4', 1039000000, 1039000000, 0, true, 5, true),
  ('3a8cdf6a-2820-5507-a2c0-80f56793186f', '79dfde0c-e174-5fb7-9db5-1b3bbef43795', 'Wildtrak 3.0L V6 AT 4x4', 1093000000, 1093000000, 0, true, 6, true),
  ('62ccd070-2cd6-53da-a585-c7078d8d3ea0', '79dfde0c-e174-5fb7-9db5-1b3bbef43795', 'Raptor 2.0L AT 4WD', 1299000000, 1299000000, 0, true, 7, true),
  ('3eaaa05f-27ce-5971-bf06-4dd560321fd5', '79dfde0c-e174-5fb7-9db5-1b3bbef43795', 'Raptor 3.0L AT 4WD', 1448000000, 1448000000, 0, true, 8, true);

-- Giá Active/Sport/Platinum 4x2: https://vtcnews.vn/gia-xe-ford-everest-cap-nhat-thang-11-2026-ar1051959.html (18/11/2026, truy cập 2026-12-21)
-- Platinum+ 2.3L AT 4x4 1.629 tỷ: https://oto.com.vn/bang-gia-xe-o-to-ford-moi-nhat (tháng 12/2026). Nguồn này còn ghi mức cao nhất 1.637 tỷ chưa rõ phiên bản, chưa nhập. Chưa có giá Titanium.
insert into public.models (id, slug, name, tagline, body_type, fuel, seats, category_id, description, highlights, specs, hero_image_url, published, sort_order, needs_review)
values ('b69d6a1b-721c-5d03-9bdf-b7db50039f26', 'everest', 'Everest', 'SUV 7 chỗ', 'suv', 'diesel', 7, '62a26576-0a4c-5ab6-808e-9df700c550c1', 'SUV 7 chỗ của Ford, nhiều phiên bản từ Active đến Platinum+.',
  '[{"title": "SUV 7 chỗ", "text": "Ba hàng ghế cho gia đình đông người."}, {"title": "Nhiều phiên bản", "text": "Active, Sport, Platinum và Platinum+; 4x2 hoặc 4x4."}, {"title": "Hộp số tự động", "text": "Tất cả phiên bản niêm yết đều là số tự động."}]'::jsonb,
  '[{"group": "Vận hành", "label": "Động cơ / hộp số / dẫn động", "values": {"16f2b480-3175-524f-b6b5-bc415a435f6d": "2.0L AT 4x2", "ef72ab14-a8a9-5998-9410-9eacce1c34c3": "2.0L AT 4x2", "ea53e485-863c-570e-91f8-725b8b4e402c": "2.0L AT 4x2", "78367228-48c5-52e1-82a8-8cf7ea463ea5": "2.3L AT 4x4"}}, {"group": "Kích thước", "label": "Số chỗ ngồi", "values": {"16f2b480-3175-524f-b6b5-bc415a435f6d": "7", "ef72ab14-a8a9-5998-9410-9eacce1c34c3": "7", "ea53e485-863c-570e-91f8-725b8b4e402c": "7", "78367228-48c5-52e1-82a8-8cf7ea463ea5": "7"}}]'::jsonb,
  null, true, 4, true);
insert into public.variants (id, model_id, name, list_price, lptb_base_price, default_discount, published, sort_order, needs_review) values
  ('16f2b480-3175-524f-b6b5-bc415a435f6d', 'b69d6a1b-721c-5d03-9bdf-b7db50039f26', 'Active 2.0L AT 4x2', 1129000000, 1129000000, 0, true, 1, true),
  ('ef72ab14-a8a9-5998-9410-9eacce1c34c3', 'b69d6a1b-721c-5d03-9bdf-b7db50039f26', 'Sport 2.0L AT 4x2', 1209000000, 1209000000, 0, true, 2, true),
  ('ea53e485-863c-570e-91f8-725b8b4e402c', 'b69d6a1b-721c-5d03-9bdf-b7db50039f26', 'Platinum 2.0L AT 4x2', 1335000000, 1335000000, 0, true, 3, true),
  ('78367228-48c5-52e1-82a8-8cf7ea463ea5', 'b69d6a1b-721c-5d03-9bdf-b7db50039f26', 'Platinum+ 2.3L AT 4x4', 1629000000, 1629000000, 0, true, 4, true);

-- Giá: https://oto.com.vn/bang-gia-xe-o-to-ford-moi-nhat (bảng giá tháng 12/2026, truy cập 2026-12-21). Bonbanh ghi 907 / 999 / 1.091 triệu (không rõ ngày), lấy theo oto.com.vn.
-- Premium+ là bản 18 chỗ; số chỗ của dòng xe ghi 16 (bản phổ biến).
insert into public.models (id, slug, name, tagline, body_type, fuel, seats, category_id, description, highlights, specs, hero_image_url, published, sort_order, needs_review)
values ('a9056f4d-73f5-573d-9e25-95d236caaf73', 'transit', 'Transit', 'Xe khách 16 chỗ', 'commercial', 'diesel', 16, '4eb4d16a-178f-58ac-9fa1-5dc9cb57de1a', 'Xe chở người cỡ lớn của Ford, thế hệ mới ra mắt tại Việt Nam tháng 7/2024.',
  '[{"title": "Xe 16 chỗ lắp ráp trong nước", "text": "Phù hợp dịch vụ đưa đón và vận chuyển khách."}, {"title": "Ba phiên bản", "text": "Trend, Premium (16 chỗ) và Premium+ (18 chỗ)."}, {"title": "Thế hệ mới", "text": "Ra mắt tại Việt Nam ngày 05/07/2024."}]'::jsonb,
  '[{"group": "Kích thước", "label": "Số chỗ ngồi", "values": {"3ce5cbb8-408a-5095-bff5-dfb5d4050458": "16", "692ce5ac-649d-5364-b0bd-c421460181a8": "16", "3b657b65-c395-5f9b-94b6-5d531d200280": "18"}}]'::jsonb,
  null, true, 5, true);
insert into public.variants (id, model_id, name, list_price, lptb_base_price, default_discount, published, sort_order, needs_review) values
  ('3ce5cbb8-408a-5095-bff5-dfb5d4050458', 'a9056f4d-73f5-573d-9e25-95d236caaf73', 'Trend 16 chỗ', 905000000, 905000000, 0, true, 1, true),
  ('692ce5ac-649d-5364-b0bd-c421460181a8', 'a9056f4d-73f5-573d-9e25-95d236caaf73', 'Premium 16 chỗ', 999000000, 999000000, 0, true, 2, true),
  ('3b657b65-c395-5f9b-94b6-5d531d200280', 'a9056f4d-73f5-573d-9e25-95d236caaf73', 'Premium+ 18 chỗ', 1087000000, 1087000000, 0, true, 3, true);

-- =============================================================================
-- Quà tặng
-- =============================================================================

insert into public.gift_items (id, name, kind, default_value, active, sort_order) values
  ('d708ca5e-0bea-5a2b-999b-c61e9815ae78', 'Bao da tay lái chính hãng', 'accessory', null, true, 1),
  ('60c08ccc-f8e6-5a2c-b5ab-b70c3abba2e2', 'Bao da hồ sơ', 'accessory', null, true, 2),
  ('6187bc0f-5b7f-573b-b916-8a145c05f63f', 'Thẻ cứu hộ miễn phí 24/7', 'accessory', null, true, 3),
  ('0fc65e3f-bcd3-57b8-9a97-5929751b43f4', 'Miễn phí 5 năm sạc pin', 'valued', 50000000, true, 4),
  ('35d34c69-163b-503f-9f4d-87887870d4a0', 'Bộ sạc 3,5 kWh + bộ sạc 7 kWh', 'valued', 12000000, true, 5),
  ('ff9aebd9-b228-57f5-8b4d-79f12a44050f', 'Rèm che kính xe + Dán film 3M', 'valued', 16000000, true, 6);

-- Hai món sạc pin chỉ gắn mặc định cho Mach-E; bốn món còn lại gắn cho mọi dòng xe.
insert into public.gift_item_models (gift_item_id, model_id)
select g.id, m.id from public.gift_items g cross join public.models m
where g.name not in ('Miễn phí 5 năm sạc pin', 'Bộ sạc 3,5 kWh + bộ sạc 7 kWh')
   or m.slug = 'mustang-mach-e';
