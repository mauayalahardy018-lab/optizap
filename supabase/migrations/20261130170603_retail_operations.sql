begin;
alter table public.frames add column barcode text unique check (length(btrim(barcode)) between 1 and 100 and barcode=btrim(barcode));
alter table public.lenses add column barcode text unique check (length(btrim(barcode)) between 1 and 100 and barcode=btrim(barcode));
create table public.sales (
  id uuid primary key,
  cashier_id uuid not null,
  created_at timestamptz not null default now(),
  request_items jsonb not null,
  items jsonb not null,
  total numeric not null check (total >= 0)
);
create index sales_cashier_time on public.sales(cashier_id, created_at desc);
alter table public.sales enable row level security;
revoke all on public.sales from public, anon, authenticated;
grant select on public.sales to authenticated;
create policy sales_read on public.sales for select to authenticated using (
  (select private.current_role()) = 'admin' or
  ((select private.current_role()) = 'vendedor' and cashier_id = (select auth.uid()))
);

create function private.checkout(p_id uuid,p_items jsonb) returns public.sales
language plpgsql security definer set search_path='' as $$
declare
  actor uuid := auth.uid();
  receipt public.sales;
  entry jsonb;
  product record;
  qty integer;
  lines jsonb := '[]';
  amount numeric := 0;
begin
  if actor is null or not coalesce(private.current_role() in ('admin','vendedor'),false) then
    raise exception 'Staff only' using errcode='42501';
  end if;
  if p_id is null or jsonb_typeof(p_items) is distinct from 'array' then
    raise exception 'Invalid cart' using errcode='23514';
  end if;
  if jsonb_array_length(p_items) not between 1 and 100 then
    raise exception 'Invalid cart size' using errcode='23514';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_id::text,0));
  select * into receipt from public.sales where id=p_id;
  if found then
    if receipt.cashier_id <> actor or receipt.request_items <> p_items then
      raise exception 'Request conflict' using errcode='23505';
    end if;
    return receipt;
  end if;
  if exists(select 1 from jsonb_array_elements(p_items) e group by e->>'kind',(e->>'id')::uuid having count(*)>1) then
    raise exception 'Duplicate item' using errcode='23514';
  end if;
  for entry in select value from jsonb_array_elements(p_items) order by value->>'kind',(value->>'id')::uuid loop
    qty := (entry->>'quantity')::integer;
    if not coalesce(entry->>'kind' in ('frames','lenses'),false) or qty is null or qty not between 1 and 999
       or (entry->>'price')::numeric is null then
      raise exception 'Invalid item' using errcode='23514';
    end if;
    -- Only the two whitelisted identifiers above are interpolated.
    execute format('select p.id,p.name,p.sku,p.price,p.stock from public.%I p join public.brands b on b.id=p.brand_id
      where p.id=$1 and p.is_active and b.is_active for update of p for share of b',entry->>'kind')
      into product using (entry->>'id')::uuid;
    if product.id is null or product.stock < qty or product.price <> (entry->>'price')::numeric then
      raise exception 'Stock or price changed' using errcode='P0409';
    end if;
    execute format('update public.%I set stock=stock-$1 where id=$2',entry->>'kind') using qty,product.id;
    lines := lines || jsonb_build_array(jsonb_build_object('kind',entry->>'kind','id',product.id,'sku',product.sku,
      'name',product.name,'price',product.price,'quantity',qty,'stock_before',product.stock,'stock_after',product.stock-qty));
    amount := amount + qty*product.price;
  end loop;
  insert into public.sales(id,cashier_id,request_items,items,total) values(p_id,actor,p_items,lines,amount) returning * into receipt;
  return receipt;
end;
$$;
revoke all on function private.checkout(uuid,jsonb) from public,anon;
grant execute on function private.checkout(uuid,jsonb) to authenticated;
create function public.checkout(p_id uuid,p_items jsonb) returns jsonb
language sql security invoker set search_path='' as $$select to_jsonb(s) from private.checkout(p_id,p_items) s$$;
revoke all on function public.checkout(uuid,jsonb) from public,anon;
grant execute on function public.checkout(uuid,jsonb) to authenticated;

-- Dry run executes exactly the same inserts, then rolls the subtransaction back.
create function public.import_stock(p_rows jsonb,p_preview boolean) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare
  r jsonb; tab text; brand uuid; fields text; values_sql text;
  units bigint:=0; valuation numeric:=0;
begin
  if private.current_role() is distinct from 'admin' then raise exception 'Admin only' using errcode='42501'; end if;
  if p_preview is null or jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) not between 1 and 100 then
    raise exception 'Invalid import' using errcode='23514';
  end if;
  begin
    for r in select value from jsonb_array_elements(p_rows) loop
      tab:=r->>'kind';
      if not coalesce(tab in ('frames','lenses'),false) then raise exception 'Invalid kind' using errcode='23514'; end if;
      select id into strict brand from public.brands where slug=r->>'brand_slug' and is_active;
      r := (r-'kind'-'brand_slug') || jsonb_build_object('brand_id',brand);
      if exists(select 1 from jsonb_object_keys(r) k where k not in ('brand_id','sku','barcode','name','price','stock','material','shape','color','gender','segment','lens_width_mm','lens_height_mm','bridge_width_mm','temple_length_mm','lens_type','refractive_index','diameter_mm','coatings')) then
        raise exception 'Unknown import column' using errcode='23514';
      end if;
      if not (r ?& array['sku','name','price','stock']) then raise exception 'Missing inventory field' using errcode='23514'; end if;
      select string_agg(format('%I',k),',' order by k),string_agg(format('p.%I',k),',' order by k)
        into fields,values_sql from jsonb_object_keys(r) k;
      execute format('insert into public.%I (%s) select %s from jsonb_populate_record(null::public.%I,$1) p',tab,fields,values_sql,tab) using r;
      units:=units+(r->>'stock')::integer;
      valuation:=valuation+(r->>'stock')::integer*(r->>'price')::numeric;
    end loop;
    if p_preview then raise exception 'preview' using errcode='P0004'; end if;
  exception when sqlstate 'P0004' then null;
  when no_data_found or undefined_column then raise exception 'Unknown brand or field' using errcode='23514';
  end;
  return jsonb_build_object('products',jsonb_array_length(p_rows),'units',units,'value_mxn',valuation,'preview',p_preview);
end;
$$;
revoke all on function public.import_stock(jsonb,boolean) from public,anon;
grant execute on function public.import_stock(jsonb,boolean) to authenticated;
commit;
