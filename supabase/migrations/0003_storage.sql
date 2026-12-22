-- 0003_storage.sql: kho ảnh "media" (logo, banner, ảnh xe) trên Supabase Storage.
-- Bucket public: ai cũng xem ảnh qua link công khai, link này không đi qua RLS.
-- storage.objects đã bật RLS sẵn trên Supabase; chỉ quản trị đang hoạt động được tải lên, sửa, xóa.
-- Quản trị cần thêm quyền đọc storage.objects vì Storage đọc hàng trước khi xóa/ghi đè/liệt kê.
-- Khách và tư vấn viên không cần đọc bảng này, nên không liệt kê được tên file.

insert into storage.buckets (id, name, public)
values ('media', 'media', true)
on conflict (id) do update set public = excluded.public;

create policy media_admin_select on storage.objects for select to authenticated
  using (bucket_id = 'media' and (select public.is_admin()));
create policy media_admin_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (select public.is_admin()));
create policy media_admin_update on storage.objects for update to authenticated
  using (bucket_id = 'media' and (select public.is_admin()))
  with check (bucket_id = 'media' and (select public.is_admin()));
create policy media_admin_delete on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (select public.is_admin()));
