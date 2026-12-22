-- supabase/setup.sql: FILE SINH TỰ ĐỘNG bằng `npm run db:bundle`. Đừng sửa tay.
-- Cách dùng: mở dự án Supabase mới → SQL Editor → dán toàn bộ file này → Run.
-- Gồm: migrations/0001_schema.sql, migrations/0002_rls.sql, migrations/0003_storage.sql, migrations/0004_lead_quoted_on_update.sql, seed.sql

-- ===== migrations/0001_schema.sql =====

-- 0001_schema.sql: bảng, hàm, trigger.
-- Quy ước: tiền là bigint VND; tỷ lệ là numeric (12% = 0.12); giờ VN là Asia/Ho_Chi_Minh.
-- Mọi bảng bật RLS ngay từ đầu. Policy, view công khai và quyền nằm ở 0002_rls.sql.

-- =============================================================================
-- Bảng
-- =============================================================================

create table public.settings (
  id int primary key default 1 check (id = 1),
  dealer_name text not null default 'Đại lý Ford',
  hotline text,
  zalo text,
  address text,
  logo_url text,
  banner_image_url text,
  banner_title text,
  banner_subtitle text,
  notify_emails text[] not null default '{}',
  quote_title text not null default 'THƯ BÁO GIÁ',
  quote_greeting text not null default 'QUÝ KHÁCH HÀNG',
  quote_validity_days int not null default 7 check (quote_validity_days between 1 and 365),
  quote_footer_note text,
  registration_service_fee bigint not null default 6000000 check (registration_service_fee >= 0),
  physical_insurance_rate numeric(6,4) not null default 0.014 check (physical_insurance_rate between 0 and 1),
  -- Giống DEFAULT_FEE_LABELS trong src/lib/quote/labels.ts.
  fee_labels jsonb not null default '{
    "registration_tax": {"label": "Thuế trước bạ", "document": "Biên lai lệ phí trước bạ"},
    "plate": {"label": "Phí đăng ký biển số", "document": "Cấp biển số"},
    "civil_insurance": {"label": "Bảo hiểm dân sự", "document": "Hóa đơn bản chính"},
    "inspection": {"label": "Phí đăng kiểm", "document": "Hóa đơn bản chính"},
    "physical_insurance": {"label": "Bảo hiểm vật chất xe", "document": ""},
    "road": {"label": "Phí sử dụng đường bộ 1 năm", "document": "Biên lai lệ phí bản chính"},
    "service": {"label": "DV đăng ký", "document": "Đăng ký xe"}
  }'::jsonb check (jsonb_typeof(fee_labels) = 'object'),
  updated_at timestamptz not null default now()
);

-- Nơi đăng ký xe.
create table public.regions (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  lptb_rate numeric(6,4) not null check (lptb_rate between 0 and 1),
  plate_fee_car bigint not null default 0 check (plate_fee_car >= 0),
  plate_fee_other bigint not null default 0 check (plate_fee_other >= 0),
  sort_order int not null default 0,
  active boolean not null default true,
  needs_review boolean not null default true
);

