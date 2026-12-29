# Canal `meta` de una lámina, del editor al motor (F6.0b.3; inventario F6, parte A, problema de fondo 1).
#
# Las decisiones del recetario que no son datos del gráfico viven en `slide$meta`: `variante` (portada, cierre),
# `composicion` e `iconos` (índice), `actores` (objetivo), `antetitulo`, `nivel`/`numero`/`rotulo` (separador), `metodo`
# (redondeo) y `motor_nativo`. Los 33 constructores `p_slide_*` aceptan `meta`; el editor la guarda en `payload.meta`.
# Lo que faltaba es que llegara entera: el JSON del editor trae los vectores como listas (`["a","b"]` → `list("a","b")`)
# y los consumidores esperan vectores de caracteres.

#' Claves de `meta` que el motor lee hoy (documentación del contrato; una clave desconocida se conserva igual)
#' @keywords internal
.SLIDE_META_CLAVES <- c("variante", "composicion", "iconos", "actores", "actores_iconos", "antetitulo", "nivel", "numero", "rotulo",
                        "metodo", "motor_nativo", "word_heading_level", "dependencia", "notas",   # dependencia: graficos_dependencia.R; notas: lamina_notas_orador.R
                        "orden_publicos",   # "fijo" en un separador: los públicos conservan su lugar en el capítulo (lamina_orden_publicos.R)
                        "lista_unica",   # FALSE: dos gráficos con las mismas respuestas no se juntan (lamina_lista_publicos.R)
                        "una_lamina",   # la composición que no cabe sale en una lámina en vez de partirse (lamina_partir_composicion.R)
                        "lamina_id")   # el id de la lámina en el plan del editor (referencia viva del cierre, graficos_cierre_hallazgos.R)

#' `meta` lista para el motor: las listas de escalares pasan a vectores y lo vacío se descarta
#' @keywords internal
.graficos_normalizar_meta <- function(meta) {
  if (is.null(meta)) return(NULL)
  if (is.data.frame(meta)) meta <- as.list(meta)
  if (!is.list(meta)) return(NULL)
  meta <- lapply(meta, function(v) {
    if (is.list(v) && is.null(names(v)) && length(v) &&
        all(vapply(v, function(x) is.atomic(x) && length(x) == 1L, logical(1)))) unlist(v, use.names = FALSE) else v
  })
  meta <- meta[!vapply(meta, function(v) is.null(v) || length(v) == 0L, logical(1))]
  if (!length(meta) || is.null(names(meta))) return(NULL)
  meta
}

#' El payload de una lámina con su `meta` normalizada (o sin `meta` si quedó vacía)
#' @keywords internal
.graficos_payload_con_meta <- function(payload) {
  if (!"meta" %in% names(payload)) return(payload)
  payload$meta <- .graficos_normalizar_meta(payload$meta)
  payload
}

#' La lámina rearmada con el id que tenía en el plan del editor (`meta$lamina_id`)
#'
#' Los rearmados del plan JSON (`.graficos_rebuild_slide_json`, `.rebuild_slide`, `.mini_rebuild_slide`) perdían `s$id`, y
#' el cierre con hallazgos lo necesita para encontrar su lámina de origen (ADR 0135, punto 6). Un id ya declarado en la
#' `meta` de la lámina se respeta; sin id, la lámina sale igual que antes.
#' @keywords internal
.graficos_slide_con_id <- function(slide, id) {
  id <- as.character(unlist(id %||% ""))[1]
  if (!inherits(slide, "ppt_slide") || is.na(id) || !nzchar(trimws(id))) return(slide)
  if (is.null((slide$meta %||% list())$lamina_id)) slide$meta$lamina_id <- trimws(id)
  slide
}
