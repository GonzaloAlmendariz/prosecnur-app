# collection_traer.R — Material de campo › Traer de otro estudio (ADR 0167).
#
# Copia a las campañas de este estudio lo que el equipo ya escribió en otro `.pulso`, o en otra campaña telefónica
# de este mismo estudio: guion, Status del barrido, columnas del libro, textos para el operador, códigos de resultado, formato de las
# hojas, contacto de confirmación, ficha de aulas, correos, secciones de correo y logos. Es una copia sin vínculo
# (ADR 0113): el otro `.pulso` solo se lee y lo que cambie después en uno no llega al otro.
#
# Nunca se trae lo que pertenece a la muestra o a una persona del otro estudio: casos, base del cliente,
# destinatarios, operadores, asignación, enlaces de encuesta de la configuración, documentos de Drive, fechas de
# envío ni registros de exportación.
#
# Cada pieza se guarda con el mismo escritor de su pantalla, así que pasa por sus mismas reglas. Todo o nada: si una
# pieza falla, el estudio queda como estaba. Deshacer vuelve al estado anterior mientras nadie haya editado encima.

.MTR_TIPOS <- c("telefonica", "territorial", "aulas", "correo")
.MTR_NOMBRE_NUEVA <- c(telefonica = "Barrido telefónico", territorial = "Campo territorial", aulas = "Campo en aulas")
# Las claves de sesión que una copia puede cambiar: con ellas se arma el deshacer.
.MTR_CLAVES <- c("material_campaigns", "material_telefonica_guion", "material_telefonica_config", "material_telefonica_sheets",
                 "material_telefonica_reparto", "material_territorial_formatos", "material_territorial_contacto",
                 "collection_state")
.MTR_DESHACER_MAX <- 5L
.mtr_deshacer <- new.env(parent = emptyenv())

.mtr_err <- function(msg, details = NULL) stop_api(422, "E_COLLECTION_TRAER_INVALIDO", msg, details = details)

# ---- lectura del origen -------------------------------------------------------

# El estado de donde se copia: el de otro `.pulso`, o el de esta sesión si no se da una ruta.
.mtr_origen <- function(sid, path, stage) {
  s <- session_get(sid)
  if (!nzchar(.mtf_txt(path))) return(list(state = s, entries = NULL, name = "", path = NULL, propio = TRUE))
  path <- .cmail_import_path(path)
  if (identical(normalizePath(s$project_path %||% "", mustWork = FALSE), path)) {
    .mtr_err("Ese archivo es el estudio que tienes abierto: elige otro.")
  }
  src <- .cmail_import_open(path, stage)
  list(state = src$state, entries = src$entries, name = src$name, path = path, propio = FALSE)
}

.mtr_campanas <- function(state, tipo) {
  Filter(function(e) identical(e$tipo, tipo) && !isTRUE(e$archived), .mcamp_registry(state)$campaigns)
}

.mtr_pieza <- function(pieza, tipo, ref, titulo, campana, resumen, detalle, valor) {
  list(id = paste(c(pieza, ref), collapse = ":"), pieza = pieza, tipo = tipo, ref = ref, titulo = titulo,
       campana = .mtf_txt(campana), resumen = resumen, detalle = as.list(utils::head(detalle, 40L)), valor = valor)
}

.mtr_cuenta <- function(n, uno, varios) sprintf("%d %s", as.integer(n), if (n == 1L) uno else varios)

.mtr_frase <- function(x) {
  x <- if (length(x) > 1L) paste(paste(utils::head(x, -1L), collapse = ", "), utils::tail(x, 1L), sep = " y ") else x
  paste0(toupper(substr(x, 1L, 1L)), substring(x, 2L))
}

# Cómo se arma el libro: orden, columnas fuera y opciones. NULL si la campaña usa el libro de partida.
.mtr_libro <- function(cfg) {
  if (!is.list(cfg)) return(NULL)
  op <- .mbl_opciones_leer(cfg$opciones, .mbp_textos(cfg$estratos))
  v <- list(orden = as.list(.mbp_textos(cfg$columnas_orden)), excluidas = as.list(.mbp_textos(cfg$columnas_excluidas)),
            opciones = if (!identical(op[names(.MBL_OPCIONES_DEFECTO)], .MBL_OPCIONES_DEFECTO)) op, telefono_encuesta = isTRUE(cfg$telefono_encuesta))
  if (!length(v$orden) && !length(v$excluidas) && is.null(v$opciones) && !v$telefono_encuesta) NULL else v
}

