# Validación: revisar las reglas del formulario y las propias, ver los
# hallazgos y resolverlos.

.PQ_TIPOS_REGLA <- c(required = "obligatoria", skip = "salto", constraint = "restriccion", catalog = "lista", range = "rango", calculate = "calculo",
                     duplicate = "unica", choice_filter = "filtro", repeat_length = "repeticiones")

.pq_paquete <- function(estudio, reglas = list()) {
  inst <- .pq_inst(estudio, "limpieza")
  clave <- paste("reglas", basename(.pq_ruta(estudio)))
  if (is.null(.pq_cache[[clave]])) {
    b <- .pq_motor(build_validation_bundle(inst, reglas_custom = list(), incluir = list(required = TRUE, other = TRUE, relevant = TRUE,
      constraint = TRUE, calculate = TRUE, choice_filter = TRUE, repeat_min1 = FALSE, tiempo_ventana = FALSE)))
    # Nombre legible y estable para cada regla del formulario.
    usados <- character()
    b$rules <- lapply(b$rules, function(r) {
      tipo <- .PQ_TIPOS_REGLA[as.character(r$tipo_regla)]
      if (is.na(tipo)) tipo <- as.character(r$tipo_regla)
      id <- .pq_id_unico(.pq_id(paste0(r$primary_var %||% "regla", "_", tipo)), usados)
      usados <<- c(usados, id)
      r$id <- id
      r
    })
    .pq_cache[[clave]] <- b
  }
  b <- .pq_cache[[clave]]
  ids <- vapply(b$rules, function(r) r$id, "")
  if (length(reglas)) {
    choca <- intersect(names(reglas), ids)
    for (i in choca) { k <- match(i, names(reglas)); reglas[[k]]$id <- paste0(i, "_propia"); names(reglas)[k] <- paste0(i, "_propia") }
    b$rules <- c(unname(reglas), b$rules)
  }
  b
}

.pq_contexto <- function(estudio) {
  d <- estudio$datos
  d[[.LIMPIEZA_COL_FILA_ORIGEN]] <- estudio$filas
  if (!length(estudio$secciones)) return(d)
  # Con secciones repetibles, sus reglas se revisan junto con la base.
  if (!"_index" %in% names(d)) d[["_index"]] <- estudio$filas
  hijas <- lapply(estudio$secciones, function(h) {
    if ("_parent_index" %in% names(h)) h[h[["_parent_index"]] %in% d[["_index"]], , drop = FALSE] else h
  })
  inst <- .pq_inst(estudio, "limpieza")
  .pq_motor({
    lx <- lector_limpieza(archivo = NULL, hoja_principal = "principal", repeats_count_map = .repeats_count_map_from_instrumento(inst),
                          warn = FALSE, hojas_override = c(list(principal = d), hijas))
    x <- .finalize_multitable_data_ctx(lx, instrumento = inst, source = "multibase_repeats")
    for (t in intersect(c("principal"), names(x$tables))) x$tables[[t]][[.LIMPIEZA_COL_FILA_ORIGEN]] <- estudio$filas
    x$principal <- x$tables$principal
    x
  })
}

#' @export
revisar_reglas <- function(estudio, reglas = NULL, omitir = NULL) {
  e <- .pq_estudio(estudio)
  if (!is.null(reglas)) e$reglas <- if (inherits(reglas, "pq_regla")) list(reglas) else reglas
  if (!is.null(omitir)) e$omitidas <- as.character(omitir)
  b <- .pq_paquete(e, .pq_reglas_motor(e, e$reglas))
  ids <- vapply(b$rules, function(r) r$id, "")
  malas <- setdiff(e$omitidas, ids)
  if (length(malas)) .pq_error("`omitir` nombra reglas que no existen: ", .pq_lista(malas), ". Usa tabla_reglas() para ver los nombres.")
  b$rules <- b$rules[!ids %in% e$omitidas]
  if (!length(b$rules)) .pq_error("No hay reglas que revisar.")
  b$plan <- .pq_motor(compile_rules_to_plan(b$rules))
  e$revision <- .pq_motor(evaluate_validation_bundle(b, .pq_contexto(e), compatibility = validation_profile_for_base()))
  sin <- e$revision$resumen$estado_dinamico %in% c("incorrecta_ejecucion", "incorrecta_estructura", "desalineada")
  if (any(sin)) .pq_aviso("No se pudieron evaluar ", .pq_plural(sum(sin), "regla", "reglas"), ": ", .pq_lista(e$revision$resumen$id_regla[sin]), ".")
  e
}

