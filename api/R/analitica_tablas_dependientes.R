# analitica_tablas_dependientes.R — ADR 0157, fase 4a
#
# Analítica trabaja las preguntas de un `begin_repeat` desde su encuesta. La
# lectura no cambia la base activa: `.load_rp_sources()` ya prepara todas las
# fuentes del estudio, la tabla incluida, y cada pregunta del repeat se lee de
# la tabla con la configuración de la tabla (ADR 0157, punto 8). La escritura
# reparte: lo que el analista edita en la encuesta sobre una pregunta del
# repeat (etiqueta, inclusión, etiquetas de sus opciones) se guarda también en
# la configuración de la tabla, que es la que usan sus entregables.

#' Unidad de una tabla dependiente a partir de su data preparada.
#' @noRd
.analitica_td_unidad <- function(data, meta) {
  llave <- as.character(meta$link_key %||% "_parent_index")[1]
  n_enc <- if (is.data.frame(data) && llave %in% names(data)) {
    v <- data[[llave]]
    length(unique(v[!is.na(v) & nzchar(as.character(v))]))
  } else NA_integer_
  list(
    n_registros = if (is.data.frame(data)) nrow(data) else as.integer(meta$n_filas %||% NA_integer_),
    n_encuestados = as.integer(n_enc)
  )
}

#' Rótulo de un grupo que se repite, sin el marcador de la etiqueta dinámica
#' ("Evaluación de la atención: ${current_label}" -> "Evaluación de la atención").
#' @noRd
.analitica_td_rotulo <- function(rotulo, grupo) {
  r <- as.character(rotulo %||% "")[1]
  if (is.na(r)) r <- ""
  r <- trimws(gsub("\\s*[:,-]?\\s*\\$\\{[^}]*\\}\\s*", " ", r))
  if (nzchar(r)) r else as.character(grupo %||% "")[1]
}

#' Filas de "Variables de la base" para las preguntas de las tablas de `madre`.
#'
#' Cada fila es la de `.analitica_data_review_payload()` sobre la tabla, con su
#' configuración, más `tabla` (clave, grupo y unidad). Vacío si `madre` no tiene
#' tablas o si sus fuentes no están preparadas.
#' @noRd
analitica_variables_de_tablas <- function(sid, madre) {
  vars <- codif_variables_de_tablas(sid, madre)
  if (!length(vars)) return(list())
  fuentes <- tryCatch(.load_rp_sources(sid), error = function(e) NULL)
  if (is.null(fuentes)) return(list())
  bases <- estudio_list_bases(sid)
  grupos <- codif_grupos_repeat_del_instrumento(tryCatch(codif_inst_cached(sid, madre), error = function(e) NULL))
  out <- list()
  for (clave in unique(unname(vars))) {
    data <- fuentes$data_sources[[clave]]
    inst <- fuentes$inst_sources[[clave]]
    if (!is.data.frame(data) || is.null(inst)) next
    cfg <- .analitica_cfg_para_base(sid, clave) %||% list()
    filas <- tryCatch(.analitica_data_review_payload(data, inst, cfg), error = function(e) list())
    suyas <- names(vars)[vars == clave]
    meta <- bases[[clave]] %||% list()
    grupo <- as.character(meta$repeat_group %||% "")[1]
    seccion <- .analitica_td_rotulo((grupos[[grupo]] %||% list())$rotulo, grupo)
    tabla <- c(list(clave = clave, grupo = grupo), .analitica_td_unidad(data, meta))
    for (f in filas) {
      nm <- as.character(f$name %||% "")
      padre <- as.character(f$dummy_parent %||% "")
      if (!(nm %in% suyas || (nzchar(padre) && padre %in% suyas))) next
      f$tabla <- tabla
      # Su sección es el grupo que se repite, con el nombre que le da el formulario.
      f$seccion <- seccion
      out[[length(out) + 1L]] <- f
    }
  }
  out
}

#' "Variables de la base" de la encuesta activa: sus filas sin las preguntas del
#' repeat (en la encuesta no tienen datos) y, después, las de sus tablas.
#' @noRd
analitica_variables_de_la_encuesta <- function(sid, filas_propias) {
  madre <- as.character(estudio_active_base(sid) %||% "")[1]
  bases <- estudio_list_bases(sid)
  if (!nzchar(madre) || is.null(bases[[madre]]) || estudio_es_tabla_dependiente(bases[[madre]])) return(filas_propias)
  vars <- codif_variables_de_tablas(sid, madre)
  if (!length(vars)) return(filas_propias)
  propias <- Filter(function(f) {
    nm <- as.character(f$name %||% "")
    padre <- as.character(f$dummy_parent %||% "")
    !(nm %in% names(vars) || (nzchar(padre) && padre %in% names(vars)))
  }, filas_propias)
  c(propias, analitica_variables_de_tablas(sid, madre))
}

