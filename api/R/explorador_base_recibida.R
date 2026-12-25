# Explorar › "Recibida" y "Diferencias": la base tal como llegó y lo que la limpieza cambió en ella.
#
# Al cerrar la limpieza y al aplicar la codificación, la base que rige el estudio pasa a ser otra. Explorar llamaba
# "Cargada" a esa base, así que mostraba los datos ya corregidos y no quedaba dónde comprobar un cambio. Aquí se lee el
# par recibido (`estudio_base_recibida.R`) con la misma preparación que recibe cualquier base al cargarla.
#
# GET /api/validacion/v2/explorar/diferencias?var=  (X-Base-Nombre)
#   comparable      FALSE si la base no está cerrada o no se puede unir caso por caso con lo recibido.
#   n_recibidos, n_limpios, n_excluidos   casos.
#   variables       preguntas con algún valor distinto y en cuántos casos.
#   cambios         con `var`: caso, valor recibido, valor limpio y motivo de la decisión.
# Universo: los casos que siguen en la base limpia; los excluidos se cuentan aparte. Grano: caso.

.EXPLORAR_RECIBIDA_MEMO <- new.env(parent = emptyenv())
.EXPLORAR_DIFERENCIAS_MAX <- 500L

.explorar_memo_guardar <- function(clave, valor) {
  if (length(ls(.EXPLORAR_RECIBIDA_MEMO)) >= 12L) rm(list = ls(.EXPLORAR_RECIBIDA_MEMO), envir = .EXPLORAR_RECIBIDA_MEMO)
  assign(clave, valor, envir = .EXPLORAR_RECIBIDA_MEMO)
  valor
}

#' Datos e instrumento recibidos de una base, o NULL si lo recibido es lo que rige (o no se puede leer).
#' @keywords internal
.explorar_base_recibida <- function(sid, base_nombre) {
  s <- session_get(sid)
  base <- (s$estudio %||% list())$bases[[base_nombre]]
  if (is.null(base)) return(NULL)
  fid_datos <- calc_str(.estudio_base_recibida_fid(s, base, "data"), "")
  fid_form <- calc_str(.estudio_base_recibida_fid(s, base, "xlsform"), "")
  if (identical(fid_datos, calc_str(base$data_file_id, "")) && identical(fid_form, calc_str(base$xlsform_file_id, ""))) return(NULL)
  datos <- s$files[[fid_datos]]
  form <- s$files[[fid_form]]
  rutas <- c(calc_str(datos$path, ""), calc_str(form$path, ""))
  if (any(!nzchar(rutas)) || !all(file.exists(rutas))) return(NULL)
  clave <- digest::digest(list(rutas, as.numeric(file.mtime(rutas)), s$label_overrides, base$choice_code_mapping))
  memo <- .EXPLORAR_RECIBIDA_MEMO[[clave]]
  if (!is.null(memo)) return(memo)
  out <- tryCatch({
    inst <- base_variables_instrumento(rutas[2], base)
    crudo <- .pulso_read_data_file(rutas[1], calc_str(estudio_base_recibida_ext(base, datos), "xlsx"))
    norm <- normalize_data_for_xlsform(crudo, inst, choice_code_maps = .pulso_load_choice_maps(sid, base_nombre))
    list(data = reporte_data(base_variables_materializar(norm, base), instrumento = inst), instrumento = inst)
  }, error = function(e) NULL)
  if (is.null(out)) NULL else .explorar_memo_guardar(clave, out)
}

.explorar_texto <- function(x) {
  v <- if (inherits(x, c("Date", "POSIXt"))) format(x) else as.character(x)
  v <- trimws(v)
  v[is.na(v)] <- ""
  v
}

# Valores distintos entre dos columnas: "40" y "40.0" son el mismo.
.explorar_distintos <- function(a, b) {
  a <- .explorar_texto(a)
  b <- .explorar_texto(b)
  dif <- a != b
  if (any(dif)) {
    na <- suppressWarnings(as.numeric(a[dif]))
    nb <- suppressWarnings(as.numeric(b[dif]))
    dif[dif] <- !(!is.na(na) & !is.na(nb) & na == nb)
  }
  dif
}

#' Lo que la limpieza cambió, columna por columna, uniendo cada caso con su fila recibida.
#' @param recibida,limpia tablas con las mismas columnas.
#' @param filas fila recibida de cada caso de la limpia; NULL si no se guardó, y entonces solo se comparan bases con los
#'   mismos casos.
#' @keywords internal
.explorar_comparar <- function(recibida, limpia, filas = NULL) {
  if (!is.data.frame(recibida) || !is.data.frame(limpia)) return(NULL)
  if (is.null(filas) || length(filas) != nrow(limpia)) {
    if (nrow(recibida) != nrow(limpia)) return(NULL)
    filas <- seq_len(nrow(limpia))
  }
  filas <- as.integer(filas)
  if (anyNA(filas) || any(filas < 1L | filas > nrow(recibida))) return(NULL)
  comunes <- intersect(names(limpia), names(recibida))
  cambian <- lapply(stats::setNames(comunes, comunes), function(v) which(.explorar_distintos(recibida[[v]][filas], limpia[[v]])))
  list(filas = filas, cambian = Filter(length, cambian), n_excluidos = nrow(recibida) - length(unique(filas)))
}

