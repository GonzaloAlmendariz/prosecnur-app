# Carga: leer la base con su formulario y unir bases.

.pq_leer_tabla <- function(datos, hoja = NULL) {
  if (is.data.frame(datos)) return(as.data.frame(datos, check.names = FALSE))
  datos <- path.expand(.pq_texto(datos, "datos"))
  if (!file.exists(datos)) .pq_error("No existe el archivo \"", datos, "\".")
  ext <- tolower(tools::file_ext(datos))
  if (!ext %in% c("xlsx", "xls", "csv", "sav")) {
    .pq_error("`datos` admite .xlsx, .xls, .csv o .sav. Recibí \"", basename(datos), "\".")
  }
  if (!is.null(hoja) && !ext %in% c("xlsx", "xls")) .pq_error("`hoja` solo se usa con un archivo de Excel.")
  if (ext %in% c("xlsx", "xls")) {
    hojas <- readxl::excel_sheets(datos)
    if (is.numeric(hoja)) hoja <- hojas[hoja]
    if (!is.null(hoja) && !isTRUE(hoja %in% hojas)) .pq_error("El archivo no tiene la hoja \"", hoja, "\". Tiene ", .pq_lista(hojas), ".")
  }
  as.data.frame(.pq_motor(switch(ext,
    csv = .read_csv_data(datos),
    sav = haven::read_sav(datos),
    .read_excel_data(datos, sheet = hoja %||% 1L)
  )), check.names = FALSE)
}

.pq_formulario_bytes <- function(survey, choices, settings = NULL) {
  ruta <- tempfile(fileext = ".xlsx")
  on.exit(unlink(ruta), add = TRUE)
  .pq_motor(.analitica_write_xlsform_frames(survey, choices, settings %||% data.frame(form_title = "Estudio", form_id = "estudio"), ruta))
  .pq_bytes(ruta)
}

#' @export
leer_estudio <- function(datos, formulario = NULL, hoja = NULL, seccion = NULL) {
  if (missing(datos)) .pq_error("Falta `datos`: la ruta de la base (.xlsx, .csv o .sav).")
  es_ruta <- is.character(datos)
  nombre <- if (es_ruta) tools::file_path_sans_ext(basename(datos)) else "estudio"
  crudo <- .pq_leer_tabla(datos, hoja)
  if (!nrow(crudo)) .pq_error("La base no tiene casos.")

  if (is.null(formulario)) {
    con_etiquetas <- any(vapply(crudo, function(x) !is.null(attr(x, "labels", exact = TRUE)), NA))
    if (!con_etiquetas) {
      .pq_error("Falta `formulario`: el XLSForm (.xlsx) con las preguntas y sus opciones. ",
                "Solo una base de SPSS (.sav) se puede leer sin él, porque trae sus etiquetas.")
    }
    s <- .pq_motor(carga_sav_sintetizar_xlsform(crudo, nombre))
    bytes <- .pq_motor(.carga_sav_xlsform_bytes(s))
  } else {
    formulario <- path.expand(.pq_texto(formulario, "formulario"))
    if (!file.exists(formulario)) .pq_error("No existe el formulario \"", formulario, "\".")
    hojas <- tryCatch(readxl::excel_sheets(formulario), error = function(e) character())
    if (!all(c("survey", "choices") %in% hojas)) {
      .pq_error("\"", basename(formulario), "\" no es un XLSForm: debe ser un .xlsx con las hojas survey y choices.")
    }
    bytes <- .pq_bytes(formulario)
  }

  estudio <- .pq_nuevo(crudo, bytes, nombre)
  inst <- .pq_inst(estudio)
  repetibles <- .pq_motor(.kobo_repeat_specs(inst))
  nombres <- vapply(repetibles, function(x) as.character(x$name), "")
  hijas <- list()
  if (length(nombres) && es_ruta && tolower(tools::file_ext(datos)) %in% c("xlsx", "xls")) {
    for (n in intersect(nombres, readxl::excel_sheets(datos))) hijas[[n]] <- .pq_leer_tabla(datos, n)
  }

  if (!is.null(seccion)) {
    seccion <- .pq_texto(seccion, "seccion")
    if (!seccion %in% nombres) {
      .pq_error("El formulario no tiene la sección repetible \"", seccion, "\".",
                if (length(nombres)) paste0(" Tiene ", .pq_lista(nombres), "."))
    }
    if (is.null(hijas[[seccion]])) .pq_error("El archivo de datos no trae la hoja \"", seccion, "\".")
    hija <- hijas[[seccion]]
    m <- .pq_motor(.kobo_build_repeat_instrument(inst, repetibles[[match(seccion, nombres)]],
      extra_cols = setdiff(names(hija), c("_index", "_parent_index", "_submission__id"))))
    estudio <- .pq_nuevo(hija, .pq_formulario_bytes(m$survey, m$choices, m$settings), seccion)
    inst <- .pq_inst(estudio)
    crudo <- hija
    hijas <- list()
  }

  crudo[[.LIMPIEZA_COL_FILA_ORIGEN]] <- seq_len(nrow(crudo))
  datos_n <- as.data.frame(.pq_motor(normalize_data_for_xlsform(crudo, inst)), check.names = FALSE)
  parciales <- .pq_motor(.validation_filter_sm_partial_rows(datos_n))
  avisos <- list(sin_leer = attr(datos_n, "xlsform_normalized")$opciones_sin_leer, parciales = parciales$filter$excluded_rows %||% 0L)
  datos_n <- parciales$data
  filas <- as.integer(datos_n[[.LIMPIEZA_COL_FILA_ORIGEN]])
  datos_n[[.LIMPIEZA_COL_FILA_ORIGEN]] <- NULL
  salida <- .pq_nuevo(datos_n, formulario = estudio$formulario, nombre = estudio$nombre, filas = filas, secciones = hijas, avisos = avisos)
  salida$recibidos <- nrow(crudo)

  k <- tabla_comprobaciones(salida)
  k <- k[k$comprobacion != "Columna fuera del formulario", , drop = FALSE]
  if (nrow(k)) .pq_aviso("La base no calza del todo con el formulario: ", .pq_plural(nrow(k), "comprobación", "comprobaciones"), " por revisar. Usa tabla_comprobaciones().")
  salida
}

