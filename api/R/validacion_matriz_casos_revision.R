# =============================================================================
# Validación: la matriz de hallazgos por caso para revisar las fichas en papel
# =============================================================================
# El Excel de "Por caso" (validacion_matriz_casos_xlsx.R) se usa para ir ficha
# por ficha y decidir si cada hallazgo es de digitación o de campo. Por eso va
# con una columna por regla y, en cada celda, lo que se digitó:
#
#   - Las columnas van por tipo (inconsistencias, reglas del formulario, casos
#     a revisar, controles del operativo) y, dentro, en el orden del formulario.
#   - Una regla con valores que cambian de caso a caso (el lugar, la edad, la
#     opción de p21) lleva en la celda esos valores. Las preguntas cuyo valor es
#     el mismo en todos sus casos no se repiten: van una vez en la hoja Reglas
#     ("Común a todos sus casos"), y si ninguna cambia, la celda lleva una X.
#     Una regla que marca un solo caso lleva sus valores, sin las preguntas
#     que la abren.
#   - Las obligatorias van en una sola columna con los códigos vacíos, en
#     tramos del formulario ("p11_8 a p14_10"). Una fecha que la lectura dejó
#     vacía porque no se pudo leer (un año imposible) se dice así, no "Vacía".
#   - Los saltos de una sección entera (la regla no tiene columna propia en la
#     tabla) van en una sola columna con las preguntas que la abren.
#
# Todo se lee de la última auditoría: la máscara de cada regla y sus ids de caso
# (`.limpieza_rule_case_map()`, la misma función de la matriz, la cola y GET
# /caso), los roles de sus preguntas (`resumen$variable_roles`) y la tabla
# auditada. Nunca se adivina una columna por su nombre.

.VMCR_X <- "X"
.VMCR_FAMILIA_OBLIGATORIA <- "obligatoria"
.VMCR_FAMILIA_SALTO <- "salto"
.VMCR_TIPOS_FECHA <- c("date", "datetime", "time", "today", "start", "end")

# Tipo de cada columna, en el orden en que van en la matriz: lo que el equipo
# declaró como inconsistencia, las reglas que salen solas del formulario, lo que
# declaró como caso a revisar, los controles del operativo y lo demás.
.VMCR_TIPOS <- c(inconsistencia = "Inconsistencias", formulario = "Reglas del formulario",
                 revisar = "Casos a revisar", operativo = "Controles del operativo", otro = "Otras reglas")

# Tipo de una regla: por el origen de su familia y, si es propia, por lo que el
# equipo declaró (severidad "error" o hallazgo de inconsistencia).
.vmcr_tipo_regla <- function(rid, origen, propias) {
  o <- as.character(origen %||% NA_character_)[1]
  if (identical(o, "formulario")) return("formulario")
  if (identical(o, "operativo")) return("operativo")
  p <- propias[[rid]]
  if (identical(o, "propia") || !is.null(p)) {
    if (!is.null(p) && (identical(as.character(p$severidad %||% "")[1], "error") ||
                        identical(as.character(p$hallazgo_kind %||% "")[1], "inconsistencia_usuario"))) return("inconsistencia")
    return("revisar")
  }
  "otro"
}

# Preguntas de una regla, en orden: la revisada, las que deciden y las demás.
.vmcr_preguntas_regla <- function(res, k) {
  roles <- if ("variable_roles" %in% names(res)) res$variable_roles[[k]] else NULL
  chr <- function(x) { x <- as.character(unlist(x %||% character(0), use.names = FALSE)); x[!is.na(x) & nzchar(x)] }
  objetivo <- chr(roles$target)[1]
  todas <- unique(c(chr(roles$target), chr(roles$gate), chr(roles$drivers), chr(roles$compare), chr(roles$all)))
  if (!length(todas)) {
    cols <- intersect(c("variable_1", "variable_2", "variable_3"), names(res))
    todas <- unique(chr(vapply(cols, function(c) as.character(res[[c]][k]), character(1))))
    objetivo <- todas[1]
  }
  list(objetivo = if (length(objetivo)) objetivo else NA_character_,
       gate = chr(roles$gate), todas = todas)
}

