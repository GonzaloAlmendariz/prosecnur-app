# Plantillas del tablero (ADR 0151 §4; plan del Dashboard, etapas E1 y E4).
#
# Una plantilla devuelve un documento tablero/v1 válido y NO lo guarda: crear el
# tablero desde una plantilla es un acto del analista, que lo guarda con el PUT.
# El documento lleva la revisión vigente de la sesión, que es la que el PUT
# tiene que mandar como `expected_revision`.
#
#   blanco         una página vacía, sin filtros
#   panorama       una página "Panorama": la cifra de casos y de 3 a 5 barras de
#                  las primeras preguntas de una opción con pocas opciones, más de
#                  1 a 3 filtros de partida
#   preguntas      una página por sección raíz del cuestionario (el grupo de primer
#                  nivel), con todas sus preguntas de opciones y numéricas: una
#                  batería de preguntas seguidas con la misma lista va en un solo
#                  bloque Escala (frecuencia por pregunta); una de una opción, en
#                  barras; una múltiple, en su bloque; una numérica, en una cifra
#                  con su media. Más de 9 bloques parten la página en "(1 de 2)"
#   comparaciones  los cruces de las preguntas principales (las barras de
#                  Panorama) por cada filtro de la plantilla (hasta 2)
#   perfil         "Perfil de la muestra": la cifra de casos, las barras de las
#                  preguntas que sirven como filtro (hasta 8) y la ficha técnica
#
# Todas eligen con `.tablero_fuente_resumen` (la misma fuente que ve el editor),
# por tipo de pregunta, sección, lista de opciones, número de opciones del
# instrumento y casos de la base, en el orden del cuestionario. Nunca por rótulo.
# Son deterministas: la misma base da el mismo documento. No confirman escalas
# (`escalas` sale vacío) ni proponen agrupaciones: eso lo decide el analista en
# Datos. Solo usan medidas que el resolver calcula, sin filtros fijos.
#
# "Sociodemográficas" no se puede reconocer sin leer rótulos. Perfil toma las
# preguntas que sirven como filtro (regla de `.tablero_panorama_sirve_filtro`:
# de 2 a 8 categorías, todas con al menos `suprimir` casos, fuera de una
# batería), que es lo que el tablero puede partir y publicar.
#
# Una plantilla que no aplica al estudio (sin preguntas que sirvan como filtro,
# por ejemplo) no se lista (`.tablero_plantillas_lista`) y su causa va en
# `avisos` con el código `plantilla_no_aplica`; pedirla falla con
# E_TABLERO_PLANTILLA 409 y la misma causa.
#
# El título es el nombre del estudio (Ficha del estudio o, si no se declaró, el
# del proyecto); cada bloque lleva el enunciado de su pregunta como título.
#
# Los logos quedan vacíos: los registra el analista como archivos del proyecto
# (dashboard_tablero_imagenes.R) y el documento los cita por identificador.

TABLERO_PLANTILLAS <- c("blanco", "panorama", "preguntas", "comparaciones", "perfil")

# Nombre y descripción de cada plantilla para la pantalla Empezar, en el orden en
# que se listan.
.TABLERO_PLANTILLAS_INFO <- list(
  panorama = list(nombre = "Panorama", descripcion = "Cifra de casos y barras de las primeras preguntas"),
  preguntas = list(nombre = "Preguntas", descripcion = "Una página por sección del cuestionario"),
  comparaciones = list(nombre = "Comparaciones", descripcion = "Cruces de las preguntas principales por los filtros"),
  perfil = list(nombre = "Perfil de la muestra", descripcion = "Casos y preguntas de filtro, con la ficha técnica"),
  blanco = list(nombre = "En blanco", descripcion = "Una página vacía")
)

# Reglas de Panorama.
.TABLERO_PANORAMA_OPCIONES <- c(2L, 8L)    # opciones de una pregunta de barras o de un filtro
.TABLERO_PANORAMA_BARRAS <- c(3L, 5L)      # cuántas barras
.TABLERO_PANORAMA_FILTROS <- 3L            # filtros de partida, como máximo
.TABLERO_PANORAMA_BATERIA <- 3L            # desde cuántas preguntas seguidas con la misma lista es una escala

# Reglas de las plantillas de la etapa E4.
.TABLERO_PREGUNTAS_POR_PAGINA <- 9L        # bloques por página de la plantilla Preguntas
.TABLERO_COMPARACIONES_FILTROS <- 2L       # filtros que cruzan las preguntas principales
.TABLERO_PERFIL_BARRAS <- 8L               # preguntas de filtro en el Perfil

