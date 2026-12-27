# collection_telefonica_supervision.R — Material de campo › Telefónica › Supervisión (ADR 0155 §2, etapa 6). Los
# endpoints viven en router_telefonica_supervision.R.
#
# Material define los cortes de supervisión de cada campaña telefónica, siempre fechados: un corte cubre las
# encuestas de unos días (fechas ISO, inclusivas) y cada encuesta va en un solo corte. Al cerrarse un corte,
# Monitoreo elige sus casos (POST /api/monitoreo/telefonico/supervision/ronda con `corte_id`; el 30 % por operador
# con mínimo 1, más sospechosos y marcados) y publica el lote con el motivo de cada caso; aquí se arma la base del
# supervisor de ese corte, en Excel o en Sheets, con las columnas elegidas (collection_supervision_base.R) y las
# siete del supervisor al final (MATERIAL_SUPERVISION_COLUMNAS_SUPERVISOR).
#
# Clave de sesión `material_telefonica_supervision` (persistible, sin datos personales):
#   list(schema = "material_telefonica_supervision/v1", por_campana = list(<id telefónica> = list(
#     revision, cortes = list(list(id = "corte-<desde>", desde, hasta, creado_en, generada)),
#     libro = "aparte" | "dentro", formulario, encuesta, spreadsheet_id)))
# `generada` (o NULL): list(tipo = "excel" | "sheets", file_id | spreadsheet_id, pestana, lote_id, en). El nombre
# visible ("Corte I", "Corte II", ...) sale del orden de `desde` al leer; nunca se guarda. En las respuestas, lo que
# no hay viaja como NA, que el serializador de la API escribe null.

MATERIAL_TELEFONICA_SUPERVISION_SCHEMA <- "material_telefonica_supervision/v1"
.MTS_CLAVE <- "material_telefonica_supervision"
.MTS_LIBROS <- c("aparte", "dentro")
.MTS_ESTADOS <- c(proximo = "Próximo", en_curso = "Encuestas en curso",
                  esperando_monitoreo = "Esperando la selección de Monitoreo", lista = "Lista para generar",
                  generada = "Generada")
# Los motivos que publica el lote de Monitoreo por caso (monitoreo_supervision_lotes.R).
.MTS_MOTIVOS <- c("sorteo", "sospecha", "marcado")
.MTS_MAX_CORTES <- 200L
.MTS_ENLACE_MAX <- 500L
.MTS_ENTRA <- list(`¿Entra en supervisión?` = "Sí")

# ---- Lectura ----------------------------------------------------------------------------------------------

# Una fecha AAAA-MM-DD válida, o NA.
.mts_fecha <- function(x) {
  t <- .mtf_txt(x)
  if (!grepl("^[0-9]{4}-[0-9]{2}-[0-9]{2}$", t)) return(as.Date(NA))
  d <- suppressWarnings(as.Date(t, format = "%Y-%m-%d"))
  if (is.na(d) || !identical(format(d, "%Y-%m-%d"), t)) as.Date(NA) else d
}

.mts_almacen <- function(s) {
  x <- s[[.MTS_CLAVE]]
  if (!is.list(x) || !identical(.mtf_txt(x$schema), MATERIAL_TELEFONICA_SUPERVISION_SCHEMA)) {
    return(list(schema = MATERIAL_TELEFONICA_SUPERVISION_SCHEMA, por_campana = list()))
  }
  if (!is.list(x$por_campana)) x$por_campana <- list()
  x
}

.mts_corte_leer <- function(k) {
  if (!is.list(k)) return(NULL)
  desde <- .mts_fecha(k$desde)
  hasta <- .mts_fecha(k$hasta)
  if (is.na(desde) || is.na(hasta)) return(NULL)
  list(id = paste0("corte-", format(desde)), desde = format(desde), hasta = format(hasta), creado_en = .mtf_txt(k$creado_en),
       generada = if (is.list(k$generada) && length(k$generada)) k$generada else NULL)
}

# La configuración de supervisión de una campaña, normalizada; los cortes en orden de `desde`.
.mts_config <- function(s, campaign_id) {
  c_ <- .mts_almacen(s)$por_campana[[campaign_id]]
  if (!is.list(c_)) c_ <- list()
  crudos <- if (is.list(c_$cortes)) c_$cortes else list()
  cortes <- Filter(Negate(is.null), lapply(crudos, .mts_corte_leer))
  if (length(cortes)) cortes <- cortes[order(vapply(cortes, `[[`, "", "desde"))]
  libro <- .mtf_txt(c_$libro)
  list(revision = max(0L, suppressWarnings(as.integer(.mtf_txt(c_$revision))), na.rm = TRUE),
       cortes = cortes, libro = if (libro %in% .MTS_LIBROS) libro else "aparte",
       formulario = .mtf_txt(c_$formulario), encuesta = .mtf_txt(c_$encuesta),
       spreadsheet_id = .mtf_txt(c_$spreadsheet_id),
       traslado_pendiente = if (is.list(c_$traslado_pendiente)) c_$traslado_pendiente else NULL,
       generadas_lote = if (is.list(c_$generadas_lote)) c_$generadas_lote else list(),
       sin_supervisar = if (is.list(c_$sin_supervisar)) c_$sin_supervisar else list(),
       descartados = length(crudos) - length(cortes))
}

.mts_nombre <- function(i) paste("Corte", as.character(utils::as.roman(i)))

