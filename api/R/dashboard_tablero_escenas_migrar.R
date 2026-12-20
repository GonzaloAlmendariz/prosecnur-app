# Una lámina guardada antes de las escenas se lee como escena (contrato de escenas, 1.6).
#
# Corre al leer, dentro de `.tablero_normalizar`, como la migración de capas por base:
# no escribe; el documento nuevo se guarda en el siguiente PUT. Es idempotente porque una
# escena ya no tiene claves de lámina. Un paso con claves de lámina y de escena a la vez
# falla con E_TABLERO_INVALIDO: no se adivina cuál vale.
#
# Cada campo de la lámina tiene destino:
#
#   maqueta              clase (portada, separador, cierre, metodologia, texto, imagen) o
#                        composición: cifra, tres-cifras, cita y grafico -> uno-ancho;
#                        grafico-texto y mapa -> uno-texto; comparacion -> comparacion
#   pagina, foco, foco_b encuadre.pagina (o la página de foco) y sus bloques; en una
#                        comparación, foco en el lado a y foco_b (o foco otra vez) en el b
#   item, tramo          en la entrada de foco
#   filtro               estado.filtro; filtro_a y filtro_b, en la entrada de cada lado
#   enfasis              estado.resaltada
#   anotaciones          elementos anotación (tipo -> estilo, nota -> texto)
#   construir, transicion, duracion  movimiento (transformar y desplazar -> viaje)
#   imagen, imagen_alt   elemento imagen con caja null
#   mapa_modo            forma de la entrada: burbujas -> "burbujas"; coropleta -> null
#   grafico-texto        con un bloque de cifra principal, un elemento cifra con código null
#
# Lo que la lámina guardaba y nunca se dibujaba no pasa a la escena, porque la escena lo
# rechazaría y el tablero dejaría de abrirse (ver `.tablero_lamina_a_escena`).

.TABLERO_CLAVES_PASO <- c("id", "maqueta", "pagina", "foco", "foco_b", "item", "filtro", "filtro_a", "filtro_b",
                          "comparar", "titular", "apoyo", "nota", "puntos", "alinear", "enfasis", "anotaciones",
                          "construir", "transicion", "duracion", "tramo", "imagen", "imagen_alt", "division",
                          "mapa_modo", "saltar_sin_cifra")
# Claves que solo tiene una lámina o solo una escena; las demás (id, textos, división,
# saltar_sin_cifra, nota) son comunes.
.TABLERO_CLAVES_SOLO_LAMINA <- setdiff(.TABLERO_CLAVES_PASO,
                                       c("id", "titular", "apoyo", "nota", "puntos", "alinear", "division",
                                         "saltar_sin_cifra"))
.TABLERO_CLAVES_SOLO_ESCENA <- c("clase", "encuadre", "composicion", "lectura", "elementos", "estado", "movimiento")

.TABLERO_MAQUETA_A_COMPOSICION <- c("cifra" = "uno-ancho", "tres-cifras" = "uno-ancho", "cita" = "uno-ancho",
                                    "grafico" = "uno-ancho", "grafico-texto" = "uno-texto", "mapa" = "uno-texto",
                                    "comparacion" = "comparacion")
.TABLERO_TRANSICION_A_LLEGADA <- c(transformar = "viaje", desplazar = "viaje", fundido = "fundido")
# Tipos de una pregunta con cifra principal (`tieneCifraPrincipal` del editor).
.TABLERO_TIPOS_CIFRA_PRINCIPAL <- c("barras", "ranking", "dona", "multiple")

#' ¿El paso es una lámina? Falla si mezcla claves de lámina y de escena.
#' @keywords internal
.tablero_paso_es_lamina <- function(x, contexto) {
  if (!.tablero_es_objeto(x) || !length(x)) return(FALSE)
  lamina <- intersect(names(x), .TABLERO_CLAVES_SOLO_LAMINA)
  escena <- intersect(names(x), .TABLERO_CLAVES_SOLO_ESCENA)
  if (length(lamina) && length(escena)) {
    .tablero_falla("E_TABLERO_INVALIDO",
      sprintf("El paso mezcla la forma de una lámina ('%s') y la de una escena ('%s').", lamina[[1]], escena[[1]]),
      contexto, campo = lamina[[1]], lamina = as.list(lamina), escena = as.list(escena))
  }
  length(lamina) > 0L
}

