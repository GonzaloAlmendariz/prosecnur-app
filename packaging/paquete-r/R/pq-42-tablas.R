# Analítica: tablas y archivos. Las tablas salen de las mismas funciones que
# escriben los Excel de la aplicación, así que dan las mismas cifras.

.pq_datos_reporte <- function(estudio) {
  .pq_motor(as.data.frame(reporte_data(estudio$datos, instrumento = .pq_inst(estudio))) |> .pq_atributos(estudio))
}

# reporte_data() deja el formulario adjunto a la base; si la conversión a
# data.frame lo quita, se vuelve a poner.
.pq_atributos <- function(datos, estudio) {
  if (is.null(attr(datos, "instrumento_reporte", exact = TRUE))) attr(datos, "instrumento_reporte") <- .pq_inst(estudio)
  datos
}

# La base lista para analizar: etiquetas, orden, peso y uniones aplicadas.
.pq_revisada <- function(estudio, uniones = TRUE) {
  cfg <- estudio$cfg
  datos <- .pq_datos_reporte(estudio)
  r <- .pq_motor(.analitica_apply_data_review(datos, .pq_inst(estudio), cfg))
  ordinales <- .orden_categorias_ordinal_set(r$inst, cfg)
  d <- .pq_pesar(estudio, r$data)
  if (uniones) {
    u <- .pq_motor(.uniones_opciones_en_base(d, r$inst, cfg, ordinales))
    d <- u$data
    r$inst <- u$inst
  }
  list(data = d, inst = r$inst, ordinales = ordinales, cfg = cfg)
}

.pq_numericas <- function(estudio, variables) variables[.pq_tipo(estudio, variables) %in% c("integer", "decimal", "calculate", "range") & !nzchar(.pq_lista_de(estudio, variables))]

# Preguntas pedidas, o todas las que tienen opciones. Si una está codificada,
# el Excel de la aplicación usa la codificada; aquí se respeta lo que se pide.
.pq_preguntas <- function(estudio, variables, numeros = FALSE) {
  fuera <- unlist(estudio$cfg$variables_excluidas)
  if (is.null(variables)) return(NULL)
  .pq_variables(estudio, variables)
  if (any(variables %in% fuera)) .pq_error("\"", variables[variables %in% fuera][1], "\" está excluida del análisis.")
  sin <- variables[!vapply(variables, function(v) length(.pq_opciones(estudio, v)) > 0L, NA)]
  n <- .pq_numericas(estudio, sin)
  if (length(n) && !numeros) .pq_error("\"", n[1], "\" es un número. Usa tabla_numericas() para su resumen o codificar_rangos() para agruparla.")
  resto <- setdiff(sin, n)
  if (length(resto)) .pq_error("\"", resto[1], "\" es una pregunta de texto. Usa codificar_abierta() para tabularla.")
  variables
}

.pq_cruces <- function(estudio, cruces) {
  if (missing(cruces) || is.null(cruces)) .pq_error("Falta `cruces`: las variables que forman los grupos, por ejemplo cruces = \"sexo\".")
  .pq_variables(estudio, cruces, "cruces")
  for (v in cruces) if (!length(.pq_opciones(estudio, v))) .pq_error("\"", v, "\" no tiene opciones, así que no forma grupos. Si es un número, usa codificar_rangos().")
  fuera <- intersect(cruces, unlist(estudio$cfg$variables_excluidas))
  if (length(fuera)) .pq_error("\"", fuera[1], "\" está excluida del análisis.")
  cruces
}

# Una configuración con una sola sección cuando se piden preguntas concretas;
# sin ellas, las secciones del formulario.
.pq_cfg_de <- function(estudio, variables) {
  cfg <- estudio$cfg
  if (!is.null(variables)) {
    cfg$secciones <- list(list(id = "seleccion", nombre = "Preguntas", orden = 1L, variables = as.list(variables)))
    cfg$numericas <- as.list(.pq_numericas(estudio, variables))
  }
  cfg
}

# Orden de las opciones. Una escala conserva siempre el suyo, y "Otro" y "No
# responde" quedan al final. Desde la versión 6 de la configuración el motor
# respeta el orden del formulario.
.pq_con_orden <- function(estudio, orden) {
  o <- c(formulario = "original", mayor = "desc", menor = "asc")[[.pq_opcion(orden, c("formulario", "mayor", "menor"), "orden")]]
  estudio$cfg$version <- 6
  estudio$cfg$frecuencias$orden <- o
  estudio$cfg$cruces$orden <- o
  estudio
}

