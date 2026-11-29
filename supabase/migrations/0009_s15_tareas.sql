-- =====================================================================
-- Lecxico · 0009 · S15 Tareas para el hogar
-- =====================================================================
--
-- Qué hace:
--   1. hoy_ar(): la fecha de hoy en Argentina. Todas las reglas de fechas
--      de las tareas la usan (nunca current_date, que depende de la zona
--      del servidor).
--   2. entrenamiento_tarea suma fecha_desde, fecha_limite, letra y
--      acepta_tardias. Las filas que ya existían se completan (desde = día
--      de creación en Argentina, límite = desde + 7, mayúscula, sin
--      entregas fuera de término) y después las columnas pasan a not null.
--   3. crear_tarea con la firma nueva (fechas, letra y entregas fuera de
--      término). La firma de la 0008 se borra: no tenía usos.
--   4. guardar_partida (misma firma): una partida de tarea se rechaza antes
--      de fecha_desde y después de fecha_limite si la tarea no acepta
--      entregas fuera de término.
--   5. cancelar_tarea (misma firma): tampoco cancela una tarea vencida y
--      cerrada; queda en el historial como "Vencida".
--   6. El niño ve sus tareas recién desde fecha_desde (RLS) y tiene
--      tareas_del_nino(): las que puede hacer hoy, con cada juego marcado
--      como jugado o no, sin resultados.
--   7. autores_de_tareas(nino): nombre y apellido de los profesionales que
--      asignaron las tareas que el usuario puede ver de ese niño (la RLS de
--      profiles no deja leer el perfil de otro profesional).
--
-- Reglas (S15a):
--   * Fechas: desde >= hoy; límite >= mañana, >= desde y <= desde + 90.
--     El límite es inclusive: la tarea se puede hacer hasta ese día.
--   * Un juego no se repite en una tarea (un grado por juego).
--   * La letra de la tarea vale para todos sus juegos y no cambia la
--     preferencia del niño (eso lo resuelve la interfaz).
--   * Lo que la 0008 ya tenía para las misiones (es_mision, la regla de 3
--     juegos distintos, entrenamiento_partida.mision y que las partidas de
--     misión no desbloquean) no cambia.
--   * El niño no lee partidas (PA-12): tareas_del_nino dice solo si cada
--     juego se jugó, nunca aciertos ni porcentajes.
--
-- Orden: después de la 0008. La 0010 queda para S17 (informes).
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 1. Fecha de hoy en Argentina
-- ---------------------------------------------------------------------
create or replace function public.hoy_ar()
returns date
language sql
stable
set search_path = public
as $$
  select (now() at time zone 'America/Argentina/Buenos_Aires')::date;
$$;

-- La usa la política de lectura de entrenamiento_tarea con la sesión del usuario.
revoke all     on function public.hoy_ar() from public, anon;
grant  execute on function public.hoy_ar() to authenticated;


-- ---------------------------------------------------------------------
-- 2. Columnas nuevas de entrenamiento_tarea
-- ---------------------------------------------------------------------
alter table public.entrenamiento_tarea
  add column if not exists fecha_desde    date,
  add column if not exists fecha_limite   date,
  add column if not exists letra          text,
  add column if not exists acepta_tardias boolean;

-- Las tareas que ya existían (creadas con la 0008).
update public.entrenamiento_tarea
   set fecha_desde = (created_at at time zone 'America/Argentina/Buenos_Aires')::date
 where fecha_desde is null;
update public.entrenamiento_tarea set fecha_limite   = fecha_desde + 7 where fecha_limite is null;
update public.entrenamiento_tarea set letra          = 'mayuscula'     where letra is null;
update public.entrenamiento_tarea set acepta_tardias = false           where acepta_tardias is null;

alter table public.entrenamiento_tarea
  alter column fecha_desde    set not null,
  alter column fecha_limite   set not null,
  alter column letra          set not null,
  alter column acepta_tardias set not null;

alter table public.entrenamiento_tarea drop constraint if exists entrenamiento_tarea_letra;
alter table public.entrenamiento_tarea
  add constraint entrenamiento_tarea_letra check (letra in ('mayuscula', 'minuscula'));