#' @export
tabla_comprobaciones <- function(estudio) {
  e <- .pq_estudio(estudio)
  k <- .pq_motor(validate_data_xlsform_compatibility(e$datos, .pq_inst(e)))
  fuera <- .pq_motor(.carga_review_codigos_fuera(e$datos, .pq_inst(e)))$preguntas
  extra <- setdiff(k$extra_columns, c(e$creadas, e$codificadas))
  extra <- extra[!grepl("^_|/", extra)]
  extra <- setdiff(extra, .pq_columnas_id(e))
  sin_leer <- unlist(e$avisos$sin_leer)
  filas <- list(
    if (length(k$missing_columns)) .pq_tabla(comprobacion = "Pregunta sin columna en la base", variable = k$missing_columns, detalle = "", casos = NA_integer_),
    if (length(fuera)) .pq_tabla(comprobacion = "Código fuera de la lista", variable = vapply(fuera, function(x) x$variable, ""),
      detalle = vapply(fuera, function(x) paste(unlist(x$codigos), collapse = ", "), ""), casos = vapply(fuera, function(x) x$casos, 1L)),
    if (length(extra)) .pq_tabla(comprobacion = "Columna fuera del formulario", variable = extra, detalle = "", casos = NA_integer_),
    if (length(sin_leer)) .pq_tabla(comprobacion = "Columna de opción sin leer", variable = as.character(sin_leer), detalle = "", casos = NA_integer_),
    if (isTRUE(e$avisos$parciales > 0)) .pq_tabla(comprobacion = "Encuestas a medias retiradas", variable = "", detalle = "", casos = as.integer(e$avisos$parciales))
  )
  filas <- do.call(rbind, filas)
  if (is.null(filas)) filas <- .pq_tabla(comprobacion = character(), variable = character(), detalle = character(), casos = integer())
  filas
}