.pq_revisado <- function(estudio) {
  e <- .pq_estudio(estudio)
  if (is.null(e$revision)) .pq_error("Este estudio no tiene reglas revisadas. Usa antes revisar_reglas(estudio).")
  e
}

.pq_nombre_regla <- function(x) {
  x <- .pq_texto_motor(sub("^\\[[^]]*\\] *", "", x))
  x <- sub("^Salto \u00b7 (.*) - (no debe|debe) responderse$", "\\1 \\2 responderse por el salto", x)
  x <- sub("^Consistencia \u00b7 (.*)$", "\\1 no cumple la restricción del formulario", x)
  gsub(" *\u00b7 *", ": ", x)
}

.pq_severidad <- function(estudio) {
  r <- estudio$revision$bundle$rules
  s <- vapply(r, function(x) as.character(x$severidad), "")
  stats::setNames(ifelse(s == "error", "inconsistencia", "revisar"), vapply(r, function(x) x$id, ""))
}

#' @export
tabla_reglas <- function(estudio) {
  e <- .pq_estudio(estudio)
  b <- if (is.null(e$revision)) .pq_paquete(e, .pq_reglas_motor(e, e$reglas)) else e$revision$bundle
  r <- b$rules
  casos <- if (is.null(e$revision)) rep(NA_integer_, length(r)) else as.integer(e$revision$resumen$n_inconsistencias[match(vapply(r, function(x) x$id, ""), e$revision$resumen$id_regla)])
  .pq_tabla(
    regla = vapply(r, function(x) x$id, ""),
    variable = vapply(r, function(x) as.character(x$primary_var %||% ""), ""),
    revisa = vapply(r, function(x) .pq_nombre_regla(x$nombre), ""),
    origen = ifelse(vapply(r, function(x) identical(as.character(x$fuente), "custom"), NA), "propia", "formulario"),
    gravedad = ifelse(vapply(r, function(x) as.character(x$severidad), "") == "error", "inconsistencia", "revisar"),
    casos = casos
  )
}

.pq_casos_de <- function(estudio, regla) {
  regla <- .pq_texto(regla, "regla")
  ids <- estudio$revision$resumen$id_regla
  if (!regla %in% ids) {
    p <- utils::head(.pq_parecidas(regla, ids), 3L)
    .pq_error("No existe la regla \"", regla, "\".", if (length(p)) paste0(" Parecidas: ", .pq_lista(p), "."), " Usa tabla_reglas() para ver los nombres.")
  }
  m <- .limpieza_rule_case_map(estudio$revision, regla)
  if (!identical(m$table, "principal")) return(structure(integer(), seccion = m))
  estudio$revision$datos_tablas$principal[[.LIMPIEZA_COL_FILA_ORIGEN]][m$row_idx]
}

# Un caso queda resuelto si se decidió sobre la regla, si se cambió una de sus
# variables o si el caso salió de la base.
.pq_resueltos <- function(estudio, regla) {
  r <- Filter(function(x) identical(x$id, regla), estudio$revision$bundle$rules)
  v <- if (length(r)) r[[1]]$variables
  unique(unlist(lapply(estudio$decisiones, function(d) {
    if (identical(d$regla, regla) || d$accion %in% c("excluir", "filtrar") || any(d$variables %in% v)) d$casos
  })))
}

