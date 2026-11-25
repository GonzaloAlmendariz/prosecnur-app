# Casos del territorio de un mapa: cuántos tiene la base, cuántos caen en un área dibujada y cuántos quedan fuera
# del mapa, con su causa (revisión de contratos del 2026-11-25; ADR 0151, contrato de E6, sección 12).
#
# El mapa de cobertura decía "Suman 379 casos" con una base de 400: 21 casos no están en ningún área y la vista no
# podía decirlo porque `territorio.cuentas` no traía el total. Lo llama `.tablero_geo_resolver_bloque`
# (dashboard_tablero_geo.R) y sus campos van dentro de `territorio.cuentas`, iguales en el mapa de cobertura, el de
# resultado y las áreas ordenadas de una misma variable y un mismo estado:
#
#   casos_total             casos de la base del mapa con su filtro vigente (el fijo de la página o del bloque y el
#                           del lector que el mapa aplica; es `corte` del resultado). El mismo conteo del bloque
#                           Cifra de casos y de `indice.resumen.casos_por_estado` del paquete
#                           (`.tablero_medida_conteo`): registros de la base con peso mayor que cero
#   casos_en_mapa           los que respondieron la pregunta territorial con una opción que tiene área dibujada.
#                           En un mapa de cobertura es la suma de los casos de sus áreas
#   casos_fuera             casos_total menos casos_en_mapa: la suma de las tres causas
#   casos_fuera_por_motivo  siempre las tres causas, en este orden, cada una `{motivo, casos, estado}`:
#       sin_respuesta       sin valor en la pregunta territorial (casos_total menos la base de su frecuencia). Aquí
#                           caen los casos cuya área se pregunta en otra pregunta
#       sin_ubigeo          respondieron con una opción a la que el territorio no le declara área (las de `sin_area`
#                           con ese motivo: "Otro", un área no declarada o un valor que no está en la lista)
#       sin_poligono        respondieron con una opción cuya área declarada no tiene contorno en la cartografía
#     `estado`: "publicable" o "suprimida" (con `casos` null)
#
# Denominador, base y nivel. Todo son casos sin ponderar, en la unidad de la base del mapa (persona, o instancia en
# una base hija de repeticiones), con el filtro vigente. Las cuatro partes suman `casos_total` por construcción.
# Ninguna cifra se calcula aquí: el total es el conteo del resolver y los casos por opción, los de la frecuencia de
# la pregunta territorial (`.tablero_medida_frecuencia`, la misma tabla del mapa de cobertura), emparejados por
# código. No son la base de la cifra de un mapa de resultado, que cuenta además quién respondió su pregunta
# (`base` de cada área y `sin_respuesta_en_cruce` del resultado).
#
# Publicación. Viajan siempre, también sin `mostrar_casos`: son conteos del territorio, como la base de un gráfico,
# y no los casos de una celda. En modo aviso no se oculta ninguno. En protección estricta rige la regla de las
# celdas (`.tablero_aplicar_minimo`, dashboard_tablero_resolver.R):
#   - con `casos_total` menor que `suprimir` no se publica ninguno (todos null);
#   - un número de 1 a `suprimir - 1` casos no se publica; un cero sí;
#   - ninguna resta de este bloque da un número oculto: si de `casos_en_mapa` y `casos_fuera` queda oculto uno, se
#     oculta el otro; si de las tres causas queda oculta una sola y `casos_fuera` se publica, se oculta además la
#     visible con menos casos; y si `casos_fuera` queda oculto, también su causa con casos más chica.
# Lo que esta regla no cierra, igual que en un cruce: el resultado de un mapa de cobertura publica la base de la
# pregunta territorial y el paquete, los casos de cada estado; su resta son los casos sin respuesta (deuda escrita en
# el ADR 0151, sección 7, y en la nota de la revisión de contratos).

TABLERO_GEO_CASOS_MOTIVOS <- c("sin_respuesta", "sin_ubigeo", "sin_poligono")