.tablero_plantilla_documento <- function(paginas, filtros = list(), minimo = TABLERO_MINIMO_DEFECTO) {
  doc <- .tablero_vacio()
  doc$cortes$variables <- filtros
  doc$minimo_casos <- minimo
  doc$paginas <- paginas
  .tablero_normalizar(doc)
}

.tablero_plantilla_blanco <- function() {
  .tablero_plantilla_documento(list(list(id = "pagina_1", nombre = "Página 1", bloques = list())))
}

# Bloque con sus contenedores libres como objetos vacíos explícitos ({}), para
# que el documento salga en forma canónica en una sola pasada de
# `.tablero_normalizar`.
.tablero_plantilla_bloque <- function(id, tipo, posicion, consulta, titulo = NA_character_) {
  vacio <- .tablero_objeto_vacio()
  aspecto <- if (is.na(titulo) || !nzchar(titulo)) vacio else list(titulo = titulo)
  list(id = id, tipo = tipo, posicion = posicion, consulta = consulta,
       aspecto = aspecto, interaccion = vacio, animacion = vacio)
}

#' Enunciado de una pregunta tal como viene del instrumento (el recorte lo hace la
#' app), o NA si no tiene: nunca su nombre de columna. Lo usan la plantilla y el
#' índice del paquete.
#' @keywords internal
.tablero_enunciado <- function(fuente, var) {
  sv <- fuente$survey
  i <- match(var, as.character(sv$name))
  if (is.na(i) || is.null(sv$label)) return(NA_character_)
  as.character(sv$label[[i]])
}

# Categorías de la base con casos (peso > 0) de una variable del resumen.
.tablero_panorama_con_casos <- function(v) Filter(function(c) c$n > 0L, v$categorias)

# Pregunta de una opción con 2 a 8 opciones en el instrumento y al menos dos
# categorías con casos (una barra con una sola categoría no muestra nada).
.tablero_panorama_sirve_barras <- function(v) {
  k <- length(v$opciones)
  identical(v$tipo, "unica") && k >= .TABLERO_PANORAMA_OPCIONES[[1]] && k <= .TABLERO_PANORAMA_OPCIONES[[2]] &&
    length(.tablero_panorama_con_casos(v)) >= 2L
}

# Filtro de partida: sirve como corte, no es parte de una batería de tres o más
# preguntas con la misma lista (así se ven las escalas; regla estructural, sin
# rótulos), tiene de 2 a 8 categorías con casos, cada una con al menos
# `suprimir` casos y al menos dos con base suficiente.
.tablero_panorama_sirve_filtro <- function(v, minimo) {
  cats <- .tablero_panorama_con_casos(v)
  n <- vapply(cats, `[[`, integer(1), "n")
  isTRUE(v$sirve_como_corte) && (v$bateria %||% 1L) < .TABLERO_PANORAMA_BATERIA && length(cats) >= .TABLERO_PANORAMA_OPCIONES[[1]] &&
    length(cats) <= .TABLERO_PANORAMA_OPCIONES[[2]] && all(n >= minimo$suprimir) &&
    sum(n >= minimo$insuficiente) >= 2L
}

#' Filtros de partida y preguntas principales del estudio
#'
#' La elección de Panorama, que reusan Comparaciones y Perfil: hasta
#' `max_filtros` preguntas que sirven como filtro y hasta 5 preguntas de una
#' opción que no son filtro, en el orden del cuestionario.
#' @param variables `$variables` de `.tablero_fuente_resumen`.
#' @return `list(filtros, barras)`, vectores de nombres de variable.
#' @keywords internal
.tablero_plantilla_elegir <- function(variables, minimo, max_filtros = .TABLERO_PANORAMA_FILTROS) {
  filtros <- character(0)
  for (v in variables) {
    if (length(filtros) >= max_filtros) break
    if (.tablero_panorama_sirve_filtro(v, minimo)) filtros <- c(filtros, v$variable)
  }
  barras <- character(0)
  for (v in variables) {
    if (length(barras) >= .TABLERO_PANORAMA_BARRAS[[2]]) break
    if (!v$variable %in% filtros && (v$bateria %||% 1L) < .TABLERO_PANORAMA_BATERIA && .tablero_panorama_sirve_barras(v)) {
      barras <- c(barras, v$variable)
    }
  }
  list(filtros = filtros, barras = barras)
}

