# collection_campaigns_preparacion.R — Material de campo › Campañas: qué tiene y qué le falta a cada campaña para salir
# al campo (ADR 0166).
#
# Material convierte la muestra decidida en trabajo de campo: a cada unidad le da su material con su acceso, su
# responsable y su fecha, y se lo entrega a Monitoreo. Esta lectura dice, por campaña, cómo está cada una de esas
# cinco piezas. No guarda nada ni calcula cifras propias: cada una sale de la función que ya la publica dentro de la
# campaña (asignación territorial, reparto telefónico, contactos y aprobación del correo, accesos de aulas), así la
# portada y la campaña abierta dicen lo mismo.
#
# Pieza: list(estado, clave, hecho, total, extra, fecha, nombre, id). Los textos y los enlaces los pone la interfaz, según
# el tipo de campaña y la `clave`.
#   estado  ∈ listo | parcial | falta | cambio | no_aplica | sin_dato
#     cambio     lo hecho ya no corresponde a su origen (la muestra volvió a seleccionarse, el correo cambió)
#     no_aplica  este tipo de campaña no reparte esa pieza en la app
#     sin_dato   la lectura falló: se dice, no se supone
#   hecho y total cuentan la misma unidad; NA si la pieza no se cuenta.
# `fechas` trae los cortes de supervisión de la campaña (id, nombre, dia, estado); los envíos de correo van en
# `campaigns/conjunto`, que ya los publica.

MATERIAL_PREPARACION_SCHEMA <- "material_preparacion/v1"

.mprep_pieza <- function(estado, clave, hecho = NA_integer_, total = NA_integer_, extra = NA_integer_,
                         fecha = NA_character_, nombre = NA_character_, id = NA_character_) {
  o_na <- function(x) { x <- .mtf_txt(x); if (nzchar(x)) x else NA_character_ }
  list(estado = estado, clave = clave, hecho = as.integer(hecho), total = as.integer(total), extra = as.integer(extra),
       fecha = o_na(fecha), nombre = o_na(nombre), id = o_na(id))
}

# El estado de una cuenta: nada, una parte o todo.
.mprep_cuenta <- function(hecho, total) {
  if (!isTRUE(total > 0L) || !isTRUE(hecho > 0L)) "falta" else if (hecho < total) "parcial" else "listo"
}

.mprep_segura <- function(expr) tryCatch(expr, error = function(e) .mprep_pieza("sin_dato", "sin_leer"))

# ---- Territorial ----------------------------------------------------------------------------------------------

.mprep_territorial <- function(sid, s, c) {
  e <- c$estado
  cuotas <- identical(e$kind, "cuotas")
  if (is.na(e$enviado_at %||% NA)) {
    falta <- .mprep_pieza("falta", "sin_envio")
    return(list(muestra = falta, material = falta, responsable = falta, fecha = .mprep_pieza("no_aplica", "plan_de_campo"),
                entrega = falta))
  }
  # En UMP se asigna y se imprime la titular; su reemplazo hereda al encuestador. En cuotas, la ficha o la zona.
  a <- .mprep_segura(collection_territorial_asignacion_get(sid, c$id))
  unidades <- .mta_unidades(.mcamp_territorial_envio(s, c$ref$fase))
  base <- Filter(function(u) !identical(u$role, "reemplazo"), unidades)
  ids <- vapply(base, `[[`, "", "unit_id")
  con <- unique(vapply(a$asignacion %||% list(), function(f) .mtf_txt(f$id_manzana), ""))
  hecho <- length(intersect(ids, con))
  que <- if (!cuotas) "ump" else if (any(vapply(base, `[[`, "", "role") == "ficha")) "ficha" else "zona"
  responsable <- if (identical(a$estado, "sin_dato")) a
    else if (isTRUE(a$desactualizada)) .mprep_pieza("cambio", que, hecho, length(ids))
    else if (!length(a$equipo) && !hecho) .mprep_pieza("falta", "sin_equipo", 0L, length(ids))
    else .mprep_pieza(.mprep_cuenta(hecho, length(ids)), que, hecho, length(ids))
  list(
    muestra = .mprep_pieza(if (isTRUE(e$stale)) "cambio" else "listo", que, length(ids), length(ids),
                           if (cuotas) e$entrevistas else e$reemplazos, e$enviado_at),
    # Las hojas salen del envío: están disponibles desde que llega, una por unidad que se visita.
    material = .mprep_pieza(if (isTRUE(e$stale)) "cambio" else "listo", if (cuotas) "hojas_de_cuota" else "hojas_de_ruta",
                            length(unidades), length(unidades)),
    responsable = responsable,
    fecha = .mprep_pieza("no_aplica", "plan_de_campo"),
    entrega = .mprep_pieza("listo", "lectura_directa")
  )
}