# Rótulos de las opciones del formulario por pregunta ("4" -> "Siempre").
.vmcr_rotulos <- function(inst) {
  if (is.null(inst)) return(list())
  tryCatch(.drill_choice_value_labels(inst), error = function(e) {
    message(sprintf("[prosecnur-app] matriz para revisión: rótulos de opciones no leídos: %s", conditionMessage(e)))
    list()
  })
}

# Lo que se digitó en una celda de la tabla, como se lee en la ficha:
# "Siempre (4)", "Mamá (1); Hermanos (3)", "15", "Vacía".
.vmcr_valor <- function(df, v, i, rotulos, multiples) {
  x <- .vcc_texto(df[[v]][i])
  if (is.na(x)) return("Vacía")
  if (grepl("^-?[0-9]+\\.0+$", x)) x <- sub("\\.0+$", "", x)
  et <- rotulos[[v]]
  if (!length(et)) return(x)
  codigos <- if (v %in% multiples) strsplit(x, "[[:space:]]+")[[1]] else x
  partes <- vapply(codigos, function(cd) {
    r <- et[[cd]]
    if (is.null(r) || is.na(r) || !nzchar(r)) sprintf("%s, fuera de la lista", cd) else sprintf("%s (%s)", r, cd)
  }, character(1))
  paste(partes, collapse = "; ")
}

# Preguntas seguidas del formulario como tramo: "p11_1 a p11_14". `orden` es el
# orden de las preguntas en el formulario; un código que no está en él va suelto.
.vmcr_tramos <- function(codigos, orden, etiquetas = codigos) {
  if (!length(codigos)) return("")
  pos <- match(codigos, orden)
  o <- order(is.na(pos), pos, seq_along(codigos))
  codigos <- codigos[o]; etiquetas <- etiquetas[o]; pos <- pos[o]
  partes <- character(0)
  i <- 1L
  while (i <= length(codigos)) {
    j <- i
    # Solo un código sin anotación entra en un tramo.
    while (j < length(codigos) && !is.na(pos[j]) && !is.na(pos[j + 1L]) && pos[j + 1L] == pos[j] + 1L &&
           identical(etiquetas[j + 1L], codigos[j + 1L]) && identical(etiquetas[j], codigos[j])) j <- j + 1L
    partes <- c(partes, if (j - i >= 2L) sprintf("%s a %s", codigos[i], codigos[j]) else etiquetas[i:j])
    i <- j + 1L
  }
  paste(partes, collapse = ", ")
}

# La frase del catálogo de reglas como encabezado de una regla del formulario:
# dice lo que se encontró ("Edad (p3) está fuera del rango de 16 a 25"), no lo
# que se esperaba ('"Edad" entre 16 y 25'). Una pregunta va con su rótulo la
# primera vez, si es corto, y luego solo con su código; una opción, entre
# comillas. Se quita el "Se marca cuando" y la condición de cuándo se revisa.
# NA si el catálogo no trae frase.
.vmcr_frase_texto <- function(frase) {
  if (!is.list(frase) || !length(frase)) return(NA_character_)
  vistas <- character(0)
  partes <- vapply(frase, function(p) {
    if (!is.list(p)) return("")
    if (!is.null(p$texto)) return(as.character(p$texto)[1])
    if (!is.null(p$pregunta)) {
      cod <- as.character(p$pregunta)[1]
      et <- trimws(as.character(p$etiqueta %||% "")[1])
      primera <- !(cod %in% vistas)
      vistas <<- c(vistas, cod)
      if (primera && !is.na(et) && nzchar(et) && !identical(et, cod) && nchar(et) <= 40L) return(sprintf("%s (%s)", et, cod))
      return(cod)
    }
    if (!is.null(p$valor)) {
      v <- as.character(p$valor)[1]
      return(if (!is.null(p$codigo)) sprintf("\"%s\"", v) else v)
    }
    ""
  }, character(1))
  txt <- trimws(paste(partes, collapse = ""))
  txt <- sub("^Se marca cuando ", "", txt)
  txt <- sub("\\. Solo se revisa cuando.*$", "", txt)
  txt <- sub("\\.$", "", txt)
  if (!nzchar(txt)) return(NA_character_)
  paste0(toupper(substr(txt, 1, 1)), substr(txt, 2, nchar(txt)))
}