#' Panorama calculado desde la fuente
#'
#' @param fuente Salida de `.tablero_fuente()`.
#' @return `list(documento, avisos)`. El documento va en la revisión 0.
#' @keywords internal
.tablero_plantilla_panorama <- function(fuente, minimo = TABLERO_MINIMO_DEFECTO, variables = NULL) {
  variables <- variables %||% .tablero_fuente_resumen(fuente, minimo)$variables
  elegidas <- .tablero_plantilla_elegir(variables, minimo)
  filtros <- elegidas$filtros
  barras <- elegidas$barras

  # Rejilla de 12 columnas: la cifra arriba; las barras de a dos por fila.
  bloques <- list(.tablero_plantilla_bloque("casos", "cifra",
                                            list(col = 0L, fila = 0L, ancho = 4L, alto = 2L),
                                            list(medida = "conteo", variables = list()), titulo = "Casos"))
  for (i in seq_along(barras)) {
    k <- i - 1L
    bloques[[length(bloques) + 1L]] <- .tablero_plantilla_bloque(
      sprintf("barras_%d", i), "barras",
      list(col = (k %% 2L) * 6L, fila = 2L + (k %/% 2L) * 4L, ancho = 6L, alto = 4L),
      list(medida = "frecuencia", variables = list(barras[[i]])),
      titulo = .tablero_enunciado(fuente, barras[[i]]))
  }
  # La primera batería del cuestionario, junta en un bloque Escala bajo las barras.
  bateria <- .tablero_plantilla_bateria_principal(Filter(function(v) !v$variable %in% filtros, variables))
  if (length(bateria)) {
    b <- .tablero_plantilla_bloque_escala(bateria, "escala_1", .tablero_titulo_de_bateria(
      Filter(function(v) v$variable %in% bateria, variables), 1L))
    b$posicion$col <- 0L
    b$posicion$fila <- 2L + ceiling(length(barras) / 2) * 4L
    bloques[[length(bloques) + 1L]] <- b
  }

  avisos <- list()
  if (!length(barras)) {
    avisos[[length(avisos) + 1L]] <- list(codigo = "sin_barras",
      mensaje = "Ninguna pregunta de una opción tiene de 2 a 8 opciones con casos: el Panorama solo trae la cifra de casos.")
  } else if (length(barras) < .TABLERO_PANORAMA_BARRAS[[1]]) {
    avisos[[length(avisos) + 1L]] <- list(codigo = "pocas_barras",
      mensaje = sprintf("Solo %s de una opción tiene de 2 a 8 opciones con casos.",
                        if (length(barras) == 1L) "1 pregunta" else sprintf("%d preguntas", length(barras))))
  }
  if (!length(filtros)) {
    avisos[[length(avisos) + 1L]] <- list(codigo = "sin_filtros",
      mensaje = sprintf("Ninguna pregunta de una opción sirve como filtro de partida: hace falta de 2 a 8 categorías con al menos %d casos en cada una.",
                        minimo$suprimir))
  }
  list(documento = .tablero_plantilla_documento(
         list(list(id = "panorama", nombre = "Panorama", bloques = bloques)), as.list(filtros), minimo),
       avisos = avisos)
}

# --- Piezas comunes de las plantillas de la etapa E4 -------------------------------------

# Una plantilla que no aplica: su causa, para la lista y para el error.
.tablero_plantilla_no_aplica <- function(clave, mensaje) {
  list(no_aplica = list(codigo = "plantilla_no_aplica", clave = clave, mensaje = mensaje))
}

# Alto de un bloque de barras por el número de opciones (como el prototipo aprobado).
.tablero_plantilla_alto_barras <- function(k) as.integer(max(4L, min(10L, 2L + ceiling(k * 0.9))))