.pq_solo <- function(a, variables) {
  # El motor agrega las preguntas que faltan en las secciones; aquí solo van las pedidas.
  if (!is.null(variables)) a$secciones <- list(Preguntas = variables)
  a
}

.pq_args_frecuencias <- function(estudio, variables) {
  .pq_pesar(estudio)
  .pq_motor(.pq_solo(.analitica_frecuencias_args_fn(NULL, .pq_cfg_de(estudio, variables))(.pq_datos_reporte(estudio), .pq_inst(estudio)), variables))
}

#' @export
tabla_frecuencias <- function(estudio, variables = NULL, orden = "formulario") {
  e <- .pq_con_orden(.pq_estudio(estudio), orden)
  .pq_preguntas(e, variables)
  a <- .pq_args_frecuencias(e, variables)
  ctx <- .cruces_contexto_instrumento(a$instrumento)
  v <- unique(unlist(a$secciones, use.names = FALSE))
  pesa <- .pq_ponderado(e)
  t <- .pq_motor(lapply(v, function(x) {
    f <- freq_table_spss(a$data, x, survey = ctx$survey, orders_list = ctx$orders_list, mostrar_todo = a$mostrar_todo,
                         codigos_solo_si_presentes = a$codigos_solo_si_presentes, casos = TRUE)
    if (!nrow(f)) return(NULL)
    total <- f[f$Opciones == "Total", ]
    f <- f[f$Opciones != "Total", ]
    if (a$orden != "original" && !.pq_lista_de(e, x) %in% a$ordinal_lists) f <- .freq_ordenar_cuerpo(f, a$orden, multiple = grepl("^select_multiple", .pq_tipo(e, x)))
    .pq_tabla(variable = rep(x, nrow(f)), pregunta = rep(.pq_etiqueta(e, x), nrow(f)), opcion = as.character(f$Opciones), casos = as.integer(f$n_casos),
      ponderado = round(f$n, 1), porcentaje = round(100 * f$pct, 1), base = rep(as.integer(total$n_casos[1]), nrow(f)))
  }))
  t <- do.call(rbind, t)
  if (is.null(t)) .pq_error("Ninguna de las preguntas tiene respuestas.")
  if (!pesa) t$ponderado <- NULL
  row.names(t) <- NULL
  t
}

# --- Cruces -------------------------------------------------------------------

# Lo que la aplicación toma de la Ficha del estudio y de Cálculo de muestra para
# elegir la prueba de las diferencias.
.pq_regla_diferencias <- function(estudio) {
  m <- estudio$muestra
  columnas <- Filter(Negate(is.null), list(conglomerado = m$conglomerado, estrato = m$estrato))
  list(significancia = if (length(columnas)) columnas, plan = NULL, diseno_muestral = if (!is.null(m)) list(clase = m$clase, origen = "ficha_estudio"), informe = NULL)
}

# La preparación que hace la aplicación antes de cruzar, para una sola base.
.pq_preparar_cruces <- function(estudio, variables, cruces) {
  cfg <- .pq_cfg_de(estudio, variables)
  cfg$cruces$cruces_vars <- as.list(cruces)
  fuera <- .as_chr_vec(cfg$variables_excluidas)
  datos <- .pq_datos_reporte(estudio)
  r <- .pq_motor(.analitica_apply_data_review(datos, .pq_inst(estudio), cfg))
  numericas <- .analitica_declared_numericas(cfg, override_frecuencias = FALSE)
  secs <- .analitica_filter_sections(.secciones_from_config(cfg), r$inst, numericas, fuera)
  if (!is.null(variables)) secs <- list(Preguntas = variables)
  # En una respuesta múltiple los cruces toman el título del formulario.
  nuevas <- unlist(cfg$datos$variable_labels)
  i <- match(names(nuevas), r$inst$survey$name)
  for (k in grep("^label", names(r$inst$survey), value = TRUE)) r$inst$survey[[k]][i[!is.na(i)]] <- unname(nuevas)[!is.na(i)]
  d <- .pq_pesar(estudio, .excluir_cols(r$data, fuera))
  ordinales <- .orden_categorias_ordinal_set(r$inst, cfg)
  plan <- .pq_motor(.uniones_opciones_plan(d, r$inst, cfg, ordinales))
  mapa <- .cruces_vars_parse(cfg$cruces$cruces_vars)
  c(list(cfg = cfg, cruces_map = mapa, cruces_val = names(mapa), excluidas = fuera),
    .analitica_cruces_opciones(cfg$cruces, version = cfg$version),
    list(
      data_sources = list(base = .pq_motor(.uniones_opciones_aplicar_data(d, plan))),
      inst_sources = list(base = .pq_motor(.uniones_opciones_aplicar_inst(r$inst, plan))),
      repeat_design_by_base = list(), modo = "estandar", secs = secs, numericas_arg = numericas,
      ordinal_lists_by_base = list(base = ordinales), notas = .notas_pie_normalizar(cfg$notas),
      sig_estudio = list(rotulos_base = NULL, equivalencias_publicos = NULL,
        graficos_config = .pq_regla_diferencias(estudio), decimales = NULL,
        analitica_config = list(cruces_vars = list(), secciones = list(), cruces = list(cruces_vars = cfg$cruces$cruces_vars, significancia = cfg$cruces$significancia)))
    ))
}

