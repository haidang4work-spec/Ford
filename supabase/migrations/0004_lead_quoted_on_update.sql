-- 0004_lead_quoted_on_update.sql: gắn khách vào báo giá lúc SỬA báo giá cũng chuyển khách sang
-- "Đã báo giá", như lúc tạo (0001 chỉ làm khi thêm báo giá mới).
-- Chỉ khi lead_id đổi sang một khách (khác khách cũ): sửa lại báo giá vẫn gắn khách đó thì không đụng
-- tới trạng thái khách mà tư vấn viên đã tự đổi sau lần báo giá đầu. Cùng quy tắc như lúc tạo:
-- chỉ khách 'new' hoặc 'contacted' mới chuyển sang 'quoted'.

create or replace function public.quotes_mark_lead_quoted() returns trigger
language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  if new.lead_id is not null and (tg_op = 'INSERT' or new.lead_id is distinct from old.lead_id) then
    update leads set status = 'quoted' where id = new.lead_id and status in ('new', 'contacted');
  end if;
  return null;
end;
$$;

drop trigger quotes_mark_lead_quoted on public.quotes;
create trigger quotes_mark_lead_quoted after insert or update of lead_id on public.quotes
  for each row execute function public.quotes_mark_lead_quoted();