# La celda de una regla de ítems de sentido opuesto (validacion_regla_opuestos.R):
# solo las preguntas que chocan, con lo que se marcó en cada una, una por
# renglón ("p9_3: Siempre (4)", "p9_20: Siempre (4)"), que es lo que se compara
# con la ficha. Se mide con la misma función que marca la regla. `valor_de(v,
# i)` escribe el valor de la pregunta `v` en la fila `i`. NULL si la regla no
# es de ese tipo o no se puede medir.
.vmcr_celdas_opuestos <- function(regla, df, filas, valor_de) {
  if (is.null(regla) || !.regla_opuestos_es(regla)) return(NULL)
  vars <- .regla_opuestos_vars(regla)
  if (length(vars) < 2L || !all(vars %in% names(df))) return(NULL)
  p <- .regla_opuestos_params(regla$params, vars)
  if (anyNA(p$min) || anyNA(p$max) || is.na(p$tramo)) return(NULL)
  med <- .regla_opuestos_medir(lapply(vars, function(v) df[[v]][filas]), p$min, p$max, p$tramo, p$no_cuentan)
  vapply(seq_along(filas), function(j) {
    chocan <- vars[-1L][as.logical(med$choca[j, ])]
    if (!length(chocan) || is.na(med$extremo[j])) return(.VMCR_X)
    v <- c(vars[1L], chocan)
    paste(sprintf("%s: %s", v, vapply(v, function(x) valor_de(x, filas[j]), character(1))), collapse = "\n")
  }, character(1))
}

# Texto de una fecha que la lectura dejó vacía: el serial de Excel como fecha
# (un año imposible se ve tal cual) o el texto recibido.
.vmcr_fecha_ilegible <- function(crudo) {
  n <- suppressWarnings(as.numeric(crudo))
  if (is.na(n)) return(crudo)
  # Día, mes y año armados a mano: `format(, "%Y")` no rellena un año menor a 1000 en Linux (glibc da "28") y sí en
  # macOS ("0028"); el año imposible tiene que leerse igual en las dos.
  f <- as.POSIXlt(as.Date(n, origin = "1899-12-30"))
  sprintf("%02d/%02d/%04d", f$mday, f$mon + 1L, f$year + 1900L)
}