#' @export
tabla_hallazgos <- function(estudio) {
  e <- .pq_revisado(estudio)
  r <- as.data.frame(e$revision$resumen)
  r <- r[!is.na(r$n_inconsistencias) & r$n_inconsistencias > 0, , drop = FALSE]
  pend <- vapply(r$id_regla, function(i) length(setdiff(.pq_casos_de(e, i), .pq_resueltos(e, i))), 1L)
  de_seccion <- !r$tabla %in% "principal"
  pend[de_seccion] <- r$n_inconsistencias[de_seccion]
  .pq_tabla(regla = r$id_regla, variable = r$variable_1, hallazgo = .pq_nombre_regla(r$nombre_regla), gravedad = unname(.pq_severidad(e)[r$id_regla]),
            casos = as.integer(r$n_inconsistencias), pendientes = unname(as.integer(pend)))
}

#' @export
tabla_casos <- function(estudio, regla) {
  e <- .pq_revisado(estudio)
  if (missing(regla)) .pq_error("Falta `regla`: su nombre, como aparece en tabla_hallazgos().")
  filas <- .pq_casos_de(e, regla)
  m <- attr(filas, "seccion")
  d <- if (is.null(m)) e$revision$datos_tablas$principal else e$revision$datos_tablas[[m$table]]
  pos <- if (is.null(m)) match(filas, d[[.LIMPIEZA_COL_FILA_ORIGEN]]) else m$row_idx
  regla_m <- Filter(function(r) identical(r$id, regla), e$revision$bundle$rules)[[1]]
  v <- unique(c(regla_m$primary_var, regla_m$variables))
  v <- v[v %in% names(d)]
  id <- if (is.null(m)) utils::head(.pq_columnas_id(e), 1L)
  x <- .pq_tabla(caso = if (is.null(m)) filas else pos)
  for (k in unique(c(id, v))) x[[k]] <- as.vector(d[[k]])[pos]
  if (is.null(m)) x$resuelto <- filas %in% .pq_resueltos(e, regla)
  x
}

#' @export
tabla_numericas <- function(estudio, variables = NULL) {
  e <- .pq_estudio(estudio)
  if (is.null(variables)) variables <- .pq_encuesta(e)$name[.pq_encuesta(e)$type %in% c("integer", "decimal", "range")]
  else .pq_variables(e, variables)
  filas <- lapply(variables, function(v) {
    x <- suppressWarnings(as.numeric(as.character(e$datos[[v]])))
    n <- sum(!is.na(x))
    q <- if (n) stats::quantile(x, c(0, .25, .5, .75, 1), na.rm = TRUE, names = FALSE) else rep(NA_real_, 5)
    .pq_tabla(variable = v, base = n, vacios = length(x) - n, minimo = q[1], cuartil_1 = q[2], mediana = q[3], promedio = if (n) mean(x, na.rm = TRUE) else NA_real_,
              cuartil_3 = q[4], maximo = q[5], desviacion = stats::sd(x, na.rm = TRUE))
  })
  do.call(rbind, filas) %||% .pq_tabla(variable = character(), base = integer())
}

#' @export
tabla_sugerencias <- function(estudio) {
  e <- .pq_estudio(estudio)
  i <- .pq_inst(e, "limpieza")
  s <- .pq_motor(validacion_detector_consistencia(e$datos, i$survey %||% i$survey_raw, i$choices %||% i$choices_raw, fila_origen = e$filas))$sugerencias
  .pq_tabla(
    variables = vapply(s, function(x) .pq_lista(unlist(lapply(x$variables, `[[`, "variable"))), ""),
    sugerencia = vapply(s, function(x) .pq_texto_motor(as.character(x$titulo %||% "")), ""),
    detalle = vapply(s, function(x) .pq_texto_motor(as.character(x$texto %||% "")), "")
  )
}

# --- Decisiones ---------------------------------------------------------------

.pq_registrar <- function(estudio, regla, accion, variables, casos, celdas, valor, motivo) {
  estudio$decisiones[[length(estudio$decisiones) + 1L]] <- list(regla = regla, accion = accion, variables = variables, casos = casos,
                                                                celdas = as.integer(celdas), valor = valor, motivo = motivo)
  estudio
}

