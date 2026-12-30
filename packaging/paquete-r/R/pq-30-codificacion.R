# Codificación: códigos para lo que se respondió con texto, rangos para los
# números y grupos para las opciones. Cada función crea `<variable>_recod` con
# los mismos pasos que la aplicación (plantilla, volcado y adaptación) y deja la
# variable original como estaba.

.pq_familias <- function(estudio) {
  clave <- paste("familias", digest::digest(list(estudio$formulario, names(estudio$datos)), algo = "xxhash64"))
  if (is.null(.pq_cache[[clave]])) {
    .pq_cache[[clave]] <- .pq_motor({
      ruta <- tempfile(fileext = ".xlsx")
      escribir_plantilla_familias(inst = .pq_inst(estudio, "limpieza"), dat = list(raw = .codif_prepare_data_for_adapt(estudio$datos)), path = ruta)
      f <- .familias_rows_from_df(readxl::read_excel(ruta, sheet = "familias"))
      unlink(ruta)
      f
    })
  }
  .pq_cache[[clave]]
}

.pq_familia <- function(estudio, variable) {
  for (r in .pq_familias(estudio)) if (identical(r$parent, variable)) return(r)
  NULL
}

# Pregunta de texto que acompaña a una cerrada ("Otro, especifique").
.pq_texto_de_otro <- function(estudio, variable) {
  r <- .pq_familia(estudio, variable)
  t <- as.character(r$text_col %||% "")
  if (length(t) && nzchar(t) && t %in% names(estudio$datos)) return(t)
  cand <- paste0(variable, c("_otro", "_otra", "_otros", "_other", "_esp", "_especifique"))
  cand <- cand[cand %in% names(estudio$datos)]
  if (length(cand)) cand[1] else ""
}

# Código de la opción "Otro" de una pregunta.
.pq_codigo_de_otro <- function(estudio, variable) {
  o <- .pq_opciones(estudio, variable)
  i <- which(grepl("^(otro|otra|other)", .normalize_text(o)) | tolower(names(o)) %in% c("otro", "otra", "other"))
  if (!length(i)) .pq_error("\"", variable, "\" no tiene una opción \"Otro\" entre sus opciones: ", .pq_lista(o), ".")
  names(o)[i[1]]
}

