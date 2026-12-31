# =============================================================================
# graficos_formato_base.R — el texto de la base y su lugar en la lámina, como propiedad del formato
# =============================================================================
#
# Fase 2 del frente "formato del informe", E4a. Hasta aquí la base de la muestra ("617 respuestas de la muestra total
# (100%)") y su lugar sobre el pie, a la derecha, sólo se activaban con el perfil ACNUR. Ahora los decide el formato con
# dos claves opcionales de `presets$base`:
#
#   base_texto  "corto"      Base: 617
#               "encuestas"  Base: 617 encuestas
#               "muestra"    617 respuestas de la muestra total (100%)  (o "de <público>")
#   base_lugar  "abajo_izquierda"  la ranura de base del motor
#               "pie_derecha"      a la derecha, sobre la línea del pie
#
# En opción múltiple cualquier texto lleva "; N menciones. Los porcentajes no suman 100%.": el lector necesita saber
# que las barras no suman 100% sea cual sea la forma de la base.
#
# Sin clave manda el perfil: ACNUR "muestra"/"pie_derecha"; cualquier otro, "corto"/"abajo_izquierda" con el formato
# que el estudio ya tenga (`formato`, `sufijo_auto`), que no se toca. Con "corto" o "encuestas" declarados, el formato
# de la ranura se fija a "Base: %s" con o sin sufijo; en un estudio con varias bases con nombre el motor sigue añadiendo
# el nombre de la base (graficos_base_por_base.R), porque dice de qué público es la cifra.
#
# La decisión se toma en una sola función (`.graficos_formato_base`) y se aplica a la lámina armada a mano en el export
# PPT y en la miniatura (`.graficos_acnur_base_lamina`, graficos_acnur_lamina_a_mano.R) y al plan sugerido ACNUR
# (graficos_plan_coverage.R). En la lámina nativa del recetario el lugar a la derecha lo dibuja el compositor
# (`.lam_base_derecha_*`, lamina_compositor.R) a partir de `meta$base_lugar`.

.GRAFICOS_BASE_TEXTOS <- c("corto", "encuestas", "muestra")
.GRAFICOS_BASE_LUGARES <- c("abajo_izquierda", "pie_derecha")

#' Valor de una clave de `presets$base`, en la forma plana del JSON o en la construida (`base$args`)
#' @keywords internal
.graficos_formato_base_clave <- function(presets, clave) {
  b <- if (is.list(presets)) presets$base else NULL
  if (!is.list(b)) return("")
  v <- b[[clave]] %||% (if (is.list(b$args)) b$args[[clave]] else NULL)
  .graficos_scalar_chr(v, "")
}

#' Texto y lugar de la base de una lámina para un formato
#'
#' @param presets Presets del formato (JSON plano o construidos).
#' @param profile_id Perfil vigente: da el respaldo cuando una clave falta o trae un valor desconocido.
#' @param plantilla_cliente ¿El mazo se abre sobre una plantilla de cliente (`.lam_plantilla_de_cliente`)? Decide quién
#'   dibuja la lámina de gráfico: el graficador (plantilla de cliente) o la lámina nativa del recetario. NULL lo deduce
#'   del perfil, que es lo que hace `.graficos_delivery_options` sin plantilla explícita.
#' @return `list(texto, lugar, texto_declarado, lugar_declarado, plantilla_cliente)`.
#' @keywords internal
.graficos_formato_base <- function(presets = list(), profile_id = "", plantilla_cliente = NULL) {
  acnur <- identical(.graficos_scalar_chr(profile_id, ""), "acnur_kobo_cruncher_plus")
  texto <- .graficos_formato_base_clave(presets, "base_texto")
  lugar <- .graficos_formato_base_clave(presets, "base_lugar")
  texto_ok <- texto %in% .GRAFICOS_BASE_TEXTOS
  lugar_ok <- lugar %in% .GRAFICOS_BASE_LUGARES
  list(
    texto = if (texto_ok) texto else if (acnur) "muestra" else "corto",
    lugar = if (lugar_ok) lugar else if (acnur) "pie_derecha" else "abajo_izquierda",
    texto_declarado = texto_ok,
    lugar_declarado = lugar_ok,
    plantilla_cliente = if (is.null(plantilla_cliente)) acnur else isTRUE(plantilla_cliente)
  )
}

#' Presets que llegan al motor: sin las dos claves y, con "corto" o "encuestas" declarados, con el formato de la ranura
#'
#' Sin claves devuelve los presets intactos (paridad con el formato actual del estudio).
#' @param fb Resultado de `.graficos_formato_base()`.
#' @keywords internal
.graficos_formato_base_presets <- function(presets, fb) {
  if (!is.list(presets) || !is.list(presets$base)) return(presets)
  b <- presets$base
  if (is.null(b$base_texto) && is.null(b$base_lugar)) return(presets)
  b$base_texto <- NULL
  b$base_lugar <- NULL
  if (isTRUE(fb$texto_declarado) && fb$texto %in% c("corto", "encuestas")) {
    b$formato <- "Base: %s"
    b$sufijo_auto <- if (identical(fb$texto, "encuestas")) "encuestas" else ""
  }
  presets$base <- b
  presets
}