#' ¿`clave` es una de las variables `suyas` o una columna de sus opciones
#' (`srv_temas/legal`, `srv_temas.legal`)?
#' @noRd
.analitica_td_es_de <- function(clave, suyas) {
  if (!length(clave)) return(logical(0))
  base <- sub("[/.].*$", "", clave)
  clave %in% suyas | base %in% suyas
}

#' Lleva a la configuración de cada tabla lo que CAMBIÓ en este guardado de la
#' encuesta sobre las preguntas del repeat: etiqueta de la variable, etiquetas
#' de sus opciones (van por variable) e inclusión. Compara `cfg_previa` con
#' `cfg`; lo que no cambió no toca la tabla, así se conserva lo que la tabla ya
#' tenía (ediciones hechas con la tabla activa, antes de la fase 4a). Solo actúa
#' cuando la configuración se guarda por base (ADR 0061): con configuración
#' global, la tabla ya lee la misma.
#' @noRd
analitica_config_repartir_tablas <- function(sid, cfg, cfg_previa = NULL) {
  if (!.analitica_config_es_por_base(sid)) return(invisible(FALSE))
  madre <- as.character(estudio_active_base(sid) %||% "")[1]
  bases <- estudio_list_bases(sid)
  if (!nzchar(madre) || is.null(bases[[madre]]) || estudio_es_tabla_dependiente(bases[[madre]])) {
    return(invisible(FALSE))
  }
  vars <- codif_variables_de_tablas(sid, madre)
  if (!length(vars)) return(invisible(FALSE))
  antes <- .analitica_datos_config(cfg_previa %||% list())
  ahora <- .analitica_datos_config(cfg)
  excl_antes <- .as_chr_vec((cfg_previa %||% list())$variables_excluidas)
  excl_ahora <- .as_chr_vec(cfg$variables_excluidas)
  s <- session_get(sid)
  configs <- s$analitica_config_por_base
  if (!is.list(configs)) configs <- list()
  cambio <- FALSE
  for (clave in unique(unname(vars))) {
    suyas <- names(vars)[vars == clave]
    previa <- .analitica_cfg_para_base(sid, clave, s) %||% list()
    nueva <- previa

    etiquetas <- .analitica_named_chr_map(nueva$datos$variable_labels)
    claves_vl <- unique(c(names(antes$variable_labels), names(ahora$variable_labels)))
    for (k in claves_vl[.analitica_td_es_de(claves_vl, suyas)]) {
      a <- antes$variable_labels[[k]]
      b <- ahora$variable_labels[[k]]
      if (identical(a, b)) next
      etiquetas[[k]] <- b
    }
    nueva$datos$variable_labels <- etiquetas

    opciones <- if (is.list(nueva$datos$value_labels)) nueva$datos$value_labels else list()
    claves_op <- unique(c(names(antes$value_labels), names(ahora$value_labels)))
    for (k in claves_op[.analitica_td_es_de(claves_op, suyas)]) {
      if (identical(antes$value_labels[[k]], ahora$value_labels[[k]])) next
      opciones[[k]] <- ahora$value_labels[[k]]
    }
    nueva$datos$value_labels <- opciones

    excl <- .as_chr_vec(nueva$variables_excluidas)
    tocadas <- unique(c(excl_antes, excl_ahora))
    for (k in tocadas[.analitica_td_es_de(tocadas, suyas)]) {
      if ((k %in% excl_antes) == (k %in% excl_ahora)) next
      excl <- if (k %in% excl_ahora) unique(c(excl, k)) else setdiff(excl, k)
    }
    nueva$variables_excluidas <- as.list(excl)

    if (!identical(nueva, previa)) {
      configs[[clave]] <- nueva
      cambio <- TRUE
    }
  }
  if (cambio) session_set(sid, "analitica_config_por_base", configs)
  invisible(cambio)
}