#' Matriz de hallazgos por caso para revisar las fichas (núcleo, sin sesión)
#'
#' @param m salida de `validacion_matriz_casos()` (o de su núcleo).
#' @param ev evaluación de la auditoría (`resumen`, `datos_tablas`).
#' @param inst instrumento de la base (o NULL: sin rótulos ni orden del formulario).
#' @param crudos lista pregunta -> texto recibido en el archivo, paralelo a las
#'   filas de la tabla principal (fechas que la lectura dejó vacías), o NULL.
#' @param identidad llave de los casos (`.limpieza_identidad_caso()$variables`).
#' @param reglas_custom reglas propias de la base (para separar inconsistencias
#'   de casos a revisar).
#' @param narrativa catálogo de reglas (`validacion_narrativa_reglas()`), o
#'   NULL: de ahí sale la frase que nombra cada regla del formulario.
#' @return lista con `filas` (data.frame id_caso, nombre, total), `columnas`
#'   (cada una con familia, encabezado, preguntas, celdas por id de caso, común
#'   y casos) y `detalle` (un hallazgo por fila).
#' @keywords internal
validacion_matriz_revision <- function(m, ev, inst = NULL, crudos = NULL, identidad = NULL, reglas_custom = list(),
                                       narrativa = NULL) {
  casos <- m$casos %||% list()
  ids_caso <- vapply(casos, function(c) as.character(c$id_caso), character(1))
  numeros <- vapply(casos, function(c) as.character(c$numero %||% NA_character_)[1], character(1))
  nombres <- vapply(seq_along(casos), function(i) .vmcx_nombre_caso(ids_caso[i], numeros[i]), character(1))
  totales <- vapply(casos, function(c) as.integer(c$total), integer(1))
  principal <- ev$datos_tablas[["principal"]] %||% ev$datos
  # Orden de las filas: el número de encuesta si todos son números; si no, el
  # orden de la base.
  pos_base <- if (is.data.frame(principal) && nrow(principal)) {
    match(ids_caso, .limpieza_make_case_ids(principal, "principal", identidad))
  } else rep(NA_integer_, length(ids_caso))
  num <- suppressWarnings(as.numeric(numeros))
  orden_filas <- if (length(num) && !anyNA(num)) order(num, pos_base) else order(is.na(pos_base), pos_base, ids_caso)
  filas <- data.frame(id_caso = ids_caso, nombre = nombres, total = totales, stringsAsFactors = FALSE)[orden_filas, , drop = FALSE]
  rownames(filas) <- NULL

  vacio <- list(filas = filas, columnas = list(),
                detalle = data.frame(id_caso = character(0), tipo = character(0), familia = character(0), regla = character(0),
                                     digitado = character(0), stringsAsFactors = FALSE))
  res <- ev$resumen
  if (!is.data.frame(res) || !nrow(res) || !length(casos)) return(vacio)

  sv <- .vcc_survey(inst)
  orden_form <- if (!is.null(sv)) as.character(sv$name[!sv$.tipo %in% .VCC_SIN_VALOR]) else character(0)
  multiples <- if (!is.null(sv)) as.character(sv$name[grepl("^select_multiple", tolower(as.character(sv$type)))]) else character(0)
  tipo_de <- if (!is.null(sv)) stats::setNames(sv$.tipo, as.character(sv$name)) else character(0)
  rotulos <- .vmcr_rotulos(inst)
  familias <- m$familias %||% list()
  claves_fam <- vapply(familias, function(f) as.character(f$familia), character(1))
  nombre_fam <- function(f) { n <- vapply(familias, function(x) as.character(x$nombre), character(1))[match(f, claves_fam)]; if (is.na(n)) "Otro tipo de regla" else n }
  origen_fam <- stats::setNames(vapply(familias, function(x) as.character(x$origen %||% NA_character_)[1], character(1)), claves_fam)
  propias <- stats::setNames(reglas_custom %||% list(), vapply(reglas_custom %||% list(), function(r) as.character(r$id %||% ""), character(1)))
  cache <- new.env(parent = emptyenv())

  # Un registro por regla con casos: sus filas, preguntas y textos.
  reglas <- list()
  for (r in m$reglas %||% list()) {
    rid <- as.character(r$id_regla)
    k <- which(as.character(res$id_regla) == rid & as.character(res$tabla %||% "principal") == as.character(r$tabla %||% "principal"))[1]
    if (is.na(k)) k <- which(as.character(res$id_regla) == rid)[1]
    if (is.na(k)) next
    mapa <- .limpieza_rule_case_map(ev, rid, identidad, cache)
    df <- ev$datos_tablas[[mapa$table]] %||% ev$datos
    if (!is.data.frame(df) || !length(mapa$row_idx)) next
    pr <- .vmcr_preguntas_regla(res, k)
    pr$todas <- pr$todas[pr$todas %in% names(df)]
    reglas[[length(reglas) + 1L]] <- list(
      id = rid, nombre = as.character(r$nombre), familia = as.character(r$familia),
      tipo = .vmcr_tipo_regla(rid, origen_fam[as.character(r$familia)], propias),
      df = df, filas = mapa$row_idx, ids = mapa$case_ids, tabla = mapa$table,
      objetivo = pr$objetivo, gate = pr$gate[pr$gate %in% names(df)], preguntas = pr$todas,
      seccion = identical(as.character(r$familia), .VMCR_FAMILIA_SALTO) && !is.na(pr$objetivo) && !(pr$objetivo %in% names(df))
    )
  }
  if (!length(reglas)) return(vacio)

  valor <- function(rg, v, i) .vmcr_valor(rg$df, v, i, rotulos, multiples)
  # El valor de una obligatoria vacía: "Vacía" o la fecha que no se pudo leer.
  vacia <- function(rg, i) {
    v <- rg$objetivo
    if (identical(rg$tabla, "principal") && !is.null(crudos[[v]]) && (tipo_de[v] %in% .VMCR_TIPOS_FECHA)) {
      cr <- crudos[[v]][i]
      if (!is.na(cr) && nzchar(trimws(cr)) && is.na(.vcc_texto(rg$df[[v]][i]))) {
        return(sprintf("fecha que no se pudo leer: %s", .vmcr_fecha_ilegible(trimws(cr))))
      }
    }
    valor(rg, v, i)
  }

  detalle <- list()
  columnas <- list()
  agregar_detalle <- function(rg, i, regla, digitado) {
    detalle[[length(detalle) + 1L]] <<- data.frame(id_caso = rg$ids[match(i, rg$filas)], tipo = .VMCR_TIPOS[[rg$tipo]],
                                                    familia = nombre_fam(rg$familia),
                                                    regla = regla, digitado = digitado, stringsAsFactors = FALSE)
  }
  pos_form <- function(v) { p <- match(v, orden_form); if (is.na(p)) .Machine$integer.max else p }
  # Posición de una regla: la de su pregunta revisada y, a igual pregunta, la
  # de la siguiente (p8_6 con p16_7 antes que p8_6 con p16_8).
  orden_regla <- function(pregs, objetivo) {
    if (!length(pregs)) return(.Machine$integer.max - 1)
    primera <- if (!is.na(objetivo) && objetivo %in% pregs) objetivo else pregs[1]
    otra <- setdiff(pregs, primera)[1]
    min(pos_form(primera), 1e6) + (if (is.na(otra)) 0 else min(pos_form(otra), 1e6 - 1) / 1e6)
  }

  # --- Obligatorias: una columna con los códigos vacíos ---------------------
  oblig <- Filter(function(rg) identical(rg$familia, .VMCR_FAMILIA_OBLIGATORIA) && !is.na(rg$objetivo) && rg$objetivo %in% names(rg$df), reglas)
  if (length(oblig)) {
    por_caso <- list()
    for (rg in oblig) for (i in rg$filas) {
      id <- rg$ids[match(i, rg$filas)]
      txt <- vacia(rg, i)
      anotado <- if (identical(txt, "Vacía")) rg$objetivo else sprintf("%s (%s)", rg$objetivo, txt)
      por_caso[[id]] <- rbind(por_caso[[id]], data.frame(codigo = rg$objetivo, texto = anotado, stringsAsFactors = FALSE))
      agregar_detalle(rg, i, sprintf("%s (%s)", rg$nombre, rg$objetivo), sprintf("%s: %s", rg$objetivo, txt))
    }
    celdas <- vapply(por_caso, function(x) {
      x <- x[!duplicated(x$codigo), , drop = FALSE]
      t <- .vmcr_tramos(x$codigo, orden_form, x$texto)
      if (nrow(x) > 1L) sprintf("%d preguntas: %s", nrow(x), t) else t
    }, character(1))
    columnas[[length(columnas) + 1L]] <- list(
      familia = .VMCR_FAMILIA_OBLIGATORIA, familia_nombre = nombre_fam(.VMCR_FAMILIA_OBLIGATORIA), tipo = oblig[[1]]$tipo,
      encabezado = "Preguntas obligatorias sin respuesta", preguntas = character(0),
      celdas = celdas, comun = NA_character_, n_casos = length(celdas), orden = 0)
  }

  # --- Saltos de una sección entera: una columna ------------------------------
  secciones <- Filter(function(rg) isTRUE(rg$seccion), reglas)
  if (length(secciones)) {
    por_caso <- list()
    for (rg in secciones) for (i in rg$filas) {
      id <- rg$ids[match(i, rg$filas)]
      abre <- vapply(rg$gate, function(v) sprintf("%s: %s", v, valor(rg, v, i)), character(1))
      por_caso[[id]]$n <- (por_caso[[id]]$n %||% 0L) + 1L
      por_caso[[id]]$abre <- unique(c(por_caso[[id]]$abre, abre))
      agregar_detalle(rg, i, rg$nombre, paste(abre, collapse = "\n"))
    }
    celdas <- vapply(por_caso, function(x) {
      n <- sprintf("%d %s", x$n, if (x$n == 1L) "sección" else "secciones")
      if (length(x$abre)) sprintf("%s (%s)", n, paste(x$abre, collapse = ", ")) else n
    }, character(1))
    columnas[[length(columnas) + 1L]] <- list(
      familia = .VMCR_FAMILIA_SALTO, familia_nombre = nombre_fam(.VMCR_FAMILIA_SALTO), tipo = secciones[[1]]$tipo,
      encabezado = "Secciones respondidas cuando no correspondía", preguntas = character(0),
      celdas = celdas, comun = NA_character_, n_casos = length(celdas), orden = .Machine$integer.max)
  }

  # --- Las demás: una columna por regla ---------------------------------------
  resto <- Filter(function(rg) !(identical(rg$familia, .VMCR_FAMILIA_OBLIGATORIA) && !is.na(rg$objetivo) &&
                                   rg$objetivo %in% names(rg$df)) && !isTRUE(rg$seccion), reglas)
  for (rg in resto) {
    # En el orden del cuestionario, que es el de la ficha y el del encabezado.
    pregs <- rg$preguntas[order(vapply(rg$preguntas, pos_form, numeric(1)), seq_along(rg$preguntas))]
    textos <- lapply(pregs, function(v) vapply(rg$filas, function(i) valor(rg, v, i), character(1)))
    names(textos) <- pregs
    n_casos <- length(unique(rg$ids))
    cambia <- vapply(textos, function(t) length(unique(t)) > 1L, logical(1))
    # Con un solo caso nada "cambia": van sus preguntas, sin las que abren la regla.
    en_celda <- if (n_casos <= 1L) { sin_gate <- setdiff(pregs, rg$gate); if (length(sin_gate)) sin_gate else pregs } else pregs[cambia]
    # Ítems de sentido opuesto: la celda dice qué preguntas chocan y en qué extremo.
    opuestos <- .vmcr_celdas_opuestos(propias[[rg$id]], rg$df, rg$filas, function(v, i) valor(rg, v, i))
    if (!is.null(opuestos)) en_celda <- character(0)
    fijas <- setdiff(pregs, en_celda)
    comun <- if (is.null(opuestos) && length(fijas)) paste(sprintf("%s: %s", fijas, vapply(fijas, function(v) textos[[v]][1], character(1))), collapse = ", ") else NA_character_
    # Una regla del formulario se nombra con la frase del catálogo; una del
    # equipo, con el nombre que le puso el equipo.
    frase <- if (identical(rg$tipo, "formulario")) .vmcr_frase_texto(.vnr_entrada(narrativa, rg$id, rg$tabla)$frase) else NA_character_
    encabezado <- if (!is.na(frase)) frase else rg$nombre
    # Los códigos de la celda en el encabezado, si el nombre no los dice.
    if (length(en_celda) && !any(vapply(en_celda, function(v) grepl(v, encabezado, fixed = TRUE), logical(1)))) {
      encabezado <- sprintf("%s (%s)", encabezado, paste(en_celda, collapse = ", "))
    }
    por_caso <- list()
    for (j in seq_along(rg$filas)) {
      i <- rg$filas[j]; id <- rg$ids[j]
      txt <- if (!is.null(opuestos)) opuestos[j] else if (length(en_celda)) paste(vapply(en_celda, function(v) textos[[v]][j], character(1)), collapse = ", ") else .VMCR_X
      por_caso[[id]] <- unique(c(por_caso[[id]], txt))
      agregar_detalle(rg, i, encabezado, paste(sprintf("%s: %s", pregs, vapply(pregs, function(v) textos[[v]][j], character(1))), collapse = "\n"))
    }
    celdas <- vapply(por_caso, function(x) paste(x, collapse = "; "), character(1))
    columnas[[length(columnas) + 1L]] <- list(
      familia = rg$familia, familia_nombre = nombre_fam(rg$familia), tipo = rg$tipo, encabezado = encabezado,
      preguntas = pregs, celdas = celdas, comun = comun, n_casos = length(celdas),
      orden = orden_regla(pregs, rg$objetivo))
  }

  # Columnas por tipo y, dentro, en el orden del formulario (como se lee la
  # ficha); a igual posición, por familia.
  fam <- vapply(columnas, `[[`, character(1), "familia")
  rango_fam <- match(fam, claves_fam); rango_fam[is.na(rango_fam)] <- length(claves_fam) + 1L
  rango_tipo <- match(vapply(columnas, `[[`, character(1), "tipo"), names(.VMCR_TIPOS))
  orden_col <- order(rango_tipo, vapply(columnas, function(c) as.numeric(c$orden), numeric(1)), rango_fam,
                     vapply(columnas, `[[`, character(1), "encabezado"))
  columnas <- columnas[orden_col]

  det <- if (length(detalle)) do.call(rbind, detalle) else vacio$detalle
  if (nrow(det)) {
    col_de <- match(det$regla, vapply(columnas, `[[`, character(1), "encabezado"))
    # Las filas de una columna agrupada (obligatorias, secciones) van con ella.
    col_de[is.na(col_de)] <- match(det$familia[is.na(col_de)], vapply(columnas, `[[`, character(1), "familia_nombre"))
    det <- det[order(match(det$id_caso, filas$id_caso), col_de, det$regla), , drop = FALSE]
    rownames(det) <- NULL
  }
  list(filas = filas, columnas = columnas, detalle = det)
}

