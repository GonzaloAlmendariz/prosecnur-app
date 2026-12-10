# Qué fuentes toca cada modo de sincronización.
#
# Por que vive aparte de router_monitoreo.R: el router esta congelado a
# crecimiento (agentic/manifest.json), asi que la regla va en archivo propio y
# el endpoint solo la llama.
#
# El defecto que repara. El frontend y el backend tenian cada uno su idea de
# que entra en el boton «Avance», y no coincidian:
#
#   frontend  (fuentesSincronizables.ts)  telefonico -> universo + barrido + Kobo
#   backend   (router_monitoreo.R)        cualquier familia -> solo SM y Kobo
#
# El backend filtraba `kind %in% c("surveymonkey", "kobo")` sin mirar la familia
# ni el rol, asi que **toda** hoja de Google se caia del avance. Medido en el
# estudio PDM Medios de Vida 2026 (2026-08-01): la fuente de Kobo tenia
# `last_read_at` del dia y la hoja de barrido seguia con `last_read_at` vacio
# despues de varias actualizaciones. Sin barrido no hay base telefonica, y el
# modelo entero queda en S/M: universo 0, brecha «S/M», «Sin base» en cada
# tarjeta.
#
# Falla en silencio y por eso costo encontrarlo: el sync devuelve `ok` y
# actualiza lo que si sincronizo, asi que la unica huella es un `last_read_at`
# que no avanza. El front ademas tiene un test que fija la regla correcta
# (`fuentesSincronizables.test.ts`), pero prueba su propia funcion y no el
# viaje completo, asi que la discrepancia nunca se veia.
#
# Esta funcion es el espejo en R de `fuentesSincronizables`. Si una cambia, la
# otra tiene que cambiar con ella: es un contrato entre las dos capas.

#' Fuentes que el modo «avance» debe leer, segun la familia del estudio.
#'
#' En telefonico el avance necesita las hojas del modelo —el universo dice a
#' quien hay que llamar y el barrido en que estado quedo cada caso— ademas de
#' la encuesta. En las demas familias el avance lo mueven las respuestas de
#' plataforma y las hojas no aportan.
#'
#' El `!nzchar(role)` de cada rama es deliberado, igual que en el frontend: una
#' fuente conectada antes de que el rol existiera no lo tiene guardado y no
#' puede quedar fuera del avance por una migracion.
# Los tres papeles del libro operativo de aulas. Coinciden con sus tres hojas y
# con quien las llena: quien agenda, quien supervisa campo y quien controla.
MONITOREO_AULAS_LIBRO_ROLES <- c("agendamiento", "parte_campo", "control")

#'
#' `candidatas` son todas las fuentes de la sesion y `datos` el snapshot.
#' Fuera de telefonico y de aulas, sus hojas de universo y de barrido entran
#' solo si cambiaron desde la ultima lectura (`cambio`, por defecto
#' `.monitoreo_hojas_que_cambiaron`). Sin esto, una columna nueva en el
#' universo (un corte de Avance › Por segmento) no llegaba nunca al corte.
#' `cambio = NULL` deja pasar las hojas que ya vienen elegidas: es lo que hace
#' el job, porque el endpoint ya decidio.
monitoreo_fuentes_avance <- function(sources = list(), family = "", candidatas = NULL, datos = NULL,
                                     cambio = .monitoreo_hojas_que_cambiaron) {
  family <- .monitoreo_scalar(family, "")
  elegidas <- Filter(function(src) {
    kind <- .monitoreo_scalar(src$kind, "")
    role <- .monitoreo_scalar(src$role, "")
    if (identical(family, "telefonico")) {
      if (identical(kind, "google_sheets")) {
        return(role %in% c("universo", "barrido") || !nzchar(role))
      }
      # Un formulario de control (auditoria) tiene asset de Kobo pero no son respuestas: no entra al avance.
      return(identical(kind, "kobo") && !identical(role, "auditoria") &&
        (identical(role, "respuestas") || !nzchar(role) ||
          nzchar(.monitoreo_scalar(src$asset_uid, ""))))
    }
    if (identical(family, "aulas_universitarias")) {
      # El libro operativo cuenta con cualquiera de sus tres roles; el libro
      # entero puede vivir en Drive como un Sheet de tres pestanas, y entonces
      # llega como `google_sheets` con el mismo rol.
      if (kind %in% c("aulas_libro", "google_sheets")) {
        return(role %in% MONITOREO_AULAS_LIBRO_ROLES || !nzchar(role))
      }
      return(kind %in% c("kobo", "surveymonkey") &&
        (identical(role, "respuestas") || !nzchar(role)))
    }
    kind %in% c("surveymonkey", "kobo") &&
      (identical(role, "respuestas") || !nzchar(role))
  }, sources)
  hojas <- .monitoreo_hojas_de_marco(candidatas, elegidas, family)
  if (length(hojas) && is.function(cambio)) hojas <- cambio(hojas, datos)
  c(elegidas, hojas)
}

