# Cobertura y participación en el tablero (diseño en docs/qa/diseno-graficos-de-resumen-2026-11-25.md, ficha
# "Cobertura y participación"; decisión del dueño del 2026-11-25: Q6, opción A). Bloque nuevo.
#
# Consulta: `cobertura: true` con medida "conteo", sin preguntas, sin cruce, sin ítems, sin bases comparadas y sin
# filtro fijo. Los públicos son las bases del estudio, como la lámina de Gráficos sin `bases` (`.render_cobertura`:
# todas, en su orden, sin las ediciones de una serie ni las hijas de un grupo repetido, `.cobertura_bases_publico`).
# Una hija de un grupo repetido tiene una fila por registro, no por persona; queda fuera con su aviso
# (`cobertura_base_repeticion`).
#
# Ninguna cifra se calcula aquí con una regla propia. Todo sale de las funciones de Gráficos:
#   casos      filas de cada base de Gráficos (`.graficos_processing_sources`), sin ponderar: `.cobertura_casos`, la de
#              la lámina. Sin filtros: la tasa es del estudio (diseño, "Qué admite": filtro no). El filtro de la página
#              y el del lector no se aplican.
#   padrón     el que Gráficos declara para la base (`.graficos_padron_por_base`, la misma propuesta del inventario y de
#              la tarjeta de cobertura): el marco validado de Cálculo de muestra o, si no, el universo de Monitoreo, con
#              su origen. Sin padrón no hay tasa y el público dice por qué (`motivo`). Las dos fuentes pueden mezclarse
#              en un mismo público, como en Gráficos: el padrón de Cálculo de muestra y la meta de Monitoreo cuando
#              Cálculo de muestra no declara meta. `padron_origen` y `meta_origen` dicen cada una, sin el actor.
#   tasa       casos sobre padrón, de 0 a 100, redondeada a un decimal (`.espec_cobertura`, la misma de la lámina). Con
#              más casos que padrón no hay tasa (aviso de `.espec_cobertura`).
#   meta       la meta declarada con el padrón, en porcentaje del padrón (`.espec_cobertura`, que pasa a porcentaje una
#              meta en casos); sin padrón, una meta en casos no se dibuja.
# Protección: los casos son una cuenta, como la medida conteo, y siguen su regla. En modo estricto un público con
# menos de `suprimir` casos no publica casos ni tasa (estado "suprimida"); con el padrón a la vista, publicar la tasa
# despejaría los casos. La tasa no es una estimación (es la proporción exacta de quienes respondieron), así que no
# lleva trama de base pequeña. Sus casos tampoco van en los avisos: un público suprimido no entra en el aviso de más
# casos que padrón (`.espec_cobertura` lo recibe sin casos). En modo aviso todo se publica.
#
# Forma:
#   cobertura: {con_tasa, con_meta, publicos: [{clave, rotulo_base, casos, padron, padron_origen, tasa, meta,
#              meta_origen, estado, motivo}]}
# `clave` es la posición del público ("1", "2"...), no el nombre interno de la base, que no viaja en el paquete. Si dos
# bases tienen el mismo rótulo, los avisos las nombran con el rótulo y su posición ("Público 1", "Público 2").
# `estado`: "publicable", "suprimida", "sin_padron" o "sobre_padron".

TABLERO_COBERTURA_DECIMALES <- 1L