# El libro del otro estudio sobre las columnas de esta campaña: las que aquí no existen (sus estratos) no pasan.
.mtr_libro_aqui <- function(cfg, v) {
  cfg$telefono_encuesta <- isTRUE(v$telefono_encuesta)
  cfg$columnas_orden <- v$orden; cfg$columnas_excluidas <- v$excluidas
  op <- v$opciones %||% .MBL_OPCIONES_DEFECTO
  if (!.mtf_txt(op$ordenar_por) %in% c("codigo", "responsable", unlist(cfg$estratos))) op$ordenar_por <- "codigo"
  list(columnas = lapply(.mbl_columnas_efectivas(cfg), function(c) c[c("nombre", "incluida")]),
       opciones = op[names(.MBL_OPCIONES_DEFECTO)], telefono_encuesta = cfg$telefono_encuesta)
}

.mtr_piezas_telefonica <- function(state, e) {
  out <- list()
  g <- .mtg_guardado(state, e$id)
  if (!is.null(g) && !isTRUE(g$restaurado) && length(g$pasos)) {
    out[[length(out) + 1L]] <- .mtr_pieza(
      "guion", "telefonica", e$id, "Guion de llamada", e$name,
      paste(.mtr_cuenta(length(g$pasos), "paso", "pasos"), .mtr_cuenta(length(g$objeciones), "objeción", "objeciones"), sep = " y "),
      vapply(c(g$pasos, g$objeciones), function(x) .mtf_txt(x$titulo %||% x$objecion), ""),
      list(pasos = g$pasos, objeciones = g$objeciones))
  }
  cfg <- .mtel_config_cruda(state$material_telefonica_config, e$id)
  if (is.list(cfg$status) && length(cfg$status)) {
    out[[length(out) + 1L]] <- .mtr_pieza(
      "status", "telefonica", e$id, "Estados del barrido", e$name, .mtr_cuenta(length(cfg$status), "estado", "estados"),
      vapply(cfg$status, function(x) .mtf_txt(x$status), ""),
      list(status = cfg$status, observacion = .mtf_txt(cfg$observacion)))
  }
  libro <- .mtr_libro(cfg)
  if (!is.null(libro)) {
    cambios <- c(if (length(libro$orden)) "orden", if (length(libro$excluidas)) .mtr_cuenta(length(libro$excluidas), "columna quitada", "columnas quitadas"),
                 if (!is.null(libro$opciones)) "opciones de la hoja")
    out[[length(out) + 1L]] <- .mtr_pieza("libro", "telefonica", e$id, "Columnas del libro de barrido", e$name,
      if (length(cambios)) .mtr_frase(cambios) else "Teléfono de la encuesta",
      c(unlist(libro$orden), if (length(libro$excluidas)) paste("Sin", unlist(libro$excluidas))), libro)
  }
  textos <- c("Más información" = .mtf_txt(cfg$mas_informacion), "Mensaje de WhatsApp" = .mtf_txt(cfg$speech_whatsapp))
  textos <- textos[nzchar(textos)]
  if (length(textos)) {
    out[[length(out) + 1L]] <- .mtr_pieza(
      "textos", "telefonica", e$id, "Textos para el operador", e$name, paste(names(textos), collapse = " y "),
      unname(textos), Filter(nzchar, list(mas_informacion = .mtf_txt(cfg$mas_informacion), speech_whatsapp = .mtf_txt(cfg$speech_whatsapp))))
  }
  out
}

.mtr_piezas_territorial <- function(state, e) {
  out <- list()
  if (.mtf_tiene_guardado(state, e$id)) {
    g <- .mtf_guardado(state, e$id)
    usados <- .mtf_catalogo(g)
    out[[1L]] <- .mtr_pieza("codigos", "territorial", e$id, "Códigos de resultado", e$name,
      .mtr_cuenta(length(usados), "código en uso", "códigos en uso"),
      vapply(usados, function(k) paste(k$codigo, k$rotulo), ""),
      list(rotulos = g$rotulos, en_uso = g$en_uso, propios = g$propios))
    formato <- c(if (nzchar(g$columna_criterio)) sprintf("Columna del criterio: %s", g$columna_criterio),
                 sprintf("Hoja de ruteo de %s", .mtr_cuenta(g$caras_ruteo, "cara", "caras")),
                 if (length(g$extras_ruteo)) sprintf("Ruteo, columnas: %s", paste(.MTF_EXTRAS_RUTEO[unlist(g$extras_ruteo)], collapse = ", ")),
                 if (length(g$extras_consolidado)) sprintf("Consolidados, columnas: %s", paste(.MTF_EXTRAS_CONSOLIDADO[unlist(g$extras_consolidado)], collapse = ", ")))
    if (length(formato) > 1L || !identical(g$caras_ruteo, 2L)) {
      out[[length(out) + 1L]] <- .mtr_pieza("formatos", "territorial", e$id, "Formato de las hojas", e$name,
        "Ruteo y consolidados", formato,
        list(columna_criterio = g$columna_criterio, caras_ruteo = g$caras_ruteo, extras_ruteo = g$extras_ruteo,
             extras_consolidado = g$extras_consolidado))
    }
  }
  k <- .mtct_de_sesion(state, e$id)
  if (any(nzchar(unlist(k)))) {
    datos <- unlist(k)[nzchar(unlist(k))]
    out[[length(out) + 1L]] <- .mtr_pieza("contacto", "territorial", e$id, "Contacto de confirmación", e$name,
      "Credenciales y cartas", unname(datos), k)
  }
  out
}