#' ¿El formato pide algo que la ranura de base del motor no hace por sí sola?
#' @keywords internal
.graficos_formato_base_propia <- function(fb) {
  identical(fb$lugar, "pie_derecha") || identical(fb$texto, "muestra")
}

#' Fuente de una referencia: su prefijo, la base activa o, sin ninguna de las dos, la única base del proyecto
#'
#' Con una sola base `.graficos_active_base_name()` da "": buscar la fuente "" no encontraba datos, y en esos proyectos la
#' base no se podía derivar (ni la corrección de opción múltiple ni el texto que pide el formato).
#' @keywords internal
.graficos_formato_base_fuente <- function(sid, prefijo = "", base_activa = "default", cache = new.env(parent = emptyenv())) {
  if (nzchar(prefijo)) return(prefijo)
  activa <- .graficos_scalar_chr(base_activa, "")
  if (nzchar(activa)) return(activa)
  if (is.null(cache[["fuente_unica"]])) {
    fuentes <- tryCatch(names(.graficos_all_data_sources(sid)), error = function(e) character(0))
    cache[["fuente_unica"]] <- if (length(fuentes) == 1L) fuentes else "default"
  }
  cache[["fuente_unica"]]
}

#' Semántica de la base de una referencia (`note` de la muestra y `n_base`), o NULL si no se puede derivar
#' @param cache Environment por pedido: contexto y variables de cada fuente se arman una vez.
#' @keywords internal
.graficos_formato_base_semantica <- function(sid, ref, base_activa = "default", cache = new.env(parent = emptyenv())) {
  partes <- .graficos_ref_parts(ref)
  fuente <- .graficos_formato_base_fuente(sid, partes$source, base_activa, cache)
  if (!nzchar(partes$name)) return(NULL)
  clave <- paste0("ctx:", fuente)
  if (is.null(cache[[clave]])) {
    ctx <- .graficos_acnur_source_context(sid, fuente)
    vars <- .graficos_extract_vars_from_inst(ctx$inst, ctx$data, fuente)
    cache[[clave]] <- list(ctx = ctx, vars = stats::setNames(vars, vapply(vars, function(v) .graficos_scalar_chr(v$name, ""), "")))
  }
  v <- cache[[clave]]$vars[[partes$name]]
  if (is.null(v)) return(NULL)
  .graficos_acnur_question_semantics(sid, fuente, v, ctx = cache[[clave]]$ctx)
}

#' Texto de la base que pide el formato a partir de la semántica de una pregunta (`.graficos_acnur_question_semantics`)
#'
#' "muestra" es la nota del informe ACNUR; "corto" y "encuestas" se componen con la misma cifra que esa nota y con la
#' función canónica del pie (`.reporte_plan_base_componer_nota`), para que el número no cambie según el texto elegido.
#' En opción múltiple se añaden las menciones y el aviso de que los porcentajes no suman 100%.
#' @keywords internal
.graficos_formato_base_de_semantica <- function(sem, fb) {
  if (is.null(sem)) return("")
  if (identical(fb$texto, "muestra")) return(.graficos_scalar_chr(sem$note, ""))
  n <- suppressWarnings(as.integer(sem$n_base %||% NA_integer_)[1])
  if (is.na(n) || n <= 0L) return("")
  texto <- .reporte_plan_base_componer_nota(n, if (identical(fb$texto, "encuestas")) "encuestas" else NULL, "Base: %s")
  menciones <- suppressWarnings(as.integer(sem$n_menciones %||% NA_integer_)[1])
  if (!is.na(menciones)) {
    texto <- sprintf("%s; %s menciones. Los porcentajes no suman 100%%.", texto, .graficos_acnur_number(menciones))
  }
  texto
}

#' ¿La pregunta es de opción múltiple según su semántica?
#' @keywords internal
.graficos_formato_base_multiple <- function(sem) {
  !is.null(sem) && !is.na(suppressWarnings(as.integer(sem$n_menciones %||% NA_integer_)[1]))
}