# Decisión de Gonzalo (2026-12-09): Monitoreo manda los cortes, con sus casos aleatorios y fijos, y Material los toma
# de insumo. Un lote de Monitoreo de esta campaña que no responde a un corte de Material (sin `corte_id`, o con uno
# que Material no tiene) es un corte más: id "lote-<lote_id>", sus fechas las del lote o, si no las trae, la primera
# y la última fecha de llamada de sus casos. Material no recalcula ni casos ni fechas; lo generado se guarda en
# `generadas_lote` por lote_id.
.mts_corte_de_lote <- function(l, generadas) {
  fechas <- vapply(l$casos, function(c) substr(.mtf_txt(c$fecha_llamada), 1L, 10L), "")
  fechas <- sort(Filter(Negate(is.na), lapply(fechas, .mts_fecha)) |> unlist() |> as.Date(origin = "1970-01-01"))
  desde <- .mts_fecha(l$desde); hasta <- .mts_fecha(l$hasta)
  if (is.na(desde)) desde <- if (length(fechas)) fechas[[1]] else .mts_fecha(substr(.mtf_txt(l$creado_en), 1L, 10L))
  if (is.na(hasta)) hasta <- if (length(fechas)) fechas[[length(fechas)]] else desde
  if (is.na(desde) || is.na(hasta)) return(NULL)
  g <- generadas[[l$lote_id]]
  list(id = paste0("lote-", l$lote_id), desde = format(desde), hasta = format(max(desde, hasta)),
       creado_en = .mtf_txt(l$creado_en), generada = if (is.list(g) && length(g)) g else NULL,
       origen = "monitoreo", lote_id = l$lote_id)
}

# Las bases ya armadas de los lotes. Una supervisión por lote de antes (ADR 0125 A3, `supervision.<lote_id>`) no es
# una campaña aparte (decisión de Gonzalo, 2026-12-11): si construyó su Sheets, ese documento es la base del corte de
# su lote mientras el corte no tenga una propia. Solo se lee: no se copia a `generadas_lote`, así Monitoreo no lo ve
# dos veces (collection_supervision_documentos ya lo lista por la campaña de antes).
.mts_generadas_de_antes <- function(s, lotes, generadas) {
  for (l in lotes) {
    lote_id <- .mtf_txt(l$lote_id)
    if (!nzchar(lote_id) || (is.list(generadas[[lote_id]]) && length(generadas[[lote_id]]))) next
    campana <- paste0("supervision.", lote_id)
    id <- tryCatch(.mss_documento_guardado(s, campana), error = function(e) "")
    if (!nzchar(id)) next
    en <- .mtf_txt((((s$material_supervision_config %||% list())$por_campana %||% list())[[campana]] %||% list())$construida_en)
    generadas[[lote_id]] <- list(tipo = "sheets", spreadsheet_id = id, pestana = .mss_pestana(lote_id), lote_id = lote_id, en = en)
  }
  generadas
}

# Los cortes de una campaña: los que planeó Material y los que mandó Monitoreo por su cuenta, en orden de `desde`
# y con su nombre visible ("Corte I", ...) por ese orden.
.mts_todos <- function(s, campaign_id, cfg) {
  propios <- lapply(cfg$cortes, function(k) {
    # Un corte de Material sin base propia cuyo lote ya tenía la de una supervisión de antes la muestra igual.
    if (!(is.list(k$generada) && length(k$generada))) {
      lote <- .mts_lote_de(s, campaign_id, k$id)
      if (!is.null(lote)) k$generada <- .mts_generadas_de_antes(s, list(lote), list())[[.mtf_txt(lote$lote_id)]]
    }
    c(k, list(origen = "material", lote_id = NULL))
  })
  ids <- vapply(cfg$cortes, `[[`, "", "id")
  # Un lote de antes de la etapa 6 nombra la campaña de siempre ("telefonica.principal"); si esa no existe y esta es
  # la única telefónica, el lote es de esta.
  tels <- tryCatch(vapply(.mcamp_telefonica_entries(.mcamp_registry(s)), function(h) h$entry$id, ""), error = function(e) character(0))
  es_de_esta <- function(o) identical(o, campaign_id) ||
    (identical(o, .MONITOREO_SUPERVISION_CAMPANA_ORIGEN) && !(o %in% tels) && identical(tels, campaign_id))
  lotes <- Filter(function(l) es_de_esta(.mtf_txt(l$campana_origen)) && !(.mtf_txt(l$corte_id) %in% ids), .msup_lotes(s))
  generadas <- .mts_generadas_de_antes(s, lotes, cfg$generadas_lote %||% list())
  todos <- c(propios, Filter(Negate(is.null), lapply(lotes, .mts_corte_de_lote, generadas = generadas)))
  if (length(todos)) todos <- todos[order(vapply(todos, `[[`, "", "desde"), vapply(todos, `[[`, "", "id"))]
  lapply(seq_along(todos), function(i) c(todos[[i]], list(nombre = .mts_nombre(i))))
}

# El lote de un corte: el suyo propio si vino de Monitoreo; si no, el que Monitoreo publicó con su `corte_id`.
.mts_lote_del_corte <- function(s, campaign_id, k) {
  if (identical(k$origen, "monitoreo")) .msup_lote(s, k$lote_id) else .mts_lote_de(s, campaign_id, k$id)
}

