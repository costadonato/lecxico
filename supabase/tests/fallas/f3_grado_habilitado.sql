-- =====================================================================
-- Lecxico · Inyección de fallas · F3: grado habilitado
-- =====================================================================
--
-- NUNCA contra Supabase. NUNCA con la suite normal. Solo en una base
-- descartable del Postgres local (ver supabase/tests/README.md).
--
-- Rompe a propósito guardar_partida: en la rama de práctica (p_origen =
-- 'practica') se quita el control del grado habilitado. Así la cuenta del
-- niño registra una práctica en un grado que todavía no desbloqueó.
--
-- Versión vigente: 0009_s15_tareas.sql (sección 4), sin cambios en la
-- 0010. El cuerpo es el mismo, línea por línea, salvo las cuatro líneas
-- del control, que quedan comentadas bajo FALLA INYECTADA. (v_habil se
-- sigue calculando al final para la respuesta, igual que en la vigente.)
-- Misma firma, mismos atributos (plpgsql,
-- volatile, security definer, search_path = public) y mismos permisos.
--
-- Orden: 00_simular_supabase.sql, migraciones 0001 a 0010, este archivo,
-- los siete archivos de escenarios. Resultado esperado: algún escenario
-- de PA-10 da FALLA. Ver docs/inyeccion-fallas.md.
-- =====================================================================

begin;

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
      -- FALLA INYECTADA: se quitó el control del grado habilitado:
      --   select g.grado into v_habil from public.grados_habilitados(p_nino) g where g.juego = p_juego;
      --   if p_grado > coalesce(v_habil, 1) then raise exception 'Ese grado todavía no está desbloqueado.'; end if;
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

revoke all     on function public.guardar_partida(uuid, text, int, text, int, int, int, int, jsonb, uuid, uuid) from public, anon;
grant  execute on function public.guardar_partida(uuid, text, int, text, int, int, int, int, jsonb, uuid, uuid) to authenticated;

commit;