# Los envíos sin lo que es del otro estudio: fecha, recopilador y registro de exportación.
.mtr_envios <- function(campaign) {
  lapply(.cmail_sends_of(campaign), function(s) s[intersect(c("send_id", "kind", "label", "audience", "subject", "preheader", "opening"), names(s))])
}

# Los enlaces escritos a mano en el correo ({{enlace}} y los mailto quedan fuera): apuntan a lo del otro estudio.
.mtr_enlaces_fijos <- function(template) {
  textos <- unlist(template$blocks %||% list(), use.names = FALSE)
  m <- unlist(regmatches(textos, gregexpr("https?://[^][:space:])\"'<>]+", as.character(textos), perl = TRUE)))
  unique(as.character(m))
}

.mtr_piezas_correo <- function(state) {
  camps <- .mcamp_correo_visibles(.mcamp_state(state))$campaigns
  lapply(camps, function(c) {
    t <- c$template %||% list()
    envios <- .mtr_envios(c)
    recordatorios <- length(envios) - 1L
    .mtr_pieza("correo", "correo", c$campaign_id, "Correo", c$name,
      if (recordatorios > 0L) sprintf("Invitación y %s", .mtr_cuenta(recordatorios, "recordatorio", "recordatorios")) else "Invitación",
      c(.mtf_txt(t$subject), vapply(envios[-1L], function(s) paste0(s$label, if (nzchar(.mtf_txt(s$subject))) paste0(": ", .mtf_txt(s$subject))), ""),
        sprintf("Enlace escrito: %s", .mtr_enlaces_fijos(t))),
      list(template = t, sends = envios, platform = .cmail_platform_of(c), name = c$name,
           enlaces = .mtr_enlaces_fijos(t)))
  })
}

.mtr_piezas_del_estudio <- function(state) {
  out <- list()
  cs <- .mcamp_state(state)
  if (is.list(cs$material_template)) {
    t <- cs$material_template
    out[[1L]] <- .mtr_pieza("ficha", "aulas", "estudio", "Ficha de aula", "", "Diseño de la ficha y sus textos", character(0), t)
  }
  secciones <- .cmail_sections_of(cs)
  if (length(secciones)) {
    out[[length(out) + 1L]] <- .mtr_pieza("secciones", "correo", "estudio", "Mis secciones del correo", "",
      .mtr_cuenta(length(secciones), "sección", "secciones"), vapply(secciones, function(x) .mtf_txt(x$name), ""), secciones)
  }
  logos <- .cm_brand_logo_latest(state$files, require_file = FALSE)
  if (length(logos)) {
    out[[length(out) + 1L]] <- .mtr_pieza("logos", "estudio", "estudio", "Logos", "", .mtr_cuenta(length(logos), "logo", "logos"),
      vapply(logos, function(m) .mtf_txt(m$original_name), ""), logos)
  }
  out
}

# Todo lo que un estado ofrece. De este mismo estudio, solo lo de otra campaña telefónica: lo demás es único o ya se duplica.
.mtr_piezas <- function(origen) {
  rondas <- .mtr_rondas(origen$state)
  lapply(.mtr_piezas_sin_ronda(origen), function(p) {
    p$ronda <- .mtf_txt(unname(rondas[if (identical(p$pieza, "correo")) paste0("correo.", p$ref) else p$ref]))
    p
  })
}

.mtr_piezas_sin_ronda <- function(origen) {
  st <- origen$state
  tel <- unlist(lapply(.mtr_campanas(st, "telefonica"), function(e) .mtr_piezas_telefonica(st, e)), recursive = FALSE)
  if (origen$propio) return(tel %||% list())
  c(tel, unlist(lapply(.mtr_campanas(st, "territorial"), function(e) .mtr_piezas_territorial(st, e)), recursive = FALSE),
    .mtr_piezas_correo(st), .mtr_piezas_del_estudio(st))
}

# ---- destinos -----------------------------------------------------------------

.mtr_correo_en_salida <- function(c) {
  !is.null(c$en_campo) || any(vapply(c$estado$envios_detalle %||% list(), function(e) {
    nzchar(.mtf_txt(e$enviado_at)) || nzchar(.mtf_txt(e$last_export_at))
  }, TRUE))
}

