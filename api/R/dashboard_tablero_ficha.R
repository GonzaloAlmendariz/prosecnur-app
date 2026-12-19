# Ficha técnica del tablero (plan del Dashboard, fila 29 y etapa E4; ADR 0151 §6).
#
# El bloque `ficha_tecnica` no tiene consulta: describe el estudio completo. Sus
# datos los resuelve el motor, como cualquier cifra, y viajan en el paquete como
# el resultado de ese bloque en cada estado (siempre el mismo: no responde a
# filtros). El navegador no calcula ni deduce ninguno.
#
# Este archivo es el envoltorio de la ficha técnica única del estudio
# (`estudio_ficha_tecnica`, estudio_ficha_tecnica.R): de allí sale cada dato, su
# fuente y si está declarado. Aquí solo se elige qué viaja y con qué forma.
#
#   casos          pieza `casos` (peso > 0, la del conteo de casos del tablero).
#                  Nivel: la base. Con menos de `suprimir` casos, null, como el
#                  conteo. `filas` (nrow) no viaja: es trazabilidad.
#   base, base_datos, rotulo_base, bases, ponderado: como antes (contrato E3 §15).
#   ponderacion    {estado, modo, columna, n_efectivo, deff}; `deff` es el efecto
#                  de diseño de los pesos (`deff_pesos` de la función).
#   tipo, campo, universo  valor de su pieza, declarado o deducido; lo que no se
#                  puede componer va null.
#   n_programado   encuestas programadas (Hojas de ruta, luego Cálculo); null si
#                  no hay o si es 0.
#   margen_diseno  [{componente, valor}]: el `e` de cada componente de Cálculo.
#   margen_logrado proporción, margen con la muestra lograda (ver la función).
#   confianza      nivel de confianza (proporción) con que se calcula el margen.
#   minimo_casos   los umbrales del documento.
#   faltan         de "tipo", "campo" y "universo", los que no tienen valor.
#   deducidos      de las piezas que viajan, las que la app dedujo
#                  (`declarado = FALSE`), para que el editor pida confirmarlas.
#                  La vista publicada no muestra ni `faltan` ni `deducidos`.
#
# Forma del resultado (aditiva; la medida "ficha" solo la produce este archivo):
#   {medida: "ficha", variables: [], cruce: null, corte: [], ponderado, escala:
#    "ficha", orden_filas: "consulta", proporciones_suman_uno: null, base,
#    avisos: [], celdas: [], ficha: {...}}
# `corte` va siempre vacío: la ficha no responde al filtro del lector.

TABLERO_FICHA_DECLARABLES <- c("tipo", "campo", "universo")

# Piezas de la función que viajan en la ficha del tablero y pueden ser deducidas.
TABLERO_FICHA_PIEZAS <- c("tipo", "campo", "universo", "n_programado", "margen_diseno",
                          "margen_logrado", "confianza")

#' Datos de la ficha técnica del tablero
#'
#' @param fuente Salida de `.tablero_fuente()` (la base activa de la sesión).
#' @param minimo Umbrales ya normalizados del documento.
#' @return Lista con la forma de `ficha` de la cabecera del archivo.
#' @keywords internal
.tablero_ficha_datos <- function(fuente, minimo = TABLERO_MINIMO_DEFECTO) {
  minimo <- .tablero_minimo_normalizar(minimo)
  et <- estudio_ficha_tecnica(fuente$sid, fuente$base, fuente$data)
  p <- et$piezas
  casos <- p$casos$valor
  pond <- p$ponderacion$valor
  valor <- function(k) p[[k]]$valor
  presentes <- intersect(TABLERO_FICHA_PIEZAS, names(p))
  deducidos <- presentes[!vapply(p[presentes], function(x) isTRUE(x$declarado), logical(1))]
  list(
    casos = if (casos >= minimo$suprimir) casos else NULL,
    base = fuente$base,
    base_datos = fuente$base,
    rotulo_base = fuente$rotulo_base %||% NA_character_,
    ponderado = isTRUE(fuente$ponderado),
    ponderacion = list(estado = pond$estado, modo = pond$modo, columna = pond$columna,
                       n_efectivo = pond$n_efectivo, deff = pond$deff_pesos),
    tipo = valor("tipo"),
    campo = valor("campo"),
    universo = valor("universo"),
    n_programado = valor("n_programado"),
    margen_diseno = valor("margen_diseno"),
    margen_logrado = valor("margen_logrado")$valor,
    confianza = valor("confianza")$nivel,
    minimo_casos = minimo,
    faltan = as.list(setdiff(TABLERO_FICHA_DECLARABLES, names(p))),
    deducidos = as.list(deducidos)
  )
}

#' Resultado del bloque ficha técnica, con la forma común de un resultado
#' @keywords internal
.tablero_ficha_resultado <- function(fuente, minimo = TABLERO_MINIMO_DEFECTO) {
  ficha <- .tablero_ficha_datos(fuente, minimo)
  list(
    medida = "ficha",
    variables = list(),
    cruce = NA_character_,
    corte = list(),
    ponderado = ficha$ponderado,
    escala = "ficha",
    orden_filas = "consulta",
    proporciones_suman_uno = NA,
    base = ficha$casos %||% NA_integer_,
    avisos = list(),
    celdas = list(),
    ficha = ficha
  )
}

#' ¿El bloque es una ficha técnica? (se resuelve sin consulta)
#' @keywords internal
.tablero_es_ficha <- function(bloque) identical(bloque$tipo, "ficha_tecnica")

#' Una ficha por cada base que usa el tablero (decisión D5), la predeterminada primero y las demás en el orden del estudio
#'
#' Cada una con su base, sus casos y su ponderación, de la fuente de esa base.
#' Una base que no se puede preparar falla con su causa (E_TABLERO_BASE).
#' @keywords internal
.tablero_ficha_bases <- function(ctx, minimo = TABLERO_MINIMO_DEFECTO) {
  bases <- .tablero_bases_usadas(ctx$documento, .tablero_ctx_activa(ctx))
  # La predeterminada primero y las demás en el orden del estudio (el de sus rótulos), no en el de la primera página
  # que las usa: en un multiactor los públicos se leían salteados ("Administrativos" antes que "Estudiantes de pregrado").
  orden <- names(ctx$documento$bases$rotulos %||% list())
  if (length(bases) > 2L && length(orden)) {
    resto <- bases[-1L]
    bases <- c(bases[1L], resto[order(match(resto, orden, nomatch = length(orden) + 1L), seq_along(resto))])
  }
  lapply(bases, function(b) {
    .tablero_exigir_base(ctx, b)
    .tablero_ficha_datos(.tablero_ctx_fuente(ctx, b), minimo)
  })
}
