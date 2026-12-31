# =============================================================================
# graficos_base_escrita_revision.R: bases escritas cuya cifra no es la de los casos del gráfico
# =============================================================================
#
# Una base escrita en la lámina se publica tal cual. El plan sugerido escribía en todas la base de la fuente ("Base: 420
# encuestas") aunque la pregunta tuviera 348 respuestas, y una base escrita tampoco cambia cuando cambian los datos.
# `graficos_base_escrita_multiple.R` corrige sólo la opción múltiple. Aquí la revisión previa pide la lista completa y
# quien arma el informe decide lámina por lámina: nada se reemplaza sin su aprobación.
#
# La cifra sale de la misma semántica que usan el pie automático y el plan (`.graficos_formato_base_semantica`). Sólo se
# compara lo que se puede afirmar: un texto con una sola cifra y gráficos con preguntas del cuestionario. Un texto sin
# cifra, con varias, o un gráfico que no se puede contar quedan como los escribió la persona.

#' Cifras enteras de un texto de base ("Base: 1,250 encuestas (100%)" da 1250; los porcentajes no cuentan)
#' @keywords internal
.graficos_base_escrita_cifras <- function(texto) {
  texto <- gsub("[0-9][0-9.,]*[[:space:]]*%", "", texto)
  cifras <- regmatches(texto, gregexpr("[0-9]+(,[0-9]{3})*", texto))[[1]]
  suppressWarnings(as.integer(gsub(",", "", cifras, fixed = TRUE)))
}

#' ¿El texto es sólo la cifra y su unidad genérica? Entonces la base automática dice lo mismo y se actualiza sola.
#' @keywords internal
.graficos_base_escrita_generica <- function(texto) {
  grepl("^(base|n)[[:space:]]*[:=]?[[:space:]]*[0-9][0-9,]*([[:space:]]+(encuestas?|respuestas?|casos?|personas?|encuestad[oa]s))?[[:space:]]*\\.?$",
        trimws(texto), ignore.case = TRUE)
}

#' Casos que puede declarar un gráfico: un vector con las cifras válidas, o NULL si no se puede contar
#'
#' Con cruce valen los casos de la pregunta y los que además tienen dato en el cruce. Una batería vale entre el menor y el
#' mayor de sus preguntas.
#' @keywords internal
.graficos_base_escrita_casos <- function(sid, graf, base_activa, cache) {
  args <- (graf %||% list())$args %||% list()
  refs <- unique(c(.graficos_collect_strings(args$var), .graficos_collect_strings(args$vars)))
  if (!length(refs)) return(NULL)
  filtros <- args$filtros %||% NULL
  cruces <- unique(.graficos_collect_strings(args$cruces))
  cruces <- setdiff(cruces[nzchar(cruces)], "total")
  contar <- function(ref) {
    sem <- if (length(filtros)) .graficos_formato_base_semantica_filtrada(sid, ref, filtros, base_activa, cache) else
      .graficos_formato_base_semantica(sid, ref, base_activa, cache)
    suppressWarnings(as.integer((sem %||% list())$n_base %||% NA_integer_)[1])
  }
  n <- tryCatch(vapply(refs, contar, integer(1)), error = function(e) NA_integer_)
  if (anyNA(n) || any(n <= 0L)) return(NULL)
  n <- unname(n)
  if (!length(cruces)) return(list(casos = sort(unique(n)), rango = length(refs) > 1L))
  # El cruce sólo se cuenta en el caso simple: una pregunta de una columna y un cruce de la misma base.
  if (length(refs) != 1L || length(cruces) != 1L || length(filtros)) return(NULL)
  p <- .graficos_ref_parts(refs)
  k <- .graficos_ref_parts(cruces)
  data <- (cache[[paste0("ctx:", .graficos_formato_base_fuente(sid, p$source, base_activa, cache))]] %||% list())$ctx$data
  if (!is.data.frame(data) || !all(c(p$name, k$name) %in% names(data))) return(NULL)
  ambos <- sum(!.graficos_is_blank_cell(data[[p$name]]) & !.graficos_is_blank_cell(data[[k$name]]))
  list(casos = sort(unique(c(n, ambos))), rango = FALSE)
}

#' ¿Los gráficos de una lámina son barras con las mismas opciones? Entonces van con una sola leyenda (`.lam_paneles_misma_escala`)
#' @keywords internal
.graficos_base_escrita_misma_escala <- function(sid, grafs, base_activa, cache) {
  if (any(vapply(grafs, function(g) grepl("pie|donut|dona", .graficos_scalar_chr((g %||% list())$graficador, "")), logical(1)))) return(FALSE)
  listas <- vapply(grafs, function(g) {
    p <- .graficos_ref_parts(c(.graficos_collect_strings(g$args$var), .graficos_collect_strings(g$args$vars))[1])
    v <- (cache[[paste0("ctx:", .graficos_formato_base_fuente(sid, p$source, base_activa, cache))]] %||% list())$vars[[p$name]]
    .graficos_scalar_chr((v %||% list())$list_name, "")
  }, character(1))
  all(nzchar(listas)) && length(unique(listas)) == 1L
}

