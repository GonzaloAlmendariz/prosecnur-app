# codificacion_tablas_dependientes.R — ADR 0157, fase 3
#
# Las preguntas de un `begin_repeat` se codifican desde su encuesta. El analista
# trabaja en la base principal; cada pregunta del repeat se lee y se escribe en
# la tabla dependiente que guarda sus respuestas (su configuración vive en la
# clave de la tabla, ADR 0157 punto 8).
#
# Dos piezas:
# - `codif_variables_de_tablas()`: qué variable vive en qué tabla, leído del
#   formulario completo de la encuesta (las preguntas dentro de cada
#   `begin_repeat` de primer nivel).
# - Una tabla de trabajo con alcance de pedido: el hook `preroute` mira la
#   pregunta del pedido (`parent` / `variable`, o `tabla` explícita) y, si es de
#   una tabla, `codif_source_active()` devuelve esa tabla durante ese pedido.
#   La base activa del estudio no cambia. `postserialize` la retira. Mismo
#   patrón que los overrides de etiquetas (label_overrides.R).

.codif_tabla_env <- new.env(parent = emptyenv())

#' Tabla de trabajo del pedido en curso, o NULL.
#' @noRd
codif_tabla_de_pedido <- function() {
  if (!exists("tabla", envir = .codif_tabla_env, inherits = FALSE)) return(NULL)
  .codif_tabla_env$tabla
}

.codif_tabla_set <- function(tabla) {
  assign("tabla", tabla, envir = .codif_tabla_env)
  invisible(tabla)
}

#' Evalúa `expr` con `tabla` como tabla de trabajo y restaura la anterior.
#' @noRd
codif_con_tabla <- function(tabla, expr) {
  previa <- codif_tabla_de_pedido()
  .codif_tabla_set(tabla)
  on.exit(.codif_tabla_set(previa), add = TRUE)
  force(expr)
}

# Columna de etiqueta del survey crudo (prefiere español), como `.section_map`.
.codif_td_columna_label <- function(survey_raw) {
  lab_idx <- grep("^label", tolower(names(survey_raw)))
  if (!length(lab_idx)) return(NULL)
  sp_idx <- grep("spanish|espa", tolower(names(survey_raw)[lab_idx]))
  names(survey_raw)[if (length(sp_idx)) lab_idx[sp_idx[1]] else lab_idx[1]]
}

#' Grupos repeat de primer nivel de un instrumento: nombre, rótulo y variables.
#'
#' Recorre el survey crudo y asigna cada fila al `begin_repeat` de primer nivel
#' que la contiene. Los repeats anidados quedan dentro del exterior (ADR 0030 los
#' deja fuera del contrato plano).
#' @return lista nombrada por grupo: `list(rotulo, variables)`.
#' @noRd
codif_grupos_repeat_del_instrumento <- function(inst) {
  sv <- (inst %||% list())$survey_raw %||% (inst %||% list())$survey
  if (is.null(sv) || !nrow(sv) || is.null(sv$type) || is.null(sv$name)) return(list())
  tipos <- tolower(trimws(as.character(sv$type)))
  tipos[is.na(tipos)] <- ""
  nombres <- as.character(sv$name)
  nombres[is.na(nombres)] <- ""
  col_label <- .codif_td_columna_label(sv)
  etiquetas <- if (is.null(col_label)) rep("", nrow(sv)) else as.character(sv[[col_label]])
  etiquetas[is.na(etiquetas)] <- ""
  grupos <- list()
  actual <- ""
  profundidad <- 0L
  for (i in seq_along(tipos)) {
    t <- tipos[i]
    if (t %in% c("begin_repeat", "begin repeat")) {
      profundidad <- profundidad + 1L
      if (profundidad == 1L && nzchar(nombres[i])) {
        actual <- nombres[i]
        grupos[[actual]] <- list(rotulo = etiquetas[i], variables = character(0))
      }
      next
    }
    if (t %in% c("end_repeat", "end repeat")) {
      profundidad <- max(0L, profundidad - 1L)
      if (profundidad == 0L) actual <- ""
      next
    }
    if (profundidad > 0L && nzchar(actual) && nzchar(nombres[i]) &&
        !t %in% c("begin_group", "begin group", "end_group", "end group")) {
      grupos[[actual]]$variables <- c(grupos[[actual]]$variables, nombres[i])
    }
  }
  grupos
}

