# Helper compartido de paletas para los graficadores.
#
# Por qué existe: el override de colores del usuario llega por el round-trip de
# la UI y puede venir corto, sin nombres, o como el DEPARSE de un vector
# (p.ej. el string `c("#0072BC", "#00A98F", "#8FA8C8")`). Si ese override crudo
# se pasa a `ggplot2::scale_*_manual`, ggplot aborta con
# "Insufficient values in manual scale" o "Unknown colour name".
#
# `.graficos_mk_palette` normaliza el override al nº de niveles de la categoría:
# rellena/recicla, respeta vectores nombrados o cortos, extrae los hex embebidos
# del deparse y descarta lo que `grDevices::col2rgb` no reconoce como color.
# Es la ÚNICA fuente de verdad para este saneo; los graficadores la llaman en
# lugar de mantener copias anidadas.

# Identidad tipografica del motor
# ===============================
#
# El default de `color_titulo` valia cuatro cosas distintas segun el graficador:
# `#CA5651` en categoricas y nube, `#081F5C` en agrupadas, `#000000` en
# apiladas, boxplot y media_rango, y `#004B8D` en dimensiones. La identidad
# Pulso vivia SOLO en los presets, asi que un render sin preset salia con lo que
# cada graficador tuviera a mano — un titulo rojo aqui, uno negro alla.
#
# Estas constantes son el default de la casa para texto. No reemplazan al
# preset, que sigue mandando: son el piso para cuando el preset no llega.
#
# No se retro-aplican a los graficadores existentes en el mismo movimiento: eso
# cambiaria el render de laminas ya aprobadas y merece su propia decision. Los
# graficadores NUEVOS nacen con ellas.
.PULSO_COLOR_TEXTO <- "#081F5C"
.PULSO_COLOR_EJES  <- "#081F5C"
.PULSO_COLOR_GRID  <- "#E3E8EF"

# Vocabulario de las escalas ordinales del recetario: cada paso no especial tiene que nombrar uno de estos ejes, y una
# punta tiene que ser el polo negativo («Totalmente en desacuerdo», «Muy insatisfecho», «Nada útil»...).
.PALETA_ESCALA_PASO <- "acuerdo|satisf|util|importante|bueno|malo|buena|mala|probable|frecuente|nunca|siempre|confia|confianza|relacionad"
.PALETA_ESCALA_NEGATIVO <- "desacuerdo|insatisf|nada|malo|mala|nunca|improbable|ningun"
# Un paso neutro no tiene por qué nombrar el eje («Neutral / Regular») y lo especial incluye el «no usé» de los servicios.
.PALETA_ESCALA_NEUTRO <- "neutral|regular|indiferente|^ni .* ni "
.PALETA_ESCALA_ESPECIAL_EXTRA <- "^(no utilic|no us[eé]|no he usado|no aplica)"

#' Rampa de colores para los `k` pasos de una escala ordinal (negativo primero)
#'
#' Cuatro pasos: la Likert del estándar. Cinco: la Likert con neutro. Más pasos con un punto medio neutro («Regular»,
#' «Ni … ni …»): los negativos van de coral a amarillo, el medio en el gris neutro y los positivos de verde claro a verde.
#' Antes los siete pasos interpolaban los cuatro colores y el medio salía verde olivo (Gonzalo, revisión del PPT v7 de
#' CCSS, lámina 65: «Regular no debería ser verde»). Sin medio neutro, la interpolación de siempre.
#' @param n Pasos normalizados (para reconocer el medio neutro); `NULL` lo omite.
#' @keywords internal
.paleta_rampa_escala <- function(k, n = NULL) {
  lk <- unname(.std_paleta("likert")); ln <- unname(.std_paleta("likert_neutro"))
  if (k == 4L) return(lk[1:4])
  if (k == 5L) return(ln[1:5])
  medio <- (k + 1L) / 2L
  if (k %% 2L == 1L && !is.null(n) && length(n) >= medio && grepl(.PALETA_ESCALA_NEUTRO, n[medio])) {
    h <- (k - 1L) / 2L
    return(c(grDevices::colorRampPalette(lk[1:2])(h), ln[3], grDevices::colorRampPalette(lk[3:4])(h)))
  }
  grDevices::colorRampPalette(lk[1:4])(k)
}

#' Paleta Likert del estándar para una escala ordinal sin paleta propia, o `NULL` si las categorías no son una escala
#'
#' Conservadora a propósito: sólo si TODAS las categorías no especiales nombran un eje de escala, son de 3 a 7 y una
#' punta es el polo negativo. Respeta el sentido (negativo primero o último) y lo especial («SIN INF», «NS/NR») va gris.
#' @keywords internal
.graficos_paleta_likert <- function(levels_cat) {
  norm <- function(x) tolower(trimws(.box_norm_etiqueta(x)))
  especial <- grepl(.DIVERGENTES_ESPECIAL, levels_cat, ignore.case = TRUE) |
    grepl(.PALETA_ESCALA_ESPECIAL_EXTRA, norm(levels_cat))
  pasos <- levels_cat[!especial]; k <- length(pasos)
  if (k < 3L || k > 7L) return(NULL)
  n <- norm(pasos)
  # Cada paso nombra el eje, salvo el neutro y, si los dos extremos lo nombran, los pasos intermedios que sólo son números
  # («1 Muy insatisfecho», «2», «3», «4», «5 Muy satisfecho»).
  nombra <- grepl(.PALETA_ESCALA_PASO, n) | grepl(.PALETA_ESCALA_NEUTRO, n)
  numero <- grepl("^[0-9]+$", n)
  extremos_ok <- grepl(.PALETA_ESCALA_PASO, n[1]) && grepl(.PALETA_ESCALA_PASO, n[k])
  if (!all(nombra | (numero & extremos_ok)) || sum(nombra) < 2L) return(NULL)
  neg_primero <- grepl(.PALETA_ESCALA_NEGATIVO, n[1]); neg_ultimo <- grepl(.PALETA_ESCALA_NEGATIVO, n[k])
  if (neg_primero == neg_ultimo) return(NULL)
  lk <- unname(.std_paleta("likert"))
  rampa <- .paleta_rampa_escala(k, n)
  if (neg_ultimo) rampa <- rev(rampa)
  vals <- character(length(levels_cat)); vals[!especial] <- rampa; vals[especial] <- lk[5]
  stats::setNames(vals, levels_cat)
}