# Casos de una decisión: los que se nombran, los que marcó la regla, o los que
# marcó la regla y además se nombran.
.pq_alcance <- function(estudio, regla, casos, todos = FALSE) {
  if (is.null(regla) && is.null(casos)) {
    if (todos) return(seq_len(nrow(estudio$datos)))
    .pq_error("Indica los casos: `regla`, con el nombre de la regla que los marcó, o `casos`, con sus números de fila.")
  }
  pos <- if (!is.null(casos)) .pq_filas(estudio, casos)
  if (!is.null(regla)) {
    .pq_revisado(estudio)
    marcados <- .pq_casos_de(estudio, regla)
    if (!is.null(attr(marcados, "seccion"))) .pq_error("La regla \"", regla, "\" es de una sección repetible: lee la sección como estudio con leer_estudio(seccion = \"", attr(marcados, "seccion")$table, "\").")
    if (is.null(casos)) {
      if (!length(marcados)) .pq_error("La regla \"", regla, "\" no marcó casos.")
      pos <- match(marcados, estudio$filas)
      pos <- pos[!is.na(pos)]
      if (!length(pos)) .pq_error("Los casos de la regla \"", regla, "\" ya no están en la base.")
    } else if (length(fuera <- setdiff(estudio$filas[pos], marcados))) {
      .pq_error("La regla \"", regla, "\" no marcó ", if (length(fuera) == 1L) "el caso " else "los casos ", .pq_lista(fuera), ".")
    }
  }
  pos
}

.pq_decidir <- function(estudio, variables, accion, params, regla, casos, motivo, valor = "", todos = FALSE) {
  e <- estudio
  motivo <- .pq_motivo(motivo)
  pos <- .pq_alcance(e, regla, casos, todos)
  antes <- e$datos
  d <- antes
  d[[.LIMPIEZA_COL_FILA_ORIGEN]] <- e$filas
  ids <- .limpieza_make_case_ids(d, "principal")[pos]
  decisiones <- lapply(if (length(variables)) variables else NA_character_, function(v) .limpieza_validate_decision(list(
    id = "d1", source_id = regla %||% "manual", source_type = "custom_rule", target_case_ids = as.list(ids), target_variable = v,
    action_type = accion, action_params = params, rationale = motivo, status = "ready")))
  r <- .pq_motor(.limpieza_apply_decisions_to_data(d, list(evaluacion = e$revision), decisiones, .pq_inst(e, "limpieza")))
  if (length(r$warnings)) .pq_error(paste(.pq_texto_motor(r$warnings), collapse = " "))
  casos_fila <- e$filas[pos]
  e$datos <- as.data.frame(r$data, check.names = FALSE)
  e$filas <- as.integer(r$filas)
  celdas <- if (accion == "exclude_cases") 0L else sum(vapply(variables, function(v) {
    a <- as.character(antes[[v]]); b <- as.character(e$datos[[v]]); a[is.na(a)] <- ""; b[is.na(b)] <- ""; sum(a != b)
  }, 1L))
  nombre <- c(exclude_cases = "excluir", set_value = "corregir", nullify_fields = "vaciar", recode_map = "recodificar", adjust_select_multiple = "ajustar opciones")[[accion]]
  if (accion != "exclude_cases" && !celdas) .pq_aviso("Ningún valor cambió.")
  viejas <- if (celdas) .pq_desactualizadas(e, variables)
  if (length(viejas)) .pq_aviso(.pq_lista(viejas), if (length(viejas) == 1L) " se creó" else " se crearon", " antes de este cambio y no lo recoge",
                                if (length(viejas) > 1L) "n", ". Las correcciones van antes de crear variables, codificar o calcular indicadores.")
  .pq_registrar(e, regla %||% "", nombre, variables, casos_fila, celdas, valor, motivo)
}

