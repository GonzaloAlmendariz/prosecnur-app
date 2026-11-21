# Agrupaciones del tablero (plan del Dashboard, etapa E3; ADR 0151 §7, enmienda
# del 2026-11-20: "Agrupar y sumar por código").
#
# El documento declara, por pregunta, grupos de opciones por código
# (`agrupaciones {variable: [{id, etiqueta, codigos[]}]}`): "Otros" (`_otros`),
# uniones de opciones vecinas y los extremos favorable y desfavorable de una
# escala. Aquí no se busca ningún rótulo: un grupo es la lista de códigos que
# guardó el analista.
#
# Cálculo (solo en la frecuencia de una opción; ver "Dónde no se calcula"):
#   n            suma de los n sin ponderar (peso > 0) de las filas de
#                `freq_table_spss` cuyos códigos están en el grupo. Un código de
#                la lista que no tiene fila en ese estado vale 0.
#   valor        suma de las proporciones de esas filas (ponderadas si el
#                estudio pondera), sin redondear.
#   denominador  la base de la tabla: la misma de cada opción.
#   estado       el mínimo de casos se aplica DESPUÉS de sumar, con la base de la
#                tabla: grupo con 1 a suprimir-1 casos "suprimida"; base de
#                suprimir a insuficiente-1 "base_insuficiente"; si no,
#                "publicable". Un grupo en 0 se publica como 0.
#
# Las opciones no cambian por agrupar: sus estados (mínimo y supresión
# complementaria, P11 y P12) son los mismos que sin grupos. Lo que sí se mira es
# que un grupo publicado no despeje una opción oculta. Cada grupo publicado y el
# resto de la tabla (las opciones fuera de todo grupo publicado) suman cifras
# conocidas, porque la base también se publica. Si alguna de esas partes queda
# con EXACTAMENTE una opción oculta con casos, esa opción se despeja restando:
# se oculta además un grupo (el que la contiene o, si está en el resto, el
# grupo publicado con menos casos) y se repite hasta que ninguna parte quede con
# una sola. Con dos o más ocultas en la misma parte solo se conoce su suma, que
# es el límite aceptado P13. Si la tabla tiene una sola opción oculta con casos,
# esa opción ya se despeja de la tabla sin grupos (frecuencia sin filtro, P11):
# los grupos no agregan nada y no se tocan.
#
# Dónde no se calcula, y se avisa (`agrupaciones_no_calculadas`):
#   - en una múltiple, porque una persona marca varias opciones y la suma de
#     filas contaría a la misma persona dos veces;
#   - en un cruce, que llega con los bloques de comparación (etapa E4).
#
# Un grupo que cita un código que la pregunta no tiene (ni en el instrumento ni
# en la base) FALLA con E_TABLERO_CONSULTA y la causa en `details`. Un código
# del instrumento cuya fila no se puede reconocer (dos opciones con el mismo
# rótulo se suman en una fila sin código, como en el archivo de Frecuencias)
# también falla: sumarlo como 0 daría otra cifra.
#
# Forma: el resultado de la frecuencia trae `grupos`, una celda por grupo en el
# orden del documento, con la forma de `celdas` (codigo = id del grupo,
# etiqueta = la del documento, segmento_* NA, valor, n, denominador, estado)
# más `codigos`, la lista de códigos que suma. Una pregunta sin agrupaciones no
# lleva la clave `grupos`. Con base menor que suprimir, `grupos` va vacío.

#' Grupos declarados de una variable (forma de `.tablero_norm_agrupaciones`)
#' @keywords internal
.tablero_grupos_de <- function(agrupaciones, var) {
  if (is.null(agrupaciones) || is.null(var) || !var %in% names(agrupaciones)) return(list())
  agrupaciones[[var]] %||% list()
}

.tablero_grupos_error <- function(mensaje, ...) {
  stop_api(400, "E_TABLERO_CONSULTA", mensaje, details = list(...))
}

#' Comprueba que cada código de cada grupo exista en la variable
#'
#' Conocidos: las opciones del instrumento y los valores de la base
#' (`.tablero_parte_codigos_conocidos`). Falla con la causa; no descarta.
#' @keywords internal
.tablero_grupos_exigir_codigos <- function(fuente, var, grupos) {
  if (!length(grupos)) return(invisible(TRUE))
  .tablero_grupos_exigir_escala(fuente, var, grupos)
  if (!.has_var_or_dummies(fuente$data, var)) {
    .tablero_grupos_error(
      sprintf("Las agrupaciones nombran la pregunta '%s', que no está en la base analítica.", var),
      variable = var, base = fuente$base)
  }
  conocidos <- .tablero_parte_codigos_conocidos(fuente, var)   # dashboard_tablero_resolver_partes.R
  for (g in grupos) {
    faltan <- setdiff(as.character(unlist(g$codigos)), conocidos)
    if (length(faltan)) {
      .tablero_grupos_error(
        sprintf("La agrupación '%s' de '%s' suma el código '%s', que la pregunta no tiene en el instrumento ni en la base.",
                g$id, var, faltan[[1]]),
        variable = var, agrupacion = g$id, codigo = faltan[[1]], codigos_inexistentes = as.list(faltan),
        conocidos = as.list(conocidos))
    }
  }
  invisible(TRUE)
}