# La misma cadena que recorre la aplicación al aplicar la codificación.
.pq_codificar <- function(estudio, variable, tipo, grupos, texto = "", multiple = FALSE, agrupacion = NULL) {
  e <- estudio
  carpeta <- tempfile("codificacion-")
  dir.create(carpeta)
  on.exit(unlink(carpeta, recursive = TRUE), add = TRUE)
  f <- function(x) file.path(carpeta, x)
  inst <- .pq_inst(e, "limpieza")
  r <- .pq_motor({
    datos <- .codif_prepare_data_for_adapt(e$datos)
    fila <- .pq_familia(e, variable) %||% list(q_order = 1L)
    fila$use <- TRUE
    fila$tipo <- if (is.null(agrupacion)) tipo else "text"
    fila$parent <- variable
    fila$parent_col <- variable
    fila$text_col <- texto
    fila$modo_so <- if (tipo == "select_one") "padre" else ""
    if (tipo == "select_multiple") {
      fila$other_dummy_col <- paste0(variable, "/", .pq_codigo_de_otro(e, variable))
    }
    pl <- f("codigos.xlsx")
    if (is.null(agrupacion)) {
      .familias_draft_to_xlsx(list(rows = list(fila)), f("familias.xlsx"))
      partes <- leer_familias_clasificar(path = f("familias.xlsx"), inst = inst, dat = list(raw = datos), verbose = FALSE)
      exportar_plantilla_codificacion_xlsx(construir_plantilla_desde_familias(inst = inst, dat = list(raw = datos), split = partes), path_xlsx = pl, inst = inst)
      wb <- openxlsx::loadWorkbook(pl)
      ok <- switch(tipo,
        text = if (.codif_texto_sale_multiple(grupos, multiple)) .patch_text_matrix_sm_sheet(wb, variable, variable, variable, grupos, datos)
               else .patch_text_sheet(wb, variable, paste0(variable, "_recod"), variable, grupos, datos),
        select_one = .patch_so_padre_sheet(wb, variable, variable, texto, grupos, datos, reserved_codes = .codif_choice_codes_for_var(inst, variable)),
        select_multiple = .patch_sm_sheet(wb, variable, variable, texto, grupos, datos, other_dummy_col = as.character(fila$other_dummy_col %||% "")),
        integer = .patch_integer_sheet(wb, variable, variable, grupos, datos))
      if (!isTRUE(ok)) stop("no se pudo preparar la codificación de \"", variable, "\".")
      openxlsx::saveWorkbook(wb, pl, overwrite = TRUE)
    } else {
      openxlsx::write.xlsx(list(vacia = data.frame(a = 1)), pl)
      openxlsx::write.xlsx(list(familias = data.frame(parent = variable, text_col = "")), f("familias.xlsx"))
    }
    openxlsx::write.xlsx(datos, f("datos.xlsx"), overwrite = TRUE)
    de <- function(t) if (is.null(agrupacion) && tipo == t) variable else character(0)
    .codif_apply_job_runner(xls_path = .pq_ruta(e), data_path = f("datos.xlsx"), codes_path = pl, fam_path = f("familias.xlsx"),
      data_out = f("base.xlsx"), inst_out = f("formulario.xlsx"), sm_vars = de("select_multiple"), so_parent_vars = de("select_one"),
      so_child_vars = character(0), int_vars = de("integer"), text_vars = de("text"),
      agrupaciones = if (is.null(agrupacion)) list() else list(agrupacion))
    list(datos = as.data.frame(.read_excel_data(f("base.xlsx"), sheet = 1L), check.names = FALSE), bytes = .pq_bytes(f("formulario.xlsx")))
  })
  e$formulario <- r$bytes
  d <- as.data.frame(.pq_motor(normalize_data_for_xlsform(r$datos, .pq_inst(e))), check.names = FALSE)
  if (nrow(d) != nrow(estudio$datos)) .pq_error("La codificación de \"", variable, "\" cambió el número de casos.")
  # Las columnas que ya estaban conservan su valor y su tipo.
  nuevas <- setdiff(names(d), c(names(estudio$datos), "_index"))
  destino <- paste0(variable, "_recod")
  if (!destino %in% nuevas) .pq_error("La codificación de \"", variable, "\" no produjo ", destino, ".")
  e$datos <- d[, setdiff(names(d), setdiff("_index", names(estudio$datos))), drop = FALSE]
  for (v in intersect(names(estudio$datos), names(e$datos))) e$datos[[v]] <- estudio$datos[[v]]
  e$codificadas <- c(e$codificadas, destino)
  .pq_procede(e, destino, c(variable, texto))
}

.pq_sin_codificar <- function(estudio, variable) {
  if (paste0(variable, "_recod") %in% names(estudio$datos)) .pq_error("\"", variable, "\" ya está codificada en ", variable, "_recod. Para cambiarla, parte del estudio anterior a esa codificación.")
}

# `codigos` llega como lista de categoría a textos, o como la tabla de
# leer_codigos() con las columnas texto y codigo (y etiqueta, si la hay).
.pq_categorias <- function(codigos, variable) {
  if (is.data.frame(codigos)) {
    if ("variable" %in% names(codigos)) codigos <- codigos[codigos$variable %in% variable, , drop = FALSE]
    if (!all(c("texto", "categoria") %in% names(codigos))) .pq_error("La tabla de `codigos` necesita las columnas texto y categoria.")
    codigos <- codigos[!is.na(codigos$categoria) & nzchar(trimws(codigos$categoria)) & !is.na(codigos$texto), , drop = FALSE]
    if (!nrow(codigos)) .pq_error("La tabla de `codigos` no trae categorías para \"", variable, "\".")
    # Un texto con varias categorías las lleva separadas por punto y coma.
    partes <- strsplit(as.character(codigos$categoria), " *; *")
    largo <- data.frame(texto = rep(as.character(codigos$texto), lengths(partes)), categoria = trimws(unlist(partes)))
    largo <- largo[nzchar(largo$categoria), ]
    orden <- unique(largo$categoria)
    if (all(grepl("^[0-9]+ *- *", orden))) orden <- orden[order(as.numeric(sub(" *-.*", "", orden)))]
    codigos <- lapply(stats::setNames(orden, orden), function(k) largo$texto[largo$categoria == k])
  }
  if (is.function(codigos)) .pq_error("`codigos` es una lista, no una función.")
  codigos <- as.list(codigos)
  if (!length(codigos) || is.null(names(codigos)) || any(!nzchar(names(codigos)))) {
    .pq_error("`codigos` es una lista con el nombre de cada categoría y sus textos: list(\"Infraestructura\" = c(\"Más aulas\", \"Faltan enchufes\")).")
  }
  codigos
}

