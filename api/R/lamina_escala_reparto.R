# =============================================================================
# lamina_escala_reparto.R — el reparto del alto de una lámina de escala, decidido una sola vez
# =============================================================================
#
# Vale para toda lámina de escala a lámina entera: una batería de afirmaciones, afirmaciones por públicos y varios bloques
# apilados (multilista). Una lámina son bloques; un bloque son temas; un tema son barras. La misma función mide si algo
# cabe (para partir la lámina) y dice dónde se dibuja: no hay una medida para decidir y otra para dibujar.
#
# Normas, en orden de prioridad (ADR 0164; los valores viven en `ppt.composicion.reparto` del estándar):
#   1. Nada se pierde ni se pisa: todas las barras y todas las cifras, sin tocar la leyenda ni el texto vecino.
#   2. La barra tiene el grosor que le toca por el número de barras de su lámina (1.30 o 1.12 cm). Un texto largo no la adelgaza.
#   3. La letra no se achica para que algo quepa.
#   4. Cuando falta alto cede el aire, todo a la vez y en la misma proporción, hasta su mínimo; la separación entre
#      afirmaciones de varios públicos no cede. La cifra que no cabe en su tramo pierde la guía y baja junto a su barra.
#   5. Si ni así cabe, la lámina se parte: dos afirmaciones apretadas van en dos láminas.
#   6. La separación es la misma entre todas las barras de la lámina, salvo que así no quepa. Cuando sobra alto, el aire se
#      reparte parejo hasta un tope y el conjunto queda centrado.
# Un ajuste del proyecto (`grosor_piso_cm`) puede pedir barras más gruesas, nunca más delgadas que el mínimo.

#' Valor del reparto en el estándar
#' @keywords internal
.std_rep <- function(...) .std_comp("reparto", ...)

#' Grosor de barra de una lámina de escala (in) por su número de barras
#'
#' Es el único lugar que lo decide: dos láminas con las mismas barras miden lo mismo en todo el informe.
#' @keywords internal
.lam_reparto_grosor <- function(nb) {
  tabla <- .std_rep("grosor_cm"); g <- tabla[[length(tabla)]]$cm
  for (t in tabla) if (nb <= t$barras_hasta) { g <- t$cm; break }
  max(g / 2.54, .std_piso_escala_in())
}

#' Grosor que le toca a una lámina por sus bloques (in)
#'
#' Una sola afirmación comparada entre ocho o nueve públicos va en una lámina con la barra de `publicos` (Gonzalo,
#' 2026-12-20: "Hasta 9 en una lámina"): es la única excepción al mínimo y está declarada en el estándar.
#' @keywords internal
.lam_reparto_grosor_de <- function(bloques) {
  temas <- unlist(lapply(bloques, `[[`, "temas"), recursive = FALSE); nb <- sum(vapply(temas, `[[`, 0, "nf"))
  if (length(temas) == 1L && nb >= .std_rep("publicos", "desde")) .std_rep("publicos", "cm") / 2.54 else .lam_reparto_grosor(nb)
}

# De la cima de la línea a la base de la letra, en cuerpos (Arial).
.LAM_ASCENSO <- 0.905

#' Aire mínimo sobre una barra cuya cifra chica va pegada a ella, sin guía (in): la cifra y su margen arriba y abajo
#' @keywords internal
.lam_reparto_chica_min <- function() 2 * .std_rep("cifra_chica", "margen") + 0.72 * .std_pt("cifra_fuera") / 72