#' Variables de las tablas dependientes de `madre`: vector nombrado
#' variable -> clave de la tabla. Vacío si la encuesta no tiene tablas o si su
#' instrumento no se puede leer.
#' @noRd
codif_variables_de_tablas <- function(sid, madre) {
  madre <- as.character(madre %||% "")[1]
  if (is.na(madre) || !nzchar(madre)) return(stats::setNames(character(0), character(0)))
  tablas <- estudio_tablas_dependientes(sid, madre = madre)
  if (!length(tablas)) return(stats::setNames(character(0), character(0)))
  inst <- tryCatch(codif_inst_cached(sid, madre), error = function(e) NULL)
  grupos <- codif_grupos_repeat_del_instrumento(inst)
  out <- character(0)
  for (clave in names(tablas)) {
    grupo <- as.character(tablas[[clave]]$repeat_group)[1]
    vars <- (grupos[[grupo]] %||% list())$variables %||% character(0)
    if (length(vars)) out <- c(out, stats::setNames(rep(clave, length(vars)), vars))
  }
  out
}

#' Fuente que guarda la variable: la tabla dependiente si `variable` es una
#' pregunta del repeat de `source`; si no, `source`.
#' @noRd
codif_fuente_de_variable <- function(sid, source, variable) {
  source <- as.character(source %||% "")[1]
  variable <- as.character(variable %||% "")[1]
  if (is.na(source) || !nzchar(source) || is.na(variable) || !nzchar(variable)) return(source)
  vars <- codif_variables_de_tablas(sid, source)
  if (variable %in% names(vars)) unname(vars[[variable]]) else source
}

# --- Hook de pedido -----------------------------------------------------------

.codif_td_query <- function(req) {
  qs <- as.character(req$QUERY_STRING %||% "")
  qs <- sub("^\\?", "", qs)
  if (!nzchar(qs)) return(list())
  partes <- strsplit(strsplit(qs, "&", fixed = TRUE)[[1]], "=", fixed = TRUE)
  out <- list()
  for (p in partes) {
    if (!length(p) || !nzchar(p[1])) next
    clave <- utils::URLdecode(gsub("+", " ", p[1], fixed = TRUE))
    valor <- if (length(p) > 1L) utils::URLdecode(gsub("+", " ", paste(p[-1], collapse = "="), fixed = TRUE)) else ""
    out[[clave]] <- valor
  }
  out
}

.codif_td_body <- function(req) {
  raw <- req$bodyRaw
  if (is.null(raw) || !length(raw) || length(raw) > 1e6) return(list())
  txt <- tryCatch(rawToChar(raw), error = function(e) "")
  if (!nzchar(txt) || !grepl("^\\s*\\{", txt)) return(list())
  Encoding(txt) <- "UTF-8"
  parsed <- tryCatch(jsonlite::fromJSON(txt, simplifyVector = FALSE), error = function(e) NULL)
  if (is.list(parsed)) parsed else list()
}

.codif_td_escalar <- function(x) {
  if (is.null(x) || is.list(x) || !length(x)) return("")
  v <- as.character(x)[1]
  if (is.na(v)) "" else trimws(v)
}

#' Decide la tabla de trabajo de un pedido de Codificación.
#'
#' Solo actúa bajo `/api/codificacion/`. Con `tabla` explícita, la acepta si es
#' una tabla dependiente de la base activa. Si no, resuelve la tabla por la
#' pregunta del pedido (`parent` o `variable`, en la query o en el cuerpo).
#' Con una base explícita (`base`) que no es la activa, la resolución queda a
#' cargo del endpoint (`codif_fuente_de_variable`).
#' @noRd
.codif_tabla_activate_for_request <- function(req) {
  .codif_tabla_set(NULL)
  path <- as.character(req$PATH_INFO %||% "")
  if (!startsWith(path, "/api/codificacion/")) return(invisible(NULL))
  sid <- session_header(req)
  if (is.null(sid)) return(invisible(NULL))
  s <- session_get(sid, required = FALSE)
  if (!is.list(s) || is.null(s[["estudio", exact = TRUE]])) return(invisible(NULL))
  madre <- .estudio_active_base_name(s, fallback_first = TRUE)
  if (is.null(madre) || estudio_es_tabla_dependiente(s$estudio$bases[[madre]])) return(invisible(NULL))
  q <- .codif_td_query(req)
  b <- .codif_td_body(req)
  tabla <- .codif_td_escalar(q$tabla %||% b$tabla)
  if (nzchar(tabla)) {
    if (tabla %in% names(estudio_tablas_dependientes(s$estudio$bases, madre = madre))) .codif_tabla_set(tabla)
    return(invisible(NULL))
  }
  base <- .codif_td_escalar(q$base %||% b$base)
  if (nzchar(base) && !identical(base, madre)) return(invisible(NULL))
  variable <- .codif_td_escalar(q$parent %||% b$parent %||% q$variable %||% b$variable)
  if (!nzchar(variable)) return(invisible(NULL))
  destino <- codif_fuente_de_variable(sid, madre, variable)
  if (!identical(destino, madre)) .codif_tabla_set(destino)
  invisible(NULL)
}