#' Una lámina contra sus datos: NULL si coincide o no se puede comparar
#' @return `list(slide_id, escrita, casos, propuesta, por_grafico)`. `propuesta` vacía liga la base a los datos (la escribe el motor);
#'   con texto propio, el mismo texto con la cifra de los datos, o NULL si los gráficos no comparten una sola cifra.
#' @keywords internal
.graficos_base_escrita_revisar_lamina <- function(sid, slide, base_activa = "default", cache = new.env(parent = emptyenv())) {
  if (!is.list(slide) || !is.list(slide$payload)) return(NULL)
  original <- slide$payload$base
  if (!is.character(original) || length(original) != 1L || is.na(original) || !nzchar(trimws(original))) return(NULL)
  meta <- slide$payload$meta %||% list()
  if (isTRUE(meta$suppress_base_placeholder)) return(NULL)
  if (identical(trimws(.graficos_scalar_chr(meta$base_confirmada, "")), trimws(original))) return(NULL)
  # La opción múltiple con el total de la fuente ya la corrige el motor al exportar.
  escrita <- .graficos_base_escrita_multiple_lamina(sid, slide, base_activa, cache)$payload$base
  cifra <- .graficos_base_escrita_cifras(escrita)
  if (length(cifra) != 1L || is.na(cifra)) return(NULL)
  slots <- .graficos_acnur_graficos_de(slide$payload)
  if (!length(slots)) return(NULL)
  grafs <- lapply(slots, function(s) .graficos_base_escrita_casos(sid, slide$payload[[s]], base_activa, cache))
  if (any(vapply(grafs, is.null, logical(1)))) return(NULL)
  coincide <- vapply(grafs, function(g) if (g$rango) cifra >= min(g$casos) && cifra <= max(g$casos) else cifra %in% g$casos, logical(1))
  if (all(coincide)) return(NULL)
  # Dos gráficos con piezas distintas: el pie lleva la base mayor y el panel que difiere escribe la suya ("181 respuestas",
  # `.lam_mixta_publicos_sin_base`). Con la misma escala comparten leyenda y ese rótulo no va: ahí la cifra única sí falla.
  if (length(slots) > 1L && any(coincide) && cifra == max(unlist(lapply(grafs, `[[`, "casos"))) &&
      !.graficos_base_escrita_misma_escala(sid, lapply(slots, function(s) slide$payload[[s]]), base_activa, cache)) return(NULL)
  casos <- sort(unique(unlist(lapply(grafs, `[[`, "casos"))))
  propuesta <- if (.graficos_base_escrita_generica(escrita)) "" else if (length(casos) == 1L) {
    escrito <- regmatches(escrita, regexpr("[0-9]+(,[0-9]{3})*", escrita))
    sub(escrito, formatC(casos, format = "d", big.mark = ","), escrita, fixed = TRUE)
  }
  # Con dos gráficos el pie automático usa la base del primero: la lámina corregida nombra la de cada uno.
  list(slide_id = .graficos_scalar_chr(slide$id, ""), escrita = trimws(original), casos = I(casos), propuesta = propuesta,
       por_grafico = identical(propuesta, "") && length(slots) > 1L && length(casos) > 1L)
}

#' Láminas de un plan cuya base escrita no es la de sus gráficos
#' @keywords internal
.graficos_base_escrita_revisar <- function(sid, slides, base_activa = "default") {
  cache <- new.env(parent = emptyenv())
  Filter(Negate(is.null), lapply(slides %||% list(), function(s) {
    tryCatch(.graficos_base_escrita_revisar_lamina(sid, s, base_activa, cache), error = function(e) NULL)
  }))
}

#' Meta de una lámina sugerida con dos gráficos: sin base escrita, el pie nombra la base de cada uno
#' @keywords internal
.graficos_plan_base_de_dos <- function(base_label = "") if (nzchar(.graficos_scalar_chr(base_label, ""))) NULL else list(base_por_grafico = TRUE)

#' `POST /api/graficos/bases-escritas` `{slides: [{id, tipo, payload}]}` da `{ok, laminas}`. No modifica el plan.
#' @keywords internal
mount_graficos_bases_escritas <- function(pr) {
  plumber::pr_post(pr, "/api/graficos/bases-escritas", wrap_endpoint(function(req, res, ...) {
    sid <- session_header(req)
    session_get(sid)
    body_raw <- if (!is.null(req$bodyRaw)) rawToChar(req$bodyRaw) else (req$postBody %||% "")
    if (!nzchar(body_raw)) stop_api(400, "E_EMPTY_BODY", "Body vacío.")
    Encoding(body_raw) <- "UTF-8"
    pedido <- tryCatch(jsonlite::fromJSON(body_raw, simplifyVector = FALSE),
                       error = function(e) stop_api(400, "E_BAD_JSON", conditionMessage(e)))
    list(ok = TRUE, laminas = I(.graficos_base_escrita_revisar(sid, pedido$slides, .graficos_active_base_name(sid))))
  }))
}