# ---- Aulas ----------------------------------------------------------------------------------------------------

.mprep_aulas <- function(s, state, c) {
  e <- c$estado
  dep <- state$deployment
  recibo <- if (is.list(dep) && is.list(dep$handoff)) dep$handoff else NULL
  entregado <- !is.null(recibo) && nzchar(.mtf_txt(recibo$handed_off_at))
  total <- if (e$titulares > 0L) e$titulares else e$unidades
  # Las aulas agregadas a mano no respaldan a ninguna titular: no son reserva.
  reserva <- max(0L, e$unidades - e$fuera_de_muestra - total)
  sin_plan <- !isTRUE(e$unidades > 0L)
  list(
    muestra = if (sin_plan) .mprep_pieza("falta", "sin_plan")
              else .mprep_pieza(if (isTRUE(e$plan_desfasado)) "cambio" else "listo", "aulas", total, total, reserva),
    material = .mprep_pieza(if (identical(e$deployment_status, "stale")) "cambio" else .mprep_cuenta(e$con_enlace, total),
                            "accesos", e$con_enlace, total),
    # Quién aplica y cuándo se agenda con las tablas del estudio, que coordina Monitoreo.
    responsable = .mprep_pieza("no_aplica", "agenda"),
    fecha = .mprep_pieza("no_aplica", "agenda"),
    entrega = if (!entregado) .mprep_pieza("falta", "sin_recibo")
              else .mprep_pieza(if (identical(e$deployment_status, "handed_off")) "listo" else "cambio", "recibo",
                                fecha = recibo$handed_off_at)
  )
}

# ---- Telefónica -----------------------------------------------------------------------------------------------

.mprep_telefonica <- function(sid, s, c) {
  cfg <- .mtrv_config(sid, s, list(id = c$id, relacion = c$relacion))
  casos <- collection_telefonica_base_barrido_resumen(sid, c$id)
  muestra <- if (isTRUE(casos$disponible)) {
    .mprep_pieza("listo", casos$origen_casos, casos$muestra, casos$muestra, casos$respaldo + casos$respaldo_fuera, casos$sorteado_at)
  } else if (c$estado$casos > 0L) {
    # Cifras escritas a mano en la campaña: hay una meta, no hay casos con que armar la hoja.
    .mprep_pieza("falta", "sin_casos", 0L, c$estado$muestra)
  } else .mprep_pieza("falta", "sin_casos")

  b <- .mtel_barrido_estado(s, c$id)
  guardado <- .mtrv_guardado(s, c$id)
  bajada <- .mtf_txt(guardado$descargado_at)
  en_campo <- !is.null(cfg$llamadas) && nrow(cfg$llamadas) > 0L
  material <- if (isTRUE(b$construido)) .mprep_pieza("listo", if (isTRUE(b$del_cliente)) "hoja_del_cliente" else "hoja", fecha = b$actualizado_en)
    else if (nzchar(bajada)) .mprep_pieza("listo", "excel", fecha = bajada)
    else if (en_campo) .mprep_pieza("listo", "hoja_de_monitoreo")
    else .mprep_pieza("falta", "sin_hoja")

  operadores <- length(.mbp_textos(cfg$responsables))
  responsable <- if (!operadores) .mprep_pieza("falta", "sin_operadores")
    else .mprep_segura({
      r <- .mbb_reparto_publico(sid, s, cfg, campaign_id = c$id)
      sin <- .mbp_textos(r$sin_operadores)
      if (length(sin)) .mprep_pieza("parcial", "cuotas_sin_operador", extra = length(sin), hecho = operadores, nombre = paste(sin, collapse = ", "))
      else {
        otros <- .mprep_casos_de_otro_operador(sid, c)
        if (otros > 0L) .mprep_pieza("cambio", "reparto_distinto", operadores, operadores, extra = otros)
        else .mprep_pieza("listo", "operadores", operadores, operadores)
      }
    })

  cortes <- .mprep_segura(.mts_publica(s, c$id, .mts_config(s, c$id))$cortes)
  fecha <- if (identical(cortes$estado, "sin_dato")) cortes else .mprep_corte(cortes)
  conectado <- isTRUE(b$conectado_en_monitoreo) || identical(b$monitoreo_lo_toma, "material")
  entrega <- if (en_campo || conectado) .mprep_pieza("listo", "hoja_de_llamadas")
    else if (identical(b$monitoreo_lo_toma, "otro_documento")) .mprep_pieza("cambio", "otro_documento")
    else .mprep_pieza("falta", "sin_hoja")
  list(muestra = muestra, material = material, responsable = responsable, fecha = fecha, entrega = entrega,
       fechas = if (identical(cortes$estado, "sin_dato")) list() else .mprep_fechas_de_cortes(cortes))
}

