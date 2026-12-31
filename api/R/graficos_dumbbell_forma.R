# =============================================================================
# graficos_dumbbell_forma.R — cómo se escribe la brecha entre dos grupos (L10, bandeja CCSS 2026-10-24)
# =============================================================================
#
# El dumbbell de CCSS Perfil 2026 salía con «Mujer (216.8814)» en la leyenda (la suma de pesos del grupo), con una
# columna «Diferencia» que no decía quién menos quién y con el segundo grupo en el verde azulado de `actores`. Esto
# sólo decide la FORMA: la diferencia sigue siendo el primer grupo menos el segundo y el porcentaje, el ponderado.

#' Sentido de la diferencia: «Mujer menos Hombre» (primer grupo menos el segundo, como `graficar_dumbbell()`)
#'
#' D6 (Gonzalo, 2026-11-09): en palabras, sin el signo «−», que en el pie se leía como raya.
#' @keywords internal
.dumbbell_sentido <- function(a, b) paste0(a, " menos ", b)

#' Los grupos de la comparación entre bases con el nombre de su público, en los datos y en los colores declarados por clave
#' @keywords internal
.dumbbell_nombrar_publicos <- function(args) {
  claves <- levels(args$data$grupo) %||% unique(as.character(args$data$grupo))
  nombres <- .radar_mb_capitalizar(claves)
  if (anyDuplicated(nombres)) nombres <- .radar_mb_capitalizar(claves, declarado = FALSE)   # dos bases con el mismo nombre
  if (is.factor(args$data$grupo)) levels(args$data$grupo) <- nombres
  else args$data$grupo <- nombres[match(as.character(args$data$grupo), claves)]
  i <- match(names(args$colores_grupos), claves)
  if (length(i)) names(args$colores_grupos)[!is.na(i)] <- nombres[i[!is.na(i)]]
  args
}

#' Unidad junto a la cifra de la diferencia: vacía por defecto («+4»); si el analista la escribe, con un espacio («+4 pts»)
#' @keywords internal
.dumbbell_unidad_brecha <- function(etiqueta) {
  e <- trimws(as.character(etiqueta %||% "")[1])
  if (is.na(e) || !nzchar(e)) "" else paste0(" ", e)
}

#' Columna con los casos que la leyenda puede escribir
#'
#' `var_n_casos` (casos sin ponderar) si la tabla la trae; si no, `var_n` sólo cuando todos sus valores son enteros
#' (sin ponderación `n` ya son casos). Un `n` fraccionario es una suma de pesos: `NULL`, la leyenda va sin número.
#' @keywords internal
.dumbbell_col_casos <- function(data, var_n = "n", var_n_casos = "n_casos") {
  cc <- as.character(var_n_casos %||% "")[1]
  if (!is.na(cc) && nzchar(cc) && cc %in% names(data)) return(cc)
  vn <- as.character(var_n %||% "")[1]
  if (is.na(vn) || !nzchar(vn) || !vn %in% names(data)) return(NULL)
  v <- suppressWarnings(as.numeric(data[[vn]])); v <- v[is.finite(v)]
  if (length(v) && all(abs(v - round(v)) < 1e-9)) vn else NULL
}

#' Casos como entero con separador de miles («1,204»)
#' @keywords internal
.dumbbell_fmt_casos <- function(n) format(round(n), big.mark = ",", trim = TRUE, scientific = FALSE)

#' Color de la cifra de cada grupo: el de su punto, salvo que sea tan claro que no se lea sobre el fondo de la lámina
#'
#' Entonces va en el azul medio de la marca (misma familia que el azul claro del punto).
#' @keywords internal
.dumbbell_colores_cifra <- function(colores) {
  lum <- vapply(colores, function(x) {
    rgb <- tryCatch(grDevices::col2rgb(x)[, 1] / 255, error = function(e) c(0, 0, 0))
    lin <- ifelse(rgb <= 0.03928, rgb / 12.92, ((rgb + 0.055) / 1.055)^2.4)
    sum(c(0.2126, 0.7152, 0.0722) * lin)
  }, numeric(1))
  unname(ifelse(lum > 0.4, .std_color("azul_medio"), colores))
}

#' Columna de rótulos de las pesas nativas: el ancho del recetario (2.8 in con diferencia, 2.2 sin ella) o, si algún
#' rótulo pide más de dos líneas a 13 pt, el más angosto (hasta 1.6 in más) en que todos caben en dos; si ni así, el más
#' angosto en que caben en tres (R3, graficos_rotulo_completo.R: el criterio va completo)
#'
#' `NA` si ni así caben: la lámina recorta antes con aviso (`.lam_pesas_rotulos`) o sigue por la ruta de respaldo.
#' @keywords internal
.lam_pesas_ancho_rotulo <- function(rotulos, con_dif) {
  base <- if (isTRUE(con_dif)) 2.8 else 2.2
  # Primero el inicio común de los gráficos (lamina_inicio.R), también con tres líneas; más ancho solo si ahí no caben.
  comun <- .lam_inicio_pasos()[1] - .std_geom("margen_izq") - 0.2
  if (comun >= base && !.lam_pesas_caben(rotulos, base, 2L) && .lam_pesas_caben(rotulos, comun)) return(comun)
  for (lineas in c(2L, .ROTULO_COMPLETO_LINEAS)) for (w in seq(base, .lam_pesas_ancho_max(con_dif), by = 0.2)) {
    if (.lam_pesas_caben(rotulos, w, lineas)) return(w)
  }
  NA_real_
}

#' Tamaño del rótulo «Mujer − Hombre» de la columna de diferencia: 10 pt, o menos (hasta el piso de 8) si no cabe en 1.6 in
#' @keywords internal
.lam_pesas_sentido_pt <- function(txt) {
  for (pt in seq(10, 8, by = -0.5)) if (.lam_ancho_txt(txt, pt) <= 1.55) return(pt)
  8
}