.pq_textos_ajenos <- function(estudio, columna, categorias) {
  hay <- unique(.normalize_text(as.character(estudio$datos[[columna]])))
  pedidos <- unlist(categorias, use.names = FALSE)
  ajenos <- pedidos[!.normalize_text(pedidos) %in% hay]
  if (length(ajenos)) .pq_aviso("No hay respuestas en \"", columna, "\" con ", if (length(ajenos) == 1L) "el texto " else "los textos ", .pq_lista(paste0("\"", ajenos, "\""), 4L), ".")
}

#' @export
codificar_abierta <- function(estudio, variables, codigos) {
  e <- .pq_estudio(estudio)
  .pq_variables(e, variables, una = TRUE)
  .pq_sin_codificar(e, variables)
  if (nzchar(.pq_lista_de(e, variables))) .pq_error("\"", variables, "\" es una pregunta con opciones. Usa codificar_otro() para su texto de \"Otro\" o codificar_grupos() para juntar opciones.")
  k <- .pq_categorias(codigos, variables)
  .pq_textos_ajenos(e, variables, k)
  grupos <- lapply(seq_along(k), function(i) list(id = paste0("g", i), codigo = as.character(i), etiqueta = names(k)[i], origen = "nuevo", respuestas = as.list(as.character(k[[i]]))))
  .pq_codificar(e, variables, "text", grupos)
}

#' @export
codificar_otro <- function(estudio, variables, codigos) {
  e <- .pq_estudio(estudio)
  .pq_variables(e, variables, una = TRUE)
  .pq_sin_codificar(e, variables)
  o <- .pq_opciones(e, variables)
  if (!length(o)) .pq_error("\"", variables, "\" no es una pregunta con opciones: nombra la pregunta, no su texto de \"Otro\".")
  texto <- .pq_texto_de_otro(e, variables)
  if (!nzchar(texto)) .pq_error("No encontré la pregunta de texto que acompaña a \"", variables, "\", por ejemplo ", variables, "_otro.")
  k <- .pq_categorias(codigos, variables)
  .pq_textos_ajenos(e, texto, k)
  usados <- names(o)
  grupos <- list()
  for (i in seq_along(k)) {
    # Una categoría que se llama como una opción es esa opción.
    j <- match(.codif_rotulo_norm(names(k)[i]), .codif_rotulo_norm(o))
    if (is.na(j)) j <- match(names(k)[i], names(o))
    codigo <- if (is.na(j)) .codif_codigo_siguiente(usados) else names(o)[j]
    usados <- c(usados, codigo)
    grupos[[i]] <- list(id = paste0("g", i), codigo = codigo, etiqueta = if (is.na(j)) names(k)[i] else unname(o[j]),
                        origen = if (is.na(j)) "nuevo" else "existente", respuestas = as.list(as.character(k[[i]])))
  }
  .pq_codificar(e, variables, sub(" .*", "", .pq_tipo(e, variables)), grupos, texto = texto)
}

# Rangos con nombre y sus dos límites. Los dos límites entran en el rango.
.pq_rangos <- function(rangos, argumento, se_tocan = FALSE) {
  mal <- paste0("`", argumento, "` es una lista con el nombre de cada rango y sus límites: list(\"16 a 19\" = c(16, 19), \"20 a más\" = c(20, Inf)).")
  if (!is.list(rangos) || !length(rangos) || is.null(names(rangos)) || any(!nzchar(names(rangos)))) .pq_error(mal)
  for (r in rangos) if (!is.numeric(r) || length(r) != 2L || anyNA(r)) .pq_error(mal)
  li <- vapply(rangos, min, 1); ls <- vapply(rangos, max, 1)
  o <- order(li)
  cruce <- if (se_tocan) li[o][-1] < ls[o][-length(o)] else li[o][-1] <= ls[o][-length(o)]
  if (any(cruce)) .pq_error("Los rangos \"", names(rangos)[o][which(cruce)[1]], "\" y \"", names(rangos)[o][which(cruce)[1] + 1L], "\" se cruzan.")
  data.frame(nombre = names(rangos), desde = unname(li), hasta = unname(ls))
}

