-- =====================================================================
-- Lecxico · 0010 · S17 Informe a pedido del tutor
-- =====================================================================
--
-- Qué hace:
--   1. informe_tutor: cada pedido de informe del tutor, con una foto de los
--      datos del niño en ese momento (sin franjas ni recomendación), el
--      correo de destino, el hash del token del enlace y su vencimiento.
--   2. informe_tutor_acceso: cada apertura del enlace (Ley 25.326, art. 9).
--   3. informe_tutor_registrar: registra un pedido respetando el límite de
--      3 pedidos por día (hora de Argentina) por niño.
--   4. informe_tutor_abrir: valida el enlace (token, cuenta y vencimiento),
--      registra el acceso y devuelve la foto.
--
-- Reglas:
--   * Nadie lee estas tablas desde el cliente: RLS activada SIN políticas y
--     sin permisos para anon ni authenticated. Solo service_role, desde el
--     servidor de Next.js, después de verificar la contraseña del tutor
--     (lib/tutor/verificar-contrasena.ts) o la sesión del niño.
--   * Las dos funciones las ejecuta solo service_role.
--   * Del token del enlace se guarda solo su hash SHA-256 (hex); el token
--     viaja únicamente en el correo.
--   * informe_tutor_abrir responde el mismo error para un enlace
--     inexistente, vencido o de otra cuenta: no revela si el pedido existe.
--   * Todo se borra en cascada con la cuenta del niño.
--
-- Orden: después de la 0009 (S15, tareas). No depende de ella: estas
-- tablas no tocan las tareas.
--
-- Idempotente: create ... if not exists y create or replace function, así
-- se puede volver a correr sin error.
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 1. Tablas
-- ---------------------------------------------------------------------
create table if not exists public.informe_tutor (
  id           uuid        primary key default gen_random_uuid(),
  nino_id      uuid        not null references public.profiles (id) on delete cascade,
  -- SHA-256 del token en hexadecimal (64 caracteres). Nunca el token.
  token_hash   text        not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  -- Correo verificado de la cuenta al momento del pedido.
  correo       text        not null check (position('@' in correo) > 1),
  -- Foto de los datos del niño: evaluaciones, partidas y tareas, sin franjas.
  datos        jsonb       not null check (jsonb_typeof(datos) = 'object'),
  pedido_at    timestamptz not null default now(),
  vence_at     timestamptz not null default now() + interval '7 days',
  enviado_at   timestamptz,
  error_envio  text,

  constraint informe_tutor_vence_check check (vence_at > pedido_at)
);

create index if not exists informe_tutor_nino_pedido_idx on public.informe_tutor (nino_id, pedido_at);

create table if not exists public.informe_tutor_acceso (
  id           uuid        primary key default gen_random_uuid(),
  informe_id   uuid        not null references public.informe_tutor (id) on delete cascade,
  user_id      uuid        not null,
  accedido_at  timestamptz not null default now()
);

create index if not exists informe_tutor_acceso_informe_idx on public.informe_tutor_acceso (informe_id);


-- ---------------------------------------------------------------------
-- 2. Registrar un pedido (límite de 3 por día, hora de Argentina)
-- ---------------------------------------------------------------------
create or replace function public.informe_tutor_registrar(
  p_nino       uuid,
  p_token_hash text,
  p_correo     text,
  p_datos      jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hoy     date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
  v_pedidos int;
  v_id      uuid;
  v_vence   timestamptz;
begin
  if p_nino is null or not exists (select 1 from public.ninos where profile_id = p_nino) then
    raise exception 'El niño no existe.';
  end if;

  -- Serializa los pedidos del mismo niño, así dos pedidos simultáneos no
  -- pasan juntos el límite.
  perform pg_advisory_xact_lock(hashtextextended('informe_tutor:' || p_nino::text, 0));

  select count(*) into v_pedidos
  from public.informe_tutor
  where nino_id = p_nino
    and (pedido_at at time zone 'America/Argentina/Buenos_Aires')::date = v_hoy;

  if v_pedidos >= 3 then
    raise exception 'Límite de pedidos del día alcanzado.';
  end if;

  insert into public.informe_tutor (nino_id, token_hash, correo, datos)
  values (p_nino, p_token_hash, p_correo, p_datos)
  returning id, vence_at into v_id, v_vence;

  return jsonb_build_object('informe', v_id, 'vence_at', v_vence);
end $$;


-- ---------------------------------------------------------------------
-- 3. Abrir el enlace: valida, registra el acceso y devuelve la foto
-- ---------------------------------------------------------------------
create or replace function public.informe_tutor_abrir(
  p_token_hash text,
  p_usuario    uuid
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_informe public.informe_tutor%rowtype;
begin
  select * into v_informe from public.informe_tutor where token_hash = p_token_hash;

  -- Mismo mensaje para inexistente, vencido y de otra cuenta.
  if not found
     or p_usuario is null
     or v_informe.nino_id <> p_usuario
     or v_informe.vence_at <= now() then
    raise exception 'Enlace no válido.';
  end if;

  insert into public.informe_tutor_acceso (informe_id, user_id) values (v_informe.id, p_usuario);

  return jsonb_build_object(
    'informe',   v_informe.id,
    'pedido_at', v_informe.pedido_at,
    'vence_at',  v_informe.vence_at,
    'datos',     v_informe.datos
  );
end $$;


-- ---------------------------------------------------------------------
-- 4. Permisos: solo service_role
-- ---------------------------------------------------------------------
revoke all on table public.informe_tutor, public.informe_tutor_acceso from public, anon, authenticated;
grant select, insert, update, delete on table public.informe_tutor, public.informe_tutor_acceso to service_role;

alter table public.informe_tutor        enable row level security;
alter table public.informe_tutor_acceso enable row level security;
-- Sin políticas a propósito: con RLS activada, nadie fuera de service_role
-- (que la saltea) ve ni escribe una fila.

revoke all on function public.informe_tutor_registrar(uuid, text, text, jsonb) from public, anon, authenticated;
revoke all on function public.informe_tutor_abrir(text, uuid) from public, anon, authenticated;
grant execute on function public.informe_tutor_registrar(uuid, text, text, jsonb) to service_role;
grant execute on function public.informe_tutor_abrir(text, uuid) to service_role;

commit;
