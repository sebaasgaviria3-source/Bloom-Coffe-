-- =====================================================================
-- Bloom · Datos iniciales: negocio, horario de invierno y carta actual.
-- Solo la bollería tiene precio. El resto queda "Sin precio" (null).
-- Si la carta ya está cargada, no vuelve a cargarla.
-- =====================================================================

insert into public.businesses(slug, name) values ('bloom', 'Bloom Coffee & Brunch')
on conflict (slug) do nothing;

insert into public.business_info(business_id, address, phone, whatsapp, email, instagram, map_query,
                                 hours_label, hours_note, menu_pdf_url)
select id, E'Calle Ángel Llanos 10\n36203 Vigo, Pontevedra', '+34 640 24 01 76', '34640240176',
       'bloomcoffeeb@gmail.com', 'bloom.coffee.vigo', 'Calle Ángel Llanos 10, 36203 Vigo',
       'Horario de invierno', 'Entre semana, hasta las 22:00 si hay clientes', 'assets/carta-bloom.pdf'
from public.businesses where slug = 'bloom'
on conflict (business_id) do nothing;

-- Horario de invierno: L–V 9:00–21:00 · S 9:00–15:00 · D cerrado
insert into public.opening_hours(business_id, weekday, opens, closes, closed)
select b.id, d.weekday, d.opens, d.closes, d.closed
from public.businesses b,
     (values (1, '09:00'::time, '21:00'::time, false), (2, '09:00', '21:00', false), (3, '09:00', '21:00', false),
             (4, '09:00', '21:00', false), (5, '09:00', '21:00', false), (6, '09:00', '15:00', false),
             (7, null, null, true)) as d(weekday, opens, closes, closed)
where b.slug = 'bloom'
  and not exists (select 1 from public.opening_hours h where h.business_id = b.id);

do $$
declare
  bid uuid;
  cid uuid;
  cat record;
  prod record;
  ppos int;
begin
  select id into bid from public.businesses where slug = 'bloom';
  if exists (select 1 from public.categories where business_id = bid) then
    raise notice 'La carta de Bloom ya estaba cargada: no se toca.';
    return;
  end if;

  for cat in
    select * from (values
      (1, 'Tostadas'), (2, 'Tapas'), (3, 'Sándwiches y hamburguesas'), (4, 'Raciones'), (5, 'Gofres'),
      (6, 'Crepes'), (7, 'Cafés y chocolates'), (8, 'Infusiones'), (9, 'Bollería'), (10, 'Dulces')
    ) as c(pos, name)
  loop
    insert into public.categories(business_id, name, position) values (bid, cat.name, cat.pos)
    returning id into cid;
    ppos := 0;
    for prod in
      select p.name, p.descr, p.price from (values
        ('Tostadas', 'Tostada de fresa y nata', 'Pan tostado acompañado de fresas y nata.', null::numeric),
        ('Tostadas', 'Tostada de aguacate y jamón', 'Pan tostado con aguacate y jamón.', null),
        ('Tostadas', 'Tostada de aguacate, huevo revuelto y bacon', 'Pan tostado con aguacate, huevo revuelto y bacon.', null),
        ('Tostadas', 'Tostada de Nutella, plátano y fresas', 'Pan tostado untado con Nutella, acompañado de plátano y fresas.', null),
        ('Tostadas', 'Tostada de pistacho, plátano y fresas', 'Pan tostado con crema de pistacho, plátano y fresas.', null),
        ('Tostadas', 'Tostada de tomate', 'Pan tostado acompañado de tomate.', null),
        ('Tapas', 'Patatas fritas con huevos rotos y jamón serrano', 'Patatas fritas acompañadas de huevos rotos y jamón serrano.', null),
        ('Tapas', 'Huevos revueltos con bacon', 'Huevos revueltos acompañados de bacon.', null),
        ('Sándwiches y hamburguesas', 'Sándwich mixto', 'Sándwich caliente de jamón York y queso fundido.', null),
        ('Sándwiches y hamburguesas', 'Hamburguesa completa', 'Hamburguesa acompañada de lechuga, tomate, jamón York, queso, cebolla y bacon.', null),
        ('Sándwiches y hamburguesas', 'Hamburguesa de carne y queso', 'Hamburguesa de carne acompañada de queso fundido.', null),
        ('Raciones', 'Ración de patatas', 'Patatas fritas doradas y crujientes.', null),
        ('Raciones', 'Gambas empanadas', 'Gambas cubiertas de un rebozado crujiente.', null),
        ('Raciones', 'Ración de churros', 'Churros recién preparados, ideales para acompañar con chocolate.', null),
        ('Gofres', 'Gofre de fresa, nata y Nutella', 'Gofre acompañado de fresas frescas, nata y Nutella.', null),
        ('Crepes', 'Crepe de fresa, nata y Nutella', 'Crepe dulce relleno y acompañado de fresas, nata y Nutella.', null),
        ('Cafés y chocolates', 'Café solo', '', null),
        ('Cafés y chocolates', 'Cortado', '', null),
        ('Cafés y chocolates', 'Café con leche pequeño', '', null),
        ('Cafés y chocolates', 'Café con leche grande', '', null),
        ('Cafés y chocolates', 'Americano', '', null),
        ('Cafés y chocolates', 'Chocolate', '', null),
        ('Cafés y chocolates', 'Café bombón', '', null),
        ('Cafés y chocolates', 'Capuchino', '', null),
        ('Cafés y chocolates', 'Chocolate con churros pequeño', '', null),
        ('Cafés y chocolates', 'Chocolate con churros grande', '', null),
        ('Infusiones', 'Té negro', '', null),
        ('Infusiones', 'Té verde', '', null),
        ('Infusiones', 'Té rojo', '', null),
        ('Infusiones', 'Jengibre y limón', '', null),
        ('Infusiones', 'Mojito', '', null),
        ('Infusiones', 'Tila', '', null),
        ('Infusiones', 'Menta poleo', '', null),
        ('Infusiones', 'Manzanilla', '', null),
        ('Infusiones', 'Frutos rojos', '', null),
        ('Infusiones', 'Red Velvet', '', null),
        ('Infusiones', 'Piña Colada', '', null),
        ('Bollería', 'Croissant', '', 1.80),
        ('Bollería', 'Napolitana de chocolate', '', 1.80),
        ('Bollería', 'Bollo de leche con crema', '', 2.20),
        ('Dulces', 'Pastel de Brasil', '', null),
        ('Dulces', 'Bizcocho de chocolate', '', null)
      ) as p(cat, name, descr, price)
      where p.cat = cat.name
    loop
      ppos := ppos + 1;
      insert into public.products(business_id, category_id, name, description, price, position)
      values (bid, cid, prod.name, prod.descr, prod.price, ppos);
    end loop;
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- DESPUÉS de crear tu usuario (Authentication → Users → Add user),
-- cambia el email y ejecuta esto para hacerte propietario de Bloom:
--
-- insert into public.memberships(business_id, user_id, role, display_name)
-- select b.id, u.id, 'owner', 'Tu nombre'
-- from public.businesses b, auth.users u
-- where b.slug = 'bloom' and u.email = 'TU_EMAIL@ejemplo.com'
-- on conflict (business_id, user_id) do update set role = 'owner';
-- ---------------------------------------------------------------------