# Ids reservados para los extremos de una escala.
TABLERO_AGRUPACION_EXTREMOS <- c("favorable", "desfavorable")

#' Un extremo favorable o desfavorable exige que la lista sea una escala confirmada
#'
#' Los ids `favorable` y `desfavorable` son los extremos de una escala; los
#' demás grupos ("Otros", uniones) no la exigen. La confirmación vive en
#' `documento$escalas` (`.tablero_escala_confirmada`, dashboard_tablero_promedio.R).
#' @keywords internal
.tablero_grupos_exigir_escala <- function(fuente, var, grupos) {
  extremos <- intersect(vapply(grupos, `[[`, "", "id"), TABLERO_AGRUPACION_EXTREMOS)
  if (!length(extremos)) return(invisible(TRUE))
  lista <- .tablero_lista_de(fuente, var)
  if (!.tablero_escala_confirmada(fuente, lista)) {
    .tablero_grupos_error(
      sprintf("La agrupación '%s' de '%s' es un extremo de escala, y la lista '%s' no está confirmada como escala en Datos.",
              extremos[[1]], var, if (is.na(lista)) "" else lista),
      variable = var, agrupacion = extremos[[1]], lista = lista)
  }
  invisible(TRUE)
}

#' Valida todas las agrupaciones del documento contra la base (al publicar)
#' @keywords internal
.tablero_agrupaciones_validar <- function(fuente, agrupaciones) {
  for (var in names(agrupaciones %||% list())) .tablero_grupos_exigir_codigos(fuente, var, agrupaciones[[var]])
  invisible(TRUE)
}

# Índices de las filas de la tabla que suma cada grupo. Un código del
# instrumento sin fila vale 0, salvo que su rótulo sea el de una fila sin código
# (dos opciones con el mismo rótulo): esa fila no se puede partir por código.
.tablero_grupos_filas <- function(fuente, var, grupos, crudo) {
  entrada <- .freq_orders_entry(fuente$orders_list, var)
  rotulo_de <- if (is.null(entrada)) character(0) else
    stats::setNames(.freq_clean_other_label_es(as.character(entrada$labels)), as.character(entrada$names))
  sin_codigo <- crudo$etiquetas[is.na(crudo$codigos)]
  lapply(grupos, function(g) {
    cods <- as.character(unlist(g$codigos))
    # Una fila sin código es un valor de la base fuera del instrumento: Frecuencias
    # la tabula con el valor tal cual, la misma clave que usa `.tablero_alinear_filas`.
    clave <- ifelse(is.na(crudo$codigos), paste0("\001", crudo$etiquetas), crudo$codigos)
    idx <- which(clave %in% c(cods, paste0("\001", cods)))
    fuera_del_instrumento <- setdiff(cods, names(rotulo_de))
    sin_fila_fuera <- setdiff(fuera_del_instrumento, c(crudo$codigos, crudo$etiquetas[is.na(crudo$codigos)]))
    if (length(sin_fila_fuera)) {
      .tablero_grupos_error(
        sprintf("La agrupación '%s' de '%s' suma el valor '%s', que está en la base pero no en el instrumento y no tiene fila en la tabla: no se puede sumar por código.",
                g$id, var, sin_fila_fuera[[1]]),
        variable = var, agrupacion = g$id, codigo = sin_fila_fuera[[1]])
    }
    sin_fila <- setdiff(intersect(cods, names(rotulo_de)), crudo$codigos)
    ambiguos <- sin_fila[sin_fila %in% names(rotulo_de) & rotulo_de[sin_fila] %in% sin_codigo]
    if (length(ambiguos)) {
      .tablero_grupos_error(
        sprintf("La agrupación '%s' de '%s' suma el código '%s', cuya opción comparte rótulo con otra y se tabula en una sola fila: no se puede sumar por código.",
                g$id, var, ambiguos[[1]]),
        variable = var, agrupacion = g$id, codigo = ambiguos[[1]])
    }
    idx
  })
}