# Ubica los bloques en filas de 12 columnas, en orden de lectura: cada bloque
# sigue al anterior y salta de fila cuando no cabe. Los bloques llegan con
# `posicion$ancho` y `posicion$alto`. Al cerrar una fila, sus bloques toman el
# alto del más largo: uno más bajo dejaría un espacio en blanco debajo
# (sugerencia "hueco", `modelo/alargarHastaElVecino.ts`; Gonzalo, 2026-12-18).
.tablero_plantilla_empacar <- function(bloques) {
  col <- 0L; fila <- 0L; alto_fila <- 0L; en_fila <- integer()
  igualar <- function(bs, idx, alto) {
    for (j in idx) bs[[j]]$posicion$alto <- as.integer(alto)
    bs
  }
  for (i in seq_along(bloques)) {
    p <- bloques[[i]]$posicion
    if (col + p$ancho > TABLERO_COLUMNAS) {
      bloques <- igualar(bloques, en_fila, alto_fila)
      col <- 0L; fila <- fila + alto_fila; alto_fila <- 0L; en_fila <- integer()
    }
    bloques[[i]]$posicion <- list(col = as.integer(col), fila = as.integer(fila),
                                  ancho = as.integer(p$ancho), alto = as.integer(p$alto))
    col <- col + p$ancho
    alto_fila <- max(alto_fila, p$alto)
    en_fila <- c(en_fila, i)
  }
  igualar(bloques, en_fila, alto_fila)
}

# Identificador estable de página desde el nombre del grupo del instrumento:
# solo letras, números, guion y guion bajo, sin repetir.
.tablero_plantilla_id <- function(x, usados, prefijo = "seccion") {
  base <- gsub("[^A-Za-z0-9_-]+", "_", as.character(x %||% ""))
  base <- substr(gsub("^_+|_+$", "", base), 1L, 50L)
  base <- if (nzchar(base)) paste0(prefijo, "_", base) else prefijo
  id <- base; k <- 2L
  while (id %in% usados) { id <- sprintf("%s_%d", base, k); k <- k + 1L }
  id
}

# Bloque de una pregunta suelta según su tipo, sin posición todavía.
.tablero_plantilla_bloque_de <- function(fuente, v, id) {
  k <- length(v$opciones)
  titulo <- .tablero_enunciado(fuente, v$variable)
  switch(v$tipo,
    unica = .tablero_plantilla_bloque(id, "barras",
      list(ancho = if (k > 6L) 6L else 4L, alto = .tablero_plantilla_alto_barras(k)),
      list(medida = "frecuencia", variables = list(v$variable)), titulo = titulo),
    multiple = .tablero_plantilla_bloque(id, "multiple",
      list(ancho = if (k > 6L) 6L else 4L, alto = .tablero_plantilla_alto_barras(k)),
      list(medida = "multiple", variables = list(v$variable)), titulo = titulo),
    numerica = .tablero_plantilla_bloque(id, "cifra", list(ancho = 3L, alto = 2L),
      list(medida = "media", variables = list(v$variable)), titulo = titulo),
    NULL)
}

# Bloque Escala de una batería (frecuencia por pregunta, una parte por pregunta),
# titulado con el nombre de su sección o de su batería (`.tablero_titulo_de_bateria`).
.tablero_plantilla_bloque_escala <- function(vars, id, titulo = NA_character_) {
  .tablero_plantilla_bloque(id, "escala", list(ancho = 12L, alto = as.integer(min(12L, 2L + length(vars)))),
                            list(medida = "frecuencia", variables = as.list(vars)), titulo = titulo)
}

# ¿La pregunta de una opción tiene casos en la base? Sin casos, sus barras no
# muestran nada.
.tablero_plantilla_con_casos <- function(v) {
  !identical(v$tipo, "unica") || length(.tablero_panorama_con_casos(v)) > 0L
}

# Corta una secuencia de variables del resumen en tramos: baterías (preguntas de
# una opción seguidas con la misma lista y el mismo grupo) y preguntas sueltas.
.tablero_plantilla_tramos <- function(vars) {
  tramos <- list(); i <- 1L
  mismo <- function(a, b) identical(a$tipo, "unica") && identical(b$tipo, "unica") && !is.na(a$lista %||% NA) &&
    identical(a$lista, b$lista) && identical(a$seccion$id, b$seccion$id)
  while (i <= length(vars)) {
    j <- i
    while (j < length(vars) && mismo(vars[[j]], vars[[j + 1L]])) j <- j + 1L
    tramos[[length(tramos) + 1L]] <- vars[i:j]
    i <- j + 1L
  }
  tramos
}

# --- Preguntas -----------------------------------------------------------------------------