# Letras de los grupos que quedan por debajo de forma significativa. Las marcas
# internas del motor (".b", sin casos suficientes) no se muestran.
.pq_letras <- function(x) {
  x <- as.character(x %||% "")
  if (is.na(x) || startsWith(x, ".")) "" else x
}

.pq_tablas_cruces <- function(estudio, variables, cruces) {
  p <- .pq_preparar_cruces(estudio, variables, cruces)
  .pq_motor(.cruces_preview_tablas(p, "base", limite = .Machine$integer.max))$tablas
}

#' @export
tabla_cruces <- function(estudio, variables = NULL, cruces, orden = "formulario") {
  e <- .pq_con_orden(.pq_estudio(estudio), orden)
  .pq_preguntas(e, variables)
  .pq_cruces(e, cruces)
  t <- .pq_filas_cruces(.pq_tablas_cruces(e, variables, cruces))
  if (is.null(t)) .pq_error("Ninguna de las preguntas tiene respuestas.")
  if (.pq_ponderado(e)) {
    # Con pesos, el motor da la suma de pesos de cada celda. Los casos salen de
    # la misma tabla sin ponderar.
    sin <- e
    sin$cfg$ponderacion$enabled <- FALSE
    s <- .pq_filas_cruces(.pq_tablas_cruces(sin, variables, cruces))
    clave <- function(x) do.call(paste, c(x[c("variable", "opcion", "cruce", "grupo")], sep = "\r"))
    t <- cbind(t[seq_len(match("casos", names(t)))], ponderado = t$casos, t[-seq_len(match("casos", names(t)))])
    t$casos <- s$casos[match(clave(t), clave(s))]
  }
  t$casos <- as.integer(t$casos)
  row.names(t) <- NULL
  t
}

.pq_filas_cruces <- function(t) {
  num <- function(x) if (is.null(x)) NA_real_ else as.numeric(x)
  filas <- lapply(t, function(q) {
    if (isTRUE(q$sin_datos)) return(NULL)
    op <- vapply(q$filas, function(f) as.character(f$etiqueta), "")
    bloque <- function(cruce, grupo, base, celdas, letra) .pq_tabla(
      variable = q$variable, pregunta = q$etiqueta, opcion = op, cruce = cruce, grupo = grupo,
      casos = round(vapply(celdas, function(k) num(k$n), 1), 1), porcentaje = round(100 * vapply(celdas, function(k) num(k$pct), 1), 1),
      base = as.integer(base), letra = letra,
      mayor_que = vapply(celdas, function(k) .pq_letras(k$letras), ""))
    do.call(rbind, c(
      list(bloque("", "Total", q$total$base_n, q$total$celdas, "")),
      unlist(lapply(q$cruces, function(z) lapply(z$columnas, function(k) bloque(z$variable, k$etiqueta, k$base_n, k$celdas, if (is.na(k$letra)) "" else k$letra))), recursive = FALSE)))
  })
  do.call(rbind, filas)
}

#' @export
tabla_diferencias <- function(estudio, cruces, minimo = 0) {
  e <- .pq_estudio(estudio)
  .pq_cruces(e, cruces)
  .pq_numero(minimo, "minimo")
  r <- .cruces_diferencias_de_tablas(.pq_tablas_cruces(e, NULL, cruces))
  message("Se compararon ", .pq_plural(r$cruces_revisados, "cruce", "cruces"), "; ", r$cruces_con_diferencias, if (identical(e$muestra$tipo, "no_probabilistica")) " con alguna diferencia de 10 puntos o más" else " con alguna diferencia significativa",
          if (r$cruces_sin_comparar) paste0(" y ", r$cruces_sin_comparar, " sin casos suficientes para comparar"), ".")
  x <- r$diferencias
  ch <- function(f) vapply(x, function(d) as.character(f(d)), "")
  n <- function(f) vapply(x, function(d) as.numeric(f(d)), 1)
  t <- .pq_tabla(variable = ch(function(d) d$variable), pregunta = ch(function(d) d$pregunta), opcion = ch(function(d) d$respuesta), cruce = ch(function(d) d$cruce),
    grupo_mayor = ch(function(d) d$mayor$etiqueta), porcentaje_mayor = round(100 * n(function(d) d$mayor$pct), 1),
    grupo_menor = ch(function(d) d$menor$etiqueta), porcentaje_menor = round(100 * n(function(d) d$menor$pct), 1),
    puntos = round(n(function(d) d$puntos), 1), otros_pares = as.integer(n(function(d) d$otros_pares)))
  t <- t[t$puntos >= minimo, ]
  t <- t[order(-t$puntos), ]
  row.names(t) <- NULL
  t
}