#' Suma a la vista previa de Frecuencias de la encuesta las tablas de las
#' preguntas del repeat que se pidieron por nombre.
#'
#' Cada pregunta se calcula en su tabla dependiente, con su configuración y las
#' mismas reglas que el archivo de la tabla: abierta por servicio y con la base
#' en registros ("868 registros de 617 encuestados"). Cada tabla devuelta lleva
#' `tabla` (clave y grupo). Las preguntas que se encuentran salen de `sin_tabla`.
#' Sin variables pedidas (el archivo entero) no suma nada: el archivo de la
#' encuesta no incluye las tablas, que tienen su propio archivo.
#' @noRd
analitica_frecuencias_preview_de_tablas <- function(sid, madre, res, variables, limite) {
  if (is.null(variables) || !length(variables)) return(res)
  bases <- estudio_list_bases(sid)
  if (is.null(bases[[madre]]) || estudio_es_tabla_dependiente(bases[[madre]])) return(res)
  vars <- codif_variables_de_tablas(sid, madre)
  pedidas <- intersect(as.character(variables), names(vars))
  if (!length(pedidas)) return(res)
  fuentes <- .load_rp_sources(sid)
  encontradas <- character(0)
  for (clave in unique(unname(vars[pedidas]))) {
    data <- fuentes$data_sources[[clave]]
    inst <- fuentes$inst_sources[[clave]]
    if (!is.data.frame(data) || is.null(inst)) next
    cfg <- .analitica_cfg_with_effective_source(sid, .analitica_cfg_para_base(sid, clave) %||% .analitica_get_config(sid))
    args <- suppressWarnings(.analitica_frecuencias_args_fn(sid, cfg)(data, inst, clave))
    suyas <- pedidas[vars[pedidas] == clave]
    r <- frecuencias_preview_tablas(args, variables = suyas, limite = limite,
                                    excluidas = .as_chr_vec(cfg$variables_excluidas))
    faltan <- vapply(r$sin_tabla, function(x) as.character(x$variable), character(1))
    encontradas <- c(encontradas, setdiff(suyas, faltan))
    meta <- bases[[clave]] %||% list()
    servicio <- if ("current_label" %in% names(args$data)) as.character(args$data$current_label) else NULL
    for (tb in r$tablas) {
      tb$tabla <- list(clave = clave, grupo = as.character(meta$repeat_group %||% "")[1])
      # La base de una apertura se lee sobre los registros de su servicio, no los de toda la tabla.
      nombre_sec <- as.character((tb$seccion %||% list())$nombre %||% "")[1]
      if (!is.null(servicio) && !is.na(nombre_sec) && nzchar(nombre_sec) && nombre_sec %in% servicio && is.list(tb$base)) {
        filas <- !is.na(servicio) & servicio == nombre_sec
        tb$base$de <- .frecuencias_base_con_peso(args$data[filas, , drop = FALSE])
      }
      if (is.list(tb$base)) tb$base$unidad <- "registro"
      res$tablas[[length(res$tablas) + 1L]] <- tb
    }
  }
  if (length(encontradas)) {
    res$sin_tabla <- Filter(function(x) !(as.character(x$variable) %in% encontradas), res$sin_tabla)
    res$devueltas <- length(res$tablas)
  }
  res
}