#' Plantilla Preguntas: una página por sección raíz del cuestionario
#' @return `list(documento, avisos)` o `list(no_aplica)`.
#' @keywords internal
.tablero_plantilla_preguntas <- function(fuente, minimo = TABLERO_MINIMO_DEFECTO, variables = NULL) {
  variables <- variables %||% .tablero_fuente_resumen(fuente, minimo)$variables
  sin_casos <- vapply(Filter(Negate(.tablero_plantilla_con_casos), variables), `[[`, "", "variable")
  variables <- Filter(.tablero_plantilla_con_casos, variables)
  una_sola <- vapply(Filter(.tablero_plantilla_una_respuesta, variables), `[[`, "", "variable")
  variables <- Filter(Negate(.tablero_plantilla_una_respuesta), variables)
  # Los mismos filtros de partida que Panorama, para que el lector pueda filtrar cada página.
  filtros <- .tablero_plantilla_elegir(variables, minimo)$filtros
  if (!length(variables)) {
    return(.tablero_plantilla_no_aplica("preguntas",
      "El instrumento no tiene preguntas de opciones ni numéricas con casos en la base."))
  }
  # Secciones raíz en el orden del cuestionario; las preguntas fuera de todo grupo van juntas.
  raiz <- vapply(variables, function(v) as.character(v$seccion_raiz$id %||% ""), "")
  orden <- unique(raiz)
  paginas <- list(); usados <- character(0); sin_nombre <- 0L
  for (r in orden) {
    vars <- variables[raiz == r]
    etiqueta <- if (nzchar(r)) as.character(vars[[1]]$seccion_raiz$etiqueta %||% NA_character_) else NA_character_
    # Un formulario sin ninguna sección da una sola página "Preguntas"; con secciones, las sueltas van aparte.
    nombre <- if (!nzchar(r)) (if (length(orden) == 1L) "Preguntas" else "Preguntas sin sección") else if (is.na(etiqueta) || !nzchar(trimws(etiqueta))) {
      sin_nombre <- sin_nombre + 1L
      sprintf("Sección %d", sin_nombre)
    } else trimws(etiqueta)
    id_base <- .tablero_plantilla_id(if (nzchar(r)) r else "sin_seccion", usados)
    bloques <- list()
    tramos <- .tablero_plantilla_tramos(vars)
    # Cuántas baterías tiene cada sección: con una sola, la batería toma el nombre de la sección.
    seccion_de <- function(tr) as.character(tr[[1]]$seccion$id %||% "")
    # Fuera de todo grupo la clave es "" (formulario sin secciones): se cuenta por igualdad, no
    # indexando una tabla por nombre, que no admite la clave vacía.
    baterias <- vapply(Filter(function(tr) length(tr) >= 2L, tramos), seccion_de, "")
    for (tramo in tramos) {
      if (length(tramo) >= 2L) {
        titulo <- .tablero_titulo_de_bateria(tramo, sum(baterias == seccion_de(tramo)))
        # Tope de partes de un bloque: una batería de más de 12 preguntas va en varios.
        trozos <- split(tramo, ceiling(seq_along(tramo) / TABLERO_MAX_PARTES))
        for (tz in trozos) {
          bloques[[length(bloques) + 1L]] <- if (length(tz) == 1L) .tablero_plantilla_bloque_de(fuente, tz[[1]], "") else
            .tablero_plantilla_bloque_escala(vapply(tz, `[[`, "", "variable"), "", titulo)
        }
      } else {
        b <- .tablero_plantilla_bloque_de(fuente, tramo[[1]], "")
        if (!is.null(b)) bloques[[length(bloques) + 1L]] <- b
      }
    }
    partes <- split(bloques, ceiling(seq_along(bloques) / .TABLERO_PREGUNTAS_POR_PAGINA))
    for (k in seq_along(partes)) {
      id <- if (length(partes) > 1L) .tablero_plantilla_id(sprintf("%s_%d", sub("^seccion_", "", id_base), k), usados) else id_base
      usados <- c(usados, id)
      bs <- partes[[k]]
      for (j in seq_along(bs)) bs[[j]]$id <- substr(sprintf("%s_b%d", id, j), 1L, 64L)
      paginas[[length(paginas) + 1L]] <- list(
        id = id, nombre = if (length(partes) > 1L) sprintf("%s (%d de %d)", nombre, k, length(partes)) else nombre,
        bloques = .tablero_plantilla_empacar(bs))
    }
  }
  avisos <- list()
  if (length(sin_casos)) {
    avisos[[1]] <- list(codigo = "preguntas_sin_casos",
      mensaje = sprintf("%s de una opción no %s casos en la base y no %s en la plantilla.",
                        if (length(sin_casos) == 1L) "1 pregunta" else sprintf("%d preguntas", length(sin_casos)),
                        if (length(sin_casos) == 1L) "tiene" else "tienen",
                        if (length(sin_casos) == 1L) "entra" else "entran"),
      variables = as.list(sin_casos))
  }
  if (length(una_sola)) {
    avisos[[length(avisos) + 1L]] <- list(codigo = "preguntas_una_respuesta",
      mensaje = sprintf("%s una sola respuesta en toda la base y no %s en la plantilla.",
                        if (length(una_sola) == 1L) "1 pregunta tiene" else sprintf("%d preguntas tienen", length(una_sola)),
                        if (length(una_sola) == 1L) "entra" else "entran"),
      variables = as.list(una_sola))
  }
  list(documento = .tablero_plantilla_documento(paginas, as.list(filtros), minimo), avisos = avisos)
}