# Público y ronda de cada campaña que los tiene, "<público>/<ronda>" por id: con ellos se propone el destino.
.mtr_rondas <- function(s) {
  o <- tryCatch(.macr_ocupadas(s, .mcamp_registry(s)), error = function(e) list())
  stats::setNames(vapply(o, function(x) paste(.monitoreo_actor_key(x$publico), x$ronda, sep = "/"), ""), vapply(o, `[[`, "", "id"))
}

# "publico/ronda" de un destino; NA si la campaña no declara público.
.mtr_ronda_del_destino <- function(destino, rondas) {
  r <- .mtr_ronda_de(destino)
  if (is.null(r)) unname(rondas[destino]) else paste(.monitoreo_actor_key(r$publico), r$ronda, sep = "/")
}

.mtr_misma_ronda <- function(p, destino, rondas) {
  nzchar(p$ronda %||% "") && identical(.mtr_ronda_del_destino(destino, rondas), p$ronda)
}

# El correo de un público no se ofrece para otro público que este estudio también tiene. Si el público no existe aquí
# (otro nombre, otro estudio), se ofrecen todos los destinos y la persona elige.
.mtr_del_mismo_publico <- function(p, destinos, rondas) {
  publico <- function(x) sub("/[^/]*$", "", x)
  if (!identical(p$pieza, "correo") || !nzchar(p$ronda %||% "")) return(destinos)
  mio <- publico(p$ronda)
  de <- vapply(destinos, function(d) publico(.mtr_ronda_del_destino(d$id, rondas)), "")
  if (!mio %in% c(de, publico(rondas))) return(destinos)
  destinos[!is.na(de) & de == mio]
}

# Dónde puede quedar cada tipo: sus campañas abiertas y, si el estudio admite otra, la que se crearía.
.mtr_destinos <- function(s) {
  l <- .mcamp_list(s)
  del <- .mcamp_tipos_del_estudio(s)
  out <- lapply(.MTR_TIPOS, function(tipo) {
    del_tipo <- Filter(function(c) identical(c$tipo, tipo) && !isTRUE(c$archived), l$campaigns)
    # Un correo que ya salió (o se exportó para salir) no se reemplaza: sus destinatarios recibieron el de aquí.
    if (identical(tipo, "correo")) del_tipo <- Filter(function(c) !.mtr_correo_en_salida(c), del_tipo)
    abiertas <- lapply(del_tipo, function(c) list(id = c$id, name = .mtf_txt(c$name), nueva = FALSE))
    t <- Find(function(x) identical(x$tipo, tipo), l$tipos)
    admite <- isTRUE(t$disponible) && (is.null(del) || tipo %in% del)
    nuevas <- if (!admite) list() else if (length(t$rondas_libres)) {
      lapply(t$rondas_libres, function(r) list(id = paste0("nueva:", r$ronda, ":", r$publico),
        name = sprintf("%s, ronda %d", r$publico, as.integer(r$ronda)), nueva = TRUE))
    } else list(list(id = "nueva", name = "Campaña nueva", nueva = TRUE))
    motivo <- if (length(abiertas) || length(nuevas)) "" else if (!is.null(del) && !tipo %in% del) {
      "El estudio abierto no usa este tipo de campaña."
    } else .mtf_txt(t$motivo)
    list(destinos = c(abiertas, nuevas), motivo = motivo)
  })
  stats::setNames(out, .MTR_TIPOS)
}

# ¿Lo que se copiaría ya es lo que la campaña tiene? Se compara el contenido, no la revisión.
.mtr_igual <- function(s, p, destino) {
  huella <- function(x) .mtf_txt(jsonlite::toJSON(x, auto_unbox = TRUE, null = "null"))
  aqui <- if (identical(p$tipo, "telefonica") && !startsWith(destino, "nueva")) {
    Find(function(q) identical(q$pieza, p$pieza), .mtr_piezas_telefonica(s, list(id = destino, name = "")))
  } else if (identical(p$tipo, "territorial") && !startsWith(destino, "nueva")) {
    Find(function(q) identical(q$pieza, p$pieza), .mtr_piezas_territorial(s, list(id = destino, name = "")))
  } else if (identical(p$pieza, "correo")) {
    c <- if (startsWith(destino, "correo.")) .mtr_correo_por_id(s, destino)
    limpio <- function(t, envios) list(t[setdiff(names(t), c("template_id", "revision", "template_sha256", "title"))],
                                       lapply(envios, function(e) e[intersect(c("subject", "preheader", "opening"), names(e))]))
    return(!is.null(c) && identical(huella(limpio(c$template, .cmail_sends_of(c))), huella(limpio(p$valor$template, p$valor$sends))))
  } else if (identical(p$pieza, "ficha")) list(valor = .mcamp_state(s)$material_template) else NULL
  if (identical(p$pieza, "libro") && !startsWith(destino, "nueva")) {
    cfg <- .mtel_config(s, destino)
    return(identical(huella(.mtr_libro_aqui(cfg, p$valor)),
                     huella(.mtr_libro_aqui(cfg, .mtr_libro(.mtel_config_cruda(s$material_telefonica_config, destino)) %||% list()))))
  }
  if (is.null(aqui$valor)) return(FALSE)
  # Los textos se copian uno por uno: el que el otro estudio dejó vacío no borra el de aquí.
  if (identical(p$pieza, "textos")) aqui$valor <- aqui$valor[names(aqui$valor) %in% names(p$valor)]
  limpia <- function(v) { if (is.list(v)) for (k in c("revision", "template_sha256")) v[[k]] <- NULL; v }
  identical(huella(limpia(aqui$valor)), huella(limpia(p$valor)))
}