#' @export
tabla_variables <- function(estudio) {
  e <- .pq_estudio(estudio)
  v <- names(e$datos)
  tipo <- .pq_tipo(e, v)
  nombres <- c(select_one = "una respuesta", select_multiple = "varias respuestas", integer = "número", decimal = "número",
               text = "texto", date = "fecha", datetime = "fecha y hora", time = "hora", calculate = "calculada")
  con <- vapply(e$datos, function(x) sum(!is.na(x) & nzchar(trimws(as.character(x)))), 1L)
  .pq_tabla(
    variable = v,
    etiqueta = .pq_etiqueta(e, v),
    tipo = unname(ifelse(tipo %in% names(nombres), nombres[tipo], ifelse(nzchar(tipo), tipo, "sin declarar"))),
    opciones = vapply(v, function(x) length(.pq_opciones(e, x)), 1L),
    con_dato = unname(con),
    vacios = nrow(e$datos) - unname(con),
    origen = ifelse(v %in% e$codificadas, "codificación", ifelse(v %in% e$creadas, "creada", ifelse(nzchar(tipo), "formulario", "solo en la base"))),
    excluida = v %in% unlist(e$cfg$variables_excluidas)
  )
}

# Descripción de una columna que se incorpora: la del estudio del que viene o,
# en un archivo suelto, la que se deduce de sus valores.
.pq_propia <- function(x, nombre, estudio = NULL) {
  tipo <- if (!is.null(estudio)) .pq_tipo(estudio, nombre) else ""
  if (nzchar(tipo)) {
    o <- .pq_opciones(estudio, nombre)
    return(list(name = nombre, label = unname(.pq_etiqueta(estudio, nombre)), tipo = tipo,
                opciones = unname(Map(function(codigo, etiqueta) list(codigo = codigo, etiqueta = etiqueta), names(o), unname(o)))))
  }
  p <- .pq_motor(base_variables_proponer(x, nombre))
  list(name = nombre, label = p$label, tipo = p$tipo, opciones = p$opciones)
}

#' @export
unir_columnas <- function(estudio, datos, llave, variables = NULL) {
  e <- .pq_estudio(estudio)
  # Con otro nombre en el segundo archivo: c("_parent_index" = "_index").
  .pq_texto(unname(llave), "llave")
  llave_otra <- unname(llave)
  llave <- if (is.null(names(llave))) llave_otra else names(llave)
  .pq_variables(e, llave, "llave", una = TRUE)
  otro <- if (inherits(datos, "estudio")) datos
  otra <- if (is.null(otro)) .pq_leer_tabla(datos) else otro$datos
  if (!llave_otra %in% names(otra)) .pq_error("El archivo que se une no tiene la columna \"", llave_otra, "\".")
  variables <- variables %||% setdiff(names(otra), llave_otra)
  faltan <- setdiff(variables, names(otra))
  if (length(faltan)) .pq_error("El archivo que se une no tiene ", .pq_lista(faltan), ".")
  repetidas <- intersect(variables, names(e$datos))
  if (length(repetidas)) .pq_error("La base ya tiene ", .pq_lista(repetidas), ". Indica en `variables` solo las columnas nuevas.")
  a <- .anexar_valores_clave(e$datos[[llave]])
  b <- .anexar_valores_clave(otra[[llave_otra]])
  # Un caso sin llave no se empareja con otro sin llave.
  a[!nzchar(a)] <- NA; b[!nzchar(b)] <- NA
  dobles <- unique(b[duplicated(b) & !is.na(b)])
  if (length(dobles)) .pq_error("En el archivo que se une, \"", llave_otra, "\" se repite: ", .pq_lista(dobles), ".")
  pos <- match(a, b, incomparables = NA)
  if (all(is.na(pos))) .pq_error("Ningún valor de \"", llave, "\" coincide entre los dos archivos.")
  propias <- lapply(variables, function(v) .pq_propia(otra[[v]], v, otro))
  for (v in variables) e$datos[[v]] <- otra[[v]][pos]
  e <- .pq_incorporar(e, propias = propias)
  e$creadas <- c(e$creadas, variables)
  sin <- sum(is.na(pos))
  if (sin) .pq_aviso(.pq_plural(sin, "caso no está", "casos no están"), " en el archivo que se une y ", if (sin == 1L) "queda" else "quedan", " sin dato.")
  e
}

.pq_estudios <- function(estudios) {
  if (!is.list(estudios) || inherits(estudios, "estudio") || length(estudios) < 2L || !all(vapply(estudios, inherits, NA, "estudio"))) {
    .pq_error("`estudios` es una lista con nombres de dos o más estudios, por ejemplo list(Estudiantes = e1, Docentes = e2).")
  }
  if (is.null(names(estudios)) || any(!nzchar(names(estudios))) || anyDuplicated(names(estudios))) {
    .pq_error("Cada estudio de `estudios` necesita su nombre: list(Estudiantes = e1, Docentes = e2).")
  }
  estudios
}