# --- Comparaciones ----------------------------------------------------------------------

# ¿El cruce por `segmento` se puede publicar con filtro? Solo si Cruces trabaja
# sobre las mismas filas que la base analítica (`.tablero_exigir_cruces_mismas_filas`).
.tablero_plantilla_cruce_con_filtro <- function(fuente, segmento) {
  fc <- .tablero_fuente_cruces(fuente, segmento)
  # La misma regla que al calcular, con un corte cualquiera: solo su E_TABLERO_CORTE
  # dice que no; otro error sigue su curso.
  tryCatch({
    .tablero_exigir_cruces_mismas_filas(fuente, fc, segmento, list(list(variable = segmento, codigo = "")))
    TRUE
  }, api_error = function(e) if (identical(e$code, "E_TABLERO_CORTE")) FALSE else stop(e))
}

#' Plantilla Comparaciones: preguntas principales por los filtros de la plantilla
#'
#' Cada cruce tiene un segmento (el filtro) y el lector puede sumar un filtro más:
#' dos variables, el tope (`TABLERO_TOPE_VARIABLES`). La plantilla no permite
#' cruzar dos filtros, así que un cruce nunca llega a tres. Si la base de Cruces
#' tiene otras filas que la analítica, ese cruce no responde a los filtros
#' (`cortes = FALSE`) y lo avisa: con filtro no se publicaría.
#'
#' Sin mapa de calor: ese bloque muestra una sola cifra por pregunta (una opción,
#' una agrupación o el promedio), y la plantilla no puede elegirla sin leer
#' rótulos ni confirmar escalas, que es decisión del analista en Datos. Un mapa
#' de calor sin cifra elegida no se lee, así que no se incluye.
#' @return `list(documento, avisos)` o `list(no_aplica)`.
#' @keywords internal
.tablero_plantilla_comparaciones <- function(fuente, minimo = TABLERO_MINIMO_DEFECTO, variables = NULL,
                                             comprobar_cruces = TRUE) {
  variables <- variables %||% .tablero_fuente_resumen(fuente, minimo)$variables
  elegidas <- .tablero_plantilla_elegir(variables, minimo, max_filtros = .TABLERO_COMPARACIONES_FILTROS)
  if (!length(elegidas$filtros)) {
    return(.tablero_plantilla_no_aplica("comparaciones", sprintf(
      "Ninguna pregunta de una opción sirve como filtro: hace falta de 2 a 8 categorías con al menos %d casos en cada una.",
      minimo$suprimir)))
  }
  if (!length(elegidas$barras)) {
    return(.tablero_plantilla_no_aplica("comparaciones",
      "Ninguna pregunta de una opción, fuera de los filtros, tiene de 2 a 8 opciones con casos."))
  }
  bloques <- list(); avisos <- list(); sin_filtro <- character(0)
  for (f in elegidas$filtros) {
    # La lista solo cuenta bloques: no prepara Cruces para mirar sus filas.
    con_filtro <- !comprobar_cruces || .tablero_plantilla_cruce_con_filtro(fuente, f)
    if (!con_filtro) sin_filtro <- c(sin_filtro, f)
    consulta <- function(vars) {
      q <- list(medida = "cruce", variables = as.list(vars), cruce = f)
      if (!con_filtro) q$cortes <- FALSE
      q
    }
    for (q in elegidas$barras) {
      bloques[[length(bloques) + 1L]] <- .tablero_plantilla_bloque(
        "", "cruce", list(ancho = 6L, alto = 4L), consulta(q), titulo = .tablero_enunciado(fuente, q))
    }
  }
  # Alto de cada cruce por las opciones de su propia pregunta.
  por_var <- stats::setNames(variables, vapply(variables, `[[`, "", "variable"))
  for (i in seq_along(bloques)) {
    b <- bloques[[i]]
    if (identical(b$tipo, "cruce")) {
      b$posicion$alto <- .tablero_plantilla_alto_barras(length(por_var[[b$consulta$variables[[1]]]]$opciones))
    }
    b$id <- sprintf("cruce_%d", i)
    bloques[[i]] <- b
  }
  if (length(sin_filtro)) {
    avisos[[1]] <- list(codigo = "cruce_sin_filtros",
      mensaje = sprintf("Cruces excluye categorías y trabaja sobre otros casos que la base analítica: los cruces por %s no responden a los filtros del lector.",
                        paste(sprintf("'%s'", sin_filtro), collapse = " y ")),
      variables = as.list(sin_filtro))
  }
  list(documento = .tablero_plantilla_documento(
         list(list(id = "comparaciones", nombre = "Comparaciones", bloques = .tablero_plantilla_empacar(bloques))),
         as.list(elegidas$filtros), minimo),
       avisos = avisos)
}