# Lo que hoy tiene la campaña y la copia reemplazaría; "" si no tiene nada propio.
.mtr_actual <- function(s, p, destino) {
  if (startsWith(destino, "nueva")) return("")
  if (identical(p$pieza, "correo")) return("el correo y sus recordatorios")
  if (identical(p$pieza, "ficha")) return(if (is.null(.mcamp_state(s)$material_template)) "" else "Diseño de la ficha y sus textos")
  piezas <- switch(p$tipo, telefonica = .mtr_piezas_telefonica(s, list(id = destino, name = "")),
                   territorial = .mtr_piezas_territorial(s, list(id = destino, name = "")), list())
  hit <- Find(function(q) identical(q$pieza, p$pieza), piezas)
  if (is.null(hit)) return("")
  if (identical(p$pieza, "textos")) {
    pisa <- names(hit$valor) %in% names(p$valor)
    return(paste(strsplit(hit$resumen, " y ", fixed = TRUE)[[1L]][pisa], collapse = " y "))
  }
  hit$resumen
}

.mtr_publica <- function(s, p, destinos, propio, rondas = .mtr_rondas(s)) {
  libre <- destinos[[p$tipo]]
  ds <- if (p$pieza %in% c("secciones", "logos", "ficha")) list(list(id = "estudio", name = "Este estudio", nueva = FALSE)) else
    Filter(function(d) !(propio && identical(d$id, p$ref)), libre$destinos %||% list())
  if (!propio) {
    antes <- length(ds)
    ds <- .mtr_del_mismo_publico(p, ds, rondas)
    if (antes && !length(ds)) libre$motivo <- "Las campañas de este público ya tienen un envío exportado o realizado."
  }
  c(p[c("id", "pieza", "tipo", "titulo", "campana", "resumen", "detalle")],
    list(enlaces = length(if (identical(p$pieza, "correo")) p$valor$enlaces),
         motivo = if (length(ds)) "" else if (propio) "No hay otra campaña donde copiarlo." else libre$motivo,
         destinos = lapply(ds, function(d) c(d, list(misma_ronda = .mtr_misma_ronda(p, d$id, rondas), actual = .mtr_actual(s, p, d$id), igual = .mtr_igual(s, p, d$id))))))
}

#' Lo que otro `.pulso` (o, sin ruta, otra campaña de este estudio) ofrece para copiar. No escribe nada.
#' @keywords internal
collection_traer_peek <- function(sid, path = NULL) {
  stage <- tempfile("traer_"); dir.create(stage)
  on.exit(unlink(stage, recursive = TRUE, force = TRUE), add = TRUE)
  origen <- .mtr_origen(sid, path, stage)
  s <- session_get(sid)
  destinos <- .mtr_destinos(s)
  rondas <- .mtr_rondas(s)
  list(ok = TRUE, estudio = origen$name, propio = origen$propio,
       piezas = lapply(.mtr_piezas(origen), function(p) .mtr_publica(s, p, destinos, origen$propio, rondas)))
}

# ---- escritura ----------------------------------------------------------------

# La campaña de destino; si es una nueva, se crea una vez y las demás piezas de la misma copia la reutilizan.
.mtr_abrir_destino <- function(sid, tipo, destino, creadas) {
  if (!startsWith(destino, "nueva")) return(list(id = destino, creadas = creadas))
  clave <- paste(tipo, destino)
  if (!is.null(creadas[[clave]])) return(list(id = creadas[[clave]], creadas = creadas))
  r <- .mtr_ronda_de(destino)
  name <- if (is.null(r)) .MTR_NOMBRE_NUEVA[[tipo]] else
    substr(sprintf("%s, %s, ronda %d", if (identical(tipo, "telefonica")) "Telefónica" else "Correo", r$publico, r$ronda), 1L, 80L)
  collection_campaign_create(sid, tipo, name, publico = r$publico, ronda = r$ronda)
  id <- if (identical(tipo, "telefonica") && !is.null(r)) .macr_id(tipo, r$publico, r$ronda) else
    switch(tipo, telefonica = .MCAMP_TELEFONICA_ID, territorial = .MCAMP_TERRITORIAL_ID, aulas = .MCAMP_AULAS_ID)
  creadas[[clave]] <- id
  list(id = id, creadas = creadas)
}