#' Preguntas del repeat pedidas en la vista previa de Cruces de la encuesta, cruzadas por servicio.
#'
#' Cada pregunta se cruza en su tabla dependiente, que ya trae las variables de
#' cruce de la encuesta (`.cruces_adjuntar_madre`, ADR 0128) y su diseño de
#' registros. Con un servicio por registro (`current_code`), la tabla se abre por
#' servicio (D1): una tabla por servicio, con los registros de ese servicio, su
#' nombre en la sección y en `servicio`. Juntar los servicios mediría la mezcla y
#' no la pregunta (revisor-metodologico, 2026-12-02), así que nunca salen
#' agregadas. Sin columna de servicio, la tabla se cruza entera en registros. Las
#' preguntas que no se pudieron cruzar quedan en `sin_tabla` con su motivo.
#' @noRd
analitica_cruces_preview_de_tablas <- function(sid, p, madre, res, variables, cruces, limite) {
  if (is.null(variables) || !length(variables)) return(res)
  bases <- estudio_list_bases(sid)
  if (is.null(bases[[madre]]) || estudio_es_tabla_dependiente(bases[[madre]])) return(res)
  vars <- codif_variables_de_tablas(sid, madre)
  pedidas <- intersect(as.character(variables), names(vars))
  if (!length(pedidas)) return(res)
  res$sin_tabla <- Filter(function(x) !(as.character(x$variable) %in% pedidas), res$sin_tabla)
  cruzadas <- character(0)
  motivos <- list()
  for (clave in unique(unname(vars[pedidas]))) {
    suyas <- pedidas[vars[pedidas] == clave]
    data <- p$data_sources[[clave]]
    if (!is.data.frame(data)) next
    meta <- bases[[clave]] %||% list()
    # Las secciones del archivo son las de la configuración de la encuesta, que no listan las preguntas de la tabla:
    # las pedidas que falten entran en una sección del grupo (la de cada tabla se reemplaza por su servicio).
    secs <- p$secs %||% list()
    faltan <- setdiff(suyas, unlist(secs, use.names = FALSE))
    if (length(faltan)) secs[[as.character(meta$repeat_group %||% clave)[1]]] <- faltan
    for (g in .analitica_td_grupos_por_servicio(sid, clave, data, p$inst_sources[[clave]])) {
      d <- data[g$filas, , drop = FALSE]
      # El diseño de registros se recalcula con las filas del servicio: el pie de cada tabla ("372 registros de 300
      # encuestados") y el mínimo de encuestados de las letras son los del servicio, no los de la tabla entera.
      diseno <- .analitica_td_diseno_de_filas(p$repeat_design_by_base[[clave]], d)
      attr(d, "repeat_design") <- diseno
      p2 <- p
      p2$secs <- secs
      p2$data_sources[[clave]] <- d
      p2$repeat_design_by_base[[clave]] <- diseno
      r <- .cruces_preview_tablas(p2, clave, variables = suyas, cruces = cruces, limite = limite)
      res$cruzar <- union(as.character(res$cruzar %||% character(0)), as.character(r$cruzar %||% character(0)))
      if (!is.null(r$regla) && is.null(res$regla)) res$regla <- r$regla
      for (x in r$sin_tabla) motivos[[as.character(x$variable)]] <- x
      for (tb in r$tablas) {
        tb$tabla <- list(clave = clave, grupo = as.character(meta$repeat_group %||% "")[1])
        if (!is.null(g$servicio)) {
          tb$servicio <- list(codigo = g$codigo, etiqueta = g$servicio)
          tb$etiqueta <- gsub("${current_label}", g$servicio, as.character(tb$etiqueta %||% ""), fixed = TRUE)
          # El rótulo del grupo en el pie ("evaluación de la atención: ${current_label}") también nombra el servicio.
          if (length(tb$notas)) tb$notas <- lapply(tb$notas, function(x) gsub("${current_label}", g$servicio, as.character(x), fixed = TRUE))
          tb$seccion <- list(nombre = g$servicio, rotulo = toupper(g$servicio))
        }
        if (is.list(tb$base)) {
          tb$base$unidad <- "registro"
          if (is.list(diseno)) tb$base$encuestados <- diseno$n_personas
        }
        res$tablas[[length(res$tablas) + 1L]] <- tb
        cruzadas <- union(cruzadas, as.character(tb$variable))
      }
    }
  }
  for (v in setdiff(pedidas, cruzadas)) {
    res$sin_tabla[[length(res$sin_tabla) + 1L]] <- motivos[[v]] %||%
      list(variable = v, motivo = "grupo_que_se_repite", seccion = NA_character_)
  }
  if (length(res$tablas) > limite) {
    res$tablas <- res$tablas[seq_len(limite)]
    res$recortado <- TRUE
  }
  res$devueltas <- length(res$tablas)
  res
}

#' Los servicios de una tabla dependiente, para abrirla por servicio
#'
#' Un grupo por código de `current_code` (de más a menos registros), con su
#' nombre canónico de la lista del formulario. Sin columna de servicio, un solo
#' grupo con todas las filas y sin nombre.
#' @noRd
.analitica_td_grupos_por_servicio <- function(sid, clave, data, inst) {
  codigos <- tryCatch(.repeat_service_labels_from_raw(sid, clave, data, "current_code"), error = function(e) NULL)
  if (is.null(codigos) && "current_code" %in% names(data)) codigos <- as.character(data$current_code)
  if (is.null(codigos) || length(codigos) != nrow(data)) return(list(list(filas = rep(TRUE, nrow(data)), servicio = NULL, codigo = NULL)))
  rotulos <- tryCatch(.repeat_servicio_por_codigo(sid, clave, data, inst), error = function(e) NULL)
  if (is.null(rotulos) || length(rotulos) != nrow(data)) rotulos <- codigos
  codigos <- as.character(codigos)
  validos <- !is.na(codigos) & nzchar(codigos)
  conteo <- sort(table(codigos[validos]), decreasing = TRUE)
  grupos <- lapply(names(conteo), function(cod) {
    filas <- validos & codigos == cod
    etq <- unique(as.character(rotulos[filas]))
    etq <- etq[!is.na(etq) & nzchar(etq)]
    list(filas = filas, codigo = cod, servicio = if (length(etq)) etq[1] else cod)
  })
  # Los registros sin servicio no se pierden en silencio: van en su propia tabla y las bases suman la tabla entera.
  if (any(!validos)) grupos[[length(grupos) + 1L]] <- list(filas = !validos, codigo = "", servicio = "Sin servicio registrado")
  grupos
}