#' @export
unir_estudios <- function(estudios, nombre = "publico", equivalencias = list()) {
  estudios <- .pq_estudios(estudios)
  if (any(vapply(estudios, function(e) nombre %in% names(e$datos), NA))) {
    .pq_error("Uno de los estudios ya tiene la variable \"", nombre, "\". Elige otro `nombre` para la variable que identifica a cada estudio.")
  }
  # Cada equivalencia dice cómo se llama en cada estudio la misma pregunta.
  for (destino in names(equivalencias)) {
    eq <- equivalencias[[destino]]
    if (is.null(names(eq)) || !all(names(eq) %in% names(estudios))) {
      .pq_error("La equivalencia de \"", destino, "\" lleva el nombre de cada estudio: c(", names(estudios)[1], " = \"p8\").")
    }
    for (n in names(eq)) {
      .pq_variables(estudios[[n]], eq[[n]], paste0("equivalencias$", destino), una = TRUE)
      if (eq[[n]] != destino && destino %in% names(estudios[[n]]$datos)) .pq_error(n, " ya tiene otra variable \"", destino, "\".")
    }
  }
  partes <- lapply(names(estudios), function(n) {
    e <- estudios[[n]]
    f <- .pq_ruta(e)
    s <- .base_variables_leer_hoja(f, "survey")
    # Etiquetas vigentes: las del formulario con los cambios de etiquetar_*().
    v <- as.character(s$name)
    hay <- !is.na(v) & v %in% names(e$datos)
    etiquetas <- rep("", length(v))
    etiquetas[hay] <- .pq_etiqueta(e, v[hay])
    etiquetas[hay & etiquetas == v] <- ""
    opciones <- lapply(seq_along(v), function(i) if (hay[i] && grepl("^select_(one|multiple) ", s$type[i])) .pq_opciones(e, v[i]))
    cambio <- vapply(equivalencias, function(eq) if (n %in% names(eq)) unname(eq[[n]]) else NA_character_, "")
    cambio <- cambio[!is.na(cambio)]
    d <- e$datos
    names(d)[match(cambio, names(d))] <- names(cambio)
    s$name[match(cambio, s$name)] <- names(cambio)
    list(n = n, d = d, s = s, etiquetas = etiquetas, opciones = opciones)
  })
  lista <- function(p, v) if (v %in% p$s$name) p$opciones[[match(v, p$s$name)]]
  survey <- list(); choices <- list(); vistas <- character()
  for (p in partes) {
    for (v in setdiff(names(p$d)[names(p$d) %in% p$s$name], vistas)) {
      ops <- list()
      for (q in partes) if (v %in% names(q$d)) ops[[q$n]] <- lista(q, v)
      todas <- character()
      for (o in ops) {
        comunes <- intersect(names(o), names(todas))
        choca <- comunes[.codif_rotulo_norm(o[comunes]) != .codif_rotulo_norm(todas[comunes])]
        if (length(choca)) {
          .pq_error("El código ", choca[1], " de \"", v, "\" significa \"", todas[[choca[1]]], "\" en un estudio y \"", o[[choca[1]]],
                    "\" en otro. Iguala los códigos con recodificar_valores() antes de unir.")
        }
        todas <- c(todas, o[setdiff(names(o), names(todas))])
      }
      i <- match(v, p$s$name)
      t <- strsplit(trimws(as.character(p$s$type[i])), "\\s+")[[1]]
      if (length(todas)) {
        t[2] <- paste0("lst_", v)
        choices[[v]] <- data.frame(list_name = t[2], name = names(todas), label = unname(todas))
      }
      survey[[v]] <- data.frame(type = paste(t, collapse = " "), name = v, label = p$etiquetas[i])
      vistas <- c(vistas, v)
    }
  }
  propia <- paste0("lst_", nombre)
  survey <- c(list(data.frame(type = paste("select_one", propia), name = nombre, label = "Estudio")), survey)
  choices <- c(list(data.frame(list_name = propia, name = as.character(seq_along(partes)), label = names(estudios))), choices)
  datos <- .pq_motor(dplyr::bind_rows(lapply(seq_along(partes), function(k) {
    d <- as.data.frame(lapply(partes[[k]]$d, as.character), check.names = FALSE)
    cbind(stats::setNames(data.frame(as.character(k)), nombre), d)
  })))
  datos[] <- lapply(datos, utils::type.convert, as.is = TRUE)
  salida <- .pq_nuevo(datos, .pq_formulario_bytes(do.call(rbind, survey), do.call(rbind, choices)), paste(names(estudios), collapse = " y "))
  salida$creadas <- nombre
  salida
}

