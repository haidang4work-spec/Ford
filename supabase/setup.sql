-- supabase/setup.sql: FILE SINH TỰ ĐỘNG bằng `npm run db:bundle`. Đừng sửa tay.
-- Cách dùng: mở dự án Supabase mới → SQL Editor → dán toàn bộ file này → Run.
-- Gồm: migrations/0001_schema.sql, migrations/0002_rls.sql, migrations/0003_storage.sql, seed.sql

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

-- ===== seed.sql =====

-- Dữ liệu mẫu ban đầu (cài đặt, nhóm phí, nơi đăng ký, dòng xe, quà tặng): bổ sung ở Task 6.
