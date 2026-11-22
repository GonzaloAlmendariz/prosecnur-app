# Ficha técnica del tablero (plan del Dashboard, fila 29 y etapa E4; ADR 0151 §6).
#
# El bloque `ficha_tecnica` no tiene consulta: describe el estudio completo. Sus
# datos los resuelve el motor, como cualquier cifra, y viajan en el paquete como
# el resultado de ese bloque en cada estado (siempre el mismo: no responde a
# filtros). El navegador no calcula ni deduce ninguno.
#
# Qué trae y de dónde sale cada dato (nada se inventa; lo que el proyecto no
# declara va null y el bloque lo omite):
#
#   casos        casos con peso > 0 de la base analítica activa, con el universo
#                de análisis aplicado: `.frecuencias_base_con_peso`, la misma
#                función del conteo de casos del tablero (`.tablero_medida_conteo`).
#                Nivel: el estudio (base activa). Con menos de `suprimir` casos,
#                null, como el conteo.
#   base         nombre de la base analítica de la ficha (`fuente$base`): la del
#                bloque (varias bases, contrato E3 §15). En el paquete viaja como su
#                código (`b1`...), nunca el nombre interno.
#   base_datos   el mismo nombre, con el campo con que el tablero nombra una base.
#   rotulo_base  rótulo visible de la base (`.tablero_rotulo_base`).
#   bases        solo con `aspecto.todas_las_bases` = true en el bloque: una ficha
#                por cada base que usa el tablero (sin `bases` anidado), en el orden
#                de `.tablero_bases_usadas` (decisión D5).
#   ponderado    si las cifras salen con peso (`fuente$ponderado`).
#   ponderacion  estado de la ponderación con que salen las cifras, el mismo de la
#                vista previa de Frecuencias (`.frecuencias_preview_ponderacion`):
#                estado ("aplicada", "no_aplicada" o "sin_config"), modo, columna
#                del peso, n efectivo de Kish y efecto de diseño. Datos, no el
#                sello en prosa: el rótulo lo pone la pantalla.
#   tipo         tipo de estudio DECLARADO en la Ficha del estudio (perfiles del
#                Planner: territorial, aulas, telefonico o acreditacion). Lo que
#                la app deduce para fijar los modos no cuenta como declarado.
#   campo        ventana de campo DECLARADA en la Ficha del estudio, {inicio, fin}
#                en AAAA-MM-DD. La propuesta que sale del cronograma no cuenta.
#   universo     universo que Cálculo de muestra DECLARÓ
#                (`calc_muestra_representatividad`, ADR 0123 Q1): {nivel,
#                etiqueta, poblacion}. Uno deducido (`inferido`) no cuenta.
#   minimo_casos los umbrales del documento.
#   faltan       los datos de la Ficha del estudio que no están declarados
#                ("tipo", "campo", "universo"), para que el editor diga qué falta.
#                La vista publicada no lo muestra.
#
# Forma del resultado (aditiva; la medida "ficha" solo la produce este archivo):
#   {medida: "ficha", variables: [], cruce: null, corte: [], ponderado, escala:
#    "ficha", orden_filas: "consulta", proporciones_suman_uno: null, base,
#    avisos: [], celdas: [], ficha: {...}}
# `corte` va siempre vacío: la ficha no responde al filtro del lector.

TABLERO_FICHA_DECLARABLES <- c("tipo", "campo", "universo")

# Texto no vacío o NULL.
.tablero_ficha_texto <- function(x) {
  v <- trimws(as.character(x %||% "")[1])
  if (is.na(v) || !nzchar(v)) NULL else v
}

.tablero_ficha_numero <- function(x) {
  v <- suppressWarnings(as.numeric(x %||% NA_real_)[1])
  if (is.finite(v)) v else NULL
}

# Tipo de estudio declarado (Ficha del estudio, ADR 0124: un estudio, un tipo).
.tablero_ficha_tipo <- function(s) {
  decl <- .planner_leer(s)$secciones$perfiles
  if (is.null(decl) || !length(decl$valor)) return(NULL)
  tipo <- .tablero_ficha_texto(decl$valor[[1]]$tipo)
  if (is.null(tipo) || !tipo %in% PLANNER_TIPOS_PERFIL) return(NULL)
  tipo
}