.mtr_ronda_de <- function(destino) {
  m <- regmatches(destino, regexec("^nueva:([0-9]+):(.+)$", destino))[[1]]
  if (length(m) == 3L) list(ronda = as.integer(m[[2]]), publico = m[[3]]) else NULL
}

# Las imágenes del correo entran a este estudio y la plantilla nombra las de aquí; la que falta se cuenta.
.mtr_correo_con_fotos <- function(sid, template, origen, stage) {
  fotos <- .cmail_image_latest(origen$state$files, require_file = FALSE)
  copiadas <- list(); faltan <- 0L
  for (id in .cmail_image_ids(template)) {
    nuevo <- if (!is.null(fotos[[id]])) .cmail_import_photo(sid, id, fotos[[id]], origen$entries, origen$path, stage, copiadas)
    if (is.null(nuevo)) {
      faltan <- faltan + 1L
      # Sin su archivo no puede quedar nombrando una imagen distinta de este estudio que tenga el mismo id.
      aqui <- names(.cmail_image_latest(session_get(sid)$files, require_file = FALSE))
      nuevo <- if (id %in% aqui) .cmail_import_free_id(id, c(aqui, unlist(copiadas, use.names = FALSE))) else id
    }
    copiadas[[id]] <- nuevo
  }
  cambia <- function(x) { v <- .cmail_one(x); if (!is.null(v) && !is.null(copiadas[[v]])) copiadas[[v]] else x }
  if (!is.null(template$header$image_ref)) template$header$image_ref <- cambia(template$header$image_ref)
  if (length(template$header$logo_ids)) template$header$logo_ids <- lapply(template$header$logo_ids, cambia)
  template$blocks <- lapply(template$blocks %||% list(), function(b) {
    for (k in c("image_ref", "mobile_ref", "left", "right")) if (!is.null(b[[k]])) b[[k]] <- cambia(b[[k]])
    b
  })
  if (length(template$images)) names(template$images) <- vapply(names(template$images), cambia, "")
  list(template = template, faltan = faltan)
}

.mtr_correo_por_id <- function(s, id) {
  Find(function(c) identical(paste0("correo.", c$campaign_id), id), .cmail_campaigns_of(.mcamp_state(s))$campaigns)
}

# Los envíos de aquí con los textos del otro correo, por posición. Conservan su id, su fecha y su recopilador; los
# recordatorios que faltan se agregan sin fecha y los que sobran quedan como estaban.
.mtr_envios_sobre <- function(campaign, sends) {
  aqui <- .cmail_sends_of(campaign)
  k <- .cmail_send_seq(campaign)
  for (i in seq_along(sends)) {
    if (i <= length(aqui)) {
      for (campo in c("subject", "preheader", "opening")) aqui[[i]][[campo]] <- sends[[i]][[campo]]
    } else if (i <= 10L) {
      k <- k + 1L
      envio <- sends[[i]]
      envio$send_id <- sprintf("recordatorio-%d", k)
      aqui[[i]] <- envio
    }
  }
  campaign$sends <- aqui
  if (k > 0L) campaign$send_seq <- k
  campaign
}

.mtr_escribir_correo <- function(sid, p, destino, origen, stage) {
  con <- .mtr_correo_con_fotos(sid, p$valor$template, origen, stage)
  if (startsWith(destino, "correo.")) {
    current <- .collection_current(session_get(sid))
    set <- .cmail_campaigns_of(current)$campaigns
    campaign <- Find(function(c) identical(paste0("correo.", c$campaign_id), destino), set)
    antes <- suppressWarnings(as.integer(.mtf_txt(campaign$template$revision)))
    campaign$template <- .cmail_campaign_template(con$template, campaign$campaign_id, revision = if (is.na(antes)) 1L else antes + 1L)
    .cmail_campaigns_commit(sid, current, .cmail_campaigns_upsert(set, .mtr_envios_sobre(campaign, p$valor$sends)))
    return(list(id = destino, faltan = con$faltan))
  }
  r <- .mtr_ronda_de(destino)
  rev <- as.integer(.collection_current(session_get(sid))$state_revision)
  name <- if (is.null(r)) p$valor$name else substr(sprintf("Correo, %s, ronda %d", r$publico, r$ronda), 1L, 80L)
  creado <- collection_mail_campaign_create(sid, rev, name, platform = p$valor$platform, template = con$template,
                                            publico = r$publico, ronda = r$ronda)
  id <- creado$campaign$campaign_id
  if (length(p$valor$sends) > 1L || length(setdiff(names(p$valor$sends[[1L]]), c("send_id", "kind", "label", "audience")))) {
    current <- .collection_current(session_get(sid))
    set <- .cmail_campaigns_of(current)$campaigns
    campaign <- Find(function(c) identical(c$campaign_id, id), set)
    campaign$sends <- p$valor$sends
    .cmail_campaigns_commit(sid, current, .cmail_campaigns_upsert(set, campaign))
  }
  list(id = paste0("correo.", id), faltan = con$faltan)
}

