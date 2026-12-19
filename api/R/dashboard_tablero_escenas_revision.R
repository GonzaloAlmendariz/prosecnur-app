# Avisos de una escena contra la base (contrato de escenas, 2.2; los avisos y su
# efecto en el armado están en dashboard_tablero_recorridos.R).
#
# Por entrada del encuadre, con el filtro de la escena más el de la entrada
# (`.tablero_filtros_del_lado`): filtro_sin_estado, filtro_fuera_del_tope y
# filtro_fijo_prevalece. Por elemento: ancla_huerfana (el código de una cifra o el ancla
# de una anotación) e imagen_no_existe. Por escena: enfasis_huerfano (la opción
# resaltada no es código de ningún bloque del encuadre), comparar_no_aplica,
# comparar_fuera_del_tope, comparar_sin_bloque y comparar_grupos_no_aplica ("comparar por",
# dashboard_tablero_escenas_revision_comparar.R) y grafico_sin_variable
# (un gráfico propio del encuadre usa una pregunta que su base no tiene), y
# diferencias_no_aplica y diferencias_fuera_del_tope (la tarjeta de diferencias guardada,
# dashboard_tablero_escenas_diferencias.R). Todo por código.

.tablero_escena_aviso_mas <- function(a, ...) c(a, list(...))

# Preguntas de un gráfico: las de su consulta, su segmento, sus ítems y su filtro fijo.
.tablero_escena_variables_bloque <- function(b) {
  q <- b$consulta
  unique(c(as.character(unlist(q$variables)), q$cruce, as.character(unlist(lapply(q$items, `[[`, "variables"))),
           q$filtro$variable))
}

# Los avisos de "comparar por" están en dashboard_tablero_escenas_revision_comparar.R.

#' Avisos de una escena
#'
#' @param bloques Índice id -> list(bloque, pagina, propio, por_var, documento, base) de los
#'   bloques de página y de los gráficos propios (`.tablero_recorridos_revisar`).
#' @param activa Con varias bases, las bases donde se calcula un cruce (`.tablero_bases_con_cruce`): la activa y,
#'   con la configuración por base, las demás que no son hijas de repeats.
#' @keywords internal
.tablero_escena_avisos <- function(escena, bloques, por_var, documento, categorias, s, por_var_de = NULL,
                                   varias = FALSE, activa = NULL) {
  avisos <- list()
  agregar <- function(lista) avisos <<- c(avisos, lista)
  estado <- escena$estado
  territorio_de <- function(l) (l$documento %||% documento)$territorio
  codigos_de <- function(l) {
    .tablero_recorridos_codigos_bloque(l$bloque, l$por_var %||% por_var, l$documento %||% documento, por_var_de)
  }
  # Categorías: las del filtro de la escena una vez; las del filtro de cada entrada en su entrada.
  agregar(.tablero_recorridos_avisos_filtro(estado$filtro, "estado.filtro", NULL, NULL, categorias, NULL))
  entradas <- escena$encuadre$bloques
  validos <- list()
  for (e in entradas) {
    l <- bloques[[e$bloque]]
    agregar(lapply(.tablero_recorridos_avisos_filtro(e$filtro, "encuadre.filtro", NULL, NULL, categorias, NULL),
                   .tablero_escena_aviso_mas, bloque = e$bloque, lado = e$lado))
    pares <- .tablero_filtros_del_lado(estado$filtro, e$filtro)   # dashboard_tablero_escenas.R
    propios <- vapply(e$filtro, `[[`, "", "variable")
    de_bloque <- Filter(function(a) !identical(a$codigo, "filtro_sin_estado"),
                        .tablero_recorridos_avisos_filtro(pares, "estado.filtro", l$bloque, l$pagina, list(),
                                                          territorio_de(l)))
    agregar(lapply(de_bloque, function(a) {
      if (a$variable %in% propios) a$campo <- "encuadre.filtro"
      a$lado <- e$lado
      a
    }))
    if (isTRUE(l$propio)) {
      faltan <- setdiff(.tablero_escena_variables_bloque(l$bloque), names(l$por_var %||% por_var))
      agregar(lapply(faltan, function(v) .tablero_recorridos_aviso("grafico_sin_variable",
        sprintf("El gráfico '%s' del recorrido usa '%s', que no es una pregunta de su base.", e$bloque, v),
        campo = "encuadre.bloques", bloque = e$bloque, variable = v, valor = v)))
    }
    validos[[paste(e$bloque, e$lado %||% "")]] <- codigos_de(l)
  }
  validos_de <- function(bloque, lado) validos[[paste(bloque, lado %||% "")]] %||% character(0)
  for (el in escena$elementos) {
    if (identical(el$tipo, "cifra") && !is.null(el$codigo) && !el$codigo %in% validos_de(el$bloque, el$lado)) {
      agregar(list(.tablero_recorridos_aviso("ancla_huerfana",
        sprintf("La cifra '%s' toma '%s', que no es una opción ni una agrupación del bloque '%s'.", el$id, el$codigo, el$bloque),
        elemento = el$id, campo = "codigo", bloque = el$bloque, valor = el$codigo)))
    }
    if (identical(el$tipo, "anotacion")) {
      for (campo in c("ancla", "ancla_fin")) {
        v <- el[[campo]]
        if (is.null(v) || v %in% validos_de(el$bloque, el$lado)) next
        agregar(list(.tablero_recorridos_aviso("ancla_huerfana",
          sprintf("La anotación '%s' se ancla en '%s', que no es una opción, una agrupación ni una categoría del bloque '%s'.",
                  el$id, v, el$bloque),
          elemento = el$id, campo = campo, bloque = el$bloque, valor = v)))
      }
    }
    if (identical(el$tipo, "imagen") && !is.null(s)) {
      # Un E_TABLERO_IMAGEN_NO_EXISTE se vuelve aviso de la escena; cualquier otro error sigue su camino.
      falta <- tryCatch({ .tablero_imagen_meta(s, el$imagen, status = 409); FALSE },
                        api_error = function(e) if (identical(e$code, "E_TABLERO_IMAGEN_NO_EXISTE")) TRUE else stop(e))
      if (falta) {
        agregar(list(.tablero_recorridos_aviso("imagen_no_existe",
          sprintf("La imagen '%s' de la escena ya no está entre los archivos del proyecto: vuelve a subirla.", el$imagen),
          elemento = el$id, campo = "imagen", valor = el$imagen)))
      }
    }
  }
  if (!is.null(estado$resaltada) && !estado$resaltada %in% unlist(validos)) {
    agregar(list(.tablero_recorridos_aviso("enfasis_huerfano",
      if (length(entradas)) sprintf("La escena resalta '%s', que no es una opción, una agrupación ni una categoría de sus bloques.",
                                    estado$resaltada)
      else sprintf("La escena resalta '%s', pero no muestra ningún bloque.", estado$resaltada),
      campo = "estado.resaltada", valor = estado$resaltada)))
  }
  if (!is.null(estado$diferencias)) {
    agregar(.tablero_escena_avisos_diferencias(escena, bloques[[estado$diferencias$bloque]], por_var, documento,
                                               varias = varias, activa = activa))
  }
  agregar(.tablero_escena_avisos_comparar_escena(escena, bloques, por_var, documento, varias, activa))
  avisos
}