.graficos_mk_palette <- function(levels_cat, pal_user = NULL) {
  `%||%` <- function(x, y) if (!is.null(x)) x else y

  levels_cat <- as.character(levels_cat)
  levels_cat <- levels_cat[!is.na(levels_cat) & nzchar(trimws(levels_cat))]
  if (!length(levels_cat)) return(character(0))

  # Saneo defensivo del override: por el round-trip de la UI puede llegar como
  # el deparse de un vector ('c("#0072BC", "#00A98F", "#8FA8C8")'), traer hex
  # embebidos o entradas que R no reconoce como color. Extraemos los hex de
  # cada entrada y descartamos lo no-color, para que nunca llegue basura a
  # scale_*_manual (evita "Unknown colour name").
  if (!is.null(pal_user) && length(pal_user)) {
    raw <- as.character(pal_user)
    nm <- names(pal_user)
    hex_re <- "#[0-9A-Fa-f]{8}|#[0-9A-Fa-f]{6}|#[0-9A-Fa-f]{3}"
    pieces <- lapply(seq_along(raw), function(i) {
      hits <- regmatches(raw[[i]], gregexpr(hex_re, raw[[i]]))[[1]]
      vals <- if (length(hits)) hits else raw[[i]]
      keep_name <- !is.null(nm) && length(vals) == 1L && nzchar(nm[[i]] %||% "")
      if (keep_name) stats::setNames(vals, nm[[i]]) else vals
    })
    pal_user <- unlist(pieces)
    ok <- vapply(unname(pal_user), function(col) {
      tryCatch({ grDevices::col2rgb(col); TRUE }, error = function(e) FALSE)
    }, logical(1))
    pal_user <- pal_user[ok]
    if (!length(pal_user)) pal_user <- NULL
  }

  # Sin paleta, una lista nominal toma la del estándar (`.std_paleta_nominal`: dicotómica para dos, la rampa de azules para
  # más), la misma que las porciones nativas. Antes era una lista propia, mitad `actores` y mitad nada (P4).
  base_pal <- .std_paleta_nominal(max(length(levels_cat), 2L))

  if (is.null(pal_user) || !length(pal_user)) {
    # Una escala de acuerdo o satisfacción sin paleta guardada toma la Likert del recetario; el usuario puede elegir otra
    # (Gonzalo, 2026-10-09: «Por defecto, pero el usuairo aun tiene la posibilidad e selecionar su paleta»).
    lk <- .graficos_paleta_likert(levels_cat)
    if (!is.null(lk)) return(lk)
    tramos <- .paleta_de_tramos(levels_cat)
    if (!is.null(tramos)) return(tramos)
    return(stats::setNames(base_pal[seq_along(levels_cat)], levels_cat))
  }

  # OJO: `as.character()` sobre un vector nombrado BORRA los nombres. Hay que
  # preservarlos aquí; si no, el override nombrado (p.ej. colores_series con
  # `Intervención`/`Comparación`) caería al branch posicional y asignaría el
  # color por posición en vez de por etiqueta, invirtiendo colores cuando el
  # factor está en orden distinto al del override.
  nm_user <- names(pal_user)
  pal_user <- as.character(pal_user)
  if (!is.null(nm_user)) names(pal_user) <- nm_user

  if (!is.null(names(pal_user)) && any(nzchar(names(pal_user)))) {
    names(pal_user) <- trimws(as.character(names(pal_user)))
    vals <- pal_user[levels_cat]
    miss <- is.na(vals) | !nzchar(vals)
    if (any(miss)) {
      fallback <- setdiff(base_pal, vals[!miss])
      if (!length(fallback)) {
        fallback <- scales::hue_pal(h = c(200, 360), c = 70, l = 55)(sum(miss))
      } else if (length(fallback) < sum(miss)) {
        fallback <- c(
          fallback,
          scales::hue_pal(h = c(200, 360), c = 70, l = 55)(sum(miss) - length(fallback))
        )
      }
      vals[miss] <- fallback[seq_len(sum(miss))]
    }
    return(stats::setNames(vals, levels_cat))
  }

  if (length(pal_user) < length(levels_cat)) {
    extra <- scales::hue_pal(h = c(200, 360), c = 70, l = 55)(length(levels_cat) - length(pal_user))
    pal_user <- c(pal_user, extra)
  }
  stats::setNames(pal_user[seq_along(levels_cat)], levels_cat)
}