# Los logos que este estudio no tiene; con un nombre ya usado aquí por otro archivo se conserva el de aquí.
.mtr_escribir_logos <- function(sid, p, origen, stage) {
  aqui <- .cm_brand_logo_latest(session_get(sid)$files)
  for (slug in setdiff(names(p$valor), names(aqui))) {
    m <- p$valor[[slug]]
    entry <- origen$entries[startsWith(origen$entries, paste0("files/", .mtf_txt(m$file_id), "__"))]
    if (!length(entry)) next
    zip::unzip(origen$path, files = entry[1], exdir = stage)
    raw <- .cmail_read_raw(file.path(stage, entry[1]))
    if (!is.null(raw)) save_upload(sid, "brand_logo", .mtf_txt(m$original_name), raw)
  }
}

.mtr_escribir <- function(sid, p, id, origen, stage) {
  v <- p$valor
  switch(p$pieza,
    guion = collection_telefonica_guion_put(sid, id, collection_telefonica_guion_get(sid, id)$revision, pasos = v$pasos, objeciones = v$objeciones),
    status = collection_telefonica_config_put(sid, id, status = v$status, observacion = if (nzchar(v$observacion)) v$observacion),
    libro = {
      x <- .mtr_libro_aqui(.mtel_config(session_get(sid), id), v)
      collection_telefonica_config_put(sid, id, columnas = x$columnas, opciones = x$opciones, telefono_encuesta = x$telefono_encuesta)
    },
    textos = collection_telefonica_config_put(sid, id, mas_informacion = v$mas_informacion, speech_whatsapp = v$speech_whatsapp),
    codigos = collection_territorial_formatos_put(sid, id, rotulos = v$rotulos, en_uso = v$en_uso, propios = v$propios),
    formatos = collection_territorial_formatos_put(sid, id, columna_criterio = v$columna_criterio, caras_ruteo = v$caras_ruteo,
                                                   extras_ruteo = v$extras_ruteo, extras_consolidado = v$extras_consolidado),
    contacto = collection_territorial_contacto_put(sid, id, v$nombre, v$telefono, v$correo),
    ficha = collection_material_template_put(sid, v, as.integer(.collection_current(session_get(sid))$state_revision)),
    secciones = {
      mias <- .cmail_sections_of(.collection_current(session_get(sid)))
      libres <- Filter(function(x) x$valida && !x$ya_esta, .cmail_import_candidates(origen$state, mias))
      if (length(libres)) {
        collection_mail_sections_import(sid, as.integer(.collection_current(session_get(sid))$state_revision), origen$path,
                                        lapply(libres, function(x) x$section$section_id))
      }
    },
    logos = .mtr_escribir_logos(sid, p, origen, stage),
    .mtr_err("Esa pieza no se puede copiar."))
  invisible(NULL)
}

.mtr_foto <- function(s) stats::setNames(lapply(.MTR_CLAVES, function(k) s[[k]]), .MTR_CLAVES)