# Ventana de campo declarada, o NULL.
.tablero_ficha_campo <- function(s) {
  decl <- .planner_leer(s)$secciones$ventana
  if (is.null(decl)) return(NULL)
  inicio <- .tablero_ficha_texto(decl$valor$inicio)
  fin <- .tablero_ficha_texto(decl$valor$fin)
  if (is.null(inicio) || is.null(fin)) return(NULL)
  list(inicio = inicio, fin = fin)
}

# Universo declarado por Cálculo de muestra, o NULL.
.tablero_ficha_universo <- function(s) {
  u <- (s[["calc_muestra_representatividad"]] %||% list())$universo
  if (!is.list(u) || isTRUE(u$inferido)) return(NULL)
  etiqueta <- .tablero_ficha_texto(u$etiqueta)
  if (is.null(etiqueta)) return(NULL)
  poblacion <- .tablero_ficha_numero(u$poblacion)
  list(nivel = .tablero_ficha_texto(u$nivel), etiqueta = etiqueta,
       poblacion = if (is.null(poblacion)) NULL else as.integer(round(poblacion)))
}

# Ponderación con que salen las cifras, como datos.
.tablero_ficha_ponderacion <- function(fuente) {
  cfg <- .analitica_cfg_with_effective_source(fuente$sid, .analitica_get_config(fuente$sid))
  p <- .frecuencias_preview_ponderacion(fuente$data, .analitica_ponderacion_cfg_base(fuente$sid, fuente$base, cfg))
  nulo <- function(x) if (is.null(x) || (length(x) == 1L && is.na(x))) NULL else x
  list(estado = nulo(p$estado) %||% "sin_config", modo = nulo(p$modo), columna = nulo(p$peso_columna),
       n_efectivo = nulo(p$n_efectivo), deff = nulo(p$deff))
}

#' Datos de la ficha técnica del tablero
#'
#' @param fuente Salida de `.tablero_fuente()` (la base activa de la sesión).
#' @param minimo Umbrales ya normalizados del documento.
#' @return Lista con la forma de `ficha` de la cabecera del archivo.
#' @keywords internal
.tablero_ficha_datos <- function(fuente, minimo = TABLERO_MINIMO_DEFECTO) {
  minimo <- .tablero_minimo_normalizar(minimo)
  s <- session_get(fuente$sid)
  # La misma cifra que el conteo de casos de un bloque Cifra.
  conteo <- .tablero_medida_conteo(fuente, fuente$data, list(variables = list()), minimo)
  casos <- if (identical(conteo$celdas[[1]]$estado, "publicable")) as.integer(conteo$base) else NULL
  declarados <- list(tipo = .tablero_ficha_tipo(s), campo = .tablero_ficha_campo(s),
                     universo = .tablero_ficha_universo(s))
  faltan <- TABLERO_FICHA_DECLARABLES[vapply(declarados[TABLERO_FICHA_DECLARABLES], is.null, logical(1))]
  list(
    casos = casos,
    base = fuente$base,
    base_datos = fuente$base,
    rotulo_base = fuente$rotulo_base %||% NA_character_,
    ponderado = isTRUE(fuente$ponderado),
    ponderacion = .tablero_ficha_ponderacion(fuente),
    tipo = declarados$tipo,
    campo = declarados$campo,
    universo = declarados$universo,
    minimo_casos = minimo,
    faltan = as.list(faltan)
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

#' Una ficha por cada base que usa el tablero (decisión D5)
#'
#' Cada una con su base, sus casos y su ponderación, de la fuente de esa base.
#' Una base que no se puede preparar falla con su causa (E_TABLERO_BASE).
#' @keywords internal
.tablero_ficha_bases <- function(ctx, minimo = TABLERO_MINIMO_DEFECTO) {
  bases <- .tablero_bases_usadas(ctx$documento, .tablero_ctx_activa(ctx))
  lapply(bases, function(b) {
    .tablero_exigir_base(ctx, b)
    .tablero_ficha_datos(.tablero_ctx_fuente(ctx, b), minimo)
  })
}
