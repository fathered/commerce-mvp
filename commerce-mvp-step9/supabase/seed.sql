insert into public.roles (role_code)
values ('CUSTOMER'), ('ADMIN')
on conflict (role_code) do nothing;

-- Step 10 Catalog seed data. Fictional demo data only, not real customer data.

insert into public.categories (category_id, parent_category_id, name, slug, display_order)
values
  ('00000000-0000-4000-8000-000000000001', null, '의류', 'apparel', 1),
  ('00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000001', '상의', 'apparel-tops', 1),
  ('00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000001', '하의', 'apparel-bottoms', 2),
  ('00000000-0000-4000-8000-000000000004', null, '전자기기', 'electronics', 2),
  ('00000000-0000-4000-8000-000000000005', null, '신발', 'shoes', 3)
on conflict (category_id) do nothing;

insert into public.products (product_id, name, slug, description, status)
values
  ('00000000-0000-4000-8001-000000000001', '베이직 코튼 티셔츠', 'basic-cotton-tshirt',
    '부드러운 순면 소재의 베이직 반팔 티셔츠입니다.', 'ACTIVE'),
  ('00000000-0000-4000-8001-000000000002', '슬림핏 데님 팬츠', 'slim-fit-denim-pants',
    '신축성 있는 원단으로 편안한 슬림핏 데님 팬츠입니다.', 'ACTIVE'),
  ('00000000-0000-4000-8001-000000000003', '무선 블루투스 이어폰', 'wireless-bt-earphones',
    '가볍고 착용감이 좋은 무선 블루투스 이어폰입니다.', 'ACTIVE'),
  ('00000000-0000-4000-8001-000000000004', '겨울 후드 집업', 'winter-hoodie-zipup',
    '출시 준비 중인 겨울용 후드 집업입니다.', 'DRAFT'),
  ('00000000-0000-4000-8001-000000000005', '단종 스니커즈', 'legacy-sneakers',
    '단종된 스니커즈 모델입니다.', 'DISCONTINUED')
on conflict (product_id) do nothing;

insert into public.product_categories (product_id, category_id)
values
  ('00000000-0000-4000-8001-000000000001', '00000000-0000-4000-8000-000000000002'),
  ('00000000-0000-4000-8001-000000000002', '00000000-0000-4000-8000-000000000003'),
  ('00000000-0000-4000-8001-000000000003', '00000000-0000-4000-8000-000000000004'),
  ('00000000-0000-4000-8001-000000000004', '00000000-0000-4000-8000-000000000002'),
  ('00000000-0000-4000-8001-000000000005', '00000000-0000-4000-8000-000000000005')
on conflict (product_id, category_id) do nothing;

insert into public.product_images (product_id, url, display_order, is_primary)
values
  ('00000000-0000-4000-8001-000000000001', 'https://picsum.photos/seed/bct-1/800/800', 1, true),
  ('00000000-0000-4000-8001-000000000001', 'https://picsum.photos/seed/bct-2/800/800', 2, false),
  ('00000000-0000-4000-8001-000000000002', 'https://picsum.photos/seed/dp-1/800/800', 1, true),
  ('00000000-0000-4000-8001-000000000002', 'https://picsum.photos/seed/dp-2/800/800', 2, false),
  ('00000000-0000-4000-8001-000000000003', 'https://picsum.photos/seed/wbe-1/800/800', 1, true),
  ('00000000-0000-4000-8001-000000000003', 'https://picsum.photos/seed/wbe-2/800/800', 2, false),
  ('00000000-0000-4000-8001-000000000004', 'https://picsum.photos/seed/hz-1/800/800', 1, true),
  ('00000000-0000-4000-8001-000000000005', 'https://picsum.photos/seed/snk-1/800/800', 1, true);

insert into public.product_variants (product_id, sku_code, option_name, price, is_active)
values
  ('00000000-0000-4000-8001-000000000001', 'BCT-S-WHT', 'S / 화이트', 19000, true),
  ('00000000-0000-4000-8001-000000000001', 'BCT-M-WHT', 'M / 화이트', 19000, true),
  ('00000000-0000-4000-8001-000000000001', 'BCT-L-BLK', 'L / 블랙', 21000, true),
  ('00000000-0000-4000-8001-000000000002', 'DP-30', '30', 49000, true),
  ('00000000-0000-4000-8001-000000000002', 'DP-32', '32', 49000, true),
  ('00000000-0000-4000-8001-000000000003', 'WBE-BLK', '블랙', 89000, true),
  ('00000000-0000-4000-8001-000000000003', 'WBE-WHT', '화이트', 89000, true),
  ('00000000-0000-4000-8001-000000000004', 'HZ-M', 'M', 59000, true),
  ('00000000-0000-4000-8001-000000000005', 'SNK-260', '260', 79000, false)
on conflict (sku_code) do nothing;

-- Step 10 Inventory seed. Stock is seeded through the ledger RPC rather than a
-- direct INSERT so the seeded state has matching inventory_movements rows, the
-- same way production stock arrives.
-- 'BCT-L-BLK' is left at zero on purpose: it is the out-of-stock fixture the
-- storefront and the database tests rely on.
do $$
declare
  v_seed record;
begin
  for v_seed in
    select * from (
      values
        ('BCT-S-WHT', 25),
        ('BCT-M-WHT', 40),
        ('BCT-L-BLK', 0),
        ('DP-30', 12),
        ('DP-32', 8),
        ('WBE-BLK', 60),
        ('WBE-WHT', 5),
        ('HZ-M', 30),
        ('SNK-260', 0)
    ) as seeded(sku_code, quantity)
  loop
    insert into public.inventory (variant_id, on_hand_quantity)
    select variant_id, 0
    from public.product_variants
    where sku_code = v_seed.sku_code
    on conflict (variant_id) do nothing;

    if v_seed.quantity > 0 then
      perform private.adjust_on_hand(
        (select variant_id from public.product_variants where sku_code = v_seed.sku_code),
        v_seed.quantity,
        'RECEIPT',
        'seed initial stock'
      );
    end if;
  end loop;
end;
$$;