-- Nhóm phí của dòng xe.
create table public.vehicle_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  lptb_mode text not null check (lptb_mode in ('province', 'fixed')),
  lptb_multiplier numeric(4,2) not null default 1 check (lptb_multiplier >= 0),
  lptb_fixed_rate numeric(6,4) not null default 0 check (lptb_fixed_rate between 0 and 1),
  lptb_zero_note text,
  plate_class text not null check (plate_class in ('car', 'other')),
  civil_insurance_fee bigint not null default 0 check (civil_insurance_fee >= 0),
  inspection_fee bigint not null default 0 check (inspection_fee >= 0),
  road_fee_year bigint not null default 0 check (road_fee_year >= 0),
  sort_order int not null default 0,
  needs_review boolean not null default true
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text not null,
  phone text,
  zalo text,
  title text default 'Tư vấn bán hàng',
  role text not null default 'sales' check (role in ('admin', 'sales')),
  active boolean not null default true,
  last_region_id uuid references public.regions (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.models (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name text not null,
  tagline text,
  body_type text not null check (body_type in ('suv', 'pickup', 'commercial')),
  fuel text not null check (fuel in ('gasoline', 'diesel', 'electric', 'hybrid')),
  seats int check (seats > 0),
  category_id uuid not null references public.vehicle_categories (id) on delete restrict,
  description text,
  -- [{title, text}]
  highlights jsonb not null default '[]' check (jsonb_typeof(highlights) = 'array'),
  -- [{group, label, values: {<variantId>: text}}]
  specs jsonb not null default '[]' check (jsonb_typeof(specs) = 'array'),
  public_promotions text[] not null default '{}',
  hero_image_url text,
  published boolean not null default false,
  sort_order int not null default 0,
  needs_review boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.colors (
  id uuid primary key default gen_random_uuid(),
  model_id uuid not null references public.models (id) on delete cascade,
  name text not null,
  hex text,
  image_url text,
  sort_order int not null default 0
);

create table public.model_images (
  id uuid primary key default gen_random_uuid(),
  model_id uuid not null references public.models (id) on delete cascade,
  url text not null,
  color_id uuid references public.colors (id) on delete set null,
  sort_order int not null default 0
);

create table public.variants (
  id uuid primary key default gen_random_uuid(),
  model_id uuid not null references public.models (id) on delete cascade,
  name text not null,
  list_price bigint not null check (list_price > 0),
  lptb_base_price bigint not null check (lptb_base_price >= 0),
  default_discount bigint not null default 0,
  published boolean not null default true,
  sort_order int not null default 0,
  needs_review boolean not null default true,
  check (default_discount between 0 and list_price)
);

create table public.gift_items (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  kind text not null check (kind in ('accessory', 'valued')),
  default_value bigint check (default_value >= 0),
  active boolean not null default true,
  sort_order int not null default 0
);

-- Quà tặng mặc định của từng dòng xe.
create table public.gift_item_models (
  gift_item_id uuid not null references public.gift_items (id) on delete cascade,
  model_id uuid not null references public.models (id) on delete cascade,
  primary key (gift_item_id, model_id)
);

-- Khách để lại thông tin.
create table public.leads (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text not null,
  model_id uuid references public.models (id) on delete set null,
  variant_id uuid references public.variants (id) on delete set null,
  region_id uuid references public.regions (id) on delete set null,
  need text not null default 'quote' check (need in ('quote', 'test_drive', 'installment', 'consult')),
  note text,
  status text not null default 'new' check (status in ('new', 'contacted', 'quoted', 'won', 'lost')),
  internal_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Báo giá: các cột để tìm kiếm/liệt kê + bản chụp toàn bộ báo giá (snapshot).
create table public.quotes (
  id uuid primary key default gen_random_uuid(),
  number text not null unique, -- do trigger gán
  year int not null, -- do trigger gán
  seq int not null, -- do trigger gán
  created_by uuid not null default auth.uid() references public.profiles (id),
  lead_id uuid references public.leads (id) on delete set null,
  customer_name text,
  customer_phone text,
  model_name text not null,
  variant_name text not null,
  total_on_road bigint not null check (total_on_road >= 0),
  deposit bigint not null default 0,
  remaining bigint not null,
  snapshot jsonb not null check (jsonb_typeof(snapshot) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (deposit between 0 and total_on_road),
  check (remaining = total_on_road - deposit)
);

-- Bộ đếm số báo giá theo năm (giờ VN). Chỉ hàm next_quote_number ghi vào.
create table public.quote_counters (
  year int primary key,
  last_seq int not null default 0
);

create index on public.colors (model_id, sort_order);
create index on public.model_images (model_id, sort_order);
create index on public.variants (model_id, sort_order);
create index on public.gift_item_models (model_id);
create index on public.leads (phone, created_at);
create index on public.leads (created_at desc);
create index on public.quotes (created_at desc);
create index on public.quotes (created_by);
create index on public.quotes (lead_id);

alter table public.settings enable row level security;
alter table public.regions enable row level security;
alter table public.vehicle_categories enable row level security;
alter table public.profiles enable row level security;
alter table public.models enable row level security;
alter table public.colors enable row level security;
alter table public.model_images enable row level security;
alter table public.variants enable row level security;
alter table public.gift_items enable row level security;
alter table public.gift_item_models enable row level security;
alter table public.leads enable row level security;
alter table public.quotes enable row level security;
alter table public.quote_counters enable row level security;

-- =============================================================================
-- Vai trò người đăng nhập
-- =============================================================================

-- Người đang đăng nhập là nhân viên (tư vấn viên hoặc quản trị) đang hoạt động.
create function public.is_staff() returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select exists (select 1 from profiles where id = auth.uid() and active);
$$;

-- Người đang đăng nhập là quản trị đang hoạt động.
create function public.is_admin() returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select exists (select 1 from profiles where id = auth.uid() and active and role = 'admin');
$$;

-- =============================================================================
-- Trigger
-- =============================================================================

create function public.set_updated_at() returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger settings_updated_at before update on public.settings
  for each row execute function public.set_updated_at();
create trigger models_updated_at before update on public.models
  for each row execute function public.set_updated_at();
create trigger leads_updated_at before update on public.leads
  for each row execute function public.set_updated_at();
create trigger quotes_updated_at before update on public.quotes
  for each row execute function public.set_updated_at();

-- Người không phải quản trị không đổi được vai trò hay trạng thái của bất kỳ ai (kể cả mình).
-- Máy chủ dùng khóa service_role (auth.uid() rỗng) thì không bị chặn ở đây.
create function public.profiles_protect_columns() returns trigger
language plpgsql
set search_path = public
as $$
begin
  if auth.uid() is not null and not is_admin()
     and (new.role is distinct from old.role or new.active is distinct from old.active) then
    raise exception 'Chỉ quản trị mới được đổi vai trò hoặc trạng thái tài khoản'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger profiles_protect_columns before update on public.profiles
  for each row execute function public.profiles_protect_columns();

-- Khi một quản trị đang hoạt động bị khóa, hạ quyền hoặc xóa thì phải còn ít nhất
-- một quản trị đang hoạt động khác. Áp dụng cho mọi người, kể cả service_role.
-- Khóa advisory giữ tới hết giao dịch để 2 quản trị khóa lẫn nhau cùng lúc không lọt.
create function public.profiles_keep_admin() returns trigger
language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  if old.role = 'admin' and old.active
     and (tg_op = 'DELETE' or new.role <> 'admin' or not new.active) then
    perform pg_advisory_xact_lock(hashtext('profiles_keep_admin'));
    if not exists (select 1 from profiles where role = 'admin' and active) then
      raise exception 'Phải còn ít nhất một quản trị đang hoạt động';
    end if;
  end if;
  return null;
end;
$$;

create trigger profiles_keep_admin after update or delete on public.profiles
  for each row execute function public.profiles_keep_admin();

-- =============================================================================
-- Số báo giá
-- =============================================================================

-- Cấp số tiếp theo 'BG-<năm VN>-<4 số>' (quá 9999 thì dài thêm). An toàn khi nhiều
-- giao dịch chạy song song: upsert khóa hàng của năm tới khi giao dịch kết thúc.
create function public.next_quote_number(p_at timestamptz default now()) returns text
language plpgsql
set search_path = public
as $$
declare
  v_year int := extract(year from coalesce(p_at, now()) at time zone 'Asia/Ho_Chi_Minh')::int;
  v_seq int;
begin
  insert into quote_counters as qc (year, last_seq) values (v_year, 1)
  on conflict (year) do update set last_seq = qc.last_seq + 1
  returning last_seq into v_seq;
  return 'BG-' || v_year || '-' || lpad(v_seq::text, greatest(4, length(v_seq::text)), '0');
end;
$$;

-- Gán number/year/seq cho báo giá mới (bỏ qua số client gửi lên) và ghi số vào snapshot.
-- Người đăng nhập không tự đặt được created_at (nên không giả được năm trong số); chủ sở hữu
-- CSDL và khóa service_role (auth.uid() rỗng) thì được, để nhập dữ liệu cũ.
-- Security definer để tư vấn viên lưu được báo giá mà không cần quyền trên quote_counters.
create function public.quotes_assign_number() returns trigger
language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is not null then
    new.created_at := now();
  end if;
  new.number := next_quote_number(new.created_at);
  new.year := split_part(new.number, '-', 2)::int;
  new.seq := split_part(new.number, '-', 3)::int;
  if jsonb_typeof(new.snapshot) = 'object' then
    new.snapshot := jsonb_set(new.snapshot, '{number}', to_jsonb(new.number));
  end if;
  return new;
end;
$$;

create trigger quotes_assign_number before insert on public.quotes
  for each row execute function public.quotes_assign_number();

-- Sửa báo giá không bao giờ đổi hay làm mất số báo giá, ngày tạo, người tạo. Áp dụng cho mọi người.
create function public.quotes_keep_number() returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.number := old.number;
  new.year := old.year;
  new.seq := old.seq;
  new.created_at := old.created_at;
  new.created_by := old.created_by;
  if jsonb_typeof(new.snapshot) = 'object' then
    new.snapshot := jsonb_set(new.snapshot, '{number}', to_jsonb(old.number));
  end if;
  return new;
end;
$$;

create trigger quotes_keep_number before update on public.quotes
  for each row execute function public.quotes_keep_number();

-- Báo giá gắn với khách mới / đã liên hệ thì khách chuyển sang "Đã báo giá".
create function public.quotes_mark_lead_quoted() returns trigger
language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  if new.lead_id is not null then
    update leads set status = 'quoted' where id = new.lead_id and status in ('new', 'contacted');
  end if;
  return null;
end;
$$;

create trigger quotes_mark_lead_quoted after insert on public.quotes
  for each row execute function public.quotes_mark_lead_quoted();

-- =============================================================================
-- Khách gửi yêu cầu tư vấn (gọi được khi chưa đăng nhập)
-- =============================================================================

-- Trả 'ok' khi đã ghi, 'duplicate' khi cùng SĐT đã gửi trong 10 phút gần đây.
-- p_phone phải đã chuẩn hóa dạng 0xxxxxxxxx. Id xe/phiên bản/nơi đăng ký không còn
-- tồn tại thì bỏ trống, để không mất yêu cầu của khách.
create function public.submit_lead(
  p_full_name text,
  p_phone text,
  p_model_id uuid default null,
  p_variant_id uuid default null,
  p_region_id uuid default null,
  p_need text default 'quote',
  p_note text default null
) returns text
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_name text := btrim(coalesce(p_full_name, ''));
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_need text := coalesce(p_need, 'quote');
begin
  if p_phone is null or p_phone !~ '^0\d{9,10}$' then
    raise exception 'Số điện thoại không hợp lệ';
  end if;
  if char_length(v_name) not between 1 and 100 then
    raise exception 'Họ tên phải từ 1 đến 100 ký tự';
  end if;
  if char_length(v_note) > 1000 then
    raise exception 'Ghi chú tối đa 1000 ký tự';
  end if;
  if v_need not in ('quote', 'test_drive', 'installment', 'consult') then
    raise exception 'Nhu cầu không hợp lệ';
  end if;

  -- Khóa theo SĐT để 2 lần gửi cùng lúc (bấm đúp) chỉ ghi 1 khách.
  perform pg_advisory_xact_lock(hashtext('submit_lead:' || p_phone));
  if exists (select 1 from leads where phone = p_phone and created_at > now() - interval '10 minutes') then
    return 'duplicate';
  end if;

  insert into leads (full_name, phone, model_id, variant_id, region_id, need, note)
  values (
    v_name,
    p_phone,
    (select id from models where id = p_model_id),
    (select id from variants where id = p_variant_id),
    (select id from regions where id = p_region_id),
    v_need,
    v_note
  );
  return 'ok';
end;
$$;

-- =============================================================================
-- Quản lý xe (chạy với quyền người gọi, RLS áp dụng)
-- =============================================================================

-- Lưu trọn một dòng xe trong một lần gọi; lỗi ở bất kỳ đâu thì không thay đổi gì.
-- p: các cột của models (snake_case) cộng:
--   variants[]: {id|null, temp_id, name, list_price, lptb_base_price, default_discount, published}
--   colors[]:   {id|null, temp_id, name, hex, image_url}
--   images[]:   {id|null, url, color_ref}  color_ref = id hoặc temp_id của một màu
--   gift_ids[]: id quà tặng mặc định
-- Thứ tự trong mảng là thứ tự hiển thị. Màu/phiên bản/ảnh đang có mà không còn trong mảng thì bị xóa.
-- Khóa nào không gửi thì phần đó giữ nguyên. needs_review không gửi thì coi như đã kiểm tra (false).
-- Khóa temp_id của phiên bản mới trong specs[].values được đổi sang id thật.
create function public.admin_save_model(p jsonb) returns uuid
language plpgsql security invoker
set search_path = public
as $$
declare
  v_id uuid := (p ->> 'id')::uuid;
  v_item jsonb;
  v_idx int;
  v_child uuid;
  v_keep uuid[];
  v_color_ids jsonb := '{}'; -- id hoặc temp_id của màu → id thật
  v_variant_ids jsonb := '{}'; -- temp_id của phiên bản → id thật
  v_color_ref text;
  v_variant variants;
begin
  if jsonb_typeof(p) is distinct from 'object' then
    raise exception 'Dữ liệu dòng xe không hợp lệ';
  end if;

  -- Dòng xe: tạo mới (xếp cuối danh sách) rồi ghi các cột được gửi.
  if v_id is null then
    insert into models (slug, name, body_type, fuel, category_id, sort_order)
    values (p ->> 'slug', p ->> 'name', p ->> 'body_type', p ->> 'fuel', (p ->> 'category_id')::uuid,
            (select coalesce(max(sort_order), 0) + 1 from models))
    returning id into v_id;
  end if;

  update models m
  set (slug, name, tagline, body_type, fuel, seats, category_id, description, highlights, specs,
       public_promotions, hero_image_url, published, sort_order) =
      (select r.slug, r.name, r.tagline, r.body_type, r.fuel, r.seats, r.category_id, r.description,
              r.highlights, r.specs, r.public_promotions, r.hero_image_url, r.published, r.sort_order
       from jsonb_populate_record(m, p) r),
      needs_review = coalesce((p ->> 'needs_review')::boolean, false)
  where m.id = v_id;
  if not found then
    raise exception 'Không tìm thấy dòng xe';
  end if;

  -- Màu
  if p ? 'colors' then
    v_keep := '{}';
    for v_item, v_idx in select e, i from jsonb_array_elements(p -> 'colors') with ordinality t (e, i) loop
      v_child := (v_item ->> 'id')::uuid;
      if v_child is null then
        insert into colors (model_id, name, hex, image_url, sort_order)
        values (v_id, v_item ->> 'name', v_item ->> 'hex', v_item ->> 'image_url', v_idx)
        returning id into v_child;
      else
        update colors
        set name = v_item ->> 'name', hex = v_item ->> 'hex', image_url = v_item ->> 'image_url', sort_order = v_idx
        where id = v_child and model_id = v_id;
        if not found then
          raise exception 'Màu không thuộc dòng xe này';
        end if;
      end if;
      v_keep := v_keep || v_child;
      if coalesce(v_item ->> 'temp_id', '') <> '' then
        v_color_ids := v_color_ids || jsonb_build_object(v_item ->> 'temp_id', v_child);
      end if;
    end loop;
    delete from colors where model_id = v_id and id <> all (v_keep);
  end if;
  select v_color_ids || coalesce(jsonb_object_agg(id, id), '{}') into v_color_ids
  from colors where model_id = v_id;

  -- Phiên bản
  if p ? 'variants' then
    v_keep := '{}';
    for v_item, v_idx in select e, i from jsonb_array_elements(p -> 'variants') with ordinality t (e, i) loop
      v_variant := jsonb_populate_record(null::variants, v_item);
      v_variant.lptb_base_price := coalesce(v_variant.lptb_base_price, v_variant.list_price);
      v_variant.default_discount := coalesce(v_variant.default_discount, 0);
      v_variant.published := coalesce(v_variant.published, true);
      v_variant.needs_review := coalesce(v_variant.needs_review, false);
      if v_variant.id is null then
        insert into variants (model_id, name, list_price, lptb_base_price, default_discount, published,
                              sort_order, needs_review)
        values (v_id, v_variant.name, v_variant.list_price, v_variant.lptb_base_price, v_variant.default_discount,
                v_variant.published, v_idx, v_variant.needs_review)
        returning id into v_child;
      else
        update variants
        set name = v_variant.name, list_price = v_variant.list_price, lptb_base_price = v_variant.lptb_base_price,
            default_discount = v_variant.default_discount, published = v_variant.published, sort_order = v_idx,
            needs_review = v_variant.needs_review
        where id = v_variant.id and model_id = v_id;
        if not found then
          raise exception 'Phiên bản không thuộc dòng xe này';
        end if;
        v_child := v_variant.id;
      end if;
      v_keep := v_keep || v_child;
      if coalesce(v_item ->> 'temp_id', '') <> '' then
        v_variant_ids := v_variant_ids || jsonb_build_object(v_item ->> 'temp_id', v_child);
      end if;
    end loop;
    delete from variants where model_id = v_id and id <> all (v_keep);
  end if;

  -- Ảnh
  if p ? 'images' then
    v_keep := '{}';
    for v_item, v_idx in select e, i from jsonb_array_elements(p -> 'images') with ordinality t (e, i) loop
      v_color_ref := nullif(v_item ->> 'color_ref', '');
      if v_color_ref is not null and not (v_color_ids ? v_color_ref) then
        raise exception 'Ảnh gắn với màu không có trong dòng xe';
      end if;
      v_child := (v_item ->> 'id')::uuid;
      if v_child is null then
        insert into model_images (model_id, url, color_id, sort_order)
        values (v_id, v_item ->> 'url', (v_color_ids ->> v_color_ref)::uuid, v_idx)
        returning id into v_child;
      else
        update model_images
        set url = v_item ->> 'url', color_id = (v_color_ids ->> v_color_ref)::uuid, sort_order = v_idx
        where id = v_child and model_id = v_id;
        if not found then
          raise exception 'Ảnh không thuộc dòng xe này';
        end if;
      end if;
      v_keep := v_keep || v_child;
    end loop;
    delete from model_images where model_id = v_id and id <> all (v_keep);
  end if;

  -- Quà tặng mặc định
  if p ? 'gift_ids' then
    delete from gift_item_models where model_id = v_id;
    insert into gift_item_models (gift_item_id, model_id)
    select distinct g::uuid, v_id from jsonb_array_elements_text(p -> 'gift_ids') g;
  end if;

  -- Bảng thông số: đổi khóa temp_id của phiên bản mới sang id thật.
  if v_variant_ids <> '{}' then
    update models
    set specs = (
      select coalesce(jsonb_agg(
        case when jsonb_typeof(s -> 'values') = 'object' then
          jsonb_set(s, '{values}', (
            select coalesce(jsonb_object_agg(coalesce(v_variant_ids ->> k, k), val), '{}')
            from jsonb_each(s -> 'values') e (k, val)
          ))
        else s end
        order by ord), '[]')
      from jsonb_array_elements(specs) with ordinality t (s, ord)
    )
    where id = v_id;
  end if;

  return v_id;
end;
$$;

-- Đặt thứ tự hiển thị dòng xe theo vị trí trong mảng.
create function public.reorder_models(p_ids uuid[]) returns void
language sql security invoker
set search_path = public
as $$
  update models m
  set sort_order = t.ord
  from unnest(p_ids) with ordinality t (id, ord)
  where m.id = t.id and m.sort_order is distinct from t.ord;
$$;

-- =============================================================================
-- Quyền gọi hàm
-- =============================================================================

-- Chỉ trigger của quotes được cấp số.
revoke execute on function public.next_quote_number(timestamptz) from public, anon, authenticated;
-- Chỉ người đăng nhập (RLS quyết định là quản trị) được sửa danh mục xe.
revoke execute on function public.admin_save_model(jsonb) from public, anon;
revoke execute on function public.reorder_models(uuid[]) from public, anon;
grant execute on function public.submit_lead(text, text, uuid, uuid, uuid, text, text) to anon, authenticated;

-- ===== migrations/0002_rls.sql =====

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

-- ===== migrations/0003_storage.sql =====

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

-- ===== migrations/0004_lead_quoted_on_update.sql =====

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

-- ===== seed.sql =====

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