#' Hooks de la tabla de trabajo. Interno: lo llama `build_plumber_app()`.
#' @noRd
.api_codif_tabla_hooks <- function(pr) {
  plumber::pr_hooks(pr, list(
    preroute = function(data, req, res) {
      tryCatch(.codif_tabla_activate_for_request(req), error = function(e) {
        .codif_tabla_set(NULL)
        message(sprintf("[prosecnur-app] tabla de codificación no resuelta: %s", conditionMessage(e)))
      })
      invisible(NULL)
    },
    postserialize = function(data, req, res, value) {
      .codif_tabla_set(NULL)
      value
    }
  ))
}

# --- Listado de la encuesta ---------------------------------------------------

#' Unidad de una tabla dependiente: registros y encuestados distintos.
#' @noRd
.codif_td_unidad <- function(sid, clave) {
  meta <- estudio_list_bases(sid)[[clave]] %||% list()
  df <- tryCatch(codif_data_cached(sid, clave), error = function(e) NULL)
  llave <- as.character(meta$link_key %||% "_parent_index")[1]
  n_reg <- if (is.data.frame(df)) nrow(df) else as.integer(meta$n_filas %||% NA_integer_)
  n_enc <- if (is.data.frame(df) && llave %in% names(df)) {
    v <- df[[llave]]
    length(unique(v[!is.na(v) & nzchar(as.character(v))]))
  } else NA_integer_
  list(n_registros = as.integer(n_reg), n_encuestados = as.integer(n_enc))
}

#' Preguntas abiertas de una encuesta, incluidas las de sus tablas dependientes.
#'
#' Sin tablas devuelve exactamente lo de `.codif_preguntas_abiertas_de()`. Con
#' tablas, quita de la base principal las preguntas del repeat (no tienen datos
#' ahí) y agrega las de cada tabla, leídas de la tabla, ubicadas en la sección
#' del formulario de la encuesta y con su tabla y su unidad declaradas.
#' @noRd
codificacion_preguntas_de_la_encuesta <- function(sid, source = NULL) {
  src <- as.character(source %||% codif_source_active(sid))[1]
  bases <- estudio_list_bases(sid)
  es_principal <- !is.null(bases[[src]]) && !estudio_es_tabla_dependiente(bases[[src]])
  tablas <- if (es_principal) estudio_tablas_dependientes(bases, madre = src) else list()
  out <- .codif_preguntas_abiertas_de(sid, source)
  if (!length(tablas)) return(out)

  vars <- codif_variables_de_tablas(sid, src)
  propias <- Filter(function(p) !(as.character(p$parent %||% "") %in% names(vars)), out$preguntas)
  inst_madre <- codif_inst_cached(sid, src)
  grupos <- codif_grupos_repeat_del_instrumento(inst_madre)
  de_tablas <- list()
  for (clave in names(tablas)) {
    grupo <- as.character(tablas[[clave]]$repeat_group)[1]
    suyas <- names(vars)[vars == clave]
    if (!length(suyas)) next
    unidad <- .codif_td_unidad(sid, clave)
    rotulo <- as.character((grupos[[grupo]] %||% list())$rotulo %||% "")[1]
    pt <- codif_con_tabla(clave, .codif_preguntas_abiertas_de(sid, clave, inst_secciones = inst_madre))
    for (p in pt$preguntas) {
      if (!(as.character(p$parent %||% "") %in% suyas)) next
      p$tabla <- list(
        clave = clave,
        grupo = grupo,
        rotulo = if (is.na(rotulo)) "" else rotulo,
        n_registros = unidad$n_registros,
        n_encuestados = unidad$n_encuestados
      )
      de_tablas[[length(de_tablas) + 1L]] <- p
    }
  }
  preguntas <- c(propias, de_tablas)
  list(
    ok = TRUE,
    preguntas = preguntas,
    resumen_decisiones = .codif_resumen_decisiones(preguntas)
  )
}