.tablero_tiene_cifra_principal <- function(b) {
  isTRUE(b$tipo %in% .TABLERO_TIPOS_CIFRA_PRINCIPAL) && length(b$consulta$variables) == 1L && is.null(b$consulta$cruce)
}

# Id de elemento que no choca con los de la escena.
.tablero_id_libre <- function(base, usados) {
  id <- base
  k <- 1L
  while (id %in% usados) { k <- k + 1L; id <- paste0(base, k) }
  id
}

#' Escena que corresponde a una lámina (contrato de escenas, 1.6)
#'
#' Valida lo que solo la lámina puede decir (maqueta, ítem del bloque, claves conocidas) y
#' devuelve la escena SIN normalizar: `.tablero_norm_escena` la valida entera después.
#'
#' Lo que la lámina guardaba y no se dibujaba, y que la escena rechazaría, no pasa:
#' bloques y tramo en una maqueta sin bloque (portada, separador, cierre, metodología,
#' texto, imagen); `tramo` fuera de una escala; `mapa_modo` fuera de un mapa; `item` fuera
#' de la maqueta Cifra; `division` en una composición que no la usa; la forma de cifra en
#' un bloque que no tiene cifra; y una anotación en una lámina sin bloque. Una maqueta
#' con bloque que quedó sin él (`foco` null, la lámina que hoy dice "sin bloque") se lee
#' como la vista general de su página o, sin página, como una escena de texto.
#' @param indice `.tablero_escenas_indice` del documento.
#' @keywords internal
.tablero_lamina_a_escena <- function(x, indice, recorrido) {
  id <- .tablero_id(x$id, "un paso", list(recorrido = recorrido))
  ctx <- list(recorrido = recorrido, paso = id)
  .tablero_exigir_claves(x, .TABLERO_CLAVES_PASO, "Un paso del recorrido", ctx)
  x <- .tablero_nulos_en(x, c("pagina", "foco", "foco_b", "item", "comparar", "alinear", "enfasis", "construir",
                              "transicion", "duracion", "tramo", "imagen", "division", "mapa_modo"))
  maqueta <- .tablero_opcion(x$maqueta, TABLERO_MAQUETAS, "maqueta", ctx, nulo = FALSE)
  id_o_nulo <- function(v, que) if (is.null(v)) NULL else .tablero_id(v, que, ctx)
  foco <- id_o_nulo(x$foco, "el bloque del paso")
  foco_b <- id_o_nulo(x$foco_b, "el segundo bloque del paso")
  pagina <- id_o_nulo(x$pagina, "la página del paso")
  b <- if (is.null(foco)) NULL else indice[[foco]]$bloque
  if (is.null(pagina) && !is.null(foco)) pagina <- indice[[foco]]$pagina
  item <- id_o_nulo(x$item, "el ítem del paso")
  if (!is.null(item) && !item %in% vapply(b$consulta$items %||% list(), `[[`, "", "id")) {
    .tablero_falla("E_TABLERO_INVALIDO", sprintf("El ítem '%s' no es una cifra del bloque '%s'.", item, foco %||% ""),
                   ctx, item = item, bloque = foco %||% NA_character_)
  }
  es_clase <- maqueta %in% TABLERO_CLASES_ESCENA
  clase <- if (es_clase) maqueta else NULL
  composicion <- if (es_clase) NULL else unname(.TABLERO_MAQUETA_A_COMPOSICION[[maqueta]])
  entradas <- list()
  if (!es_clase && is.null(foco)) {
    # Maqueta con bloque y sin él: no hay bloque que mostrar.
    if (is.null(pagina)) { clase <- "texto"; composicion <- NULL } else composicion <- "pagina"
  } else if (!es_clase) {
    tipos <- .tablero_tipos_por_forma()
    forma <- switch(maqueta,
      cifra = if (isTRUE(b$tipo %in% tipos$cifra)) "cifra",
      "tres-cifras" = if (identical(b$tipo, "fila_cifras")) "cifras",
      NULL)
    if (identical(x$mapa_modo, "burbujas") && isTRUE(b$tipo %in% tipos$burbujas)) forma <- "burbujas"
    item_e <- if (identical(forma, "cifra") && identical(b$tipo, "fila_cifras")) item
    tramo <- if (identical(b$tipo, "escala")) x$tramo
    entrada <- function(bloque, lado, filtro, forma = NULL, item = NULL, tramo = NULL) {
      list(bloque = bloque, lado = lado, filtro = filtro %||% list(), forma = forma, item = item, tramo = tramo)
    }
    if (identical(composicion, "comparacion")) {
      entradas <- list(entrada(foco, "a", x$filtro_a, forma, item_e, tramo),
                       entrada(foco_b %||% foco, "b", x$filtro_b))
    } else {
      entradas <- list(entrada(foco, NULL, list(), forma, item_e, tramo))
    }
  }
  comparacion <- identical(composicion, "comparacion")
  elementos <- list()
  if (length(entradas)) {
    for (a in .tablero_arreglo(x$anotaciones, "anotaciones", ctx)) {
      if (!.tablero_es_objeto(a) || !length(a)) {
        .tablero_falla("E_TABLERO_INVALIDO", "Cada anotación debe ser un objeto con su id, tipo y ancla.", ctx)
      }
      .tablero_exigir_claves(a, c("id", "tipo", "ancla", "ancla_fin", "lado", "nota", "dx", "dy"), "Una anotación", ctx)
      a <- .tablero_nulos_en(a, c("ancla_fin", "lado"))
      lado <- if (comparacion) (a$lado %||% "a") else NULL
      bloque <- if (identical(lado, "b")) entradas[[2]]$bloque else foco
      elementos[[length(elementos) + 1L]] <- list(id = a$id, tipo = "anotacion", bloque = bloque, lado = lado,
                                                  estilo = a$tipo, ancla = a$ancla, ancla_fin = a$ancla_fin,
                                                  texto = a$nota %||% "", dx = a$dx %||% 0L, dy = a$dy %||% 0L)
    }
  }
  usados <- vapply(elementos, function(e) as.character(e$id %||% ""), "")
  if (identical(maqueta, "grafico-texto") && length(entradas) && .tablero_tiene_cifra_principal(b)) {
    nuevo <- .tablero_id_libre("x_cifra", usados)
    usados <- c(usados, nuevo)
    elementos[[length(elementos) + 1L]] <- list(id = nuevo, tipo = "cifra", bloque = foco, lado = NULL,
                                                codigo = NULL, item = NULL, vista = "numero", texto = "", lugar = NULL)
  }
  if (!is.null(x$imagen)) {
    elementos[[length(elementos) + 1L]] <- list(id = .tablero_id_libre("x_imagen", usados), tipo = "imagen",
                                                imagen = x$imagen, alt = x$imagen_alt %||% "", caja = NULL)
  }
  division <- if (isTRUE(composicion %in% TABLERO_COMPOSICIONES_CON_DIVISION)) x$division
  llegada <- if (is.null(x$transicion)) NULL else .TABLERO_TRANSICION_A_LLEGADA[[
    .tablero_opcion(x$transicion, TABLERO_TRANSICIONES, "transicion", ctx)]]
  list(id = id, clase = clase,
       encuadre = list(pagina = pagina, bloques = entradas, principal = NULL),
       composicion = composicion, division = division,
       antetitulo = "", titular = x$titular, subtitulo = "", apoyo = x$apoyo, puntos = x$puntos, alinear = x$alinear, lectura = "",
       elementos = elementos,
       estado = list(filtro = x$filtro %||% list(), resaltada = x$enfasis, comparar = NULL),
       movimiento = list(llegada = unname(llegada), por_partes = x$construir, segundos = x$duracion),
       saltar_sin_cifra = x$saltar_sin_cifra, nota = x$nota)
}