#' Fuentes que lee el job de un Actualizar de avance: la regla de siempre mas
#' las hojas de marco que el endpoint ya eligio por haber cambiado.
#' @keywords internal
monitoreo_fuentes_avance_del_job <- function(sources = list(), family = "") {
  monitoreo_fuentes_avance(sources, family, candidatas = sources, cambio = NULL)
}

# Hojas de universo y de barrido activas que la regla de siempre no trae. En
# telefonico y en aulas ya entran siempre, asi que no se agregan.
.monitoreo_hojas_de_marco <- function(candidatas = NULL, elegidas = list(), family = "") {
  if (!length(candidatas) || family %in% c("telefonico", "aulas_universitarias")) return(list())
  ya <- vapply(elegidas, function(src) .monitoreo_scalar(src$id, ""), character(1))
  Filter(function(src) {
    identical(.monitoreo_scalar(src$kind, ""), "google_sheets") &&
      .monitoreo_scalar(src$role, "") %in% c("universo", "barrido") &&
      .monitoreo_bool(src$enabled, TRUE) &&
      !.monitoreo_scalar(src$id, "") %in% ya
  }, candidatas)
}

# Columnas que el snapshot trae de una fuente: las que no son NA en sus filas.
# Una celda vacia de Sheets llega como "", y las filas de otras fuentes como NA.
.monitoreo_columnas_de_fuente <- function(datos, source_id) {
  if (!is.data.frame(datos) || !nrow(datos) || !".source_id" %in% names(datos)) return(character(0))
  filas <- which(as.character(datos$.source_id) == source_id)
  if (!length(filas)) return(character(0))
  propias <- vapply(datos, function(col) any(!is.na(col[filas])), logical(1))
  setdiff(names(datos)[propias], grep("^(\\.|dim_)", names(datos), value = TRUE))
}

#' Hojas de marco que cambiaron desde la ultima lectura.
#'
#' Primero pregunta a Drive la fecha de modificacion del archivo (una vez por
#' archivo). Si Drive no responde (la API puede no estar habilitada en el
#' proyecto de Google de la conexion), lee la fila de titulos de cada pestana y
#' relee la que trae una columna que el corte no tiene. Eso cubre una columna
#' nueva o renombrada; un valor corregido sin columna nueva se trae desde el
#' menu de Actualizar. Una hoja nunca leida entra siempre; una que no se puede
#' comprobar queda fuera y el avance sigue.
#' @keywords internal
.monitoreo_hojas_que_cambiaron <- function(hojas, datos = NULL, modificado = .monitoreo_drive_modificado,
                                           cabeceras = .monitoreo_sheets_cabeceras) {
  if (!length(hojas)) return(list())
  ids <- vapply(hojas, function(src) .monitoreo_scalar(src$sheet_binding$spreadsheet_id, ""), character(1))
  entra <- rep(FALSE, length(hojas))
  for (id in unique(ids[nzchar(ids)])) {
    idx <- which(ids == id)
    leidas <- lapply(hojas[idx], function(src) .monitoreo_fecha_iso_utc(src$sheet_binding$last_read_at))
    sin_corte <- vapply(seq_along(idx), function(k) {
      is.na(leidas[[k]]) || !length(.monitoreo_columnas_de_fuente(datos, .monitoreo_scalar(hojas[[idx[k]]]$id, "")))
    }, logical(1))
    entra[idx[sin_corte]] <- TRUE
    resto <- idx[!sin_corte]
    if (!length(resto)) next
    fecha <- tryCatch(modificado(id), error = function(e) {
      message(sprintf("[monitoreo] Drive no informa la fecha de %s (%s); se comparan los titulos de sus pestanas.", id, conditionMessage(e)))
      as.POSIXct(NA)
    })
    if (!is.na(fecha)) {
      entra[resto] <- vapply(resto, function(i) isTRUE(fecha > .monitoreo_fecha_iso_utc(hojas[[i]]$sheet_binding$last_read_at)), logical(1))
      next
    }
    titulos <- tryCatch(cabeceras(id, hojas[resto]), error = function(e) {
      message(sprintf("[monitoreo] no se pudieron leer los titulos de %s: %s", id, conditionMessage(e)))
      NULL
    })
    if (is.null(titulos)) next
    entra[resto] <- vapply(seq_along(resto), function(k) {
      src <- hojas[[resto[k]]]
      length(setdiff(titulos[[k]] %||% character(0), .monitoreo_columnas_de_fuente(datos, .monitoreo_scalar(src$id, "")))) > 0L
    }, logical(1))
  }
  hojas[entra]
}

