-- Selección de referencia, 30 de noviembre de 2026. Precios publicados en MXN.
-- Cargar por separado del inventario de apertura. Nunca sobrescribe un SKU existente.
-- Las existencias se establecen en cero hasta su conciliación en sucursal.
with modelos(marca,sku,barcode,nombre,material,forma,color,calibre,puente,varilla,alto,segmento,precio,foto) as (
  values
    -- https://www.ray-ban.com/mexico/gafas-de-visi%C3%B3n/RX5154clubmaster%20optics-negro%20sobre%20plateado/7895653262324
    ('ray-ban', 'RX5154-2000-53', '7895653262324', 'Clubmaster Optics', 'acetato', 'cuadrado', 'Negro sobre plateado', 53, 21, 150, 41.3, 'oftalmico', 3909, 'https://assets.ray-ban.com/is/image/RayBan/0RX5154__2000__STD__shad__qt.png?wid=800'),
    -- https://www.ray-ban.com/mexico/gafas-de-visi%C3%B3n/RX5154clubmaster%20optics%20change-photo%20con%20ondas%20caf%C3%A9s/8056262520123
    ('ray-ban', 'RX5154-8294-53', '8056262520123', 'Clubmaster Optics Change', 'acetato', 'cuadrado', 'Café con ondas', 53, 21, 150, 41.3, 'oftalmico', 4047.2, 'https://assets.ray-ban.com/is/image/RayBan/0RX5154__8294__STD__shad__qt.png?wid=800'),
    -- https://www.ray-ban.com/mexico/gafas-de-sol/RB3025%20UNISEX%20087-aviator%20mirror-argento/805289005612
    ('ray-ban', 'RB3025-W3277-58', '805289005612', 'Aviator Mirror', 'metal', 'aviador', 'Plateado', 58, 14, 135, 50.1, 'solar', 4229, 'https://assets.ray-ban.com/is/image/RayBan/0RB3025__W3277__STD__shad__qt.png?wid=800'),
    -- https://www.oakley.com/es-mx/product/888392269799
    ('oakley', 'OO4123-0655', '888392269799', 'Holbrook Metal', 'metal', 'cuadrado', 'Gris plomo mate', 55, 18, 132, 43, 'solar', 6249, 'https://assets.ray-ban.com/is/image/RayBan/0OO4123__412306__STD__shad__qt.png?wid=800'),
    -- https://optica-optima.com/gafas-de-sol/persol-po0649-24-31.html?SubmitCurrency=1&id_currency=6
    ('persol', 'PO0649-24-31-52', '713132003336', '649 Original', 'acetato', 'aviador', 'Habana', 52, 20, 135, 46.3, 'solar', 3607.14, 'https://www.persol.com/cdn/shop/files/0PO0649__24_31__P21__shad__qt_62ee7219e058ecaf2106dfa4b72349f154264d2ddab20c4366a62cfc712f494b.png?width=800'),
    -- https://www.amevista.com/mx/tom-ford-ft5401-001
    ('tom-ford', 'FT5401-001-49', '664689800032', 'FT5401', 'acetato', 'redondo', 'Negro brillante', 49, 20, 145, null, 'oftalmico', 4833, 'https://cdn.amevista.com/image/foto//marcolin/664689800032_1.jpg')
)
insert into public.frames(brand_id,sku,barcode,name,material,shape,color,lens_width_mm,bridge_width_mm,temple_length_mm,lens_height_mm,segment,price,image_url,stock)
select b.id,m.sku,m.barcode,m.nombre,m.material::public.frame_material,m.forma::public.frame_shape,m.color,
       m.calibre,m.puente,m.varilla,m.alto,m.segmento::public.frame_segment,m.precio,m.foto,0
from modelos m join public.brands b on b.slug=m.marca and b.is_active
on conflict (sku) do nothing
returning sku;