#' Cuánto baja la cifra chica hacia su barra y si lleva guía, según el aire que hay sobre la barra
#'
#' La cifra se lee con su barra: su tinta nunca queda más cerca de la barra de arriba que de la suya. Con el aire de
#' `con_guia` baja lo justo para quedar a la misma distancia de las dos y conserva la guía; quitarla queda para cuando no hay
#' lugar (Gonzalo, 2026-12-22: solo en casos extremos). Sin guía, la base de la cifra queda a `margen` de su barra sea cual
#' sea su letra: con nueve públicos va a 9 pt y, con el lugar pensado para 12, quedaba más cerca de la barra de arriba.
#' @param aire Alto libre sobre la barra (in).
#' @return `list(baja, guia)`: pulgadas que baja la cifra y si lleva guía.
#' @keywords internal
.lam_cifra_chica_lugar <- function(aire) {
  pt <- .std_pt("cifra_fuera"); margen <- .std_rep("cifra_chica", "margen")
  if (aire < .std_rep("cifra_chica", "con_guia") - 1e-6)
    return(list(baja = margen + .LAM_ASCENSO * (.std_valor("ppt", "tipografia", "cifra_fuera") - pt) / 72, guia = FALSE))
  base <- 0.23 - .LAM_ASCENSO * pt / 72   # de la barra a la base de la letra, con la caja a 0.28 in y su margen de 0.05
  list(baja = max(0, min(base - margen, (2 * base + 0.72 * pt / 72 - aire) / 2)), guia = TRUE)
}

#' Compone una lámina de escala: la `y` de cada pieza con un grosor y un nivel de aire dados
#'
#' @param bloques Lista de `list(titulo_alto, con_box, rotulo_dentro, temas, leyenda_filas)`. `temas`: lista de
#'   `list(hn, nf, chica, lab)`: alto del enunciado, número de barras, si cada barra lleva una cifra chica encima y el
#'   paso mínimo que piden los textos al lado de la barra. `leyenda_filas`: filas de la leyenda propia del bloque, 0 si la
#'   lámina lleva una sola.
#' @param y0 Donde empieza el primer enunciado. @param g Grosor de barra (in).
#' @param s Nivel de aire: 1 el preferido, 0 el mínimo.
#' @param parejo Cuánto se iguala la separación: 2, toda (también entre enunciados de distinto alto); 1, si una barra pide
#'   aire por su cifra chica lo llevan todas; 0, cada una con lo suyo.
#' @param dentro,entre Aire de más entre las barras de un tema y entre temas (cuando sobra alto).
#' @param junta Separación mínima entre la última barra de un tema y la primera del siguiente. Con `parejo = 2` se calcula sola:
#'   la mayor que pide la lámina, para que un enunciado de más líneas no separe unas barras más que otras. Si así no cabe, la
#'   fija `.lam_reparto_decidir` con el alto que sobre.
#' @param firme `TRUE`: entre temas de varias barras la separación no baja de `entre_temas_visible` ni la de sus enunciados de
#'   `entre_textos_visible`, aunque el resto del aire ceda.
#' @return `list(bloques, fin, separaciones)`; cada bloque con `y_titulo`, `y_base` (referencia del rótulo de la columna),
#'   `y_leyenda` y `temas` (`y`, `alto`, `barras`, `aire`: el que queda sobre cada barra).
#' @keywords internal
.lam_reparto_componer <- function(bloques, y0, g, s = 1, parejo = 2, dentro = 0, entre = 0, junta = NULL, firme = FALSE) {
  if (parejo >= 2 && is.null(junta)) {
    libre <- .lam_reparto_componer(bloques, y0, g, s, parejo, dentro, entre, junta = 0, firme)
    if (length(libre$separaciones) < 2L) return(libre)
    junta <- max(libre$separaciones) - entre
  }
  v <- function(x) x$minimo + s * (x$preferido - x$minimo)
  ch <- list(preferido = .std_rep("cifra_chica", "preferido"), minimo = .lam_reparto_chica_min())
  aire_chica <- v(ch); aire_barras <- v(.std_rep("entre_barras")); aire_temas <- v(.std_rep("entre_temas"))
  aire_textos <- v(.std_rep("entre_textos")); y <- y0; sep <- numeric(0); out <- list(); fondo <- NA_real_; fondo_txt <- NA_real_
  alguna <- parejo >= 1 && any(unlist(lapply(bloques, function(B) lapply(B$temas, `[[`, "chica"))))
  for (b in seq_along(bloques)) {
    B <- bloques[[b]]; r <- list(y_titulo = y)
    continua <- b > 1L && B$titulo_alto <= 0 && bloques[[b - 1L]]$leyenda_filas == 0L   # sin título propio, sigue al de arriba como otro tema
    if (B$titulo_alto > 0) y <- y + B$titulo_alto + (if (B$con_box) v(.std_rep("bajo_titulo_con_box")) else v(.std_rep("bajo_titulo")))
    r$y_base <- y; r$temas <- list()
    for (i in seq_along(B$temas)) {
      t <- B$temas[[i]]; nf <- t$nf
      pide <- vapply(seq_len(nf), function(j) max(if (t$chica[j] || alguna) aire_chica else aire_barras, t$lab - g), 0)   # aire que pide cada barra encima
      int <- if (nf > 1L) pide[-1L] + dentro else numeric(0)
      alto_b <- nf * g + sum(int); alto <- max(t$hn, alto_b); hueco <- (alto - alto_b) / 2
      if (i == 1L && !continua) {   # la primera barra bajo el título o el rótulo de la columna
        y <- y + max(0, v(.std_rep(if (t$chica[1]) "primera_con_chica" else "primera")) - hueco)
      } else {
        previo <- if (i > 1L) B$temas[[i - 1L]] else bloques[[b - 1L]]$temas[[length(bloques[[b - 1L]]$temas)]]
        varias <- nf > 1L || previo$nf > 1L   # con varias barras por tema, los temas se separan más que sus barras
        d <- max(pide[1], aire_barras + (if (varias) aire_temas else v(.std_rep("entre_barras_sueltas"))), if (varias && length(int)) max(int) + aire_temas else 0, if (varias && firme) .std_rep("entre_temas_visible") else 0)
        y <- max(fondo_txt + max(aire_textos, if (varias && firme) .std_rep("entre_textos_visible") else 0), fondo + max(d, junta) - hueco) + entre
        sep <- c(sep, y + hueco - fondo)
      }
      yb <- y + hueco + c(0, cumsum(g + int))
      r$temas[[i]] <- list(y = y, alto = alto, barras = yb, aire = c(if (is.na(fondo) || (i == 1L && !continua)) yb[1] - r$y_base + 0.36 - .std_rep("primera_con_chica", "preferido") else yb[1] - fondo, int))
      fondo <- yb[nf] + g; fondo_txt <- y + alto; y <- fondo_txt
    }
    if (b < length(bloques)) {
      if (B$leyenda_filas > 0L) { r$y_leyenda <- y + v(.std_rep("sobre_leyenda")); y <- r$y_leyenda + 0.3 * B$leyenda_filas }
      y_sig <- y + v(.std_rep("entre_bloques")) + entre
      if (bloques[[b + 1L]]$titulo_alto > 0 || B$leyenda_filas > 0L) y <- y_sig
    }
    out[[b]] <- r
  }
  list(bloques = out, fin = y, separaciones = sep)
}

