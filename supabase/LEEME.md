# Panel de Bloom: cómo ponerlo en marcha

El panel está en `web/admin/` y guarda los datos en **Supabase** (base de datos, inicio de sesión y fotos, con servidores en la UE). Se hace una sola vez y lleva unos 15 minutos.

## 1. Crear el proyecto en Supabase
1. Entra en [supabase.com](https://supabase.com) y crea una cuenta (puede ser con GitHub).
2. **New project**. Nombre: `bloom`. Región: **Central EU (Frankfurt)** o **West EU (Ireland)**. Guarda la contraseña de la base de datos en un sitio seguro.

## 2. Crear las tablas y cargar la carta
En el menú de la izquierda, **SQL Editor** → **New query**. Copia y pega cada archivo de esta carpeta, en este orden, y pulsa **Run** después de cada uno:

1. `01_esquema.sql` (tablas, permisos y seguridad)
2. `02_carta_inicial.sql` (Bloom, horario de invierno y la carta actual: 9 categorías y 42 productos con sus precios; solo el bizcocho de chocolate queda sin precio)
3. `03_almacen_fotos.sql` (carpeta para fotos y PDF)

Se pueden volver a ejecutar sin miedo: no duplican nada.

## 3. Cerrar el registro y crear tu usuario
1. **Authentication → Sign In / Providers**: desactiva **Allow new users to sign up**. Así nadie puede crearse una cuenta por su cuenta.
2. **Authentication → Users → Add user → Create new user**: tu email y una contraseña larga. Marca **Auto Confirm User**.
3. Vuelve al **SQL Editor** y ejecuta esto (cambia el email y tu nombre):

```sql
insert into public.memberships(business_id, user_id, role, display_name)
select b.id, u.id, 'owner', 'Tu nombre'
from public.businesses b, auth.users u
where b.slug = 'bloom' and u.email = 'TU_EMAIL@ejemplo.com'
on conflict (business_id, user_id) do update set role = 'owner';
```

4. **Authentication → URL Configuration**: en **Site URL** pon `https://TU-DOMINIO/admin/` y añade la misma dirección en **Redirect URLs** (lo usa el enlace de "He olvidado mi contraseña").

## 4. Conectar la web
1. **Project Settings → API** (o **API Keys**): copia la **Project URL** y la clave pública (**anon public** o **publishable**).
2. Abre `web/config.js` y pégalas entre las comillas. **Nunca** pongas la clave `service_role` ni la `secret`.
3. Sube la carpeta `web/` a Hostinger (`public_html`) como siempre.

Listo: el panel está en `https://TU-DOMINIO/admin/`. En el móvil, ábrelo y usa **Añadir a pantalla de inicio** para tenerlo como una app.

## Añadir a tu equipo
1. Supabase → **Authentication → Users → Invite user** con su email. Le llega un correo para crear su contraseña.
2. En el panel → **Equipo** → añade su email con el rol que quieras.

| Rol | Qué puede hacer |
|---|---|
| Propietario | Todo, incluido gestionar el equipo |
| Encargado | Todo menos gestionar propietarios y encargados |
| Empleado | Ver la carta y marcar productos agotados hoy (en la fase 2, también tareas y temperaturas) |

## Qué cambia en la web pública
Si `config.js` está vacío, la web funciona igual que ahora. Cuando está relleno, la web lee del panel:
- Horario semanal, festivos y el estado de hoy (Abierto / Cerrado / Cerramos antes).
- Aviso tipo "Cerrado por vacaciones" entre las fechas que elijas.
- Teléfono, WhatsApp, email y dirección.
- La carta en PDF (siempre la última subida).
- Las fotos marcadas como **Galería**, en el orden del panel (si no hay ninguna, se quedan las actuales).
- Nueva página `carta.html` con la carta online y sus alérgenos. Los productos sin precio salen sin precio, nunca a 0 €. Los desactivados no salen y los agotados salen tachados ese día.

## Seguridad y copias
- Cada negocio solo ve sus datos (seguridad por filas en la base de datos). Las pruebas con dos negocios, propietario, encargado y empleado están hechas.
- Todo cambio queda en **Actividad**: quién, qué, antes y después. Nadie puede borrarlo.
- Las contraseñas las guarda Supabase cifradas, con límite de intentos.
- **Copias de seguridad:** el plan gratuito no hace copias automáticas y pausa el proyecto si pasa una semana sin uso. Cuando lo uses a diario, conviene el plan **Pro** (25 $/mes), con copia diaria. Mientras tanto, en el panel → **Negocio → Descargar todo (JSON)** te bajas una copia completa.