.mts_fechas <- function(k) sprintf("del %s al %s", format(as.Date(k$desde), "%d-%m"), format(as.Date(k$hasta), "%d-%m"))

# El lote que Monitoreo publicó para un corte de una campaña: se cruza por campaña y `corte_id`, nunca por fechas.
.mts_lote_de <- function(s, campaign_id, corte_id) {
  Find(function(l) identical(.mtf_txt(l$corte_id), corte_id) && identical(.mtf_txt(l$campana_origen), campaign_id), .msup_lotes(s))
}

# Casos por motivo. Un motivo fuera de la lista es un lote que este Material no sabe leer: falla con su causa.
.mts_por_motivo <- function(casos) {
  motivo <- vapply(casos, function(c) .mtf_txt(c$motivo), "")
  fuera <- setdiff(unique(motivo), .MTS_MOTIVOS)
  if (length(fuera)) {
    stop(sprintf("El lote de Monitoreo trae motivos que Material no conoce: %s.", paste(fuera, collapse = ", ")), call. = FALSE)
  }
  as.list(stats::setNames(vapply(.MTS_MOTIVOS, function(m) sum(motivo == m), integer(1)), .MTS_MOTIVOS))
}

# Los sospechosos que una persona dejó fuera de la base de un corte. Solo los que siguen siendo sospechosos de su
# selección: si Monitoreo la rehace, una llave que ya no está o que entró por otro motivo deja de contar.
.mts_fuera <- function(cfg, k, lote) {
  if (is.null(lote)) return(character(0))
  sospechosos <- Filter(function(c) identical(.mtf_txt(c$motivo), "sospecha"), lote$casos)
  intersect(vapply(sospechosos, function(c) .mtf_txt(c$llave), ""), as.character(unlist(cfg$sin_supervisar[[k$id]])))
}

.mts_estado <- function(k, lote, hoy) {
  if (!is.null(k$generada)) return("generada")
  if (identical(k$origen, "monitoreo")) return("lista")
  if (hoy < as.Date(k$desde)) return("proximo")
  if (hoy <= as.Date(k$hasta)) return("en_curso")
  if (is.null(lote)) "esperando_monitoreo" else "lista"
}