# Texto recibido en el archivo de la base para las preguntas de fecha de las
# obligatorias, paralelo a las filas de la tabla principal. Solo xlsx/xls/csv:
# en un .sav la fecha ya viene tipada. NULL si no se puede leer (se avisa en
# stderr; la matriz sigue, con "Vacía" donde no hay dato).
.vmcr_crudos_de_fecha <- function(files, ev, inst) {
  principal <- ev$datos_tablas[["principal"]] %||% ev$datos
  sv <- .vcc_survey(inst)
  if (!is.data.frame(principal) || is.null(sv) || is.null(files$data$path)) return(NULL)
  vars <- intersect(as.character(sv$name[sv$.tipo %in% .VMCR_TIPOS_FECHA]), names(principal))
  if (!length(vars)) return(NULL)
  ext <- tolower(as.character(files$data_ext %||% tools::file_ext(files$data$path))[1])
  crudo <- tryCatch({
    if (ext %in% c("xlsx", "xls")) {
      suppressWarnings(readxl::read_excel(files$data$path, sheet = 1, col_types = "text", .name_repair = "minimal"))
    } else if (ext == "csv") {
      utils::read.csv(files$data$path, colClasses = "character", check.names = FALSE, encoding = "UTF-8")
    } else NULL
  }, error = function(e) {
    message(sprintf("[prosecnur-app] matriz para revisión: base no releída para las fechas: %s", conditionMessage(e)))
    NULL
  })
  if (!is.data.frame(crudo)) return(NULL)
  filas <- .limpieza_filas_origen(principal)
  if (any(filas > nrow(crudo))) return(NULL)
  out <- lapply(intersect(vars, names(crudo)), function(v) as.character(crudo[[v]])[filas])
  names(out) <- intersect(vars, names(crudo))
  out
}