alter table public.entrenamiento_tarea drop constraint if exists entrenamiento_tarea_fechas;
alter table public.entrenamiento_tarea
  add constraint entrenamiento_tarea_fechas check (fecha_limite >= fecha_desde);

-- Listado de /tareas: las del profesional, por fecha límite.
create index if not exists entrenamiento_tarea_profesional_idx
  on public.entrenamiento_tarea (profesional_id, fecha_limite);


-- ---------------------------------------------------------------------
-- 3. crear_tarea con fechas, letra y entregas fuera de término
-- ---------------------------------------------------------------------
-- La firma de la 0008 no tiene usos en el código: se borra y se crea la
-- nueva. p_items: [{"juego":"rima","grado":2}, ...], en el orden en que se
-- juegan. Una misión propia (S15b) lleva exactamente 3 juegos distintos.
drop function if exists public.crear_tarea(uuid, jsonb, text, boolean);

create or replace function public.crear_tarea(
  p_nino           uuid,
  p_items          jsonb,
  p_desde          date,
  p_limite         date,
  p_letra          text,
  p_acepta_tardias boolean,
  p_nombre         text    default null,
  p_es_mision      boolean default false
)
returns uuid
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_hoy   date := public.hoy_ar();
  v_nivel text;
  v_id    uuid;
  v_item  jsonb;
  v_orden int := 0;
  v_n     int;
begin
  -- Primero el vínculo: sin vínculo activo no se dice nada más del niño.
  if not public.es_profesional_vinculado(p_nino) then
    raise exception 'Solo un profesional con vínculo activo puede asignar tareas.';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    raise exception 'La tarea necesita una lista de juegos.';
  end if;
  v_n := jsonb_array_length(p_items);
  if v_n not between 1 and 10 then
    raise exception 'La tarea tiene que tener entre 1 y 10 juegos.';
  end if;
  if exists (select 1 from jsonb_array_elements(p_items) x where jsonb_typeof(x) <> 'object') then
    raise exception 'La lista de juegos no es válida.';
  end if;
  if p_es_mision and (v_n <> 3 or (select count(distinct x ->> 'juego') from jsonb_array_elements(p_items) x) <> 3) then
    raise exception 'Una misión lleva 3 juegos distintos.';
  end if;
  if (select count(distinct x ->> 'juego') from jsonb_array_elements(p_items) x) <> v_n then
    raise exception 'Un juego no se puede repetir en la misma tarea.';
  end if;

  if p_desde is null then
    raise exception 'Falta la fecha de inicio.';
  end if;
  if p_desde < v_hoy then
    raise exception 'La fecha de inicio no puede ser anterior a hoy.';
  end if;
  if p_limite is null then
    raise exception 'Falta la fecha límite.';
  end if;
  if p_limite < v_hoy + 1 then
    raise exception 'La fecha límite tiene que ser mañana o después.';
  end if;
  if p_limite < p_desde then
    raise exception 'La fecha límite no puede ser anterior a la fecha de inicio.';
  end if;
  if p_limite > p_desde + 90 then
    raise exception 'La fecha límite puede ser hasta 90 días después de la fecha de inicio.';
  end if;
  if p_letra is null or p_letra not in ('mayuscula', 'minuscula') then
    raise exception 'La letra tiene que ser mayúscula o minúscula.';
  end if;
  if p_acepta_tardias is null then
    raise exception 'Falta indicar si la tarea acepta entregas fuera de término.';
  end if;
  if char_length(btrim(coalesce(p_nombre, ''))) > 80 then
    raise exception 'El nombre puede tener hasta 80 caracteres.';
  end if;

  select public.nivel_para_etapa(n.etapa_escolar) into v_nivel from public.ninos n where n.profile_id = p_nino;

  insert into public.entrenamiento_tarea
    (nino_id, profesional_id, nombre, es_mision, fecha_desde, fecha_limite, letra, acepta_tardias)
  values
    (p_nino, auth.uid(), nullif(btrim(p_nombre), ''), coalesce(p_es_mision, false),
     p_desde, p_limite, p_letra, p_acepta_tardias)
  returning id into v_id;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_orden := v_orden + 1;
    if not exists (select 1 from public.entrenamiento_juego j
                   where j.codigo = v_item ->> 'juego' and v_nivel = any (j.niveles) and not j.solo_consulta) then
      raise exception 'El juego % no se puede asignar a este niño.', v_item ->> 'juego';
    end if;
    if (v_item ->> 'grado') is null or (v_item ->> 'grado') !~ '^[0-9]+$' or (v_item ->> 'grado')::int not between 1 and 3 then
      raise exception 'El grado tiene que ser 1, 2 o 3.';
    end if;
    insert into public.entrenamiento_tarea_item (tarea_id, orden, juego, grado)
    values (v_id, v_orden, v_item ->> 'juego', (v_item ->> 'grado')::smallint);
  end loop;

  return v_id;