# --- Archivos -----------------------------------------------------------------

#' @export
exportar_frecuencias <- function(estudio, variables = NULL, archivo, orden = "formulario") {
  e <- .pq_con_orden(.pq_estudio(estudio), orden)
  .pq_preguntas(e, variables, numeros = TRUE)
  archivo <- .pq_archivo(archivo, "xlsx")
  a <- .pq_args_frecuencias(e, variables)
  .pq_motor(reporte_frecuencias(data = a$data, instrumento = a$instrumento, secciones = a$secciones, path_xlsx = archivo,
    orden = a$orden, mostrar_todo = a$mostrar_todo, incluir_titulos = a$incluir_titulos, incluir_secciones = a$incluir_secciones,
    codigos_solo_si_presentes = a$codigos_solo_si_presentes, numericas = a$numericas, ordinal_lists = a$ordinal_lists,
    fuente = a$fuente, notas = a$notas, ficha_tecnica = a$ficha_tecnica,
    identificacion = .freq_identificacion(e$nombre, "peso" %in% names(a$data))))
  .pq_escrito(e, archivo)
}

#' @export
exportar_cruces <- function(estudio, variables = NULL, cruces, archivo, orden = "formulario") {
  e <- .pq_con_orden(.pq_estudio(estudio), orden)
  .pq_preguntas(e, variables, numeros = TRUE)
  .pq_cruces(e, cruces)
  archivo <- .pq_archivo(archivo, "xlsx")
  p <- .pq_preparar_cruces(e, variables, cruces)
  .pq_motor({
    previa <- .sig_informe_preparar(p$sig_estudio, p$data_sources, p$inst_sources, "base")
    on.exit(options(previa), add = TRUE)
    s <- .cruces_significancia_normalizar(.sig_spec_vigente(p$significancia))
    reporte_cruces(data = p$data_sources$base, instrumento = p$inst_sources$base, SECCIONES = p$secs %||% .secciones_desde_instrumento(p$inst_sources$base),
      cruces = p$cruces_val, modo = "estandar", path_xlsx = archivo, numericas = if (length(p$numericas_arg)) p$numericas_arg,
      show_sig = p$show_sig, alpha = p$alpha, significancia = s, incluir_total = p$incluir_total, incluir_titulos = p$incluir_titulos,
      incluir_secciones = p$incluir_secciones, orden = p$orden_cruces, ordinal_lists = p$ordinal_lists_by_base$base,
      fuente = p$notas$fuente %||% "", notas = p$notas, brecha_filas = FALSE, brecha_cols = FALSE, aplicar_semaforo = FALSE,
      ficha_tecnica = list(reporte = "Cruces", detalles = list("Variables de cruce" = paste(p$cruces_val, collapse = ", "),
        "Significancia estadistica" = .cruces_sig_ficha(s, p$alpha))))
  })
  .pq_escrito(e, archivo)
}