#' Normaliza `cobertura` de una consulta
#' @param consulta La consulta ya normalizada, sin `cobertura`.
#' @return `TRUE` si la pide; `NULL` si no (y la clave no se escribe).
#' @keywords internal
.tablero_norm_cobertura <- function(x, consulta, bloque = NA_character_) {
  x <- .tablero_nulo(x)
  if (is.null(x)) return(NULL)
  ctx <- list(bloque = bloque)
  if (!(is.logical(x) && length(x) == 1L && !is.na(x))) {
    .tablero_falla("E_TABLERO_CONSULTA", "'cobertura' de la consulta debe ser verdadero o falso.", ctx, campo = "cobertura")
  }
  if (!isTRUE(x)) return(NULL)
  if (!identical(consulta$medida, "conteo")) {
    .tablero_falla("E_TABLERO_MEDIDA", sprintf("La cobertura se calcula con conteo; la medida '%s' no.", consulta$medida),
                   ctx, medida = consulta$medida)
  }
  ajenos <- c(variables = length(unlist(consulta$variables)) > 0L, cruce = !is.null(consulta$cruce),
              filtro = !is.null(consulta$filtro), items = length(consulta$items %||% list()) > 0L,
              comparar_bases = length(consulta$comparar_bases %||% list()) > 0L,
              comparar_total = isTRUE(consulta$comparar_total), brecha = isTRUE(consulta$brecha),
              salto = !is.null(consulta$salto), panorama = !is.null(consulta$panorama),
              extremos = !is.null(consulta$extremos), lineas_nivel = !is.null(consulta$lineas_nivel))
  if (any(ajenos)) {
    .tablero_falla("E_TABLERO_CONSULTA",
      sprintf("La cobertura toma las bases del estudio: la consulta no lleva '%s'.", names(ajenos)[ajenos][[1]]), ctx,
      campo = names(ajenos)[ajenos][[1]])
  }
  TRUE
}

# Fuentes de Gráficos de la sesión, una vez por fuente del tablero.
.tablero_cobertura_fuentes <- function(fuente) {
  if (!is.null(fuente$cache) && !is.null(fuente$cache[["cobertura::fuentes"]])) return(fuente$cache[["cobertura::fuentes"]])
  src <- .graficos_processing_sources(fuente$sid)   # router_graficos.R
  if (!is.null(fuente$cache)) assign("cobertura::fuentes", src, envir = fuente$cache)
  src
}

# Meta de `.graficos_padron_por_base` como la lee `.cobertura_metas`: "60%" o "74".
.tablero_cobertura_meta_texto <- function(p) {
  if (!is.finite(p$meta %||% NA_real_)) return(NA_character_)
  if (identical(p$meta_unidad, "porcentaje")) paste0(format(p$meta, scientific = FALSE), "%") else format(p$meta, scientific = FALSE)
}

# Nombre de cada público en `.espec_cobertura`, que empareja padrón y meta por nombre: su rótulo o, si dos bases tienen
# el mismo, el rótulo con su posición ("Público 1"). Nunca el nombre interno de la base.
.tablero_cobertura_nombres <- function(rotulos) {
  repetido <- .contraste_clave(rotulos) %in% .contraste_clave(rotulos)[duplicated(.contraste_clave(rotulos))]
  out <- ifelse(repetido, paste(rotulos, seq_along(rotulos)), rotulos)
  if (anyDuplicated(.contraste_clave(out))) out <- paste("Público", seq_along(rotulos))
  out
}

# Aviso de las bases hijas de un grupo repetido que no cuentan como públicos (cabecera).
.tablero_cobertura_aviso_hijas <- function(s, documento, hijas) {
  if (!length(hijas)) return(list())
  r <- vapply(hijas, function(b) .tablero_rotulo_base(s, documento, b)$rotulo, character(1), USE.NAMES = FALSE)
  list(list(codigo = "cobertura_base_repeticion", publicos = length(hijas),
    mensaje = if (length(hijas) == 1L) sprintf("%s no cuenta como público: cada fila es un registro de un grupo repetido.", r)
              else sprintf("%s no cuentan como públicos: cada fila es un registro de un grupo repetido.",
                           paste0(paste(r[-length(r)], collapse = ", "), " y ", r[length(r)]))))
}