# Motivo escrito de cada cambio: el de las decisiones de esa pregunta que dejan ese valor.
.explorar_motivos <- function(trace, var, valor_limpio) {
  if (!is.data.frame(trace) || !nrow(trace) || !all(c("target_variable", "rationale") %in% names(trace))) {
    return(rep("", length(valor_limpio)))
  }
  suyas <- trace[as.character(trace$target_variable) %in% var, , drop = FALSE]
  vapply(valor_limpio, function(v) {
    final <- if (nrow(suyas) > 1L) {
      deja <- .explorar_texto(suyas$to_value %||% "")
      iguales <- suyas[if (nzchar(v)) deja == v else !nzchar(deja), , drop = FALSE]
      if (nrow(iguales)) iguales else suyas
    } else suyas
    paste(unique(Filter(nzchar, .explorar_texto(final$rationale))), collapse = " ")
  }, character(1), USE.NAMES = FALSE)
}

.explorar_valor_rotulado <- function(valor, opciones) {
  vapply(valor, function(v) {
    et <- if (nzchar(v) && v %in% names(opciones)) trimws(opciones[[v]]) else ""
    if (!nzchar(et) || is.na(et) || identical(et, v)) v else sprintf("%s (código %s)", et, v)
  }, character(1), USE.NAMES = FALSE)
}

#' Diferencias entre la base recibida y la limpia
#' @keywords internal
explorar_diferencias <- function(sid, base_nombre, var = NULL) {
  s <- session_get(sid)
  base_nombre <- .resolve_base_nombre(s, base_nombre)
  scope <- validacion_scope_get(sid, base_nombre)
  salida <- list(ok = TRUE, base_nombre = base_nombre %||% NA_character_, comparable = FALSE, n_recibidos = 0L,
                 n_limpios = 0L, n_excluidos = 0L, variables = list(), cambios = list(), n_cambios = 0L)
  cierre <- calc_str((scope$limpieza_artifacts %||% list())$finalized_at, "")
  if (!nzchar(cierre)) return(salida)
  partida <- .limpieza_archivos_de_partida(sid, base_nombre)
  if (!isTRUE(partida$disponible)) return(salida)
  clave <- digest::digest(list("diferencias", sid, base_nombre, cierre, partida$data$path))
  leido <- .EXPLORAR_RECIBIDA_MEMO[[clave]]
  if (is.null(leido)) {
    inst <- leer_xlsform_limpieza(partida$xlsform$path, verbose = FALSE)
    recibida <- .limpieza_sin_columnas_internas(as.data.frame(
      read_validation_data_ast(path = partida$data$path, ext = partida$data_ext, instrumento = inst)$principal,
      check.names = FALSE))
    limpia <- (scope$limpieza_preview %||% list())$data_final
    filas <- attr(limpia, "filas_recibidas", exact = TRUE) %||% .limpieza_filas_recibidas(sid, base_nombre)
    limpia <- if (is.null(limpia)) recibida else .limpieza_sin_columnas_internas(as.data.frame(limpia, check.names = FALSE))
    leido <- .explorar_memo_guardar(clave, list(inst = inst, recibida = recibida, limpia = limpia,
                                                comparacion = .explorar_comparar(recibida, limpia, filas)))
  }
  comp <- leido$comparacion
  if (is.null(comp)) return(salida)
  # Solo las preguntas y columnas de la base: lo que Validación calcula para sí no es un dato recibido.
  propias <- comp$cambian[!grepl("^\\.|^_index$|^_parent_index$", names(comp$cambian))]
  salida$comparable <- TRUE
  salida$n_recibidos <- as.integer(nrow(leido$recibida))
  salida$n_limpios <- as.integer(nrow(leido$limpia))
  salida$n_excluidos <- as.integer(comp$n_excluidos)
  salida$variables <- lapply(names(propias), function(v) list(variable = v, n_casos = length(propias[[v]])))
  var <- calc_str(var, "")
  if (!nzchar(var) || is.null(propias[[var]])) return(salida)
  pos <- propias[[var]]
  salida$n_cambios <- length(pos)
  pos <- utils::head(pos, .EXPLORAR_DIFERENCIAS_MAX)
  antes <- .explorar_texto(leido$recibida[[var]][comp$filas[pos]])
  ahora <- .explorar_texto(leido$limpia[[var]][pos])
  motivos <- .explorar_motivos((scope$limpieza_preview$logs %||% list())$trace, var, ahora)
  opciones <- .cuf_etiquetas(leido$inst, var)$opciones
  numero <- validacion_columnas_contexto(scope, leido$inst, leido$recibida)$numero_encuesta
  caso <- if (is.list(numero)) .explorar_texto(leido$recibida[[numero$variable]][comp$filas[pos]]) else rep("", length(pos))
  sin_codigo <- !nzchar(caso)
  caso[sin_codigo] <- sprintf("Fila %d", comp$filas[pos][sin_codigo])
  antes <- .explorar_valor_rotulado(antes, opciones)
  ahora <- .explorar_valor_rotulado(ahora, opciones)
  salida$cambios <- lapply(seq_along(pos), function(i) list(
    fila = comp$filas[pos[i]], caso = caso[i], recibido = antes[i], limpio = ahora[i], motivo = motivos[i]))
  salida
}

mount_explorador_diferencias <- function(pr) {
  pr |>
    plumber::pr_get("/api/validacion/v2/explorar/diferencias", wrap_endpoint(function(req, res, var = NULL, ...) {
      sid <- session_header(req)
      base <- .get_base_nombre(req)
      .get_base_scope(sid, base)
      if (length(var) && nzchar(calc_str(var, ""))) base <- explorar_base_de_variables(sid, base, trimws(calc_str(var, "")))
      explorar_diferencias(sid, base, var)
    }))
}