#' @export
codificar_rangos <- function(estudio, variables, rangos) {
  e <- .pq_estudio(estudio)
  .pq_variables(e, variables, una = TRUE)
  .pq_sin_codificar(e, variables)
  if (nzchar(.pq_lista_de(e, variables))) .pq_error("\"", variables, "\" es una pregunta con opciones: júntalas con codificar_grupos().")
  x <- suppressWarnings(as.numeric(as.character(e$datos[[variables]])))
  if (all(is.na(x))) .pq_error("\"", variables, "\" no tiene números.")
  if (missing(rangos)) rangos <- NULL
  l <- .pq_rangos(rangos, "rangos")
  li <- l$desde; ls <- l$hasta
  fuera <- !is.na(x) & !vapply(x, function(v) any(v >= li & v <= ls), NA)
  if (any(fuera)) .pq_aviso(.pq_plural(sum(fuera), "caso queda", "casos quedan"), " sin rango en \"", variables, "\": ", .pq_lista(sort(unique(x[fuera]))), ".")
  grupos <- lapply(seq_along(rangos), function(i) list(id = paste0("g", i), codigo = as.character(i), etiqueta = names(rangos)[i], origen = "nuevo",
    regla = if (is.infinite(ls[i]) && is.infinite(li[i])) list(tipo = "gte", value = -1e300) else if (is.infinite(ls[i])) list(tipo = "gte", value = li[i])
            else if (is.infinite(li[i])) list(tipo = "lte", value = ls[i]) else list(tipo = "between", min = li[i], max = ls[i])))
  .pq_codificar(e, variables, "integer", grupos)
}

#' @export
codificar_grupos <- function(estudio, variables, grupos) {
  e <- .pq_estudio(estudio)
  .pq_variables(e, variables, una = TRUE)
  .pq_sin_codificar(e, variables)
  if (!grepl("^select_one", .pq_tipo(e, variables))) .pq_error("codificar_grupos() junta las opciones de una pregunta de respuesta única. Para \"", variables, "\" usa codificar_rangos(), codificar_abierta() o unir_opciones().")
  if (missing(grupos) || !is.list(grupos) || is.null(names(grupos)) || any(!nzchar(names(grupos)))) {
    .pq_error("`grupos` es una lista con el nombre de cada grupo y sus opciones: list(\"Lima\" = \"15\", \"Otras regiones\" = c(\"1\", \"2\")).")
  }
  k <- lapply(grupos, function(g) .pq_codigos(e, variables, g, "grupos"))
  sin <- setdiff(names(.pq_opciones(e, variables)), unlist(k))
  hay <- intersect(sin, unique(as.character(e$datos[[variables]])))
  if (length(hay)) .pq_aviso("Quedan sin grupo ", .pq_lista(paste0(hay, " (", .pq_opciones(e, variables)[hay], ")")), ": sus casos no tendrán dato en ", variables, "_recod.")
  s <- codif_agrupar_normalizar_spec(list(parent = variables, target = paste0(variables, "_recod"),
    categorias = lapply(seq_along(k), function(i) list(codigo = as.character(i), etiqueta = names(k)[i], codigos = as.list(k[[i]])))))
  .pq_motor(codif_agrupar_validar_spec(s))
  .pq_codificar(e, variables, "select_one", list(), agrupacion = s)
}

# --- Tablas -------------------------------------------------------------------

.pq_con_texto <- function(x) !is.na(x) & nzchar(trimws(as.character(x)))

#' @export
tabla_abiertas <- function(estudio) {
  e <- .pq_estudio(estudio)
  s <- .pq_encuesta(e)
  v <- s$name[s$type == "text"]
  v <- setdiff(v, .pq_columnas_id(e))
  cerradas <- s$name[grepl("^select_", s$type)]
  otro <- vapply(cerradas, function(x) .pq_texto_de_otro(e, x), "")
  de <- names(otro)[match(v, otro)]
  .pq_tabla(
    variable = v, etiqueta = .pq_etiqueta(e, v),
    otro_de = ifelse(is.na(de), "", de),
    respuestas = vapply(v, function(x) sum(.pq_con_texto(e$datos[[x]])), 1L),
    textos = vapply(v, function(x) length(unique(.normalize_text(e$datos[[x]][.pq_con_texto(e$datos[[x]])]))), 1L),
    codificada = paste0(ifelse(is.na(de), v, de), "_recod") %in% names(e$datos)
  )
}