#' Casos de la base del mapa repartidos entre el mapa y sus causas de quedar fuera, sin protección
#'
#' @param fuente Fuente del mapa, con las opciones de cada área compartida ya juntas
#'   (`.tablero_geo_fuente_fusionada`).
#' @param var Variable territorial. @param corte Corte efectivo del resultado del mapa.
#' @param grupos `.tablero_geo_grupos(emp)`. @param emp `.tablero_geo_emparejar`.
#' @return `list(total, en_mapa, sin_respuesta, sin_ubigeo, sin_poligono)`, enteros.
#' @keywords internal
.tablero_geo_casos_contar <- function(fuente, var, corte, grupos, emp) {
  clave <- paste0("geo_casos::", var, "::", .tablero_ee_clave_corte(corte))
  if (is.environment(fuente$cache) && !is.null(fuente$cache[[clave]])) return(fuente$cache[[clave]])
  sin_minimo <- list(suprimir = 0L, insuficiente = 0L)
  data <- .tablero_filtrar(fuente$data, corte)
  total <- as.integer(.tablero_medida_conteo(fuente, data, list(variables = list()), sin_minimo)$base)
  fr <- .tablero_medida_frecuencia(fuente, data, var, FALSE, sin_minimo, complementaria = FALSE)
  cod <- as.character(fr$crudo$codigos %||% character(0))
  n <- as.integer(fr$crudo$n %||% integer(0))
  de <- function(codigos) as.integer(sum(n[!is.na(cod) & cod %in% codigos]))
  sin_contorno <- Filter(function(x) identical(x$motivo, "sin_poligono"), emp$sin_area)
  en_mapa <- de(vapply(grupos, `[[`, "", "codigo"))
  sin_poligono <- de(vapply(sin_contorno, `[[`, "", "codigo"))
  respondieron <- as.integer(fr$base)
  out <- list(total = total, en_mapa = en_mapa, sin_respuesta = total - respondieron,
              sin_ubigeo = respondieron - en_mapa - sin_poligono, sin_poligono = sin_poligono)
  if (anyNA(unlist(out)) || any(unlist(out) < 0L)) {
    stop_internal(sprintf("Los casos del territorio por '%s' no cuadran: total %s, respondieron %s, en el mapa %s, sin contorno %s.",
                          var, total, respondieron, en_mapa, sin_poligono))
  }
  if (is.environment(fuente$cache)) assign(clave, out, envir = fuente$cache)
  out
}

#' Qué números de los casos del territorio se publican (TRUE) en el modo del estudio
#'
#' La regla de las celdas, en una sola función con la de los demás bloques (`.tablero_aplicar_minimo`): dos sumas,
#' `total = en_mapa + fuera` y `fuera = sin_respuesta + sin_ubigeo + sin_poligono`.
#' @param conteo `.tablero_geo_casos_contar`. @param modo `.tablero_modo` de la fuente.
#' @return Vector lógico con nombres `total, en_mapa, fuera, sin_respuesta, sin_ubigeo, sin_poligono`.
#' @keywords internal
.tablero_geo_casos_visibles <- function(conteo, modo) {
  fuera <- conteo$sin_respuesta + conteo$sin_ubigeo + conteo$sin_poligono
  n <- c(en_mapa = conteo$en_mapa, fuera = fuera, sin_respuesta = conteo$sin_respuesta,
         sin_ubigeo = conteo$sin_ubigeo, sin_poligono = conteo$sin_poligono)
  if (!isTRUE(modo$estricta)) return(c(total = TRUE, n >= 0L))
  minimo <- list(suprimir = as.integer(modo$minimo$suprimir %||% 0L), insuficiente = 0L)
  if (conteo$total < minimo$suprimir) return(c(total = FALSE, n < 0L))
  estado <- .tablero_aplicar_minimo(unname(n), conteo$total, minimo,
                                    list(list(idx = 1:2, total = conteo$total), list(idx = 3:5, total = fuera)))
  visible <- stats::setNames(estado != "suprimida", names(n))
  # `fuera` oculto con todas sus causas a la vista se sabría sumándolas: se oculta la causa con casos más chica.
  causas <- TABLERO_GEO_CASOS_MOTIVOS[n[TABLERO_GEO_CASOS_MOTIVOS] > 0L]
  if (!visible[["fuera"]] && length(causas) && all(visible[causas])) visible[[causas[which.min(n[causas])]]] <- FALSE
  c(total = TRUE, visible)
}

#' Campos de casos de `territorio.cuentas` (forma en la cabecera del archivo)
#'
#' @param fuente Fuente del mapa (la fusionada). @param var Variable territorial.
#' @param corte Corte efectivo del resultado del mapa. @param grupos `.tablero_geo_grupos(emp)`.
#' @param emp `.tablero_geo_emparejar`. @param modo `.tablero_modo` de la fuente.
#' @return `list(casos_total, casos_en_mapa, casos_fuera, casos_fuera_por_motivo)`.
#' @keywords internal
.tablero_geo_casos <- function(fuente, var, corte, grupos, emp, modo) {
  conteo <- .tablero_geo_casos_contar(fuente, var, corte, grupos, emp)
  visible <- .tablero_geo_casos_visibles(conteo, modo)
  fuera <- conteo$sin_respuesta + conteo$sin_ubigeo + conteo$sin_poligono
  publicado <- function(clave, casos) if (visible[[clave]]) as.integer(casos) else NA_integer_
  list(casos_total = publicado("total", conteo$total),
       casos_en_mapa = publicado("en_mapa", conteo$en_mapa),
       casos_fuera = publicado("fuera", fuera),
       casos_fuera_por_motivo = lapply(TABLERO_GEO_CASOS_MOTIVOS, function(m) {
         list(motivo = m, casos = publicado(m, conteo[[m]]),
              estado = if (visible[[m]]) "publicable" else "suprimida")
       }))
}
