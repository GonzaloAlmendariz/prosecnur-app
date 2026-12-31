# NSE de las manzanas titulares frente a lo que el diseño espera (decisión de Gonzalo, 2026-12-24).
#
# La pantalla comparaba el NSE de las titulares con el de todas las viviendas de los distritos cuyo mapa ya estaba
# dibujado y avisaba desde 5 puntos de diferencia, remitiendo a la semilla. Tres errores: el marco dependía de los mapas
# cargados, incluía manzanas que no podían salir (bajo el mínimo de viviendas o en áreas excluidas) y no consideraba que
# las rutas se reparten entre distritos por población. En 76 selecciones correctas del estudio territorial de ejemplo el
# aviso salió en 54, y repetir la selección hasta que se parezca deja de ser una selección aleatoria.
#
# Lo esperado sale de la misma π con que se selecciona (`.hojas_ruta_sorteo_pi`), sobre el marco elegible de la muestra y
# con las titulares que tuvo cada distrito. El rango habitual es el de 95 de cada 100 selecciones con el mismo recorrido
# sistemático. Las manzanas sin NSE no cuentan en los porcentajes; si son más del 5 % de lo que podía salir, no se concluye.

HOJAS_RUTA_NSE_REPETICIONES <- 2000L
HOJAS_RUTA_NSE_SIN_DATO_MAX <- 0.05
.HOJAS_RUTA_NSE_NIVELES <- c("Alto", "Medio alto", "Medio", "Medio bajo", "Bajo")

#' π de todas las manzanas de un distrito con `n` titulares, en el orden del recorrido
#' @return list(pi, nivel): `nivel` 1 (Alto) a 5 (Bajo), 0 sin dato.
#' @keywords internal
.hojas_ruta_nse_pi_distrito <- function(df, n, cfg, cells = NULL) {
  df <- df[order(as.character(df$zona), as.character(df$manzana), as.character(df$id_manzana)), , drop = FALSE]
  cfg_d <- .hojas_ruta_sorteo_cfg_distrito(cfg, df)
  m <- .hojas_ruta_sorteo_medida(df, cfg_d)
  por_zona <- identical(cfg$row_var, "zona") && !hojas_ruta_estrato_vigente(cfg) && is.data.frame(cells) && nrow(cells) > 0L
  pi <- .hojas_ruta_sorteo_pi(m, n)
  if (por_zona) {
    # Con cuota por zona la zona recibe en promedio x_z rutas (hojas_ruta_pi_muestra.R).
    u <- as.character(df$ubigeo[[1]])
    for (filas in split(seq_len(nrow(df)), as.character(df$zona))) {
      x_z <- .hojas_ruta_pim_rutas_esperadas_zona(cells, u, .hojas_ruta_route_size(cfg), as.character(df$zona[[filas[[1]]]]))
      if (!is.na(x_z)) pi[filas] <- hojas_ruta_estrato_pi(m[filas], x_z)
    }
  }
  rotulos <- unique(as.character(df$nse_nivel))
  nivel <- vapply(rotulos, .hojas_ruta_geometria_nivel_nse, integer(1), USE.NAMES = FALSE)[match(as.character(df$nse_nivel), rotulos)]
  list(pi = pi, nivel = nivel)
}

#' Titulares por nivel (columnas 0 a 5) en `veces` recorridos sistemáticos con esas π. Consume un `runif` por recorrido.
#' @keywords internal
.hojas_ruta_nse_simular <- function(pi, nivel, veces) {
  acumulada <- cumsum(pi)
  total <- acumulada[[length(acumulada)]]
  if (!is.finite(total) || total <= 0) return(matrix(0L, veces, 6L))
  pasos <- seq_len(ceiling(total - 1e-9)) - 1
  marcas <- outer(stats::runif(veces), pasos, `+`)
  dentro <- marcas < total - 1e-9
  i <- pmin(findInterval(marcas, acumulada) + 1L, length(pi))
  n <- matrix(nivel[i], veces)
  vapply(0:5, function(k) as.integer(rowSums(n == k & dentro)), integer(veces))
}