# --- Perfil de la muestra ---------------------------------------------------------------

#' Plantilla Perfil de la muestra: casos, preguntas de filtro y ficha técnica
#' @return `list(documento, avisos)` o `list(no_aplica)`.
#' @keywords internal
.tablero_plantilla_perfil <- function(fuente, minimo = TABLERO_MINIMO_DEFECTO, variables = NULL) {
  variables <- variables %||% .tablero_fuente_resumen(fuente, minimo)$variables
  candidatas <- Filter(function(v) .tablero_panorama_sirve_filtro(v, minimo), variables)
  if (!length(candidatas)) {
    return(.tablero_plantilla_no_aplica("perfil", sprintf(
      "Ninguna pregunta de una opción sirve como filtro: hace falta de 2 a 8 categorías con al menos %d casos en cada una.",
      minimo$suprimir)))
  }
  candidatas <- utils::head(candidatas, .TABLERO_PERFIL_BARRAS)
  bloques <- list(
    .tablero_plantilla_bloque("casos", "cifra", list(ancho = 4L, alto = 2L),
                              list(medida = "conteo", variables = list()), titulo = "Casos"),
    .tablero_plantilla_bloque("ficha", "ficha_tecnica", list(ancho = 8L, alto = 4L), NULL, titulo = "Ficha técnica"))
  for (i in seq_along(candidatas)) {
    b <- .tablero_plantilla_bloque_de(fuente, candidatas[[i]], sprintf("perfil_%d", i))
    b$posicion$ancho <- 6L
    bloques[[length(bloques) + 1L]] <- b
  }
  filtros <- utils::head(vapply(candidatas, `[[`, "", "variable"), .TABLERO_PANORAMA_FILTROS)
  list(documento = .tablero_plantilla_documento(
         list(list(id = "perfil", nombre = "Perfil de la muestra", bloques = .tablero_plantilla_empacar(bloques))),
         as.list(filtros), minimo),
       avisos = list())
}

# --- Entradas -----------------------------------------------------------------------------

# Arma una plantilla desde la fuente (sin sesión): `list(documento, avisos)` o
# `list(no_aplica)`.
.tablero_plantilla_armar <- function(clave, fuente, minimo, variables = NULL, comprobar_cruces = TRUE) {
  if (!is.null(fuente)) {
    variables <- .tablero_plantilla_sin_originales(variables %||% .tablero_fuente_resumen(fuente, minimo)$variables)
  }
  out <- switch(clave,
    blanco = list(documento = .tablero_plantilla_blanco(), avisos = list()),
    panorama = .tablero_plantilla_panorama(fuente, minimo, variables),
    preguntas = .tablero_plantilla_preguntas(fuente, minimo, variables),
    comparaciones = .tablero_plantilla_comparaciones(fuente, minimo, variables, comprobar_cruces),
    perfil = .tablero_plantilla_perfil(fuente, minimo, variables))
  if (!is.null(out$documento)) out$documento$paginas <- .tablero_plantilla_enunciados(fuente, out$documento$paginas)
  out
}