end;
$$;

revoke all     on function public.crear_tarea(uuid, jsonb, date, date, text, boolean, text, boolean) from public, anon;
grant  execute on function public.crear_tarea(uuid, jsonb, date, date, text, boolean, text, boolean) to authenticated;


-- ---------------------------------------------------------------------
-- 4. guardar_partida: fechas de la tarea
-- ---------------------------------------------------------------------
-- Mismo cuerpo que la 0008. Solo cambia la rama p_origen = 'tarea': después
-- de encontrar la tarea, se rechaza si todavía no empezó o si venció y no
-- acepta entregas fuera de término.
create or replace function public.guardar_partida(
  p_nino      uuid,
  p_juego     text,
  p_grado     int,
  p_origen    text,
  p_correctas int,
  p_total     int,
  p_tiempo_ms int   default null,
  p_errores   int   default null,
  p_detalle   jsonb default null,
  p_tarea     uuid  default null,
  p_mision    uuid  default null
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_uid       uuid := auth.uid();
  v_nivel     text;
  v_juego     public.entrenamiento_juego%rowtype;
  v_autor     uuid;
  v_tarea     public.entrenamiento_tarea%rowtype;
  v_habil     smallint;
  v_id        uuid;
  v_faltan    int;
begin
  if v_uid is null then
    raise exception 'Hace falta iniciar sesión.';
  end if;

  select public.nivel_para_etapa(n.etapa_escolar) into v_nivel
  from public.ninos n where n.profile_id = p_nino;
  if not found or v_nivel is null then
    raise exception 'El niño no existe.';
  end if;

  select * into v_juego from public.entrenamiento_juego where codigo = p_juego;
  if not found then
    raise exception 'El juego % no existe.', p_juego;
  end if;
  if not (v_nivel = any (v_juego.niveles)) then
    raise exception 'El juego no corresponde al nivel del niño.';
  end if;
  if p_grado is null or p_grado not between 1 and 3 then
    raise exception 'El grado tiene que ser 1, 2 o 3.';
  end if;
  if p_total is null or p_correctas is null or p_total not between 1 and 200 or p_correctas not between 0 and p_total then
    raise exception 'El resultado de la partida no es válido.';
  end if;
  if (p_tiempo_ms is null) <> (p_errores is null) then
    raise exception 'El tiempo y los errores van juntos.';
  end if;
  if p_detalle is not null and jsonb_typeof(p_detalle) <> 'array' then
    raise exception 'El detalle tiene que ser una lista.';
  end if;

  if p_origen = 'consulta' then
    if not public.es_profesional_vinculado(p_nino) then
      raise exception 'Solo un profesional con vínculo activo puede registrar una partida en consulta.';
    end if;
    if p_tarea is not null then
      raise exception 'Una partida en consulta no pertenece a una tarea.';
    end if;
    v_autor := v_uid;

  elsif p_origen in ('practica', 'tarea') then
    if v_uid <> p_nino then
      raise exception 'La práctica y las tareas se registran desde la cuenta del niño.';
    end if;
    if v_juego.solo_consulta then
      raise exception 'Este juego es solo para la consulta.';
    end if;

    if p_origen = 'practica' then
      if p_tarea is not null then
        raise exception 'Una partida de práctica no pertenece a una tarea.';
      end if;
      select g.grado into v_habil from public.grados_habilitados(p_nino) g where g.juego = p_juego;
      if p_grado > coalesce(v_habil, 1) then
        raise exception 'Ese grado todavía no está desbloqueado.';
      end if;
      v_autor := null;
    else
      select * into v_tarea from public.entrenamiento_tarea
      where id = p_tarea and nino_id = p_nino and estado = 'pendiente'
      for update;
      if not found then
        raise exception 'La tarea no existe o ya está hecha.';
      end if;
      -- S15a: fechas de la tarea (hoy en Argentina; el límite es inclusive).
      if public.hoy_ar() < v_tarea.fecha_desde then
        raise exception 'Esta tarea todavía no empezó.';
      end if;
      if public.hoy_ar() > v_tarea.fecha_limite and not v_tarea.acepta_tardias then
        raise exception 'Esta tarea ya venció.';
      end if;
      if not exists (select 1 from public.entrenamiento_tarea_item i
                     where i.tarea_id = p_tarea and i.juego = p_juego and i.grado = p_grado) then
        raise exception 'Ese juego no es parte de la tarea.';
      end if;
      v_autor := v_tarea.profesional_id;
    end if;

  else
    raise exception 'El origen de la partida no es válido.';
  end if;

  insert into public.entrenamiento_partida
    (nino_id, profesional_id, juego, nivel, grado, origen, tarea_id, mision,
     correctas, total, tiempo_ms, errores, detalle)
  values
    (p_nino, v_autor, p_juego, v_nivel, p_grado, p_origen, p_tarea, p_mision,
     p_correctas, p_total, p_tiempo_ms, p_errores, p_detalle)
  returning id into v_id;

  update public.ninos set ultimo_entrenamiento = now() where profile_id = p_nino;

  -- Una tarea queda hecha cuando todos sus juegos tienen al menos una partida.
  if p_origen = 'tarea' then
    select count(*) into v_faltan
    from public.entrenamiento_tarea_item i
    where i.tarea_id = p_tarea
      and not exists (select 1 from public.entrenamiento_partida p
                      where p.tarea_id = p_tarea and p.juego = i.juego and p.grado = i.grado);
    if v_faltan = 0 then
      update public.entrenamiento_tarea set estado = 'hecha', completada_at = now() where id = p_tarea;
    end if;
  end if;

  select g.grado into v_habil from public.grados_habilitados(p_nino) g where g.juego = p_juego;

  return jsonb_build_object(
    'partida', v_id,
    'porcentaje', round(100.0 * p_correctas / p_total),
    'grado_habilitado', v_habil
  );
end;
$$;

-- create or replace conserva los permisos de la 0008; se repiten por las dudas.
revoke all     on function public.guardar_partida(uuid, text, int, text, int, int, int, int, jsonb, uuid, uuid) from public, anon;
grant  execute on function public.guardar_partida(uuid, text, int, text, int, int, int, int, jsonb, uuid, uuid) to authenticated;


-- ---------------------------------------------------------------------
-- 5. cancelar_tarea: una tarea vencida y cerrada no se cancela
-- ---------------------------------------------------------------------
-- Como en la 0008: solo el autor, con la tarea pendiente y vínculo activo.
-- Sigue borrando la tarea; las partidas jugadas quedan (su tarea_id pasa a
-- null por la FK on delete set null).
create or replace function public.cancelar_tarea(p_tarea uuid)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_tarea public.entrenamiento_tarea%rowtype;
begin
  select * into v_tarea from public.entrenamiento_tarea
  where id = p_tarea and profesional_id = auth.uid() and estado = 'pendiente'
    and public.es_profesional_vinculado(nino_id)
  for update;
  if not found then
    raise exception 'No se puede cancelar esa tarea.';
  end if;
  if public.hoy_ar() > v_tarea.fecha_limite and not v_tarea.acepta_tardias then
    raise exception 'No se puede cancelar una tarea vencida: queda en el historial.';
  end if;
  delete from public.entrenamiento_tarea where id = p_tarea;
end;
$$;

revoke all     on function public.cancelar_tarea(uuid) from public, anon;
grant  execute on function public.cancelar_tarea(uuid) to authenticated;


-- ---------------------------------------------------------------------
-- 6. Lo que ve el niño
-- ---------------------------------------------------------------------

-- 6.1 El niño ve sus tareas recién desde fecha_desde. La parte del
--     profesional no cambia. entrenamiento_tarea_item_select depende de la
--     tarea visible, así que tampoco ve los juegos antes de tiempo.
drop policy if exists entrenamiento_tarea_select on public.entrenamiento_tarea;
create policy entrenamiento_tarea_select on public.entrenamiento_tarea
  for select to authenticated
  using (
    (nino_id = auth.uid() and fecha_desde <= public.hoy_ar())
    or public.profesional_puede_ver_registro(nino_id, profesional_id)
  );

-- 6.2 Las tareas que el niño de la sesión puede hacer hoy: pendientes, ya
--     empezadas y (sin vencer o que aceptan entregas fuera de término).
--     Solo responde a una cuenta con rol niño. Devuelve una lista jsonb:
--     [{id, nombre, es_mision, letra, fecha_desde, fecha_limite,
--       acepta_tardias, atrasada, profesional: {nombre, apellido} | null,
--       items: [{orden, juego, grado, jugado}]}]
--     ordenada por fecha límite y después por fecha de creación. Sin
--     aciertos ni porcentajes: el niño no lee partidas (PA-12).
create or replace function public.tareas_del_nino()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_hoy date := public.hoy_ar();
begin
  if v_uid is null then
    raise exception 'Hace falta iniciar sesión.';
  end if;
  if not exists (select 1 from public.profiles where id = v_uid and rol = 'nino') then
    raise exception 'Solo la cuenta del niño puede ver sus tareas.';
  end if;

  return coalesce((
    select jsonb_agg(
             jsonb_build_object(
               'id', t.id,
               'nombre', t.nombre,
               'es_mision', t.es_mision,
               'letra', t.letra,
               'fecha_desde', t.fecha_desde,
               'fecha_limite', t.fecha_limite,
               'acepta_tardias', t.acepta_tardias,
               'atrasada', v_hoy > t.fecha_limite,
               'profesional', case when p.id is null then null
                                   else jsonb_build_object('nombre', p.nombre, 'apellido', p.apellido) end,
               'items', coalesce((
                 select jsonb_agg(
                          jsonb_build_object(
                            'orden', i.orden,
                            'juego', i.juego,
                            'grado', i.grado,
                            'jugado', exists (select 1 from public.entrenamiento_partida pa
                                              where pa.tarea_id = t.id and pa.juego = i.juego and pa.grado = i.grado)
                          ) order by i.orden)
                 from public.entrenamiento_tarea_item i
                 where i.tarea_id = t.id
               ), '[]'::jsonb)
             ) order by t.fecha_limite, t.created_at)
    from public.entrenamiento_tarea t
    left join public.profiles p on p.id = t.profesional_id
    where t.nino_id = v_uid
      and t.estado = 'pendiente'
      and t.fecha_desde <= v_hoy
      and (v_hoy <= t.fecha_limite or t.acepta_tardias)
  ), '[]'::jsonb);
end;
$$;

revoke all     on function public.tareas_del_nino() from public, anon;
grant  execute on function public.tareas_del_nino() to authenticated;


-- ---------------------------------------------------------------------
-- 7. Autores de las tareas visibles de un niño (para el profesional)
-- ---------------------------------------------------------------------
-- La RLS de profiles no deja que un profesional lea el perfil de otro. En
-- el detalle del niño, una tarea de otro profesional (visible porque el
-- tutor compartió el historial) dice "Asignada por Nombre Apellido": esta
-- función devuelve solo los autores de las tareas que el usuario ya puede
-- ver (profesional_puede_ver_registro). Al niño no le devuelve nada.
create or replace function public.autores_de_tareas(p_nino uuid)
returns table (profesional_id uuid, nombre text, apellido text)
language sql
stable
security definer
set search_path = public
as $$
  select distinct p.id, p.nombre, p.apellido
  from public.entrenamiento_tarea t
  join public.profiles p on p.id = t.profesional_id
  where t.nino_id = p_nino
    and public.profesional_puede_ver_registro(t.nino_id, t.profesional_id);
$$;

revoke all     on function public.autores_de_tareas(uuid) from public, anon;
grant  execute on function public.autores_de_tareas(uuid) to authenticated;

commit;