#' NSE de las titulares de una muestra, lo que el diseño espera y su rango habitual
#'
#' @param sample Muestra guardada (`blocks`, `config`, `quota$cells`, `marco_elegible$criterios`).
#' @param config Config de la fase; se usa la de la muestra si la trae.
#' @param frame Marco elegible ya filtrado (pruebas); si falta, el de la muestra.
#' @return list(ok, titulares, distritos, titulares_sin_dato, sin_dato, concluye, fuera, niveles = [{nivel, codigo, titulares, muestra, esperado,
#'   desde, hasta, fuera}]). Las proporciones van de 0 a 1 sobre las manzanas con NSE.
hojas_ruta_nse_diseno <- function(sample, config = NULL, frame = NULL, veces = HOJAS_RUTA_NSE_REPETICIONES) {
  vacio <- list(ok = TRUE, titulares = 0L, distritos = 0L, titulares_sin_dato = 0L, sin_dato = 0, concluye = FALSE, fuera = 0L, niveles = list())
  bloques <- .hojas_ruta_rows_df(sample$blocks %||% list())
  if (!nrow(bloques)) return(vacio)
  cfg <- hojas_ruta_integrada_normalize_config(sample$config %||% config %||% list())
  if (is.null(frame)) frame <- .hojas_ruta_filter_frame(hojas_ruta_marco_elegible_de_la_muestra(cfg, sample)$config)
  if (!nrow(frame) || !("nse_nivel" %in% names(frame))) return(vacio)
  cells <- .hojas_ruta_rows_df((sample$quota %||% list())$cells %||% list())
  por_distrito <- table(as.character(bloques$ubigeo))
  esperado <- numeric(6)
  veces <- as.integer(veces)
  simulado <- matrix(0L, veces, 6L)
  # Semilla propia y fija: el mismo rango para la misma muestra, sin tocar la secuencia aleatoria de la sesión.
  previa <- if (exists(".Random.seed", envir = globalenv(), inherits = FALSE)) get(".Random.seed", envir = globalenv()) else NULL
  on.exit(if (is.null(previa)) suppressWarnings(rm(".Random.seed", envir = globalenv())) else assign(".Random.seed", previa, envir = globalenv()), add = TRUE)
  set.seed(20261224L)
  for (u in names(por_distrito)) {
    df <- frame[as.character(frame$ubigeo) == u, , drop = FALSE]
    if (!nrow(df)) next
    d <- .hojas_ruta_nse_pi_distrito(df, por_distrito[[u]], cfg, cells)
    esperado <- esperado + vapply(0:5, function(k) sum(d$pi[d$nivel == k]), numeric(1))
    simulado <- simulado + .hojas_ruta_nse_simular(d$pi, d$nivel, veces)
  }
  if (sum(esperado) <= 0) return(vacio)
  rotulos <- as.character(frame$nse_nivel)[match(as.character(bloques$id_manzana), as.character(frame$id_manzana))]
  observado <- tabulate(vapply(rotulos, .hojas_ruta_geometria_nivel_nse, integer(1), USE.NAMES = FALSE) + 1L, 6L)
  n <- sum(observado[-1])
  # Lo que decide es el marco: con 10 titulares, una sola sin NSE ya sería el 10 % y no dice nada del diseño.
  sin_dato <- esperado[[1]] / sum(esperado)
  concluye <- sin_dato <= HOJAS_RUTA_NSE_SIN_DATO_MAX && n > 0L
  base <- pmax(1L, rowSums(simulado[, -1, drop = FALSE]))
  niveles <- lapply(1:5, function(k) {
    p <- simulado[, k + 1L] / base
    rango <- stats::quantile(p, c(0.025, 0.975), type = 1, names = FALSE)
    muestra <- if (n > 0L) observado[[k + 1L]] / n else NA_real_
    list(nivel = .HOJAS_RUTA_NSE_NIVELES[[k]], codigo = k, titulares = as.integer(observado[[k + 1L]]), muestra = muestra,
         esperado = esperado[[k + 1L]] / max(1e-12, sum(esperado[-1])), desde = rango[[1]], hasta = rango[[2]],
         fuera = concluye && (muestra < rango[[1]] - 1e-9 || muestra > rango[[2]] + 1e-9))
  })
  list(ok = TRUE, titulares = nrow(bloques), distritos = length(por_distrito), titulares_sin_dato = as.integer(observado[[1]]), sin_dato = sin_dato, concluye = concluye,
       fuera = as.integer(sum(vapply(niveles, `[[`, logical(1), "fuera"))), niveles = niveles)
}

#' `GET /api/hojas-ruta/sample/nse`: el NSE de la muestra de la fase activa. No guarda nada.
#' @keywords internal
mount_hojas_ruta_nse_diseno <- function(pr) {
  plumber::pr_get(pr, "/api/hojas-ruta/sample/nse", wrap_endpoint(function(req, res, ...) {
    sid <- session_header(req)
    run <- .hojas_ruta_active_run(sid)$run
    hojas_ruta_nse_diseno((run$workspace_outputs %||% list())$sample %||% list(), run$config)
  }))
}