#' La lámina de un gráfico con la base que pide el formato
#'
#' El texto propio sólo va en un gráfico de una pregunta sin cruce, en una lámina sin base escrita por el analista y sin
#' nota al pie propia del gráfico: con cruce la nota no describe lo dibujado, y lo escrito a mano manda. Con filtro, en la
#' plantilla de cliente, la nota se calcula sobre lo filtrado (ítem 24, graficos_formato_base_filtrada.R).
#'
#' Dos rutas, según quién dibuje la lámina:
#' - Plantilla de cliente (el graficador dibuja el gráfico): la base va como nota del gráfico, a la derecha o a la
#'   izquierda (`pos_nota_pie`), y se apagan las ranuras de base y de pie. La ranura de base de la plantilla ACNUR queda
#'   bajo el logo de Pulso del pie: por eso "abajo_izquierda" declarado también va dentro del gráfico.
#' - Lámina nativa del recetario: la base va en su pie de lámina. "corto" y "encuestas" los compone el motor con el
#'   formato de la ranura, salvo en opción múltiple, donde se escriben con las menciones; "muestra" se escribe como base
#'   declarada. Con "pie_derecha", `meta$base_lugar` pide al compositor la base a la derecha sobre la línea del pie.
#' @param fb Resultado de `.graficos_formato_base()`.
#' @keywords internal
.graficos_formato_base_lamina <- function(sid, slide, fb, base_activa = "default", cache = new.env(parent = emptyenv())) {
  if (!is.list(slide) || !is.list(slide$payload)) return(slide)
  payload <- slide$payload
  plantilla <- isTRUE(fb$plantilla_cliente) || identical((payload$meta %||% list())$motor_nativo, FALSE)
  slots <- .graficos_acnur_graficos_de(payload)
  if (!length(slots)) return(slide)
  if (!plantilla && identical(fb$lugar, "pie_derecha")) {
    # El lugar vale para cualquier base de la lámina nativa, también la que compone el motor.
    payload$meta <- utils::modifyList(payload$meta %||% list(), list(base_lugar = "pie_derecha"))
    slide$payload <- payload
  }
  declarado <- isTRUE(fb$lugar_declarado) || isTRUE(fb$texto_declarado)
  # En la plantilla de cliente, un lugar o un texto declarados se dibujan dentro del gráfico; sin claves, la lámina de un
  # perfil que no es ACNUR sigue como hoy. En la nativa, sin "muestra" sólo hace falta texto propio con opción múltiple.
  if (plantilla && !.graficos_formato_base_propia(fb) && !declarado) return(slide)
  if (!plantilla && !identical(fb$texto, "muestra") && !isTRUE(fb$texto_declarado)) return(slide)
  if (.graficos_acnur_base_escrita(payload) || length(slots) != 1L) return(slide)
  g <- payload[[slots]]
  args <- g$args %||% list()
  refs <- unique(c(.graficos_collect_strings(args$var), .graficos_collect_strings(args$vars)))
  if (length(refs) != 1L || length(args$cruces %||% NULL)) return(slide)
  ov <- args$overrides %||% list()
  if (nzchar(.graficos_scalar_chr(ov$nota_pie, ""))) return(slide)
  # Con filtro, la nota con la n de lo filtrado y, si es un servicio, su nombre (ítem 24, graficos_formato_base_filtrada.R).
  filtrada <- length(args$filtros %||% NULL) > 0L
  if (filtrada && !plantilla) return(slide)
  # La lámina se dibuja igual sin el texto: si la base no se puede derivar, queda la del motor.
  sem <- tryCatch(if (filtrada) .graficos_formato_base_semantica_filtrada(sid, refs[[1]], args$filtros, base_activa, cache)
                  else .graficos_formato_base_semantica(sid, refs[[1]], base_activa, cache), error = function(e) NULL)
  if (!plantilla && !identical(fb$texto, "muestra") && !.graficos_formato_base_multiple(sem)) return(slide)
  texto <- if (filtrada) .graficos_formato_base_texto_filtrado(sem, fb) else .graficos_formato_base_de_semantica(sem, fb)
  if (!nzchar(texto)) return(slide)
  if (!plantilla) {
    # La ranura de base de la lámina nativa escribe tal cual una base declarada.
    payload$base <- texto
    slide$payload <- payload
    return(slide)
  }
  ov$nota_pie <- texto
  ov$pos_nota_pie <- if (identical(fb$lugar, "abajo_izquierda")) "izquierda" else "derecha"
  args$overrides <- ov
  g$args <- args
  payload[[slots]] <- g
  meta <- payload$meta %||% list()
  # Sin ranura de base y, si el analista no escribió una nota al pie, sin ranura de pie: el motor copiaba ahí la nota del
  # gráfico y salía dos veces, la segunda abajo a la izquierda.
  meta$suppress_base_placeholder <- TRUE
  if (!nzchar(trimws(paste(as.character(unlist(payload$pie %||% "")), collapse = "")))) meta$suppress_footer_placeholder <- TRUE
  payload$meta <- meta
  slide$payload <- payload
  slide
}

#' Base de una pregunta en el plan sugerido: con el perfil ACNUR, la que pide el formato; con otro, la nota de siempre
#' @param semantics Semántica de la pregunta (`.graficos_acnur_question_semantics` con ACNUR; `list(note)` con otro).
#' @keywords internal
.graficos_plan_base_label <- function(semantics, fb, profile_id = "") {
  if (!identical(.graficos_scalar_chr(profile_id, ""), "acnur_kobo_cruncher_plus")) return(.graficos_scalar_chr(semantics$note, ""))
  .graficos_formato_base_de_semantica(semantics, fb)
}