# Días entre dos cortes seguidos que no cubre ninguno: las encuestas de esos días no se supervisan. Solo entre
# cortes (antes del primero y después del último no se sabe dónde empieza ni termina el campo).
.mts_avisos_huecos <- function(cortes) {
  # `cortes` trae su `nombre` (los de .mts_todos).
  out <- list()
  for (i in seq_len(max(0L, length(cortes) - 1L))) {
    fin <- as.Date(cortes[[i]]$hasta); ini <- as.Date(cortes[[i + 1L]]$desde)
    if (ini - fin <= 1) next
    d1 <- fin + 1L; d2 <- ini - 1L
    mes <- function(d) c("ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "set", "oct", "nov", "dic")[as.integer(format(d, "%m"))]
    dia <- function(d) as.integer(format(d, "%d"))
    # Como formatoFecha del front: "2 dic", "26 al 28 nov", "30 nov al 2 dic".
    dias <- if (d1 == d2) sprintf("del %d %s", dia(d1), mes(d1))
            else if (identical(mes(d1), mes(d2))) sprintf("del %d al %d %s", dia(d1), dia(d2), mes(d2))
            else sprintf("del %d %s al %d %s", dia(d1), mes(d1), dia(d2), mes(d2))
    out[[length(out) + 1L]] <- sprintf("Las encuestas %s no entran en ningún corte: quedan entre el %s y el %s.",
                                       dias, cortes[[i]]$nombre, cortes[[i + 1L]]$nombre)
  }
  out
}

.mts_publica <- function(s, campaign_id, cfg, hoy = Sys.Date()) {
  hoy <- as.Date(hoy)
  todos <- .mts_todos(s, campaign_id, cfg)
  cortes <- lapply(todos, function(k) {
    lote <- .mts_lote_del_corte(s, campaign_id, k)
    estado <- .mts_estado(k, lote, hoy)
    list(id = k$id, nombre = k$nombre, origen = k$origen, fechas = .mts_fechas(k), desde = k$desde, hasta = k$hasta,
         creado_en = k$creado_en, estado = estado, estado_texto = unname(.MTS_ESTADOS[[estado]]),
         casos = if (is.null(lote)) NA else length(lote$casos),
         por_motivo = if (is.null(lote)) NA else .mts_por_motivo(lote$casos),
         fuera = length(.mts_fuera(cfg, k, lote)),
         lote_id = if (is.null(lote)) NA else lote$lote_id,
         generada = k$generada %||% NA)
  })
  avisos <- if (cfg$descartados > 0L) {
    list(sprintf("%d %s guardado sin fechas válidas no se muestra.", cfg$descartados,
                 if (cfg$descartados == 1L) "corte" else "cortes"))
  } else list()
  avisos <- c(avisos, .mts_avisos_huecos(todos))
  list(ok = TRUE, campaign_id = campaign_id, schema = MATERIAL_TELEFONICA_SUPERVISION_SCHEMA, revision = cfg$revision,
       hoy = format(hoy), cortes = cortes, libro = cfg$libro, formulario = cfg$formulario, encuesta = cfg$encuesta,
       spreadsheet_id = if (nzchar(cfg$spreadsheet_id)) cfg$spreadsheet_id else NA,
       estados = as.list(.MTS_ESTADOS), avisos = avisos)
}

#' Los cortes de supervisión de una campaña telefónica, con su estado calculado a la fecha `hoy`.
#' @keywords internal
collection_telefonica_supervision_get <- function(sid, campaign_id = NULL, hoy = Sys.Date()) {
  s <- session_get(sid)
  hit <- .mtel_campana(s, campaign_id)
  .mts_publica(s, hit$entry$id, .mts_config(s, hit$entry$id), hoy)
}

# ---- Escritura --------------------------------------------------------------------------------------------

.mts_problema <- function(campo, problema, mensaje, indice = NULL) {
  c(list(campo = campo, problema = problema, mensaje = mensaje), if (!is.null(indice)) list(indice = indice))
}

# Valida los cortes pedidos y devuelve list(cortes, problemas). `nombres`: id → nombre visible de los guardados, para
# decir con cuál se cruza uno nuevo.
.mts_validar_cortes <- function(cortes, nombres = character(0)) {
  if (!is.list(cortes)) {
    return(list(cortes = list(), problemas = list(.mts_problema("cortes", "forma", "Los cortes llegan como una lista de fechas."))))
  }
  if (length(cortes) > .MTS_MAX_CORTES) {
    return(list(cortes = list(), problemas = list(.mts_problema("cortes", "demasiados",
                                                                 sprintf("Una campaña lleva hasta %d cortes.", .MTS_MAX_CORTES)))))
  }
  problemas <- list()
  validos <- list()
  for (i in seq_along(cortes)) {
    k <- cortes[[i]]
    desde <- .mts_fecha((k %||% list())$desde)
    hasta <- .mts_fecha((k %||% list())$hasta)
    if (is.na(desde) || is.na(hasta)) {
      problemas[[length(problemas) + 1L]] <- .mts_problema("cortes", "fecha_invalida", "Cada corte lleva sus dos fechas en AAAA-MM-DD.", i)
      next
    }
    if (hasta < desde) {
      problemas[[length(problemas) + 1L]] <- .mts_problema("cortes", "al_reves", "La fecha final va después de la inicial", i)
      next
    }
    validos[[length(validos) + 1L]] <- list(indice = i, desde = desde, hasta = hasta, id = paste0("corte-", format(desde)))
  }
  if (length(validos)) validos <- validos[order(vapply(validos, function(v) as.numeric(v$desde), 0))]
  # Cada encuesta va en un solo corte: dos cortes no comparten ningún día.
  for (a in seq_along(validos)) for (b in seq_along(validos)) {
    if (b <= a) next
    va <- validos[[a]]; vb <- validos[[b]]
    if (va$desde <= vb$hasta && vb$desde <= va$hasta) {
      # El que ya estaba guardado da el nombre; si los dos son nuevos, el orden de la lista pedida.
      otro <- if (vb$id %in% names(nombres) && !va$id %in% names(nombres)) vb else va
      nuevo <- if (identical(otro, va)) vb else va
      nombre <- if (otro$id %in% names(nombres)) nombres[[otro$id]] else .mts_nombre(match(otro$id, vapply(validos, `[[`, "", "id")))
      problemas[[length(problemas) + 1L]] <- .mts_problema(
        "cortes", "cruce", sprintf("Esas fechas se cruzan con el %s: cada encuesta va en un solo corte", nombre), nuevo$indice)
    }
  }
  list(cortes = validos, problemas = problemas)
}

.mts_validar_enlace <- function(x, campo, rotulo) {
  v <- .mtf_txt(x)
  if (!nzchar(v)) return(NULL)
  if (nchar(v) > .MTS_ENLACE_MAX || !grepl("^https?://[^[:space:]]+$", v)) {
    return(.mts_problema(campo, "enlace", sprintf("%s va como un enlace que empieza con https://.", rotulo)))
  }
  NULL
}

.mts_guardar <- function(sid, campaign_id, valor) {
  x <- .mts_almacen(session_get(sid))
  x$por_campana[[campaign_id]] <- valor
  session_set(sid, "material_telefonica_supervision", x)  # literal: el censo de session_schema.R la busca así
  invisible(TRUE)
}

# La forma guardada de una configuración leída (sin los campos derivados).
.mts_a_guardar <- function(cfg) {
  list(revision = cfg$revision, traslado_pendiente = cfg$traslado_pendiente,
       cortes = lapply(cfg$cortes, function(k) list(id = k$id, desde = k$desde, hasta = k$hasta, creado_en = k$creado_en,
                                                    generada = k$generada)),
       generadas_lote = cfg$generadas_lote %||% list(),
       sin_supervisar = cfg$sin_supervisar %||% list(),
       libro = cfg$libro, formulario = cfg$formulario, encuesta = cfg$encuesta, spreadsheet_id = cfg$spreadsheet_id,
       updated_at = .collection_now_iso())
}

#' Guarda los cortes (la lista entera), dónde va la base y los dos enlaces de la hoja Links.
#' @keywords internal
collection_telefonica_supervision_put <- function(sid, campaign_id = NULL, expected_revision = NULL, cortes = NULL, libro = NULL,
                                                  formulario = NULL, encuesta = NULL, hoy = Sys.Date()) {
  s <- session_get(sid)
  hit <- .mtel_campana(s, campaign_id)
  id <- hit$entry$id
  actual <- .mts_config(s, id)
  esperada <- suppressWarnings(as.integer(.mtf_txt(expected_revision)))
  if (is.na(esperada) || !identical(esperada, actual$revision)) {
    stop_api(409, "E_COLLECTION_TELEFONICA_SUPERVISION_STALE", "Los cortes cambiaron desde que se abrió la pantalla.",
             details = list(expected = if (is.na(esperada)) NULL else esperada, current = actual$revision))
  }
  problemas <- list()
  config_nueva <- actual
  if (!is.null(libro)) {
    l <- .mtf_txt(libro)
    if (l %in% .MTS_LIBROS) config_nueva$libro <- l
    else problemas[[length(problemas) + 1L]] <- .mts_problema("libro", "libro", "La base va dentro del libro de la ronda o en un libro aparte.")
  }
  for (campo in c("formulario", "encuesta")) {
    valor <- if (campo == "formulario") formulario else encuesta
    if (is.null(valor)) next
    p <- .mts_validar_enlace(valor, campo, if (campo == "formulario") "El formulario del supervisor" else "La encuesta")
    if (is.null(p)) config_nueva[[campo]] <- .mtf_txt(valor) else problemas[[length(problemas) + 1L]] <- p
  }
  if (!is.null(cortes)) {
    todos <- .mts_todos(s, id, actual)
    nombres <- stats::setNames(vapply(todos, `[[`, "", "nombre"), vapply(todos, `[[`, "", "id"))
    v <- .mts_validar_cortes(cortes, nombres)
    problemas <- c(problemas, v$problemas)
    if (!length(v$problemas)) {
      previos <- stats::setNames(actual$cortes, vapply(actual$cortes, `[[`, "", "id"))
      ids <- vapply(v$cortes, `[[`, "", "id")
      # Un corte que Monitoreo ya eligió o cuya base ya se generó no se borra ni cambia de fechas.
      for (k in actual$cortes) {
        p <- Find(function(x) identical(x$id, k$id), v$cortes)
        en_uso <- !is.null(k$generada) || !is.null(.mts_lote_de(s, id, k$id))
        if (en_uso && (is.null(p) || !identical(format(p$hasta), k$hasta))) {
          stop_api(409, "E_COLLECTION_TELEFONICA_SUPERVISION_CORTE_EN_USO",
                   sprintf("El %s ya tiene la selección de Monitoreo o su base: no se borra ni cambia de fechas.", nombres[[k$id]]),
                   details = list(corte = k$id))
        }
      }
      ahora <- .collection_now_iso()
      config_nueva$cortes <- lapply(v$cortes, function(x) {
        previo <- previos[[x$id]]
        list(id = x$id, desde = format(x$desde), hasta = format(x$hasta),
             creado_en = if (is.null(previo)) ahora else previo$creado_en,
             generada = if (is.null(previo) || !identical(previo$hasta, format(x$hasta))) NULL else previo$generada)
      })
    }
  }
  if (length(problemas)) {
    stop_api(422, "E_COLLECTION_TELEFONICA_SUPERVISION_INVALIDA", problemas[[1]]$mensaje, details = list(problemas = problemas))
  }
  config_nueva$revision <- actual$revision + 1L
  .mts_guardar(sid, id, .mts_a_guardar(config_nueva))
  collection_telefonica_supervision_get(sid, id, hoy)
}

# ---- Casos y base del supervisor --------------------------------------------------------------------------

.mts_corte <- function(s, campaign_id, cfg, corte) {
  id <- .mtf_txt(corte)
  todos <- .mts_todos(s, campaign_id, cfg)
  i <- match(id, vapply(todos, `[[`, "", "id"))
  if (is.na(i)) {
    stop_api(404, "E_COLLECTION_TELEFONICA_SUPERVISION_CORTE_NO_EXISTE", "Ese corte no existe en la campaña.",
             details = list(corte = id))
  }
  todos[[i]]
}

#' Los casos que Monitoreo eligió para un corte, con su motivo. Sin selección todavía, la lista vacía.
#' @keywords internal
collection_telefonica_supervision_casos <- function(sid, campaign_id = NULL, corte = NULL) {
  s <- session_get(sid)
  hit <- .mtel_campana(s, campaign_id)
  cfg <- .mts_config(s, hit$entry$id)
  k <- .mts_corte(s, hit$entry$id, cfg, corte)
  lote <- .mts_lote_del_corte(s, hit$entry$id, k)
  fuera <- .mts_fuera(cfg, k, lote)
  casos <- if (is.null(lote)) list() else lapply(lote$casos, function(c) list(
    supervisar = !(.mtf_txt(c$llave) %in% fuera),
    llave = c$llave, responsable = c$responsable, fecha = c$fecha_llamada, motivo = c$motivo,
    detalle = if (nzchar(.mtf_txt(c$detalle))) c$detalle else NA))
  list(ok = TRUE, campaign_id = hit$entry$id, corte = k$id, nombre = k$nombre, fechas = .mts_fechas(k),
       seleccionado = !is.null(lote), lote_id = if (is.null(lote)) NA else lote$lote_id, casos = casos,
       por_motivo = if (is.null(lote)) NA else .mts_por_motivo(lote$casos))
}

#' Elige qué sospechosos de un corte entran en la base del supervisor. Los de la selección aleatoria no se tocan,
#' porque dejarían de representar a su operador, y los marcados se quitan en Monitoreo.
#' @keywords internal
collection_telefonica_supervision_elegir <- function(sid, campaign_id = NULL, corte = NULL, llaves = NULL, supervisar = NULL) {
  s <- session_get(sid)
  hit <- .mtel_campana(s, campaign_id)
  id <- hit$entry$id
  cfg <- .mts_config(s, id)
  k <- .mts_corte(s, id, cfg, corte)
  lote <- .mts_lote_del_corte(s, id, k)
  if (is.null(lote)) {
    stop_api(409, "E_COLLECTION_TELEFONICA_SUPERVISION_SIN_SELECCION",
             sprintf("Monitoreo todavía no eligió los casos del %s.", k$nombre), details = list(corte = k$id))
  }
  # La pestaña ya sembrada en Sheets no se vuelve a escribir: la elección no llegaría al supervisor.
  if (identical(.mtf_txt(k$generada$tipo), "sheets")) {
    stop_api(409, "E_COLLECTION_TELEFONICA_SUPERVISION_CORTE_EN_USO",
             sprintf("La base del %s ya está en Sheets: el supervisor marca ahí los casos que no entran.", k$nombre),
             details = list(corte = k$id))
  }
  pedidas <- unique(as.character(unlist(llaves)))
  motivo <- stats::setNames(vapply(lote$casos, function(c) .mtf_txt(c$motivo), ""),
                            vapply(lote$casos, function(c) .mtf_txt(c$llave), ""))
  ajenas <- pedidas[!(pedidas %in% names(motivo)) | !(motivo[pedidas] %in% "sospecha")]
  if (!length(pedidas) || length(ajenas) || !is.logical(supervisar) || length(supervisar) != 1L || is.na(supervisar)) {
    mensaje <- if (length(ajenas)) sprintf("Solo se eligen casos sospechosos del corte: %s no lo es.", ajenas[[1]])
               else "Faltan los casos o si se supervisan."
    stop_api(422, "E_COLLECTION_TELEFONICA_SUPERVISION_INVALIDA", mensaje,
             details = list(problemas = list(.mts_problema("llaves", "llaves", mensaje))))
  }
  fuera <- .mts_fuera(cfg, k, lote)
  fuera <- if (supervisar) setdiff(fuera, pedidas) else union(fuera, pedidas)
  cfg$sin_supervisar[[k$id]] <- if (length(fuera)) as.list(fuera) else NULL
  .mts_guardar(sid, id, .mts_a_guardar(cfg))
  collection_telefonica_supervision_casos(sid, id, k$id)
}

# Lo que comparten el Excel y el Sheets de un corte: la campaña, el corte, su lote y las columnas.
.mts_contexto_base <- function(sid, campaign_id, corte) {
  s <- session_get(sid)
  hit <- .mtel_campana(s, campaign_id)
  cfg <- .mts_config(s, hit$entry$id)
  k <- .mts_corte(s, hit$entry$id, cfg, corte)
  lote <- .mts_lote_del_corte(s, hit$entry$id, k)
  if (is.null(lote)) {
    stop_api(409, "E_COLLECTION_TELEFONICA_SUPERVISION_SIN_SELECCION",
             sprintf("Monitoreo todavía no eligió los casos del %s: la base se arma con su selección.", k$nombre),
             details = list(corte = k$id))
  }
  fuera <- .mts_fuera(cfg, k, lote)
  lote$casos <- Filter(function(c) !(.mtf_txt(c$llave) %in% fuera), lote$casos)
  if (!length(lote$casos)) {
    stop_api(409, "E_COLLECTION_TELEFONICA_SUPERVISION_SIN_SELECCION",
             sprintf("Ningún caso del %s quedó elegido para supervisar.", k$nombre), details = list(corte = k$id))
  }
  col <- collection_supervision_columnas_get(sid, hit$entry$id)
  cb <- .msup_columnas_de_la_base(col, .mtsv_columna_del_codigo(s, hit$entry, col$llave, lote$casos))
  list(s = s, entry = hit$entry, id = hit$entry$id, name = hit$entry$name, cfg = cfg, k = k, lote = lote, col = col,
       fuera = length(fuera), cb = cb, pestana = paste("Supervisión", k$nombre))
}

.mts_links <- function(cfg) c(`Formulario del supervisor` = cfg$formulario, Encuesta = cfg$encuesta)

.mts_marcar_generada <- function(sid, campaign_id, corte_id, generada, spreadsheet_id = NULL) {
  cfg <- .mts_config(session_get(sid), campaign_id)
  if (startsWith(corte_id, "lote-")) {
    cfg$generadas_lote[[sub("^lote-", "", corte_id)]] <- generada
  } else {
    cfg$cortes <- lapply(cfg$cortes, function(k) { if (identical(k$id, corte_id)) k$generada <- generada; k })
  }
  if (!is.null(spreadsheet_id)) cfg$spreadsheet_id <- spreadsheet_id
  .mts_guardar(sid, campaign_id, .mts_a_guardar(cfg))
}

#' El Excel de la base del supervisor de un corte: una fila por caso elegido por Monitoreo.
#' @keywords internal
collection_telefonica_supervision_excel <- function(sid, campaign_id = NULL, corte = NULL) {
  x <- .mts_contexto_base(sid, campaign_id, corte)
  n <- length(x$lote$casos)
  valores <- .mts_valores_del_barrido(sid, x$s, x$entry, x$cb$barrido, x$lote$casos, x$cb$llave)
  completar <- setdiff(c(x$cb$barrido, x$cb$resultados), names(valores))
  leeme <- c(
    sprintf("Supervisión de %s, %s, encuestas %s", x$name, x$k$nombre, .mts_fechas(x$k)),
    sprintf("%d %s elegidos por Monitoreo: %s.", n, if (n == 1L) "caso" else "casos", x$lote$criterio),
    if (x$fuera) sprintf("%d %s de esa selección no %s en la base, por decisión tomada en Material de campo.", x$fuera,
                         if (x$fuera == 1L) "sospechoso" else "sospechosos", if (x$fuera == 1L) "entra" else "entran"),
    sprintf("%s, Enumerador y Fecha de la llamada salen de la selección de Monitoreo: no se cambian.", x$cb$llave),
    if (length(valores)) sprintf("%s %s con los datos %s.", paste(names(valores), collapse = ", "),
                                 if (length(valores) == 1L) "va" else "van", attr(valores, "origen")),
    if (length(completar)) sprintf("Las columnas en gris (%s) se completan desde el barrido y los resultados, buscando por %s.",
                                   paste(completar, collapse = ", "), x$cb$llave),
    sprintf("Las columnas en ámbar las llena el supervisor y Monitoreo lee tres: %s.",
            paste(names(MATERIAL_SUPERVISION_LECTURA), collapse = ", ")),
    # Los dos status se confunden: uno es de la llamada y el otro, de la encuesta.
    if ("Status de la supervisión" %in% x$cb$fijas) "Status de la supervisión es el resultado de la llamada del supervisor, con los mismos estados del barrido.",
    if ("Status final" %in% x$cb$fijas) sprintf("Status final dice cómo queda la encuesta: %s.", paste(MATERIAL_SUPERVISION_VEREDICTOS, collapse = ", "))
  )
  wb <- .msup_libro_excel(x$pestana, x$cb, x$lote$casos, listas = .msup_listas(x$col), leeme = leeme,
                          control = c(campaign_id = x$id, corte_id = x$k$id, desde = x$k$desde, hasta = x$k$hasta,
                                      lote_id = x$lote$lote_id),
                          links = .mts_links(x$cfg), fijos = .MTS_ENTRA, valores = valores)
  path <- tempfile(fileext = ".xlsx")
  openxlsx::saveWorkbook(wb, path, overwrite = TRUE)
  meta <- .register_output_file(sid, "supervision_base", path, detalle = x$k$nombre)
  generada <- list(tipo = "excel", file_id = meta$file_id, pestana = x$pestana, lote_id = x$lote$lote_id, en = .collection_now_iso())
  .mts_marcar_generada(sid, x$id, x$k$id, generada)
  entregable_respuesta(list(ok = TRUE, file_id = meta$file_id, filename = meta$original_name, size = meta$size, corte = x$k$id,
                            casos = n, columnas = as.list(x$cb$todas), generada = generada), meta)
}

#' La base del supervisor de un corte en Sheets: con el libro "dentro", una pestaña en el Sheets del barrido; con el
#' libro "aparte", en el documento de supervisión de la campaña. Una pestaña que ya existe no se toca.
#' @keywords internal
collection_telefonica_supervision_sheets <- function(sid, campaign_id = NULL, corte = NULL, enlace = NULL) {
  x <- .mts_contexto_base(sid, campaign_id, corte)
  barrido_id <- .mts_barrido_id(x$s)
  pedido <- .monitoreo_extract_spreadsheet_id(.mtf_txt(enlace))
  if (identical(x$cfg$libro, "dentro")) {
    .mba_frenar_escritura(x$s, "Con ese barrido, la base de supervisión va en un libro aparte.")
    if (nzchar(pedido) && !identical(pedido, barrido_id)) {
      stop_api(422, "E_COLLECTION_TELEFONICA_SUPERVISION_INVALIDA",
               "Con la base dentro del libro de la ronda, la pestaña va en el Sheets del barrido y no en otro documento.",
               details = list(problemas = list(.mts_problema("enlace", "libro_dentro", "La pestaña va en el Sheets del barrido."))))
    }
    id <- barrido_id
  } else {
    id <- if (nzchar(pedido)) pedido else x$cfg$spreadsheet_id
    if (!nzchar(id)) {
      stop_api(422, "E_COLLECTION_SUPERVISION_SHEETS_SIN_ENLACE", "Falta el enlace del Sheets de supervisión: un documento aparte del barrido.")
    }
    if (identical(id, barrido_id)) {
      stop_api(409, "E_COLLECTION_SUPERVISION_SHEETS_ES_BARRIDO",
               "Ese es el Sheets del barrido. Con la base en un libro aparte, la supervisión va en otro documento.",
               details = list(spreadsheet_id = id))
    }
  }
  hojas <- .mss_sembrar_base(x$s, x$id, x$lote, id, barrido_id, x$pestana, x$cb, .mss_google,
                             listas = .msup_listas(x$col), fijos = .MTS_ENTRA)
  links <- .mss_sembrar_links(id, .mts_links(x$cfg), .mss_google)
  if (!is.null(links)) hojas[[length(hojas) + 1L]] <- links
  generada <- list(tipo = "sheets", spreadsheet_id = id, pestana = x$pestana, lote_id = x$lote$lote_id, en = .collection_now_iso())
  .mts_marcar_generada(sid, x$id, x$k$id, generada, spreadsheet_id = if (identical(x$cfg$libro, "aparte")) id)
  list(ok = TRUE, campaign_id = x$id, corte = x$k$id, libro = x$cfg$libro, spreadsheet_id = id, url = .mss_url(id),
       pestana = x$pestana, hojas = hojas, generada = generada)
}

.mts_barrido_id <- function(s) {
  id <- .mtf_txt((s$material_telefonica_sheets %||% list())$spreadsheet_id)
  if (!nzchar(id)) {
    stop_api(409, "E_COLLECTION_SUPERVISION_SHEETS_SIN_BARRIDO",
             "Primero se construye el barrido en su Sheets (Telefónica, Barrido): la supervisión trae de ahí nombre y teléfono.")
  }
  id
}

# La carpeta a la que falta mover el documento de supervisión, o NULL si ya está movido.
.mts_traslado_pendiente <- function(x) {
  id <- .mtf_txt(x$cfg$traslado_pendiente$carpeta_id)
  if (nzchar(id)) id else NULL
}

#' "Generar y subir a Drive" de la base de un corte (ADR 0155 §3, etapa 7). Con el libro aparte y sin documento de
#' supervisión, lo crea como Sheets nuevo en la carpeta del estudio en Drive y siembra ahí la pestaña del corte; con
#' documento (creado o pegado) o con el libro dentro, siembra lo que falte como siempre, sin crear otro.
#' @keywords internal
collection_telefonica_supervision_sheets_generar <- function(sid, campaign_id = NULL, corte = NULL) {
  x <- .mts_contexto_base(sid, campaign_id, corte)  # sin selección de Monitoreo falla antes de crear nada
  .mts_barrido_id(x$s)
  if (!identical(x$cfg$libro, "aparte") || nzchar(x$cfg$spreadsheet_id)) {
    traslado <- .mts_traslado_pendiente(x)
    if (!is.null(traslado)) {
      # Un intento anterior creó el documento y no llegó a moverlo: se retoma el mismo, sin crear otro.
      .cdr_mover_a_carpeta(x$cfg$spreadsheet_id, traslado, .cdr_token_operativo("la base de supervisión"))
      cfg <- x$cfg; cfg$traslado_pendiente <- NULL
      .mts_guardar(sid, x$id, .mts_a_guardar(cfg))
    }
    return(c(collection_telefonica_supervision_sheets(sid, x$id, x$k$id), list(creado = FALSE, carpeta = NULL, avisos = list())))
  }
  token <- .cdr_token_operativo("la base de supervisión")
  carpeta <- .cdr_carpeta_del_estudio(x$s, token, recordada = (x$s$material_telefonica_sheets %||% list())$carpeta)
  doc <- .cdr_sheets_crear(sprintf("Base de supervisión de %s (%s)", x$name, carpeta$nombre), token)
  # Se recuerda apenas existe, antes del traslado y de sembrar, como el barrido: si el traslado falla, un segundo
  # intento retoma este documento (lo mueve y lo completa) y no crea otro.
  cfg <- x$cfg
  cfg$spreadsheet_id <- doc$spreadsheet_id
  cfg$traslado_pendiente <- list(carpeta_id = carpeta$id)
  .mts_guardar(sid, x$id, .mts_a_guardar(cfg))
  .cdr_mover_a_carpeta(doc$spreadsheet_id, carpeta$id, token)
  cfg$traslado_pendiente <- NULL
  .mts_guardar(sid, x$id, .mts_a_guardar(cfg))
  r <- collection_telefonica_supervision_sheets(sid, x$id, x$k$id)
  c(r, list(creado = TRUE, carpeta = carpeta, avisos = .cdr_sheets_quitar_hoja_inicial(doc$spreadsheet_id, doc$hoja_inicial)))
}

# ---- Para Monitoreo ---------------------------------------------------------------------------------------

#' Todos los cortes guardados, de todas las campañas telefónicas: Monitoreo resuelve aquí el `corte_id` que recibe.
#' @keywords internal
collection_telefonica_supervision_cortes <- function(s) {
  x <- .mts_almacen(s)
  unlist(lapply(names(x$por_campana), function(campana) {
    lapply(.mts_config(s, campana)$cortes, function(k) list(campana = campana, id = k$id, desde = k$desde, hasta = k$hasta))
  }), recursive = FALSE) %||% list()
}

# Las bases de corte construidas en Sheets, en la forma de collection_supervision_documentos() (Monitoreo las lee
# por lote_id y pestaña).
.mts_documentos <- function(s) {
  x <- .mts_almacen(s)
  out <- unlist(lapply(names(x$por_campana), function(campana) {
    cfg <- .mts_config(s, campana)
    de_lote <- lapply(names(cfg$generadas_lote), function(l) list(id = paste0("lote-", l), generada = cfg$generadas_lote[[l]]))
    lapply(c(cfg$cortes, de_lote), function(k) {
      g <- k$generada
      if (!is.list(g) || !identical(.mtf_txt(g$tipo), "sheets") || !nzchar(.mtf_txt(g$spreadsheet_id)) ||
          !nzchar(.mtf_txt(g$lote_id))) return(NULL)
      list(campaign_id = campana, corte_id = k$id, lote_id = .mtf_txt(g$lote_id), spreadsheet_id = .mtf_txt(g$spreadsheet_id),
           pestana = .mtf_txt(g$pestana), construida_en = .mtf_txt(g$en))
    })
  }), recursive = FALSE)
  Filter(Negate(is.null), out %||% list())
}