#' El diseño de registros de una tabla dependiente, con los conteos de un subconjunto de sus filas
#' @noRd
.analitica_td_diseno_de_filas <- function(diseno, filas) {
  if (!is.list(diseno) || !is.data.frame(filas)) return(diseno)
  diseno$n_instancias <- nrow(filas)
  llave <- as.character(diseno$cluster_col %||% "")[1]
  diseno$n_personas <- if (!is.na(llave) && nzchar(llave) && llave %in% names(filas)) {
    id <- as.character(filas[[llave]])
    length(unique(id[!is.na(id) & nzchar(id)]))
  } else NA_integer_
  diseno
}

#' El catálogo de variables de la encuesta activa con las preguntas de sus
#' grupos que se repiten (`GET /api/analitica/variables?con_tablas=1`).
#'
#' Cada pregunta del grupo sale del instrumento de su tabla, con la revisión de
#' datos y la configuración de la tabla, y lleva `tabla` (clave, grupo, registros
#' y encuestados) y `seccion` (el rótulo del grupo en el formulario). Una
#' pregunta del grupo que el catálogo de la encuesta ya listaba (sin datos) se
#' reemplaza por la de la tabla. Con la tabla activa, o sin tablas, el catálogo
#' no cambia.
#' @noRd
analitica_catalogo_con_tablas <- function(sid, variables, numericas_decl = character(0)) {
  madre <- as.character(estudio_active_base(sid) %||% "")[1]
  bases <- estudio_list_bases(sid)
  if (!nzchar(madre) || is.null(bases[[madre]]) || estudio_es_tabla_dependiente(bases[[madre]])) return(variables)
  vars <- codif_variables_de_tablas(sid, madre)
  if (!length(vars)) return(variables)
  fuentes <- tryCatch(.load_rp_sources(sid), error = function(e) NULL)
  if (is.null(fuentes)) return(variables)
  grupos <- codif_grupos_repeat_del_instrumento(tryCatch(codif_inst_cached(sid, madre), error = function(e) NULL))
  nombre_de <- function(v) as.character(v$name %||% "")[1]
  # Las de la tabla primero; una pregunta del grupo que la encuesta ya listaba sale de su lista solo si la tabla la
  # reemplaza (sin datos o sin instrumento de la tabla, la fila de la encuesta se conserva: no se descarta en silencio).
  de_tablas <- list()
  for (clave in unique(unname(vars))) {
    data <- fuentes$data_sources[[clave]]
    inst <- fuentes$inst_sources[[clave]]
    if (!is.data.frame(data) || is.null(inst)) next
    cfg <- .analitica_cfg_para_base(sid, clave) %||% list()
    reviewed <- tryCatch(.analitica_apply_data_review(data, inst, cfg), error = function(e) list(data = data, inst = inst))
    vt <- .variables_desde_instrumento(reviewed$inst)
    vt <- .analitica_variables_marcadas(
      vt, ordinal_auto = .orden_categorias_ordinal_auto(reviewed$inst),
      listas_dicc = names(reviewed$inst$dicc_code_to_label %||% list()),
      numericas_decl = numericas_decl
    )
    meta <- bases[[clave]] %||% list()
    grupo <- as.character(meta$repeat_group %||% "")[1]
    seccion <- .analitica_td_rotulo((grupos[[grupo]] %||% list())$rotulo, grupo)
    tabla <- c(list(clave = clave, grupo = grupo), .analitica_td_unidad(data, meta))
    suyas <- names(vars)[vars == clave]
    for (v in vt) {
      if (!(nombre_de(v) %in% suyas)) next
      v$tabla <- tabla
      v$seccion <- seccion
      de_tablas[[length(de_tablas) + 1L]] <- v
    }
  }
  reemplazadas <- vapply(de_tablas, nombre_de, "")
  c(Filter(function(v) !(nombre_de(v) %in% reemplazadas), variables), de_tablas)
}