# Titulos de cada pestana, en el orden de `hojas`, con una sola consulta por
# archivo. Pasan por la misma conversion que la lectura completa, asi que los
# nombres coinciden con las columnas del snapshot.
.monitoreo_sheets_cabeceras <- function(spreadsheet_id, hojas) {
  filas <- vapply(hojas, function(src) .monitoreo_int(src$sheet_binding$header_row, 1L), integer(1))
  rangos <- vapply(seq_along(hojas), function(k) {
    sprintf("%s!%d:%d", .monitoreo_sheets_quote_sheet(hojas[[k]]$sheet_binding$sheet_name), filas[[k]], filas[[k]])
  }, character(1))
  url <- paste0(.monitoreo_sheets_api_base(spreadsheet_id), "/values:batchGet?",
                paste0("ranges=", vapply(rangos, utils::URLencode, character(1), reserved = TRUE), collapse = "&"))
  rangos_leidos <- .monitoreo_google_api(url)$valueRanges %||% list()
  lapply(rangos_leidos, function(vr) {
    valores <- vr$values %||% list()
    if (!length(valores)) return(character(0))
    # Con solo la fila de titulos la conversion arma un data.frame vacio que
    # cambia los espacios por puntos; una fila de relleno la lleva por el mismo
    # camino que la lectura completa.
    relleno <- list(as.list(rep("", length(valores[[1]]))))
    nombres <- names(monitoreo_sheets_bloques_dataframe(c(valores[1], relleno), 1L))
    nombres[nzchar(trimws(nombres))]
  })
}

# Fecha de la ultima modificacion de un archivo de Drive (POSIXct en UTC).
# Usa el permiso `drive.metadata.readonly` que ya pide la conexion de Sheets.
.monitoreo_drive_modificado <- function(file_id) {
  url <- paste0(
    "https://www.googleapis.com/drive/v3/files/",
    utils::URLencode(.monitoreo_extract_spreadsheet_id(file_id), reserved = TRUE),
    "?fields=modifiedTime&supportsAllDrives=true"
  )
  .monitoreo_fecha_iso_utc(.monitoreo_google_api(url)$modifiedTime)
}

.monitoreo_fecha_iso_utc <- function(x) {
  x <- .monitoreo_scalar(x, "")
  if (!nzchar(x)) return(as.POSIXct(NA))
  x <- sub("Z$", "+0000", sub("\\.[0-9]+", "", x))
  x <- sub("([+-][0-9]{2}):([0-9]{2})$", "\\1\\2", x)
  as.POSIXct(x, format = "%Y-%m-%dT%H:%M:%S%z", tz = "UTC")
}

#' Familia declarada por la configuracion de monitoreo de la sesion.
#'
#' Se normaliza a proposito: `monitoreo_normalize_profile` reasigna a
#' «acreditacion» cualquier familia que no reconozca, y el filtro tiene que
#' decidir con la misma familia con la que despues se calculan los reportes.
monitoreo_config_family <- function(config = list()) {
  profile <- monitoreo_normalize_profile((config %||% list())$monitoreo_profile %||% list())
  .monitoreo_scalar(profile$family, "")
}