#' Decide el reparto de una lámina de escala
#'
#' @param piso_leyenda La `y` más baja a la que puede ir la leyenda. @param comprime `FALSE`: el aire no cede (`evitar_cont`
#'   apagado en el informe) y la lámina se parte antes.
#' @return `list(cabe, g, s, parejo, y_leyenda, alto, bloques)`.
#' @keywords internal
.lam_reparto_decidir <- function(bloques, y0, piso_leyenda, comprime = TRUE) {
  ley <- .std_rep("sobre_leyenda"); sobre <- function(s) ley$minimo + s * (ley$preferido - ley$minimo)
  firme <- TRUE
  alto <- function(g, s, ...) .lam_reparto_componer(bloques, y0, g, s, ..., firme = firme)$fin + sobre(s) - y0
  disp <- piso_leyenda - y0; tol <- 1e-6; s_min <- if (isTRUE(comprime)) 0 else 1
  g <- .lam_reparto_grosor_de(bloques); entra <- function() alto(g, s_min, parejo = 0) <= disp + tol
  cabe <- entra()
  if (!cabe) { firme <- FALSE; if (!entra()) g <- min(g, .std_piso_escala_in()) }   # la lámina se parte; lo que no se puede partir se dibuja con lo que hay
  parejo <- 0; for (k in 2:1) if (alto(g, s_min, k) <= disp + tol) { parejo <- k; break }   # la misma separación entre todas las barras, si cabe
  s <- 1; dentro <- 0; entre <- 0; dy <- 0; junta <- NULL
  if (!entra()) s <- 0 else if (alto(g, 1, parejo) > disp + tol) {   # falta alto: cede todo el aire en la misma proporción
    lo <- s_min; hi <- 1
    for (k in 1:30) { m <- (lo + hi) / 2; if (alto(g, m, parejo) <= disp) lo <- m else hi <- m }
    s <- lo
  } else {   # sobra alto: aire parejo arriba, entre temas y abajo, con tope; el conjunto queda centrado
    sobra <- disp - alto(g, 1, parejo); temas <- unlist(lapply(bloques, `[[`, "temas"), recursive = FALSE); n <- length(temas)
    base <- .lam_reparto_componer(bloques, y0, g, 1, parejo, firme = firme)
    if (parejo < 2 && length(base$separaciones) > 1L) {   # no caben todas iguales: el sobrante iguala primero las más juntas
      lo <- 0; hi <- max(base$separaciones)
      for (k in 1:30) { m <- (lo + hi) / 2; if (alto(g, 1, parejo, junta = m) <= disp) lo <- m else hi <- m }
      junta <- lo; base <- .lam_reparto_componer(bloques, y0, g, 1, parejo, junta = junta, firme = firme); sobra <- disp - alto(g, 1, parejo, junta = junta)
    }
    if (n == 1L && temas[[1]]$nf > 1L) {
      int <- diff(base$bloques[[1]]$temas[[1]]$barras) - g
      dentro <- max(0, min(sobra / (temas[[1]]$nf - 1L), .std_rep("entre_barras_tope") - max(int)))
    } else if (n > 1L) {
      entre <- max(0, min(sobra / (n + 1L), .std_rep("entre_temas_tope") - max(base$separaciones, 0)))
    }
    dy <- max(0, (disp - alto(g, 1, parejo, dentro, entre, junta)) / 2)
  }
  r <- .lam_reparto_componer(bloques, y0 + dy, g, s, parejo, dentro, entre, junta, firme)
  list(cabe = cabe, g = g, s = s, parejo = parejo, y0 = y0 + dy, alto = alto(g, 1, parejo), bloques = r$bloques, fin = r$fin,
       y_leyenda = min(piso_leyenda, r$fin + sobre(s)))
}