#' @export
aceptar_casos <- function(estudio, regla, casos = NULL, motivo) {
  e <- .pq_revisado(estudio)
  if (missing(regla)) .pq_error("Falta `regla`: el nombre de la regla cuyos casos se dan por revisados.")
  motivo <- .pq_motivo(motivo)
  pos <- .pq_alcance(e, regla, casos)
  .pq_registrar(e, regla, "aceptar", character(), e$filas[pos], 0L, "", motivo)
}

#' @export
corregir_valores <- function(estudio, variables, valor, regla = NULL, casos = NULL, motivo) {
  e <- .pq_estudio(estudio)
  variables <- .pq_variables(e, variables)
  if (missing(valor) || length(valor) != 1L || is.na(valor)) .pq_error("`valor` es el valor nuevo. Para dejar la celda vacía usa vaciar_valores().")
  for (v in variables) {
    t <- .pq_tipo(e, v)
    if (length(.pq_opciones(e, v))) valor <- if (grepl("multiple", t)) paste(.pq_codigos(e, v, strsplit(as.character(valor), "\\s+")[[1]], "valor"), collapse = " ") else .pq_codigos(e, v, valor, "valor")
    else if (t %in% c("integer", "decimal") && is.na(suppressWarnings(as.numeric(valor)))) .pq_error("\"", v, "\" es numérica: `valor` debe ser un número.")
  }
  .pq_decidir(e, variables, "set_value", list(value = valor), regla, casos, motivo, as.character(valor))
}

#' @export
vaciar_valores <- function(estudio, variables, regla = NULL, casos = NULL, motivo) {
  e <- .pq_estudio(estudio)
  .pq_decidir(e, .pq_variables(e, variables), "nullify_fields", list(), regla, casos, motivo, "vacío")
}

#' @export
recodificar_valores <- function(estudio, variables, codigos, regla = NULL, casos = NULL, motivo) {
  e <- .pq_estudio(estudio)
  variables <- .pq_variables(e, variables)
  if (missing(codigos) || is.null(names(codigos)) || any(!nzchar(names(codigos)))) .pq_error("`codigos` dice qué cambia por qué: c(\"9\" = \"99\") cambia el 9 por 99.")
  for (v in variables) if (length(.pq_opciones(e, v))) .pq_codigos(e, v, unname(codigos))
  .pq_decidir(e, variables, "recode_map", list(recode_map = as.list(vapply(codigos, as.character, ""))), regla, casos, motivo,
              paste(names(codigos), "por", codigos, collapse = ", "), todos = TRUE)
}

#' @export
ajustar_opciones <- function(estudio, variables, agregar = NULL, quitar = NULL, regla = NULL, casos = NULL, motivo) {
  e <- .pq_estudio(estudio)
  variables <- .pq_variables(e, variables)
  if (is.null(agregar) && is.null(quitar)) .pq_error("Indica `agregar`, `quitar` o los dos, con los códigos de las opciones.")
  no <- variables[!grepl("^select_multiple", .pq_tipo(e, variables))]
  if (length(no)) .pq_error(.pq_lista(no), " no admite varias respuestas. Usa corregir_valores().")
  a <- if (!is.null(agregar)) .pq_codigos(e, variables[1], agregar, "agregar")
  q <- if (!is.null(quitar)) .pq_codigos(e, variables[1], quitar, "quitar", libres = TRUE)
  .pq_decidir(e, variables, "adjust_select_multiple", list(add_codes = as.list(a), remove_codes = as.list(q)), regla, casos, motivo,
              paste(c(if (length(a)) paste("agregar", .pq_lista(a)), if (length(q)) paste("quitar", .pq_lista(q))), collapse = ", "))
}

#' @export
excluir_casos <- function(estudio, regla = NULL, casos = NULL, motivo) {
  e <- .pq_estudio(estudio)
  .pq_decidir(e, character(), "exclude_cases", list(), regla, casos, motivo)
}