# Un bloque de varias preguntas (escala, tabla, radar, mapa de calor, líneas)
# guarda el enunciado de cada una en `aspecto.enunciados`, como hace el editor al
# crearlo: la vista lo muestra en lugar del nombre de la columna. Una pregunta sin
# enunciado en el instrumento no se agrega.
.tablero_plantilla_enunciados <- function(fuente, paginas) {
  lapply(paginas, function(p) {
    p$bloques <- lapply(p$bloques, function(b) {
      vars <- as.character(unlist(b$consulta$variables))
      if (length(vars) < 2L) return(b)
      en <- vapply(vars, function(v) .tablero_enunciado(fuente, v), "")
      en <- en[!is.na(en) & nzchar(trimws(en))]
      if (length(en)) b$aspecto$enunciados <- as.list(en)
      b
    })
    p
  })
}

.tablero_plantilla_exigir_clave <- function(clave) {
  if (!(is.character(clave) && length(clave) == 1L && !is.na(clave) && clave %in% TABLERO_PLANTILLAS)) {
    stop_api(400, "E_TABLERO_PLANTILLA",
             sprintf("La plantilla '%s' no existe.", if (is.character(clave) && length(clave) == 1L) clave else ""),
             details = list(clave = if (is.character(clave)) clave[1] else NA_character_,
                            admitidas = as.list(TABLERO_PLANTILLAS)))
  }
  invisible(clave)
}

#' Documento de una plantilla, sin guardarlo
#'
#' @param clave Una de `TABLERO_PLANTILLAS`.
#' @return `list(documento, avisos)`; el documento lleva la revisión vigente.
#' @keywords internal
.tablero_plantilla <- function(sid, clave) {
  .tablero_plantilla_exigir_clave(clave)
  vigente <- .tablero_leer(session_get(sid))
  # Se arma con la base predeterminada del tablero vigente (o la activa) y la deja fijada:
  # el documento de una plantilla dice de qué base es (dashboard_tablero_bases.R).
  base <- vigente$bases$predeterminada
  fuente <- if (identical(clave, "blanco")) NULL else .tablero_fuente(sid, base)
  out <- .tablero_plantilla_armar(clave, fuente, vigente$minimo_casos)
  if (!is.null(out$no_aplica)) {
    stop_api(409, "E_TABLERO_PLANTILLA",
             sprintf("La plantilla '%s' no aplica a este estudio. %s", clave, out$no_aplica$mensaje),
             details = list(clave = clave, motivo = out$no_aplica$mensaje))
  }
  out$documento$revision <- vigente$revision
  out$documento$bases <- list(predeterminada = base %||% fuente$base, rotulos = vigente$bases$rotulos)
  # Título: el nombre del estudio de la Ficha o, si no se declaró, el del
  # proyecto (`.limpieza_estudio_nombre`); si tampoco hay, vacío.
  out$documento$identidad$titulo <- .tablero_texto(.limpieza_estudio_nombre(session_get(sid)) %||% "", 200L)
  out$documento$identidad$subtitulo <- ""
  out
}

#' Plantillas que aplican al estudio, con cuántas páginas y bloques traen
#'
#' Arma cada plantilla sin guardar nada (lectura pura: no escribe la clave ni
#' marca el proyecto). Las que no aplican no se listan; su causa va en `avisos`.
#' @return `list(plantillas = [{clave, nombre, descripcion, paginas, bloques}], avisos)`.
#' @keywords internal
.tablero_plantillas_lista <- function(sid) {
  vigente <- .tablero_leer(session_get(sid))
  fuente <- .tablero_fuente(sid, vigente$bases$predeterminada)
  # Una sola lectura de la fuente para todas las plantillas.
  variables <- .tablero_fuente_resumen(fuente, vigente$minimo_casos)$variables
  plantillas <- list(); avisos <- list()
  for (clave in names(.TABLERO_PLANTILLAS_INFO)) {
    out <- .tablero_plantilla_armar(clave, fuente, vigente$minimo_casos, variables, comprobar_cruces = FALSE)
    if (!is.null(out$no_aplica)) { avisos[[length(avisos) + 1L]] <- out$no_aplica; next }
    paginas <- out$documento$paginas
    info <- .TABLERO_PLANTILLAS_INFO[[clave]]
    plantillas[[length(plantillas) + 1L]] <- list(
      clave = clave, nombre = info$nombre, descripcion = info$descripcion,
      paginas = length(paginas), bloques = sum(vapply(paginas, function(p) length(p$bloques), integer(1))))
  }
  list(plantillas = plantillas, avisos = avisos)
}
