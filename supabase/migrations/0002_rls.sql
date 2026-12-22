-- 0002_rls.sql: phân quyền bằng Row Level Security, view công khai cho khách.
--
-- | Bảng                                    | anon                    | sales                        | admin      |
-- |-----------------------------------------|-------------------------|------------------------------|------------|
-- | settings, vehicle_categories, regions,  | —                       | đọc                          | toàn quyền |
-- | models, colors, model_images, variants, |                         |                              |            |
-- | gift_items, gift_item_models            |                         |                              |            |
-- | leads                                   | — (chỉ qua submit_lead) | đọc/thêm/sửa                 | toàn quyền |
-- | quotes                                  | —                       | đọc/thêm/sửa; xóa của mình   | toàn quyền |
-- | profiles                                | —                       | đọc; sửa hàng của mình       | toàn quyền |
-- | quote_counters                          | —                       | —                            | —          |
--
-- Khách (anon) không có policy nào nên không đọc/ghi được bảng nào: chỉ đọc qua các view public_*
-- và chỉ gửi thông tin qua hàm submit_lead. Policy chỉ cấp cho authenticated rồi lọc bằng
-- is_staff()/is_admin(), nên tài khoản bị khóa hoặc đăng nhập mà không có hồ sơ cũng không thấy gì.
-- Hàm viết dạng (select is_staff()) để Postgres tính một lần mỗi câu lệnh thay vì mỗi hàng.
-- Báo giá mới luôn đứng tên người đang đăng nhập (kể cả quản trị). Khi sửa, trigger
-- quotes_keep_number (0001) giữ nguyên số, ngày tạo, người tạo.

-- =============================================================================
-- Danh mục xe, phí, cài đặt: nhân viên đọc, quản trị toàn quyền
-- =============================================================================

create policy staff_select on public.settings for select to authenticated using ((select is_staff()));
create policy admin_all on public.settings for all to authenticated
  using ((select is_admin())) with check ((select is_admin()));

create policy staff_select on public.vehicle_categories for select to authenticated using ((select is_staff()));
create policy admin_all on public.vehicle_categories for all to authenticated
  using ((select is_admin())) with check ((select is_admin()));

create policy staff_select on public.regions for select to authenticated using ((select is_staff()));
create policy admin_all on public.regions for all to authenticated
  using ((select is_admin())) with check ((select is_admin()));

create policy staff_select on public.models for select to authenticated using ((select is_staff()));
create policy admin_all on public.models for all to authenticated
  using ((select is_admin())) with check ((select is_admin()));

create policy staff_select on public.colors for select to authenticated using ((select is_staff()));
create policy admin_all on public.colors for all to authenticated
  using ((select is_admin())) with check ((select is_admin()));

create policy staff_select on public.model_images for select to authenticated using ((select is_staff()));
create policy admin_all on public.model_images for all to authenticated
  using ((select is_admin())) with check ((select is_admin()));

create policy staff_select on public.variants for select to authenticated using ((select is_staff()));
create policy admin_all on public.variants for all to authenticated
  using ((select is_admin())) with check ((select is_admin()));

create policy staff_select on public.gift_items for select to authenticated using ((select is_staff()));
create policy admin_all on public.gift_items for all to authenticated
  using ((select is_admin())) with check ((select is_admin()));

create policy staff_select on public.gift_item_models for select to authenticated using ((select is_staff()));
create policy admin_all on public.gift_item_models for all to authenticated
  using ((select is_admin())) with check ((select is_admin()));

-- =============================================================================
-- Khách để lại thông tin: nhân viên đọc/thêm/sửa, chỉ quản trị xóa
-- =============================================================================

create policy staff_select on public.leads for select to authenticated using ((select is_staff()));
create policy staff_insert on public.leads for insert to authenticated with check ((select is_staff()));
create policy staff_update on public.leads for update to authenticated
  using ((select is_staff())) with check ((select is_staff()));
create policy admin_delete on public.leads for delete to authenticated using ((select is_admin()));

-- =============================================================================
-- Báo giá: nhân viên đọc/sửa mọi báo giá, chỉ thêm báo giá đứng tên mình,
-- tư vấn viên chỉ xóa báo giá của mình, quản trị xóa được mọi báo giá
-- =============================================================================

create policy staff_select on public.quotes for select to authenticated using ((select is_staff()));
create policy staff_insert_own on public.quotes for insert to authenticated
  with check ((select is_staff()) and created_by = (select auth.uid()));
create policy staff_update on public.quotes for update to authenticated
  using ((select is_staff())) with check ((select is_staff()));
create policy staff_delete_own on public.quotes for delete to authenticated
  using ((select is_staff()) and created_by = (select auth.uid()));
create policy admin_delete on public.quotes for delete to authenticated using ((select is_admin()));

-- =============================================================================
-- Hồ sơ nhân viên: nhân viên đọc hết, sửa hàng của mình (trigger profiles_protect_columns
-- chặn đổi vai trò/trạng thái); quản trị toàn quyền. Tạo tài khoản dùng khóa service_role.
-- =============================================================================

create policy staff_select on public.profiles for select to authenticated using ((select is_staff()));
create policy staff_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid()) and (select is_staff())) with check (id = (select auth.uid()));
create policy admin_all on public.profiles for all to authenticated
  using ((select is_admin())) with check ((select is_admin()));

-- =============================================================================
-- Bộ đếm số báo giá: chỉ trigger quotes_assign_number (security definer) ghi vào
-- =============================================================================

revoke all on public.quote_counters from anon, authenticated;

-- =============================================================================
-- View công khai cho trang web của khách
-- =============================================================================
-- View chạy với quyền chủ sở hữu (mặc định, không phải security_invoker) nên bỏ qua RLS của
-- bảng gốc và tự lọc phần đang hiển thị. Vì vậy chỉ được cấp quyền đọc: nếu còn quyền
-- ghi mặc định thì ai cũng sửa được bảng gốc qua view.

create view public.public_settings as
  select dealer_name, hotline, zalo, address, logo_url, banner_image_url, banner_title, banner_subtitle
  from public.settings;

create view public.public_models as
  select id, slug, name, tagline, body_type, fuel, seats, description, highlights, specs,
         public_promotions, hero_image_url, published, sort_order
  from public.models
  where published;

create view public.public_variants as
  select v.id, v.model_id, v.name, v.list_price, v.sort_order
  from public.variants v
  where v.published and exists (select 1 from public.models m where m.id = v.model_id and m.published);

create view public.public_colors as
  select c.id, c.model_id, c.name, c.hex, c.image_url, c.sort_order
  from public.colors c
  where exists (select 1 from public.models m where m.id = c.model_id and m.published);

create view public.public_model_images as
  select i.id, i.model_id, i.url, i.color_id, i.sort_order
  from public.model_images i
  where exists (select 1 from public.models m where m.id = i.model_id and m.published);

create view public.public_regions as
  select id, name, sort_order
  from public.regions
  where active;

revoke all on public.public_settings, public.public_models, public.public_variants, public.public_colors,
  public.public_model_images, public.public_regions from anon, authenticated;
grant select on public.public_settings, public.public_models, public.public_variants, public.public_colors,
  public.public_model_images, public.public_regions to anon, authenticated;