#' @export
unir_mediciones <- function(estudios, llave) {
  estudios <- .pq_estudios(estudios)
  for (n in names(estudios)) .pq_variables(estudios[[n]], llave, "llave", una = TRUE)
  # Con las etiquetas vigentes de cada estudio.
  r <- lapply(estudios, function(e) .pq_motor(.analitica_apply_data_review(.pq_datos_reporte(e), .pq_inst(e), list(datos = e$cfg$datos))))
  datos <- lapply(r, function(x) as.data.frame(x$data))
  inst <- lapply(r, function(x) x$inst)
  w <- .pq_motor(.panel_wide_build(datos, inst, list(key = llave, waves = lapply(names(estudios), function(n) list(base = n, label = n)))))
  ancha <- as.data.frame(w$base_wide, check.names = FALSE)
  form <- attr(w$base_wide, "instrumento_reporte")
  dobles <- sum((w$audit %||% w$auditoria)$tipo == "llave_duplicada")
  if (dobles) .pq_aviso("\"", llave, "\" se repite dentro de una medición en ", .pq_plural(dobles, "caso", "casos"), ": se usa el primero de cada uno.")
  s <- as.data.frame(form$survey)
  for (v in names(ancha)) { ancha[[v]] <- as.vector(ancha[[v]]); if (is.logical(ancha[[v]])) ancha[[v]] <- as.integer(ancha[[v]]) }
  s <- s[s$name %in% names(ancha), c("type", "name", "label"), drop = FALSE]
  # El motor nombra la medición al inicio y al final: se deja solo al final.
  for (n in names(estudios)) {
    i <- startsWith(as.character(s$label), paste0("[", n, "] ")) & endsWith(as.character(s$label), paste0("(", n, ")"))
    s$label[i %in% TRUE] <- substring(s$label[i %in% TRUE], nchar(n) + 4L)
  }
  .pq_nuevo(ancha, .pq_formulario_bytes(s, as.data.frame(form$choices)[, c("list_name", "name", "label")]), paste(names(estudios), collapse = " y "))
}

#' @export
crear_variable <- function(estudio, variables, formula, etiqueta = NULL) {
  e <- .pq_estudio(estudio)
  nombre <- .pq_nombre_libre(e, variables)
  if (missing(formula)) .pq_error("Falta `formula`: la cuenta escrita como en R, por ejemplo 2026 - anio_nacimiento.")
  f <- .pq_captura(substitute(formula), parent.frame())
  texto <- gsub("`", "", .pq_condicion_texto(f))
  tipos <- .pq_tipo(e, names(e$datos))
  cv <- .pq_motor(base_variables_validar_calculada(
    list(nombre = nombre, etiqueta = etiqueta %||% nombre, regla = "formula", expresion = texto),
    names(e$datos), names(e$datos), names(tipos)[tipos == "select_one"], names(tipos)[tipos == "select_multiple"]))
  e <- .pq_incorporar(e, calculadas = list(cv))
  e$creadas <- c(e$creadas, nombre)
  .pq_procede(e, nombre, all.vars(f))
}

#' @export
filtrar_casos <- function(estudio, condicion, motivo) {
  e <- .pq_estudio(estudio)
  if (missing(condicion)) .pq_error("Falta `condicion`: los casos que se quedan, por ejemplo consentimiento == 1.")
  motivo <- .pq_motivo(motivo)
  cond <- .pq_captura(substitute(condicion), parent.frame())
  m <- .pq_mascara(e, cond)
  if (!any(m)) .pq_error("Ningún caso cumple `", .pq_condicion_texto(cond), "`: la base quedaría vacía.")
  fuera <- e$filas[!m]
  e$datos <- e$datos[m, , drop = FALSE]
  row.names(e$datos) <- NULL
  e$filas <- e$filas[m]
  .pq_registrar(e, regla = "", accion = "filtrar", variables = character(), casos = fuera, celdas = 0L,
                valor = .pq_condicion_texto(cond), motivo = motivo)
}