#' Resuelve un bloque de cobertura y participación
#'
#' @param fuente Fuente del bloque (`.tablero_fuente`): de ella salen la sesión y el modo de las cifras.
#' @return Resultado con `cobertura` (cabecera del archivo).
#' @keywords internal
.tablero_cobertura_resolver <- function(fuente, consulta, minimo = TABLERO_MINIMO_DEFECTO) {
  minimo <- .tablero_minimo_normalizar(minimo)
  estricta <- .tablero_modo(fuente, minimo)$estricta   # dashboard_tablero_modo.R
  s <- session_get(fuente$sid)
  src <- .tablero_cobertura_fuentes(fuente)
  todas <- names(src$data_sources %||% list())
  bases <- .cobertura_bases_publico(todas, src$inst_sources %||% list())   # graficos_cobertura_publicos.R
  hijas <- .cobertura_bases_hijas_repeat(todas, src$inst_sources %||% list())
  documento <- .tablero_leer(s)
  vacio <- list(medida = "conteo", variables = list(), cruce = NA_character_, corte = list(), ponderado = FALSE,
                escala = "conteo", orden_filas = "consulta", proporciones_suman_uno = NA, base = NA_integer_,
                avisos = list(), celdas = list(), cobertura = list(con_tasa = FALSE, con_meta = FALSE, publicos = list()))
  avisos_hijas <- .tablero_cobertura_aviso_hijas(s, documento, hijas)
  if (!length(bases)) { vacio$avisos <- avisos_hijas; return(vacio) }
  rotulos <- vapply(bases, function(b) .tablero_rotulo_base(s, documento, b)$rotulo, character(1), USE.NAMES = FALSE)
  publicos <- .tablero_cobertura_nombres(rotulos)
  casos <- .cobertura_casos(bases, src$data_sources, list())   # graficos_cobertura_plan.R
  padrones <- .graficos_padron_por_base(s, bases)   # graficos_padron_por_base.R
  padron <- vapply(padrones, function(p) as.numeric(p$padron %||% NA_real_), numeric(1))
  metas <- vapply(padrones, .tablero_cobertura_meta_texto, character(1))
  # Un público suprimido va sin casos a la especificación: así ni su tasa ni el aviso de más casos que padrón los
  # dejan ver (cabecera, "Protección").
  suprimida <- estricta & casos < minimo$suprimir
  e <- .espec_cobertura(publicos, ifelse(suprimida, NA_real_, casos),
                        universos = if (any(is.finite(padron))) stats::setNames(as.list(padron[is.finite(padron)]), publicos[is.finite(padron)]) else NULL,
                        metas = if (any(!is.na(metas))) stats::setNames(as.list(metas[!is.na(metas)]), publicos[!is.na(metas)]) else NULL)
  t <- e$publicos
  redondo <- function(v) if (is.finite(v)) .pulso_round_half_up(v, TABLERO_COBERTURA_DECIMALES) else NA_real_
  filas <- lapply(seq_along(bases), function(i) {
    estado <- if (suprimida[[i]]) "suprimida"
              else if (!is.finite(padron[[i]])) "sin_padron"
              else if (!is.finite(t$tasa[[i]])) "sobre_padron"
              else "publicable"
    oculta <- identical(estado, "suprimida")
    list(clave = as.character(i), rotulo_base = rotulos[[i]],
         casos = if (oculta) NA_integer_ else as.integer(casos[[i]]),
         padron = if (is.finite(padron[[i]])) as.integer(round(padron[[i]])) else NA_integer_,
         padron_origen = as.character(padrones[[i]]$padron_origen %||% ""),
         tasa = if (oculta) NA_real_ else redondo(t$tasa[[i]]),
         meta = redondo(t$meta[[i]]),
         meta_origen = as.character(padrones[[i]]$meta_origen %||% ""),
         estado = estado,
         motivo = if (oculta) sprintf("Menos de %d casos.", minimo$suprimir) else as.character(padrones[[i]]$motivo %||% ""))
  })
  avisos <- c(avisos_hijas, lapply(e$avisos, function(m) list(codigo = "cobertura_sobre_padron", mensaje = m)))
  sin <- sum(!is.finite(padron))
  if (sin) {
    avisos[[length(avisos) + 1L]] <- list(codigo = "cobertura_sin_padron", publicos = sin,
      mensaje = if (sin == length(bases)) "Ninguna base tiene padrón declarado en Cálculo de muestra ni en Monitoreo: no hay tasa de respuesta."
                else sprintf("%d de %d bases no %s padrón declarado en Cálculo de muestra ni en Monitoreo: %s sin tasa de respuesta.",
                             sin, length(bases), if (sin == 1L) "tiene" else "tienen", if (sin == 1L) "va" else "van"))
  }
  vacio$avisos <- avisos
  vacio$cobertura <- list(con_tasa = any(vapply(filas, function(f) is.finite(f$tasa), logical(1))),
                          con_meta = any(vapply(filas, function(f) is.finite(f$meta), logical(1))),
                          publicos = filas)
  vacio
}