#' Estado de cada grupo: mínimo después de sumar y ninguna opción despejada
#'
#' @param n_grupo n sin ponderar de cada grupo.
#' @param filas Índices de filas de cada grupo.
#' @param n,estado n y estado de cada opción de la tabla.
#' @param base Base de la tabla.
#' @return Lista `estado` (por grupo) y `protegen` (ids de los grupos ocultos para
#'   no despejar una opción).
#' @keywords internal
.tablero_grupos_estado <- function(n_grupo, filas, n, estado, base, minimo) {
  est <- .tablero_estado_celdas(n_grupo, base, minimo)
  oculta <- estado == "suprimida" & !is.na(n) & n > 0
  protege <- rep(FALSE, length(n_grupo))
  if (sum(oculta) <= 1L) return(list(estado = est, protege = protege))
  repeat {
    pub <- which(est != "suprimida")
    cambio <- FALSE
    for (g in pub) {
      u <- oculta[filas[[g]]]
      k <- sum(u)
      # Reparto único (decisión D del dueño): k ocultas, cada una de 1 a suprimir-1
      # casos, solo tienen un reparto si suman k o k por (suprimir-1).
      suma <- n_grupo[[g]] - sum(n[filas[[g]]][!u], na.rm = TRUE)
      unico <- k >= 2L && (suma == k || suma == k * (minimo$suprimir - 1L))
      if (k == 1L || unico) {
        est[[g]] <- "suprimida"; protege[[g]] <- TRUE; cambio <- TRUE
      }
    }
    if (!cambio) {
      pub <- which(est != "suprimida")
      resto <- setdiff(seq_along(n), unlist(filas[pub]))
      if (length(pub) && sum(oculta[resto]) == 1L) {
        g <- pub[which.min(n_grupo[pub])]
        est[[g]] <- "suprimida"; protege[[g]] <- TRUE; cambio <- TRUE
      }
    }
    if (!cambio) break
  }
  list(estado = est, protege = protege)
}

#' Grupos de una frecuencia ya calculada
#'
#' @param res Resultado de `.tablero_medida_frecuencia` con su `crudo`.
#' @return `list(grupos, avisos)`; `grupos` es `NULL` si la variable no tiene
#'   agrupaciones declaradas.
#' @keywords internal
.tablero_grupos_resolver <- function(fuente, medida, var, res, minimo, agrupaciones) {
  grupos <- .tablero_grupos_de(agrupaciones, var)
  if (!length(grupos)) return(list(grupos = NULL, avisos = list()))
  if (!identical(medida, "frecuencia")) {
    causa <- if (identical(medida, "multiple"))
      "una persona marca varias opciones y la suma contaría a la misma persona más de una vez"
    else "en un cruce todavía no se calculan"
    return(list(grupos = NULL, avisos = list(list(
      codigo = "agrupaciones_no_calculadas",
      mensaje = sprintf("Las agrupaciones de '%s' no se calculan aquí: %s.", var, causa),
      codigos = as.list(vapply(grupos, `[[`, "", "id"))))))
  }
  .tablero_grupos_exigir_codigos(fuente, var, grupos)
  crudo <- res$crudo
  filas <- .tablero_grupos_filas(fuente, var, grupos, crudo)
  n_grupo <- vapply(filas, function(i) as.integer(sum(crudo$n[i])), integer(1))
  valor <- vapply(filas, function(i) sum(as.numeric(crudo$pct[i])), numeric(1))
  # Con un filtro declarado, el estado de cada grupo ya salió de su familia de
  # estados (dashboard_tablero_entre_estados.R); si no, de la regla del estado.
  st <- res$grupos_finales %||% .tablero_grupos_estado(n_grupo, filas, crudo$n, crudo$estado, crudo$base, minimo)
  celdas <- .tablero_celdas(vapply(grupos, `[[`, "", "id"), vapply(grupos, `[[`, "", "etiqueta"),
                            valor, n_grupo, crudo$base, st$estado)
  for (i in seq_along(celdas)) celdas[[i]]$codigos <- as.list(as.character(unlist(grupos[[i]]$codigos)))
  avisos <- list()
  if (any(st$protege)) {
    ids <- vapply(grupos[st$protege], `[[`, "", "id")
    avisos[[1]] <- list(
      codigo = "grupo_protege_opcion",
      mensaje = sprintf("%s de '%s' no se %s: junto con las cifras publicadas permitiría calcular una opción o un grupo que no se publica.",
                        if (length(ids) == 1L) sprintf("El grupo '%s'", ids) else
                          sprintf("Los grupos %s", paste(sprintf("'%s'", ids), collapse = ", ")),
                        var, if (length(ids) == 1L) "publica" else "publican"),
      codigos = as.list(ids))
  }
  list(grupos = celdas, avisos = avisos)
}