#' @export
tabla_decisiones <- function(estudio) {
  e <- .pq_estudio(estudio)
  d <- e$decisiones
  .pq_tabla(
    decision = seq_along(d),
    accion = vapply(d, function(x) x$accion, ""),
    regla = vapply(d, function(x) x$regla, ""),
    variables = vapply(d, function(x) paste(x$variables, collapse = ", "), ""),
    valor = vapply(d, function(x) x$valor, ""),
    casos = vapply(d, function(x) length(x$casos), 1L),
    filas = vapply(d, function(x) .pq_lista(x$casos, 10L), ""),
    valores_cambiados = vapply(d, function(x) x$celdas, 1L),
    motivo = vapply(d, function(x) x$motivo, "")
  )
}

# --- Archivos -----------------------------------------------------------------

#' @export
exportar_reglas <- function(estudio, archivo) {
  e <- .pq_estudio(estudio)
  archivo <- .pq_archivo(archivo, c("xlsx", "csv"))
  d <- tabla_reglas(e)
  nombres <- c(regla = "Regla", variable = "Variable", revisa = "Condición revisada", origen = "Origen", gravedad = "Gravedad", casos = "Casos")
  names(d) <- unname(nombres[names(d)])
  if (tolower(tools::file_ext(archivo)) == "csv") .pq_motor(readr::write_excel_csv(d, archivo))
  else .pq_libro(list(Reglas = d), archivo)
  .pq_escrito(e, archivo)
}

#' @export
exportar_hallazgos <- function(estudio, archivo) {
  e <- .pq_revisado(estudio)
  archivo <- .pq_archivo(archivo, "xlsx")
  h <- tabla_hallazgos(e)
  if (!nrow(h)) .pq_error("Ninguna regla marcó casos: no hay hallazgos que exportar.")
  scope <- list(evaluacion = e$revision)
  .pq_motor({
    m <- .validacion_matriz_casos_de_scope(scope)
    validacion_matriz_casos_xlsx(m, archivo, validacion_matriz_revision(m, e$revision, .pq_inst(e, "limpieza"),
      reglas_custom = lapply(Filter(function(r) identical(as.character(r$fuente), "custom"), e$revision$bundle$rules), function(r) list(id = r$id, tipo = r$tipo_regla))))
  })
  .pq_escrito(e, archivo)
}

#' @export
exportar_decisiones <- function(estudio, archivo) {
  e <- .pq_estudio(estudio)
  archivo <- .pq_archivo(archivo, c("xlsx", "csv"))
  d <- tabla_decisiones(e)
  if (!nrow(d)) .pq_error("El estudio no tiene decisiones registradas.")
  names(d) <- c("Decisión", "Acción", "Regla", "Variables", "Valor", "Casos", "Filas", "Valores cambiados", "Motivo")
  if (tolower(tools::file_ext(archivo)) == "csv") .pq_motor(readr::write_excel_csv(d, archivo))
  else .pq_libro(list(Decisiones = d), archivo)
  .pq_escrito(e, archivo)
}

.pq_libro <- function(hojas, archivo) {
  wb <- openxlsx::createWorkbook()
  openxlsx::modifyBaseFont(wb, fontName = "Arial", fontSize = 10)
  for (n in names(hojas)) {
    openxlsx::addWorksheet(wb, n, gridLines = FALSE)
    openxlsx::writeData(wb, n, hojas[[n]], headerStyle = openxlsx::createStyle(textDecoration = "bold", border = "bottom", wrapText = TRUE, valign = "top"))
    openxlsx::addStyle(wb, n, openxlsx::createStyle(wrapText = TRUE, valign = "top"), rows = seq_len(nrow(hojas[[n]])) + 1L, cols = seq_along(hojas[[n]]), gridExpand = TRUE)
    ancho <- vapply(seq_along(hojas[[n]]), function(j) min(50, max(10, nchar(c(names(hojas[[n]])[j], as.character(hojas[[n]][[j]]))) + 2, na.rm = TRUE)), 1)
    openxlsx::setColWidths(wb, n, seq_along(ancho), ancho)
    openxlsx::freezePane(wb, n, firstRow = TRUE)
  }
  openxlsx::saveWorkbook(wb, archivo, overwrite = TRUE)
}