#' Copia las piezas elegidas. `piezas`: lista de `{id, destino}` con los ids de `collection_traer_peek()`.
#' @keywords internal
collection_traer <- function(sid, path = NULL, piezas = NULL) {
  pedidas <- if (is.data.frame(piezas)) lapply(seq_len(nrow(piezas)), function(i) as.list(piezas[i, , drop = FALSE])) else piezas
  pedidas <- Filter(function(x) is.list(x) && nzchar(.mtf_txt(x$id)), if (is.list(pedidas)) pedidas else list())
  if (!length(pedidas)) .mtr_err("Elige al menos una pieza.")
  stage <- tempfile("traer_"); dir.create(stage)
  on.exit(unlink(stage, recursive = TRUE, force = TRUE), add = TRUE)
  origen <- .mtr_origen(sid, path, stage)
  antes_s <- session_get(sid)
  antes <- .mtr_foto(antes_s)
  ofrecidas <- .mtr_piezas(origen)
  destinos <- .mtr_destinos(antes_s)
  creadas <- list(); faltan <- 0L; enlaces <- 0L; campanas <- character(0)
  tryCatch({
    for (x in pedidas) {
      p <- Find(function(q) identical(q$id, .mtf_txt(x$id)), ofrecidas)
      if (is.null(p)) stop_api(404, "E_COLLECTION_TRAER_NO_ESTA", "Una de las piezas elegidas ya no está en el otro estudio.")
      publica <- .mtr_publica(antes_s, p, destinos, origen$propio)
      destino <- .mtf_txt(x$destino)
      if (!destino %in% vapply(publica$destinos, `[[`, "", "id")) {
        .mtr_err(sprintf("Elige la campaña donde va \"%s\".", p$titulo), list(id = p$id))
      }
      if (identical(p$pieza, "correo")) {
        r <- .mtr_escribir_correo(sid, p, destino, origen, stage)
        faltan <- faltan + r$faltan
        enlaces <- enlaces + length(p$valor$enlaces)
        campanas <- c(campanas, r$id)
      } else {
        id <- if (identical(destino, "estudio")) NULL else {
          d <- .mtr_abrir_destino(sid, p$tipo, destino, creadas)
          creadas <- d$creadas
          d$id
        }
        .mtr_escribir(sid, p, id, origen, stage)
        if (!is.null(id)) campanas <- c(campanas, id)
      }
    }
  }, error = function(e) {
    .session_env[[sid]] <- antes_s
    stop(e)
  })
  s <- session_get(sid)
  token <- .mtr_guardar_deshacer(sid, antes, .mtr_foto(s), setdiff(names(s$files), names(antes_s$files)))
  list(ok = TRUE, estudio = origen$name, copiadas = length(pedidas), campanas = as.list(unique(campanas)),
       creadas = length(creadas), imagenes_faltan = faltan, enlaces_fijos = enlaces, deshacer = token)
}

# ---- deshacer -----------------------------------------------------------------

.mtr_guardar_deshacer <- function(sid, antes, despues, archivos) {
  cambia <- !mapply(identical, antes, despues)
  token <- basename(tempfile("traer-"))
  pila <- c(.mtr_deshacer[[sid]], list(list(token = token, antes = antes[cambia], despues = despues[cambia], archivos = archivos)))
  .mtr_deshacer[[sid]] <- utils::tail(pila, .MTR_DESHACER_MAX)
  token
}

# El valor anterior con la revisión por delante de la vigente: una pantalla que leyó la copia recibe el aviso de que
# cambió, en vez de pisar lo que se guarde después de deshacer.
.mtr_revision_adelante <- function(antes, despues) {
  if (!is.list(antes) || !is.list(despues) || identical(antes, despues)) return(antes)
  for (k in intersect(c("revision", "state_revision"), names(antes))) {
    a <- suppressWarnings(as.integer(.mtf_txt(antes[[k]]))); d <- suppressWarnings(as.integer(.mtf_txt(despues[[k]])))
    if (!is.na(a) && !is.na(d) && d > a) antes[[k]] <- d + 1L
  }
  # La plantilla de aulas lleva su revisión dentro de su huella: se conserva como estaba.
  if (!is.null(names(antes)) && !"collection_state" %in% names(antes) && is.null(antes$schema %||% antes$state_revision)) {
    for (k in intersect(names(antes), names(despues))) antes[[k]] <- .mtr_revision_adelante(antes[[k]], despues[[k]])
  }
  antes
}

#' Vuelve al estado anterior a una copia, si lo copiado sigue como quedó.
#' @keywords internal
collection_traer_deshacer <- function(sid, token = NULL) {
  hit <- Find(function(x) identical(x$token, .mtf_txt(token)), .mtr_deshacer[[sid]] %||% list())
  if (is.null(hit)) stop_api(404, "E_COLLECTION_TRAER_SIN_DESHACER", "Esa copia ya no se puede deshacer.")
  s <- session_get(sid)
  if (!all(vapply(names(hit$despues), function(k) identical(s[[k]], hit$despues[[k]]), TRUE))) {
    stop_api(409, "E_COLLECTION_TRAER_CAMBIO", "Se editó algo después de copiar: corrígelo en su pestaña.")
  }
  for (k in names(hit$antes)) session_set(sid, k, .mtr_revision_adelante(hit$antes[[k]], hit$despues[[k]]))
  if (length(hit$archivos)) {
    files <- session_get(sid)$files
    for (f in intersect(hit$archivos, names(files))) {
      if (!is.null(files[[f]]$path)) unlink(files[[f]]$path, force = TRUE)
      files[[f]] <- NULL
    }
    session_set(sid, "files", files)
  }
  .mtr_deshacer[[sid]] <- Filter(function(x) !identical(x$token, hit$token), .mtr_deshacer[[sid]])
  list(ok = TRUE)
}