#' Igual que `codif_fuente_de_variable()` pero sobre el parámetro `base` crudo de
#' un endpoint: vacío o NULL sigue vacío (la tabla de trabajo del pedido decide).
#' @noRd
.codif_base_de_variable <- function(sid, base, variable) {
  base <- .codif_td_escalar(base)
  if (!nzchar(base)) return(NULL)
  codif_fuente_de_variable(sid, base, variable)
}

# --- Aplicar la encuesta ------------------------------------------------------

#' Tablas de `madre` con codificación que aplicar.
#' @noRd
.codif_tablas_con_codificacion <- function(sid, madre) {
  tablas <- names(estudio_tablas_dependientes(sid, madre = madre))
  tablas[vapply(tablas, function(t) .codif_apply_has_user_state(sid, t), logical(1))]
}

#' Adapta varias fuentes en un solo job: una lista de argumentos de
#' `.codif_apply_job_runner`, en orden (la base principal primero).
#' @noRd
.codif_apply_job_runner_lotes <- function(lotes, progress_path = NULL) {
  lapply(lotes, function(args) do.call(.codif_apply_job_runner, c(args, list(progress_path = progress_path))))
}
attr(.codif_apply_job_runner_lotes, "prosecnur_job_function_name") <- ".codif_apply_job_runner_lotes"

.codif_td_unir_avisos <- function(lotes) {
  campos <- c("sin_recodificar", "omitidas", "textos_sin_codigo", "avisos_incompletos")
  out <- lotes[[1]]$avisos
  for (campo in campos) {
    out[[campo]] <- do.call(c, lapply(lotes, function(l) as.list(l$avisos[[campo]] %||% list())))
  }
  out
}

#' POST /api/codificacion/aplicar: aplica la codificación de la encuesta.
#'
#' Prepara la fuente activa y, si es una base principal, cada tabla dependiente
#' que tenga codificación; las adapta en un solo job y, al terminar, reemplaza
#' cada base por su par adaptado. Sin tablas codificadas es el aplicar de
#' siempre. La respuesta suma los avisos de todas las fuentes.
#' @noRd
codificacion_aplicar_encuesta <- function(sid) {
  src <- codif_source_active(sid)
  lotes <- list(.codif_preparar_aplicar(sid))
  bases <- estudio_list_bases(sid)
  if (!is.null(bases[[src]]) && !estudio_es_tabla_dependiente(bases[[src]]) && is.null(codif_tabla_de_pedido())) {
    for (tabla in .codif_tablas_con_codificacion(sid, src)) {
      lotes[[length(lotes) + 1L]] <- codif_con_tabla(tabla, .codif_preparar_aplicar(sid))
    }
  }
  if (length(lotes) == 1L) {
    l <- lotes[[1]]
    job_id <- job_submit(
      sid = sid,
      kind = "codificacion.aplicar",
      func = .codif_apply_job_runner,
      args = l$args,
      on_complete = function(j) {
        .codif_apply_complete(j$sid, l$target_base, j$result_data, data_fid_partida = l$data_fid_partida,
                              codigos = l$codigos)
      }
    )
  } else {
    job_id <- job_submit(
      sid = sid,
      kind = "codificacion.aplicar",
      func = .codif_apply_job_runner_lotes,
      args = list(lotes = lapply(lotes, `[[`, "args")),
      on_complete = function(j) {
        resultados <- j$result_data
        # Todas o ninguna: si las respuestas de alguna fuente cambiaron mientras
        # corría el job, se descarta antes de reemplazar la primera.
        for (l in lotes) codificacion_verificar_respuestas_de_partida(j$sid, l$target_base, l$data_fid_partida)
        publico <- NULL
        for (k in seq_along(lotes)) {
          r <- .codif_apply_complete(j$sid, lotes[[k]]$target_base, resultados[[k]],
                                     data_fid_partida = lotes[[k]]$data_fid_partida, codigos = lotes[[k]]$codigos)
          if (k == 1L) publico <- r
        }
        publico
      }
    )
  }
  avisos <- .codif_td_unir_avisos(lotes)
  c(
    list(ok = TRUE, job_id = job_id, kind = "codificacion.aplicar",
         bases = as.list(vapply(lotes, function(l) as.character(l$target_base), character(1)))),
    avisos
  )
}
