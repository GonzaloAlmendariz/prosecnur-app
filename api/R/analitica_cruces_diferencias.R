# Diferencias entre grupos de todas las tablas de Cruces (Analítica › Cruces, "Diferencias").
#
# No hace ninguna prueba nueva: lee las letras que la vista previa ya calculó para cada tabla del archivo
# (`analitica_cruces_preview()`, la misma preparación y la misma regla) y las devuelve como una lista. Una diferencia es
# una respuesta que se distingue entre los grupos de una variable de cruce. Se publica el par marcado con más puntos de
# distancia y cuántos pares más marcó la prueba en esa respuesta.
#
# Las cifras que acompañan a la lista:
#   cruces_revisados       pregunta por variable de cruce en que la prueba comparó al menos dos grupos (el denominador).
#   cruces_con_diferencias de esos, los que tienen al menos una respuesta marcada.
#   cruces_sin_comparar    los que no se probaron (menos de dos grupos con la base mínima, diseño que no lo permite).
# Un cruce de una variable consigo misma no cuenta: sus grupos se distinguen por definición.

# Columnas que superan las letras de una celda, por su letra. La regla del estudio las escribe pegadas ("AC", en
# minúscula si la diferencia es frágil) y la prueba simple, separadas por espacios ("A AB").
.cruces_dif_letras <- function(letras, con_regla) {
  x <- as.character(letras %||% "")
  if (is.na(x) || !nzchar(x) || startsWith(x, ".")) return(character(0))
  if (!grepl("^[A-Za-z ]+$", x)) return(character(0))
  partes <- if (con_regla) strsplit(x, "", fixed = TRUE)[[1]] else strsplit(x, " +")[[1]]
  toupper(partes[nzchar(trimws(partes))])
}

.cruces_dif_grupo <- function(col, celda) {
  list(codigo = col$codigo, etiqueta = col$etiqueta, pct = as.numeric(celda$pct), base_n = as.integer(col$base_n))
}

# El resto de los casos frente a una columna: la suma de las demás columnas de la variable de cruce.
.cruces_dif_resto <- function(columnas, j, i) {
  otras <- columnas[-j]
  n <- sum(vapply(otras, function(k) as.numeric(k$celdas[[i]]$n %||% 0), numeric(1)), na.rm = TRUE)
  N <- sum(vapply(otras, function(k) as.numeric(k$n %||% 0), numeric(1)), na.rm = TRUE)
  list(codigo = NA_character_, etiqueta = "Resto de los casos", pct = if (N > 0) n / N else NA_real_,
       base_n = sum(vapply(otras, function(k) as.integer(k$base_n %||% 0L), integer(1))))
}

# Diferencias de una respuesta (fila `i`) en una variable de cruce, de mayor a menor distancia.
.cruces_dif_de_fila <- function(cruce, i) {
  cols <- cruce$columnas
  letras_col <- vapply(cols, function(k) as.character(k$letra %||% NA_character_), character(1))
  con_regla <- startsWith(as.character(cruce$significancia$metodo %||% ""), "regla_")
  pares <- list()
  agregar <- function(mayor, menor, marcada, fragil) {
    pares[[length(pares) + 1L]] <<- list(mayor = mayor, menor = menor, columna = marcada, fragil = fragil,
                                         puntos = 100 * (mayor$pct - menor$pct))
  }
  for (j in seq_along(cols)) {
    celda <- cols[[j]]$celdas[[i]]
    marca <- as.character(celda$letras %||% "")
    if (is.na(marca)) next
    propio <- .cruces_dif_grupo(cols[[j]], celda)
    if (marca %in% c("▲", "△")) {
      agregar(propio, .cruces_dif_resto(cols, j, i), cols[[j]]$codigo, marca == "△")
    } else if (marca %in% c("▼", "▽")) {
      agregar(.cruces_dif_resto(cols, j, i), propio, cols[[j]]$codigo, marca == "▽")
    } else {
      for (l in .cruces_dif_letras(marca, con_regla)) {
        k <- match(l, letras_col)
        if (is.na(k)) next
        agregar(propio, .cruces_dif_grupo(cols[[k]], cols[[k]]$celdas[[i]]), cols[[j]]$codigo,
                con_regla && marca == tolower(marca))
      }
    }
  }
  pares <- Filter(function(p) is.finite(p$puntos), pares)
  pares[order(-vapply(pares, function(p) p$puntos, numeric(1)))]
}