# Cuántos casos trabaja en la hoja de llamadas alguien distinto del operador asignado. Cero sin lectura de la hoja o si ya
# se eligió conservar el reparto de Material. Es la misma cuenta del aviso de Salida a campo, Asignación.
.mprep_casos_de_otro_operador <- function(sid, c) {
  r <- collection_telefonica_casos_revision(sid, c$id)$reparto_de_la_hoja
  if (!isTRUE(r$disponible) || isTRUE(r$conservado)) 0L else as.integer(r$casos)
}

# Los cortes con su cierre, para el calendario del estudio.
.mprep_fechas_de_cortes <- function(cortes) {
  unname(lapply(Filter(function(k) nzchar(.mtf_txt(k$hasta)), cortes), function(k) {
    list(id = .mtf_txt(k$id), nombre = .mtf_txt(k$nombre), dia = .mtf_txt(k$hasta), estado = .mtf_txt(k$estado))
  }))
}

# El corte de supervisión que pide atención: el que ya se puede generar; si no, el que corre o el próximo.
.mprep_corte <- function(cortes) {
  if (!length(cortes)) return(.mprep_pieza("no_aplica", "sin_cortes"))
  de <- function(estado) Filter(function(k) identical(k$estado, estado), cortes)
  lista <- de("lista")
  if (length(lista)) {
    k <- lista[[1]]
    return(.mprep_pieza("parcial", "corte_por_generar", hecho = length(de("generada")), total = length(cortes),
                        extra = length(lista), fecha = k$hasta, nombre = k$nombre, id = k$id))
  }
  sigue <- c(de("esperando_monitoreo"), de("en_curso"), de("proximo"))
  if (length(sigue)) {
    k <- sigue[[1]]
    clave <- if (identical(k$estado, "esperando_monitoreo")) "corte_sin_seleccion" else "corte_en_plan"
    return(.mprep_pieza(if (identical(clave, "corte_sin_seleccion")) "parcial" else "listo", clave, fecha = k$hasta, nombre = k$nombre, id = k$id))
  }
  .mprep_pieza("listo", "cortes_generados", length(cortes), length(cortes))
}

# ---- Correo ---------------------------------------------------------------------------------------------------

.mprep_correo <- function(s, campaign, c, envios, hoy, con_rondas = FALSE) {
  cid <- campaign$campaign_id
  muestra <- .mprep_segura({
    store <- .cmail_recipients_load(s, cid)
    if (is.null(store)) .mprep_pieza("falta", "sin_contactos")
    else {
      r <- .cmail_contact_resumen(store, .cmail_contact_frame(store))
      sin_enlace <- r$efectivos - r$con_enlace
      if (!r$efectivos) .mprep_pieza("falta", "sin_contactos")
      else .mprep_pieza(if (r$con_enlace > 0L && sin_enlace > 0L) "parcial" else "listo", "contactos", r$con_enlace, r$efectivos)
    }
  })
  enviado <- vapply(envios, function(e) identical(e$estado, "enviado"), NA)
  salio <- any(enviado)
  apr <- .mprep_segura(.cmail_apr_modelo(campaign, .cmail_apr_eventos(.cmail_apr_almacen(s), cid)))
  pendientes <- length(.cmail_placeholder_hits(campaign$template %||% list()))
  material <- if (identical(apr$estado, "sin_dato")) apr
    else if (pendientes) .mprep_pieza("falta", "textos_por_completar", extra = pendientes)
    else if (identical(apr$estado, "aprobado")) .mprep_pieza("listo", "aprobado", fecha = apr$aprobado_en)
    # Un correo que ya salió no vuelve a la aprobación por un cambio que solo toca el siguiente envío: se avisa.
    else if (identical(apr$estado, "cambio_despues")) .mprep_pieza("cambio", "cambio_despues", extra = length(apr$cambios), fecha = apr$aprobado_en)
    else if (salio) .mprep_pieza("listo", "enviado_sin_aprobacion")
    else .mprep_pieza("falta", "sin_aprobar")
  list(muestra = muestra, material = material,
       responsable = .mprep_pieza("no_aplica", "plataforma", nombre = c$estado$platform),
       fecha = .mprep_fecha_de_correo(envios, enviado, hoy, con_rondas),
       entrega = .mprep_pieza("listo", "seguimiento", hecho = sum(enviado), total = length(envios)))
}