#' @export
tabla_textos <- function(estudio, variables) {
  e <- .pq_estudio(estudio)
  .pq_variables(e, variables, una = TRUE)
  o <- .pq_opciones(e, variables)
  columna <- if (length(o)) .pq_texto_de_otro(e, variables) else variables
  if (!nzchar(columna)) .pq_error("\"", variables, "\" no tiene una pregunta de texto de \"Otro\".")
  hay <- .pq_con_texto(e$datos[[columna]])
  x <- trimws(as.character(e$datos[[columna]][hay]))
  n <- .normalize_text(x)
  casos <- tapply(seq_along(n), factor(n, unique(n)), length)
  primero <- x[match(names(casos), n)]
  recod <- paste0(variables, "_recod")
  cat <- rep("", length(casos))
  if (recod %in% names(e$datos)) {
    partes <- function(v) strsplit(ifelse(is.na(v), "", as.character(v)), "[ ;]+")
    i <- match(names(casos), n)
    k <- partes(e$datos[[recod]][hay][i])
    et <- .pq_opciones(e, recod)
    # En un "Otro", la categoría es lo que la codificación añadió a la respuesta.
    if (length(o)) {
      antes <- partes(e$datos[[variables]][hay][i])
      sigue <- .pq_codigo_de_otro(e, variables)
      k <- Map(function(z, a) if (sigue %in% z) character() else setdiff(z, a), k, antes)
    }
    cat <- vapply(k, function(z) paste(ifelse(z %in% names(et), et[z], z), collapse = "; "), "")
  }
  t <- .pq_tabla(texto = primero, casos = as.integer(casos), categoria = cat)
  t <- t[order(-t$casos, tolower(t$texto)), ]
  row.names(t) <- NULL
  t
}

#' @export
tabla_palabras <- function(estudio, variables) {
  e <- .pq_estudio(estudio)
  .pq_variables(e, variables, una = TRUE)
  x <- as.character(e$datos[[variables]])
  hay <- which(.pq_con_texto(x))
  p <- lapply(x[hay], function(t) unique(strsplit(gsub("[^[:alnum:]]+", " ", tolower(t)), " ")[[1]]))
  p <- unlist(lapply(p, function(z) z[nchar(z) > 2L & !.txt_sin_tildes(z) %in% .txt_palabras_vacias("funcionales")]))
  if (!length(p)) return(.pq_tabla(palabra = character(), casos = integer(), porcentaje = numeric()))
  # Con y sin tilde es la misma palabra: se muestra la forma más usada.
  n <- .normalize_text(p)
  casos <- tapply(p, n, length)
  forma <- tapply(p, n, function(z) names(sort(table(z), decreasing = TRUE))[1])
  t <- .pq_tabla(palabra = unname(as.character(forma)), casos = as.integer(casos), porcentaje = round(100 * as.integer(casos) / length(hay), 1))
  t <- t[order(-t$casos, t$palabra), ]
  row.names(t) <- NULL
  t
}

# --- Plantilla de Excel -------------------------------------------------------

#' @export
exportar_codigos <- function(estudio, variables, archivo) {
  e <- .pq_estudio(estudio)
  variables <- .pq_variables(e, variables)
  archivo <- .pq_archivo(archivo, "xlsx")
  hojas <- lapply(stats::setNames(variables, substr(variables, 1L, 31L)), function(v) {
    t <- tabla_textos(e, v)
    data.frame(variable = rep(v, nrow(t)), texto = t$texto, casos = t$casos, categoria = t$categoria)
  })
  .pq_libro(hojas, archivo)
  .pq_escrito(e, archivo)
}

#' @export
leer_codigos <- function(archivo) {
  archivo <- path.expand(.pq_texto(archivo, "archivo"))
  if (!file.exists(archivo)) .pq_error("No existe el archivo \"", archivo, "\".")
  t <- .pq_motor(lapply(readxl::excel_sheets(archivo), function(h) as.data.frame(readxl::read_excel(archivo, sheet = h, col_types = "text"))))
  falta <- vapply(t, function(x) !all(c("variable", "texto", "categoria") %in% names(x)), NA)
  if (all(falta)) .pq_error("El archivo no tiene las columnas variable, texto y categoria. Genéralo con exportar_codigos().")
  t <- do.call(rbind, lapply(t[!falta], function(x) x[, c("variable", "texto", "categoria")]))
  t[!is.na(t$categoria) & nzchar(trimws(t$categoria)), , drop = FALSE]
}