#' Parte una lista en el menor número de láminas; entre las particiones de ese tamaño, la de altos más parejos
#'
#' Los elementos son atómicos y no se reordenan.
#' @param x Lista (premisas o bloques). @param cabe,alto Funciones de una sublista de `x`.
#' @keywords internal
.lam_reparto_partir <- function(x, cabe, alto) {
  n <- length(x)
  if (n <= 1L || cabe(x)) return(list(x))
  memo <- new.env(parent = emptyenv())
  tramo <- function(i, j) {
    k <- paste(i, j); if (is.null(memo[[k]])) { p <- x[i:j]; memo[[k]] <- list(cabe = i == j || cabe(p), alto = alto(p)) }
    memo[[k]]
  }
  for (k in 2:n) {
    if (choose(n - 1L, k - 1L) > 5e4) break
    mejor <- NULL; mejor_v <- Inf
    for (cs in utils::combn(n - 1L, k - 1L, simplify = FALSE)) {
      ini <- c(1L, cs + 1L); fin <- c(cs, n); tr <- vector("list", k); ok <- TRUE
      for (q in seq_len(k)) { tr[[q]] <- tramo(ini[q], fin[q]); if (!tr[[q]]$cabe) { ok <- FALSE; break } }
      if (!ok) next
      a <- vapply(tr, `[[`, 0, "alto"); d <- max(a) - min(a)
      if (d < mejor_v - 1e-9) { mejor_v <- d; mejor <- Map(function(i, j) x[i:j], ini, fin) }
    }
    if (!is.null(mejor)) return(unname(mejor))
  }
  out <- list(); i <- 1L   # listas muy largas: se llena cada lámina hasta donde cabe
  while (i <= n) { j <- i; while (j < n && tramo(i, j + 1L)$cabe) j <- j + 1L; out[[length(out) + 1L]] <- x[i:j]; i <- j + 1L }
  out
}