.mprep_fecha_de_correo <- function(envios, enviado, hoy, con_rondas = FALSE) {
  n <- length(envios)
  hechos <- sum(enviado)
  pend <- envios[!enviado]
  if (!length(pend)) return(.mprep_pieza("listo", "todos_enviados", hechos, n, fecha = if (n) envios[[n]]$enviado_at else NA))
  fechas <- vapply(pend, function(e) .mtf_txt(e$fecha), "")
  # Un envío exportado a otra plataforma salió de la app: su fecha pasada no es un atraso que se pueda afirmar.
  vencidos <- which(nzchar(fechas) & fechas < hoy & !vapply(pend, function(e) identical(e$estado, "exportado"), NA))
  if (length(vencidos)) {
    e <- pend[[vencidos[[1]]]]
    # Con rondas enviadas fuera de la app no se sabe si ese envío salió: se concilia antes de darlo por atrasado.
    return(.mprep_pieza(if (con_rondas) "sin_dato" else "cambio", if (con_rondas) "sin_conciliar" else "fecha_pasada",
                        hechos, n, length(vencidos), e$fecha, e$label, e$send_id))
  }
  if (!nzchar(fechas[[1]])) return(.mprep_pieza("falta", "sin_fecha", hechos, n, sum(!nzchar(fechas)), nombre = pend[[1]]$label))
  .mprep_pieza(if (any(!nzchar(fechas))) "parcial" else "listo", "proximo_envio", hechos, n, sum(!nzchar(fechas)),
               fechas[[1]], pend[[1]]$label, pend[[1]]$send_id)
}

# ---- Supervisión por lote (de antes de los cortes) ---------------------------------------------------------------

.mprep_supervision <- function(c) {
  na <- .mprep_pieza("no_aplica", "supervision")
  list(muestra = if (isTRUE(c$estado$sin_lote)) .mprep_pieza("falta", "sin_lote")
                 else .mprep_pieza("listo", "lote", c$estado$casos, c$estado$casos),
       material = na, responsable = na, fecha = na, entrega = na)
}

# ---- API ------------------------------------------------------------------------------------------------------

#' Las cinco piezas de cada campaña vigente: GET /api/recopiladores/campaigns/preparacion.
#' @keywords internal
collection_campaigns_preparacion <- function(sid, hoy = Sys.Date()) {
  s <- session_get(sid)
  l <- .mcamp_list(s)
  hoy <- format(as.Date(hoy))
  correos <- stats::setNames(l$correo$campaigns, vapply(l$correo$campaigns, function(c) paste0("correo.", c$campaign_id), ""))
  # Los envíos con su estado son los del plan del estudio: una sola regla para la portada y el calendario.
  publicos <- if (length(correos)) .collection_campaigns_conjunto(s, l)$publicos else list()
  envios <- unlist(lapply(publicos, `[[`, "envios"), recursive = FALSE) %||% list()
  de_envio <- vapply(envios, `[[`, "", "campana_id")
  con_rondas <- unlist(lapply(publicos, function(p) if (length(p$fuera_del_plan)) vapply(p$envios, `[[`, "", "campana_id")))
  sin_leer <- function() stats::setNames(rep(list(.mprep_pieza("sin_dato", "sin_leer")), 5L),
                                         c("muestra", "material", "responsable", "fecha", "entrega"))
  vigentes <- Filter(function(c) !isTRUE(c$archived), l$campaigns)
  list(ok = TRUE, schema = MATERIAL_PREPARACION_SCHEMA, hoy = hoy,
       campanas = lapply(vigentes, function(c) {
         piezas <- tryCatch(switch(c$tipo,
           territorial = .mprep_territorial(sid, s, c),
           aulas = .mprep_aulas(s, l$state, c),
           telefonica = .mprep_telefonica(sid, s, c),
           correo = .mprep_correo(s, correos[[c$id]], c, envios[de_envio == c$id], hoy, c$id %in% con_rondas),
           .mprep_supervision(c)
         ), error = function(e) sin_leer())
         fechas <- piezas$fechas %||% list()
         piezas$fechas <- NULL
         list(id = c$id, tipo = c$tipo, piezas = piezas, fechas = fechas)
       }))
}