#' @export
exportar_base <- function(estudio, archivo, valores = NULL) {
  e <- .pq_estudio(estudio)
  archivo <- .pq_archivo(archivo, c("sav", "xlsx", "csv"))
  ext <- tolower(tools::file_ext(archivo))
  if (ext == "sav" && !is.null(valores)) .pq_aviso("`valores` no cambia un archivo de SPSS: lleva los códigos con sus etiquetas.")
  valores <- .pq_opcion(valores %||% if (ext == "csv") "etiquetas" else "ambos", if (ext == "csv") c("etiquetas", "codigos") else c("ambos", "etiquetas", "codigos"), "valores")
  r <- .pq_revisada(e, uniones = FALSE)
  d <- .pq_motor(.bases_normalize_other_selects(r$data, r$inst))
  # Las columnas que no están en el formulario, como el identificador, se quedan.
  r$cfg$variables_extra_incluidas <- as.list(names(e$datos))
  fuera <- setdiff(.pq_motor(.analitica_bases_cols_fuera(d, r$inst, r$cfg)), c("peso", unlist(r$cfg$variables_excluidas)))
  vacias <- intersect(fuera, names(e$datos)[vapply(e$datos, function(x) !any(.pq_con_texto(x)), NA)])
  if (length(vacias)) .pq_aviso("No se exporta", if (length(vacias) > 1L) "n", " ", .pq_lista(vacias), ": sin ningún dato.")
  fuera <- setdiff(fuera, setdiff(names(e$datos), vacias))
  d <- .excluir_cols(d, c(fuera, unlist(r$cfg$variables_excluidas)))
  .pq_motor({
    if (ext == "sav") {
      .bases_export_sav(d, r$inst, archivo, NULL)
    } else if (ext == "csv") {
      .bases_write_csv(.aplicar_etiquetas(.expand_multiselect(d, r$inst), r$inst, valores = valores, multi_select = "dummy_01"), archivo)
    } else {
      b <- .bases_dummies_si_no(.expand_multiselect(d, r$inst), r$inst)
      cod <- .aplicar_etiquetas(b, r$inst, valores = "codigos", multi_select = "dummy_01")
      lab <- if (valores == "codigos") cod else .aplicar_etiquetas(b, r$inst, valores = "etiquetas", multi_select = "dummy_01")
      .bases_write_xlsx(cod, lab, archivo, valores = valores, ficha_tecnica = FALSE, color_recod = TRUE, type_map = pulso_recod_type_map(r$inst$survey))
    }
  })
  .pq_escrito(e, archivo)
}

#' @export
exportar_libro_codigos <- function(estudio, archivo) {
  e <- .pq_estudio(estudio)
  archivo <- .pq_archivo(archivo, c("xlsx", "pdf"))
  cfg <- e$cfg
  .pq_motor(.analitica_codebook_render_fn(cfg, tolower(tools::file_ext(archivo)), analitica_codigos_especiales_efectivos(.as_int_vec(cfg$codebook$codigos_solo_si_presentes)),
    .pq_numericas(e, names(e$datos)), .as_chr_vec(cfg$variables_excluidas), sid = NULL)(.pq_datos_reporte(e), .pq_inst(e), archivo))
  .pq_escrito(e, archivo)
}

#' @export
exportar_formulario <- function(estudio, archivo) {
  e <- .pq_estudio(estudio)
  archivo <- .pq_archivo(archivo, "xlsx")
  writeBin(e$formulario, archivo)
  .pq_escrito(e, archivo)
}

#' @export
exportar_ficha <- function(estudio, ficha, archivo) {
  e <- .pq_estudio(estudio)
  if (missing(ficha)) .pq_error("Falta `ficha`: los datos que solo tú conoces, por ejemplo list(\"Universo\" = \"Estudiantes matriculados\").")
  x <- .pq_rotulos(lapply(ficha, paste, collapse = ", "), "ficha", "list(\"Universo\" = \"Estudiantes matriculados\")")
  archivo <- .pq_archivo(archivo, "xlsx")
  s <- .pq_encuesta(e)
  propios <- c("Estudio" = e$nombre, "Casos analizados" = format(nrow(e$datos), big.mark = ","),
    "Casos recibidos" = format(e$recibidos, big.mark = ","), "Variables" = as.character(ncol(e$datos)),
    "Reglas revisadas" = if (!is.null(e$revision)) as.character(nrow(e$revision$resumen)),
    "Decisiones de limpieza" = if (length(e$decisiones)) as.character(nrow(tabla_decisiones(e))),
    "Variables codificadas" = if (length(e$codificadas)) paste(e$codificadas, collapse = ", "),
    "Ponderación" = if (!.pq_ponderado(e)) "Sin ponderar" else if (identical(e$cfg$ponderacion$modo, "columna")) paste("Columna", e$cfg$ponderacion$peso_columna)
                    else paste("Por márgenes de", paste(vapply(e$cfg$ponderacion$rake$margins, function(m) .pq_etiqueta(e, m$var), ""), collapse = ", ")))
  # Lo que escribe la persona manda sobre lo calculado.
  propios <- propios[!.normalize_text(names(propios)) %in% .normalize_text(names(x))]
  .pq_libro(list("Ficha técnica" = data.frame(Campo = c(names(x), names(propios)), Detalle = unname(c(x, propios)))), archivo)
  .pq_escrito(e, archivo)
}