# TRUE si la prueba comparó algo en este cruce: dos grupos o más con base suficiente y al menos una fila probada.
.cruces_dif_se_comparo <- function(cruce, filas) {
  metodo <- as.character((cruce$significancia %||% list())$metodo %||% NA_character_)
  if (is.na(metodo) || identical(metodo, "descriptivo")) return(FALSE)
  probadas <- which(!vapply(filas, function(f) identical(f$probada, FALSE), logical(1)))
  if (!length(probadas)) return(FALSE)
  comparables <- vapply(cruce$columnas, function(k) {
    (k$base_n %||% 0L) > 0L && any(vapply(k$celdas[probadas], function(x) !identical(x$letras, ".b"), logical(1)))
  }, logical(1))
  sum(comparables) >= 2L
}

#' Lista de diferencias de unas tablas de la vista previa de Cruces
#'
#' @param tablas `tablas` de `analitica_cruces_preview()`.
#' @return `list(diferencias, preguntas, cruces_revisados, cruces_con_diferencias, cruces_sin_comparar)`.
#' @keywords internal
.cruces_diferencias_de_tablas <- function(tablas) {
  diferencias <- list()
  preguntas <- vistas <- character(0)
  revisados <- con_dif <- sin_comparar <- 0L
  for (t in tablas) {
    # Una pregunta puede salir en dos secciones del archivo con la misma tabla: cuenta una vez.
    clave <- paste(t$variable, (t$servicio %||% list())$codigo %||% "", sep = "\r")
    if (clave %in% vistas) next
    vistas <- c(vistas, clave)
    if (isTRUE(t$sin_datos) || isTRUE(t$sin_respuestas)) next
    for (cruce in t$cruces) {
      if (identical(cruce$variable, t$variable) || identical(cruce$variable, t$variable_origen)) next
      if (!.cruces_dif_se_comparo(cruce, t$filas)) {
        sin_comparar <- sin_comparar + 1L
        next
      }
      revisados <- revisados + 1L
      antes <- length(diferencias)
      for (i in seq_along(t$filas)) {
        pares <- .cruces_dif_de_fila(cruce, i)
        if (!length(pares)) next
        diferencias[[length(diferencias) + 1L]] <- c(
          list(
            variable = t$variable, variable_origen = t$variable_origen, pregunta = t$etiqueta,
            servicio = (t$servicio %||% list())$codigo %||% NA_character_,
            servicio_etiqueta = (t$servicio %||% list())$etiqueta %||% NA_character_,
            fila = t$filas[[i]]$codigo, respuesta = t$filas[[i]]$etiqueta,
            cruce = cruce$variable, cruce_etiqueta = cruce$etiqueta
          ),
          pares[[1]], list(otros_pares = length(pares) - 1L)
        )
      }
      if (length(diferencias) > antes) {
        con_dif <- con_dif + 1L
        preguntas <- c(preguntas, t$variable)
      }
    }
  }
  list(diferencias = diferencias, preguntas = as.list(unique(preguntas)), cruces_revisados = revisados,
       cruces_con_diferencias = con_dif, cruces_sin_comparar = sin_comparar)
}

#' Diferencias entre grupos de la base activa
#'
#' @param sid Sesión.
#' @return Lista serializable. La regla usada es la de la vista previa (`significancia_regla`); `con_letras` es FALSE si las letras están apagadas en los ajustes.
#' @keywords internal
analitica_cruces_diferencias <- function(sid) {
  # Con el límite de la pantalla la hoja ya está calculada (`.analitica_preview_memo`); solo un archivo más largo se
  # calcula entero.
  vista <- analitica_cruces_preview(sid)
  if (isTRUE(vista$recortado)) vista <- analitica_cruces_preview(sid, limite = .Machine$integer.max)
  tablas <- vista$tablas
  # ADR 0157: las preguntas de un grupo que se repite salen en su tabla, y la vista previa las trae solo si se piden.
  del_repeat <- setdiff(names(codif_variables_de_tablas(sid, vista$base$nombre)),
                        vapply(tablas, function(t) as.character(t$variable), character(1)))
  if (length(vista$cruces) && length(del_repeat)) {
    tablas <- c(tablas, analitica_cruces_preview(sid, variables = del_repeat, limite = .Machine$integer.max)$tablas)
  }
  c(
    list(ok = TRUE, con_letras = isTRUE(vista$opciones$significancia)),
    .cruces_diferencias_de_tablas(tablas)
  )
}

# POST /api/analitica/cruces/diferencias. Solo lectura, como la vista previa.
mount_analitica_cruces_diferencias <- function(pr) {
  pr |>
    plumber::pr_post("/api/analitica/cruces/diferencias",
                     serializer = .cm_serializer_sin_redondeo(),
                     wrap_endpoint(function(req, res, ...) {
      analitica_cruces_diferencias(session_header(req))
    }))
}
