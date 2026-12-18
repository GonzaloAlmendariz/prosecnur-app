# Red de estados de una pregunta y auditoría de despeje (decisión 1 del dueño,
# "Construir la comprobación ahora"; ADR 0151 §7).
#
# Ninguna cifra oculta puede quedar determinada por lo que se publica. Para una
# pregunta, la red reúne TODOS los estados que el tablero puede publicar de ella:
#   - el estado raíz (sin filtro del lector; con el filtro fijo de una variable no
#     declarada si lo hay, el contexto);
#   - un estado por categoría de cada eje: los filtros declarados del documento y
#     los segmentos con que el documento cruza esa pregunta;
#   - un estado por par de categorías de dos ejes: dos filtros declarados si el
#     documento permite cruzarlos, o un segmento y un filtro declarado (el cruce
#     con un filtro).
# La frecuencia con dos filtros y el cruce con un filtro salen de la MISMA red, así
# que dan el mismo estado por celda: la celda (opción c, Sexo = Hombre, Educación
# = 1) es una sola, pida quien la pida.
#
# Cómo se decide cada celda:
#   0. Estados que no se publican enteros (decisión A del dueño, dashboard_tablero_grupo_vecino.R): un estado de
#      filtro oculto en todo el tablero, y el vecino de un estado con casos pero con menos de `suprimir`
#      respuestas a la pregunta. Sus celdas y su base no se publican.
#   1. Mínimo de casos y supresión complementaria dentro de cada estado (la de
#      siempre; ninguna en el raíz, P11; ninguna en los estados exentos por P12,
#      cuyas celdas ya son la base de otro estado y no se ocultan).
#   2. Regla de filas entre estados (dashboard_tablero_entre_estados.R), sobre la
#      red entera a la vez.
#   3. Grupos y promedio con sus reglas, dentro de cada estado y entre estados.
#   4. Auditoría: se plantean como ecuaciones todas las cifras publicadas (celdas
#      visibles, base de cada estado, que las categorías de un eje suman al estado
#      padre, grupos publicados, promedio con su base y, sin peso, su suma) y se
#      busca toda celda oculta con casos que quede determinada:
#        - exacta por álgebra lineal (está en el espacio de filas de las ecuaciones,
#          `.tablero_auditoria_determinadas`);
#        - o por cotas: en el raíz sin filtro una oculta tiene de 1 a suprimir - 1
#          casos, y ninguna celda es negativa; las cotas se propagan por las
#          ecuaciones hasta que una se cierra en un solo valor.
#      Los repartos únicos de dos o más ocultas DENTRO de un estado (P13) no se
#      reabren; un grupo así ya se oculta (decisión D).
#   5. Por cada celda determinada se oculta la visible de menor n de una línea que
#      la contiene (su estado o una fila de un eje), ceros incluidos, sin tocar el
#      raíz ni los estados exentos, y se vuelve a 1. Se repite hasta que la
#      auditoría no encuentra nada. Como la reparación puede ocultar un 0, con
#      filtro una celda oculta puede valer 0: la auditoría solo le supone al lector
#      la cota de 1 a suprimir - 1 en el raíz sin filtro.
#   6. Si no converge en `TABLERO_AUDITORIA_MAX_VUELTAS` vueltas o en
#      `TABLERO_AUDITORIA_MAX_SEGUNDOS`, falla cerrado: los estados de dos
#      variables no se publican (`cerrado`, aviso `dos_variables_no_se_publica`);
#      si aun así queda algo determinado, tampoco los de un filtro.
#
# La media de una pregunta numérica usa la misma red con una celda por estado (la
# suma de la variable sobre sus casos válidos); sin peso se audita igual, con peso
# solo rigen las reglas 1 y 2.
#
# La red se calcula una vez por pregunta, contexto, ejes y documento, y se guarda
# en la memoria de la sesión (dashboard_tablero_entre_estados.R).

TABLERO_AUDITORIA_MAX_VUELTAS <- 60L
TABLERO_AUDITORIA_MAX_SEGUNDOS <- 20

# --- Estados de la red ------------------------------------------------------------------

.tablero_red_estados <- function(contexto, ejes, declarados, cruzar_dos, cats, todos_los_pares = FALSE) {
  estados <- list(contexto)
  for (a in ejes) for (k in cats[[a]]) estados[[length(estados) + 1L]] <- c(contexto, list(list(variable = a, codigo = k)))
  if (length(ejes) >= 2L) {
    for (i in seq_len(length(ejes) - 1L)) for (j in seq.int(i + 1L, length(ejes))) {
      a <- ejes[[i]]; b <- ejes[[j]]
      da <- a %in% declarados; db <- b %in% declarados
      # Dos filtros declarados con cruce doble, o un segmento con un filtro (cruce con filtro).
      if (!((da && db && (cruzar_dos || todos_los_pares)) || xor(da, db))) next
      for (x in cats[[a]]) for (y in cats[[b]]) {
        estados[[length(estados) + 1L]] <- c(contexto, list(list(variable = a, codigo = x), list(variable = b, codigo = y)))
      }
    }
  }
  estados
}

# Conteos de la pregunta en cada estado. Rápido (tabla de la base) cuando la
# pregunta es de una opción y sus filas se reconocen por código o por valor; si el
# conteo rápido del raíz no coincide con Frecuencias, todo va por Frecuencias.
.tablero_red_conteos <- function(fuente, var, tipo, estados, minimo, universo, raiz) {
  claves <- raiz$claves
  if (identical(tipo, "frecuencia")) {
    x <- as.character(fuente$data[[var]])
    w <- .peso_vec(fuente$data) > 0
    valor <- ifelse(is.na(raiz$crudo$codigos), raiz$crudo$etiquetas, raiz$crudo$codigos)
    pos <- match(x, valor)
    mascara <- function(corte) {
      m <- w
      for (p in corte) m <- m & !is.na(fuente$data[[p$variable]]) & as.character(fuente$data[[p$variable]]) %in% .tablero_corte_codigos(p)
      m
    }
    rapido <- lapply(estados, function(s) {
      m <- mascara(s) & !is.na(pos)
      n <- tabulate(pos[m], nbins = length(claves))
      list(n = as.integer(n), base = as.integer(sum(n)))
    })
    if (identical(rapido[[1]]$n, as.integer(raiz$n)) && identical(rapido[[1]]$base, as.integer(raiz$base))) return(rapido)
  }
  consulta <- .tablero_norm_consulta(list(medida = tipo, variables = list(var)))
  lapply(estados, function(s) {
    c0 <- .tablero_ee_crudo(fuente, consulta, var, s, minimo, universo)
    n <- as.integer(c0$n[match(claves, c0$claves)])
    n[is.na(n)] <- 0L
    list(n = n, base = as.integer(c0$base))
  })
}

# Media: casos válidos y suma de la variable en cada estado (sin peso).
.tablero_red_media <- function(fuente, var, estados, minimo) {
  lapply(estados, function(s) {
    d <- .tablero_filtrar(fuente$data, s)
    r <- .tablero_medida_media(fuente, d, var, minimo)
    v <- suppressWarnings(as.numeric(as.character(d[[var]])))
    ok <- !is.na(v) & .peso_vec(d) > 0
    list(n = as.integer(r$base), base = as.integer(r$base), suma = sum(v[ok]))
  })
}

# --- Líneas: estado y filas de un eje -----------------------------------------------------

# Para cada estado con ejes, por cada par suyo, el padre (sin ese par) y los hijos
# del padre por ese eje.
.tablero_red_lineas <- function(estados, contexto) {
  clave <- vapply(estados, .tablero_ee_clave_corte, "")
  propios <- lapply(estados, function(s) Filter(function(p) !p$variable %in% vapply(contexto, `[[`, "", "variable"), s))
  lineas <- list(); vistas <- character(0)
  for (i in seq_along(estados)) for (p in propios[[i]]) {
    padre <- Filter(function(q) !identical(q$variable, p$variable), estados[[i]])
    kp <- .tablero_ee_clave_corte(padre)
    id <- paste(kp, p$variable, sep = "\003")
    if (id %in% vistas || !kp %in% clave) next
    vistas <- c(vistas, id)
    hijos <- which(vapply(seq_along(estados), function(j) {
      length(estados[[j]]) == length(padre) + 1L &&
        identical(.tablero_ee_clave_corte(Filter(function(q) !identical(q$variable, p$variable), estados[[j]])), kp) &&
        p$variable %in% vapply(estados[[j]], `[[`, "", "variable")
    }, logical(1)))
    lineas[[length(lineas) + 1L]] <- list(padre = match(kp, clave), hijos = hijos, eje = p$variable)
  }
  lineas
}

# --- Auditoría ------------------------------------------------------------------------------

#' Incógnitas determinadas por un sistema lineal: las que están en el espacio de
#' filas de la matriz (su vector unitario es combinación de las ecuaciones)
#' @keywords internal
.tablero_auditoria_determinadas <- function(A) {
  if (!ncol(A)) return(logical(0))
  if (!nrow(A)) return(rep(FALSE, ncol(A)))
  N <- MASS::Null(t(A))
  if (!length(N) || !ncol(N)) return(rep(TRUE, ncol(A)))
  rowSums(N^2) < 1e-9
}

# Propaga cotas por ecuaciones sum(a_i x_i) = r. `filas` es una lista de
# list(i, a, r) sobre las incógnitas.
.tablero_auditoria_cotas <- function(filas, lo, hi, vueltas = 40L) {
  for (v in seq_len(vueltas)) {
    cambio <- FALSE
    for (f in filas) {
      if (length(f$i) < 1L) next
      bajo <- ifelse(f$a > 0, f$a * lo[f$i], f$a * hi[f$i])
      alto <- ifelse(f$a > 0, f$a * hi[f$i], f$a * lo[f$i])
      sb <- sum(bajo); sa <- sum(alto)
      for (t in seq_along(f$i)) {
        ob <- sb - bajo[[t]]; oa <- sa - alto[[t]]
        a <- f$a[[t]]
        l <- (f$r - oa) / a; h <- (f$r - ob) / a
        if (a < 0) { tmp <- l; l <- h; h <- tmp }
        j <- f$i[[t]]
        if (is.finite(l) && l > lo[[j]] + 1e-9) { lo[[j]] <- l; cambio <- TRUE }
        if (is.finite(h) && h < hi[[j]] - 1e-9) { hi[[j]] <- h; cambio <- TRUE }
      }
    }
    if (!cambio) break
  }
  list(lo = lo, hi = hi)
}

# Arma el sistema de lo publicado y devuelve las celdas ocultas con casos que
# quedan determinadas (índices en el vector de celdas), sin contar lo aceptado
# (P11 en el raíz con una sola oculta; P13 dentro de un estado).
.tablero_red_auditar <- function(red, minimo) {
  K <- red$K; S <- length(red$estados)
  n <- red$n; estado <- red$estado
  oculta <- estado == "suprimida"
  base_pub <- red$base >= minimo$suprimir & !red$cerrado & !red$oculto
  media <- identical(red$tipo, "media")
  # Variables: celdas (K x S) y bases (S); y faltantes por línea si las categorías no suman al padre.
  nv <- K * S + S
  var_celda <- function(k, s) (s - 1L) * K + k
  var_base <- function(s) K * S + s
  conocido <- rep(NA_real_, nv)
  if (media) {
    pub <- which(estado == "publicable" & !rep(red$cerrado, each = K))
    conocido[pub] <- red$suma[pub]
  } else {
    vis <- which(!oculta & !rep(red$cerrado, each = K))
    conocido[vis] <- n[vis]
  }
  conocido[K * S + which(base_pub)] <- red$base[base_pub]
  filas <- list(); extra <- 0L
  nueva <- function(idx, a, r = 0) filas[[length(filas) + 1L]] <<- list(idx = idx, a = a, r = r)
  if (!media && !identical(red$tipo, "multiple")) {
    for (s in seq_len(S)) nueva(c(var_celda(seq_len(K), s), var_base(s)), c(rep(1, K), -1))
  }
  for (l in red$lineas) {
    hijos_n <- sapply(l$hijos, function(h) red$base[[h]])
    falta <- red$base[[l$padre]] - sum(hijos_n)
    for (k in seq_len(K)) {
      idx <- c(var_celda(k, l$hijos), var_celda(k, l$padre)); a <- c(rep(1, length(l$hijos)), -1)
      vals <- if (media) red$suma else n
      if (falta != 0 || abs(sum(vals[var_celda(k, l$hijos)]) - vals[[var_celda(k, l$padre)]]) > 1e-9) {
        extra <- extra + 1L; idx <- c(idx, nv + extra); a <- c(a, 1)
      }
      nueva(idx, a)
    }
    if (!media) {
      idx <- c(var_base(l$hijos), var_base(l$padre)); a <- c(rep(1, length(l$hijos)), -1)
      if (falta != 0) { extra <- extra + 1L; idx <- c(idx, nv + extra); a <- c(a, 1) }
      nueva(idx, a)
    }
  }
  # Grupos y promedios publicados.
  for (s in seq_len(S)) {
    g <- red$grupos[[s]]
    if (!is.null(g)) for (t in seq_along(g$n)) if (g$estado[[t]] != "suprimida") {
      nueva(var_celda(g$filas[[t]], s), rep(1, length(g$filas[[t]])), g$n[[t]])
    }
    p <- red$promedios[[s]]
    if (!is.null(p) && p$estado[[1]] != "suprimida") {
      k <- red$sust
      nueva(var_celda(k, s), rep(1, length(k)), p$n[[1]])
      if (p$estado[[1]] == "publicable" && !isTRUE(red$ponderado)) {
        nueva(var_celda(k, s), red$cod_num[k], sum(red$cod_num[k] * n[var_celda(k, s)]))
      }
    }
  }
  ntot <- nv + extra
  conocido <- c(conocido, rep(NA_real_, extra))
  desconocidas <- which(is.na(conocido))
  if (!length(desconocidas)) return(integer(0))
  pos <- match(seq_len(ntot), desconocidas)
  A <- matrix(0, nrow = length(filas), ncol = length(desconocidas))
  cot <- vector("list", length(filas))
  for (r in seq_along(filas)) {
    f <- filas[[r]]
    u <- !is.na(pos[f$idx])
    rhs <- f$r - sum(f$a[!u] * conocido[f$idx[!u]])
    if (any(u)) A[r, pos[f$idx[u]]] <- A[r, pos[f$idx[u]]] + f$a[u]
    cot[[r]] <- list(i = pos[f$idx[u]], a = f$a[u], r = rhs)
  }
  A <- A[rowSums(abs(A)) > 0, , drop = FALSE]
  lineal <- .tablero_auditoria_determinadas(A)
  # Cotas.
  lo <- rep(0, length(desconocidas)); hi <- rep(Inf, length(desconocidas))
  es_celda <- desconocidas <= K * S
  s_de <- ifelse(es_celda, (desconocidas - 1L) %/% K + 1L, NA_integer_)
  if (!media) {
    # Cotas que conoce el lector: en el raíz sin filtro una oculta tiene de 1 a
    # suprimir - 1 casos. Con filtro una oculta puede valer 0 (la reparación oculta
    # también ceros), así que solo se sabe que no es negativa.
    raiz <- es_celda & s_de == 1L & !red$raiz_complementaria
    lo[raiz] <- 1
    hi[raiz] <- minimo$suprimir - 1L
    hi[!es_celda & desconocidas <= nv] <- minimo$suprimir - 1L
  }
  cotas <- .tablero_auditoria_cotas(Filter(function(f) length(f$i) > 0L, cot), lo, hi)
  por_cotas <- es_celda & ceiling(cotas$lo - 1e-9) == floor(cotas$hi + 1e-9)
  # Lo aceptado: P13 dentro de un estado (reparto único de sus ocultas por su base).
  p13 <- function(s) {
    if (media || !base_pub[[s]]) return(FALSE)
    ii <- var_celda(seq_len(K), s)
    k <- sum(oculta[ii]); r <- red$base[[s]] - sum(n[ii][!oculta[ii]])
    k >= 2L && (r == k || r == k * (minimo$suprimir - 1L))
  }
  cand <- which(es_celda & (lineal | por_cotas))
  out <- integer(0)
  ocultas_raiz <- sum(oculta[var_celda(seq_len(K), 1L)] & n[var_celda(seq_len(K), 1L)] > 0)
  for (j in cand) {
    v <- desconocidas[[j]]; s <- s_de[[j]]
    if (red$cerrado[[s]]) next
    # Estado exento (P12): sus celdas ya son la base de otro estado publicado; lo que
    # quede por debajo del mínimo es la deuda abierta de las categorías chicas de un filtro.
    if (s != 1L && !red$aplica[[s]]) next
    if (!(if (media) estado[[v]] == "suprimida" && n[[v]] > 0 else n[[v]] > 0)) next
    if (s == 1L && ocultas_raiz <= 1L) next                   # P11: la del raíz ya se despeja de su tabla
    if (!lineal[[j]] && p13(s)) next                          # P13: reparto único dentro del estado
    out <- c(out, v)
  }
  unique(out)
}

# --- Decisión ----------------------------------------------------------------------------

# Reglas 1 a 3 sobre la red: estados de celdas, grupos y promedios.
.tablero_red_reglas <- function(red, minimo, fuente, var, grupos_decl) {
  K <- red$K; S <- length(red$estados)
  n <- red$n
  intra <- list(); padres <- list()
  for (s in seq_len(S)) {
    if (red$aplica[[s]] && !red$tipo %in% c("multiple", "media")) {
      intra[[length(intra) + 1L]] <- list(idx = (s - 1L) * K + seq_len(K), total = red$base[[s]])
    }
  }
  for (l in red$lineas) for (k in seq_len(K)) {
    padres[[length(padres) + 1L]] <- list(idx = (l$hijos - 1L) * K + k, padre = (l$padre - 1L) * K + k)
  }
  fijo <- rep(!red$aplica | seq_len(S) == 1L, each = K)
  estado <- red$estado
  repeat {
    cambio <- FALSE
    for (g in intra) {
      extra <- .tablero_complementaria_grupo(g$idx, estado, n, g$total, minimo)
      if (!is.na(extra) && !fijo[[extra]]) { estado[[extra]] <- "suprimida"; cambio <- TRUE }
    }
    for (p in padres) {
      # Cuenta la fila entera; solo oculta fuera del raíz y de los estados exentos.
      con <- p$idx[n[p$idx] > 0]
      if (!length(con)) next
      ocultas <- sum(estado[con] == "suprimida")
      visibles <- con[estado[con] != "suprimida" & !fijo[con]]
      necesita <- if (estado[[p$padre]] != "suprimida") ocultas == 1L else ocultas == 0L
      if (necesita && length(visibles)) {
        estado[[visibles[which.min(n[visibles])]]] <- "suprimida"; cambio <- TRUE
      }
    }
    if (!cambio) break
  }
  red$estado <- estado
  # Grupos y promedios: dentro de cada estado y entre estados.
  red$grupos <- lapply(seq_len(S), function(s) {
    if (!length(grupos_decl) || identical(red$tipo, "media")) return(NULL)
    i <- (s - 1L) * K + seq_len(K)
    cr <- list(codigos = red$codigos, etiquetas = red$etiquetas, n = n[i], base = red$base[[s]])
    .tablero_ee_grupos_de_estado(fuente, var, grupos_decl, cr, estado[i], minimo)
  })
  red$promedios <- lapply(seq_len(S), function(s) {
    if (is.null(red$entran)) return(NULL)
    i <- (s - 1L) * K + seq_len(K)
    x <- tryCatch(.tablero_promedio_celda(red$codigos, n[i], rep(0, K), estado[i], red$entran, minimo, var),
                  api_error = function(e) NULL)
    if (is.null(x)) return(NULL)
    list(claves = NA_character_, n = x$n, valor = NA_real_, estado = x$estado, protege = x$protege)
  })
  for (campo in c("grupos", "promedios")) red <- .tablero_red_unidades_cruzadas(red, campo)
  for (s in which(red$cerrado)) {
    i <- (s - 1L) * K + seq_len(K)
    red$estado[i] <- "suprimida"
    if (!is.null(red$grupos[[s]])) red$grupos[[s]]$estado[] <- "suprimida"
    if (!is.null(red$promedios[[s]])) red$promedios[[s]]$estado[] <- "suprimida"
  }
  red
}

# Regla de filas entre estados para grupos o promedios de la red.
.tablero_red_unidades_cruzadas <- function(red, campo) {
  u <- red[[campo]]
  if (all(vapply(u, is.null, logical(1)))) return(red)
  largo <- vapply(u, function(x) length(x$n %||% integer(0)), integer(1))
  off <- c(0L, cumsum(largo))[seq_along(u)]
  n <- unlist(lapply(u, `[[`, "n")); estado <- unlist(lapply(u, `[[`, "estado"))
  padres <- list()
  for (l in red$lineas) {
    m <- largo[[l$padre]]
    if (!m || any(largo[l$hijos] != m)) next
    for (t in seq_len(m)) padres[[length(padres) + 1L]] <- list(idx = off[l$hijos] + t, visible = estado[[off[[l$padre]] + t]] != "suprimida",
                                                                 padre = off[[l$padre]] + t)
  }
  repeat {
    cambio <- FALSE
    for (p in padres) {
      extra <- .tablero_ee_regla_padre(p$idx, estado, n, estado[[p$padre]] != "suprimida")
      if (!is.na(extra) && extra > largo[[1]]) { estado[[extra]] <- "suprimida"; cambio <- TRUE }
    }
    if (!cambio) break
  }
  for (s in seq_along(u)) if (largo[[s]]) {
    i <- off[[s]] + seq_len(largo[[s]])
    nuevo <- estado[i]
    u[[s]]$protege <- u[[s]]$protege | (nuevo == "suprimida" & u[[s]]$estado != "suprimida")
    u[[s]]$estado <- nuevo
  }
  red[[campo]] <- u
  red
}

# Celda a ocultar para que la determinada deje de estarlo: la visible de menor n en
# una línea que la contiene (su estado o una fila de un eje), fuera del raíz y de
# los estados exentos.
.tablero_red_reparar <- function(red, v) {
  K <- red$K
  s <- (v - 1L) %/% K + 1L; k <- (v - 1L) %% K + 1L
  cand <- (s - 1L) * K + seq_len(K)
  for (l in red$lineas) {
    if (s %in% l$hijos) cand <- c(cand, (l$hijos - 1L) * K + k)
    if (identical(s, l$padre)) cand <- c(cand, (l$hijos - 1L) * K + k)
  }
  # La de menor n, ceros incluidos: ocultar un 0 cuesta menos que ocultar una cifra.
  elegir <- function(cand) {
    cand <- unique(cand)
    st <- (cand - 1L) %/% K + 1L
    cand <- cand[red$estado[cand] != "suprimida" & st != 1L & red$aplica[st] & !red$cerrado[st]]
    if (!length(cand)) NA_integer_ else cand[which.min(red$n[cand])]
  }
  x <- elegir(cand)
  if (!is.na(x)) return(x)
  # Si su estado y sus filas ya están ocultos: el padre de esas filas (fuera del raíz)
  # y las líneas que pasan por las celdas ocultas de ellas.
  mas <- integer(0)
  for (u in cand[red$estado[cand] == "suprimida"]) {
    su <- (u - 1L) %/% K + 1L; ku <- (u - 1L) %% K + 1L
    for (l in red$lineas) {
      if (su %in% l$hijos) mas <- c(mas, (l$padre - 1L) * K + ku, (l$hijos - 1L) * K + ku)
      if (identical(su, l$padre)) mas <- c(mas, (l$hijos - 1L) * K + ku)
    }
    mas <- c(mas, (su - 1L) * K + seq_len(K))
  }
  elegir(mas)
}

#' Red de estados de una pregunta, decidida y auditada
#'
#' @param tipo "frecuencia", "multiple" o "media".
#' @param ejes Variables de los ejes (filtros declarados y segmentos), sin la propia.
#' @return Lista: `estados` (cortes), `claves` (filas), y por estado sus celdas
#'   (`estado_de(s)`), grupos y promedios; `convergio` y `cerrado`.
#' @keywords internal
.tablero_red <- function(fuente, var, tipo, contexto, ejes, minimo, filtros, grupos_decl, todos_los_pares = FALSE) {
  declarados <- .tablero_filtros_normalizar(filtros)$variables
  cats <- lapply(stats::setNames(ejes, ejes), function(v) .tablero_ee_categorias(fuente, v))
  estados <- .tablero_red_estados(contexto, ejes, declarados, .tablero_filtros_normalizar(filtros)$cruzar_dos, cats,
                                  todos_los_pares)
  red <- list(tipo = tipo, estados = estados, ponderado = isTRUE(fuente$ponderado))
  if (identical(tipo, "media")) {
    m <- .tablero_red_media(fuente, var, estados, minimo)
    red$K <- 1L; red$claves <- "media"; red$codigos <- "media"; red$etiquetas <- "Promedio"
    red$n <- vapply(m, `[[`, integer(1), "n"); red$base <- red$n; red$suma <- vapply(m, `[[`, numeric(1), "suma")
    red$entran <- NULL
  } else {
    consulta <- .tablero_norm_consulta(list(medida = tipo, variables = list(var)))
    universo <- .tablero_universo(fuente, consulta, minimo, filtros)
    raiz <- .tablero_ee_crudo(fuente, consulta, var, contexto, minimo, universo)
    conteos <- .tablero_red_conteos(fuente, var, tipo, estados, minimo, universo, raiz)
    red$K <- length(raiz$claves); red$claves <- raiz$claves
    red$codigos <- raiz$crudo$codigos; red$etiquetas <- raiz$crudo$etiquetas
    red$n <- unlist(lapply(conteos, `[[`, "n")); red$base <- vapply(conteos, `[[`, integer(1), "base")
    # Promedio solo si la lista es una escala confirmada y sus códigos sirven.
    red$entran <- if (identical(tipo, "frecuencia") && .tablero_escala_confirmada(fuente, .tablero_lista_de(fuente, var))) {
      tryCatch(.tablero_promedio_codigos(fuente, var)$entran, api_error = function(e) NULL)
    } else NULL
    if (!is.null(red$entran)) {
      red$sust <- which(!is.na(red$codigos) & red$codigos %in% red$entran)
      red$cod_num <- suppressWarnings(as.numeric(red$codigos))
    }
  }
  S <- length(estados)
  red$aplica <- vapply(seq_len(S), function(s) s > 1L && .tablero_complementaria_aplica(var, estados[[s]], filtros), logical(1))
  red$raiz_complementaria <- length(contexto) > 0L && .tablero_complementaria_aplica(var, contexto, filtros)
  if (red$raiz_complementaria) red$aplica[[1]] <- TRUE
  red$lineas <- .tablero_red_lineas(estados, contexto)
  red$cerrado <- rep(FALSE, S)
  red$estado <- .tablero_estado_celdas(red$n, rep(red$base, each = red$K), minimo)
  inicial <- red$estado
  # Estados que no se publican enteros, antes de las reglas de celdas (dashboard_tablero_grupo_vecino.R).
  red <- .tablero_red_estados_ocultos(red, fuente, filtros, minimo, contexto, var)
  inicio <- Sys.time()
  red$vueltas <- 0L; red$convergio <- FALSE
  pares <- vapply(estados, function(s) length(s) - length(contexto) == 2L, logical(1))
  for (intento in 1:3) {
    repeat {
      red <- .tablero_red_reglas(red, minimo, fuente, var, grupos_decl)
      det <- .tablero_red_auditar(red, minimo)
      red$vueltas <- red$vueltas + 1L
      if (!length(det)) { red$convergio <- TRUE; break }
      if (red$vueltas >= TABLERO_AUDITORIA_MAX_VUELTAS ||
          as.numeric(difftime(Sys.time(), inicio, units = "secs")) > TABLERO_AUDITORIA_MAX_SEGUNDOS) break
      ocultar <- unique(stats::na.omit(vapply(det, function(v) .tablero_red_reparar(red, v), integer(1))))
      if (!length(ocultar)) break
      red$estado[ocultar] <- "suprimida"
    }
    if (red$convergio) break
    # Falla cerrado: primero los estados de dos variables, después todos los filtrados.
    red$cerrado <- if (intento == 1L) pares else seq_len(S) > 1L
  }
  if (!red$convergio) red$cerrado <- seq_len(S) > 1L
  red$protege <- red$estado == "suprimida" & inicial != "suprimida"
  red$clave_estado <- vapply(estados, .tablero_ee_clave_corte, "")
  red
}

#' Lo que la red decide para un estado
#' @keywords internal
.tablero_red_estado <- function(red, corte) {
  s <- match(.tablero_ee_clave_corte(corte), red$clave_estado)
  if (is.na(s)) return(NULL)
  i <- (s - 1L) * red$K + seq_len(red$K)
  list(s = s, claves = red$claves, n = red$n[i], base = red$base[[s]], estado = red$estado[i], protege = red$protege[i],
       grupos = red$grupos[[s]], promedios = red$promedios[[s]], cerrado = red$cerrado[[s]],
       oculto = isTRUE(red$oculto[[s]]))
}

# Ejes de la red para una pregunta: los filtros declarados y los segmentos con que el
# documento (o esta consulta) la cruza, sin la propia pregunta ni el contexto.
.tablero_red_ejes <- function(fuente, var, filtros, contexto, segmento = NULL) {
  declarados <- .tablero_filtros_normalizar(filtros)$variables
  segs <- unique(c(unlist(fuente$segmentos[[var]] %||% character(0)), segmento))
  setdiff(unique(c(declarados, segs)), c(var, vapply(contexto, `[[`, "", "variable")))
}

#' Red de la pregunta de una consulta, en la memoria de la sesión
#' @keywords internal
.tablero_red_de <- function(fuente, var, tipo, contexto, minimo, filtros, grupos_decl, segmento = NULL,
                            todos_los_pares = FALSE) {
  ejes <- .tablero_red_ejes(fuente, var, filtros, contexto, segmento)
  if (!length(ejes)) return(NULL)
  memoria <- .tablero_ee_memoria(fuente)
  clave <- paste0("red:", digest::digest(list(var, tipo, .tablero_ee_clave_corte(contexto), sort(ejes), minimo, filtros,
                                              grupos_decl, .tablero_escala_confirmada(fuente, .tablero_lista_de(fuente, var)),
                                              todos_los_pares),
                                         algo = "xxhash64"))
  if (is.environment(memoria) && !is.null(memoria[[clave]])) return(memoria[[clave]])
  red <- .tablero_red(fuente, var, tipo, contexto, ejes, minimo, filtros, grupos_decl, todos_los_pares)
  if (is.environment(memoria)) assign(clave, red, envir = memoria)
  red
}

# Tipo de la pregunta en la red: múltiple o de una opción.
.tablero_red_tipo <- function(fuente, var) {
  det <- .freq_deteccion_variable(fuente$data, var, fuente$survey, NULL, fuente$orders_list)
  if (identical(det$tipo, "sm")) "multiple" else "frecuencia"
}

#' Estado publicado de una cifra según la red de su pregunta, o NULL si no hay red
#'
#' Frecuencia, múltiple, cruce (cada columna es el estado con su segmento) y media.
#' Un estado que la red no tiene (por ejemplo dos filtros declarados sin cruce doble,
#' uno fijo) la rehace con todos los pares.
#' @keywords internal
.tablero_red_resolver <- function(fuente, consulta, var, corte, minimo, filtros, universo, grupos_decl) {
  medida <- consulta$medida
  segmento <- if (identical(medida, "cruce")) consulta$cruce else NULL
  if (!is.null(segmento) && segmento %in% vapply(corte, `[[`, "", "variable")) return(NULL)
  declarados <- .tablero_filtros_normalizar(filtros)$variables
  if (var %in% vapply(corte, `[[`, "", "variable")) return(NULL)
  ejes_posibles <- unique(c(declarados, unlist(fuente$segmentos[[var]] %||% character(0)), segmento))
  contexto <- Filter(function(p) !p$variable %in% ejes_posibles, corte)
  tipo <- if (identical(medida, "media")) "media" else .tablero_red_tipo(fuente, var)
  if (!identical(medida, "media") && !identical(medida, "cruce") && !identical(medida, tipo)) return(NULL)
  if (identical(medida, "cruce")) {
    fc <- .tablero_fuente_cruces(fuente, segmento)
    # La red cuenta sobre la base analítica: si Cruces tiene otras filas, otro grano
    # (base hija de repeats) o un segmento de la base madre, el cruce sigue con su
    # regla dentro del estado (con filtro, `.tablero_exigir_cruces_mismas_filas` ya
    # exige las mismas filas).
    if (!identical(nrow(fc$data), nrow(fuente$data)) || !is.null(fc$repeat_design) ||
        !segmento %in% names(fuente$data)) return(NULL)
  }
  g <- if (identical(tipo, "frecuencia")) grupos_decl else list()
  cortes_pedidos <- if (is.null(segmento)) list(corte) else
    lapply(.tablero_ee_categorias(fuente, segmento), function(k) c(corte, list(list(variable = segmento, codigo = k))))
  red <- .tablero_red_de(fuente, var, tipo, contexto, minimo, filtros, g, segmento)
  if (is.null(red)) return(NULL)
  falta <- function(r) any(vapply(cortes_pedidos, function(cp) is.null(.tablero_red_estado(r, cp)), logical(1)))
  if (falta(red)) {
    red <- .tablero_red_de(fuente, var, tipo, contexto, minimo, filtros, g, segmento, todos_los_pares = TRUE)
    if (falta(red)) return(NULL)
  }
  c0 <- .tablero_ee_crudo(fuente, consulta, var, corte, minimo, universo)
  if (is.null(segmento)) {
    st <- .tablero_red_estado(red, corte)
    j <- match(c0$claves, st$claves)
    estado <- ifelse(is.na(j), "suprimida", st$estado[j])
    protege <- ifelse(is.na(j), TRUE, st$protege[j])
    pr <- st$promedios
    # El valor del promedio sale de la tabla del estado pedido (con su peso); el estado, de la red.
    if (!is.null(pr)) pr$valor <- .tablero_red_valor_promedio(c0$crudo, estado, red$entran, minimo, var)
    return(list(crudo = c0$crudo, base = c0$base, avisos = c0$avisos, claves = c0$claves, n = c0$n,
                estado = estado, protege = protege, grupos = st$grupos, promedios = pr,
                cerrado = isTRUE(st$cerrado), oculto = isTRUE(st$oculto), red = TRUE))
  }
  cr <- c0$crudo
  estado <- rep("suprimida", length(c0$n)); protege <- rep(TRUE, length(c0$n)); cerrado <- FALSE
  fila <- .tablero_ee_clave_fila(cr$codigos %||% character(0), cr$etiquetas %||% character(0))
  promedios <- list(claves = character(0), n = integer(0), valor = numeric(0), estado = character(0), protege = logical(0))
  # Grupos de cada columna: los del estado de la red (dashboard_tablero_agrupaciones.R los lee).
  grupos_col <- list()
  for (cp in cortes_pedidos) {
    seg <- cp[[length(cp)]]$codigo
    st <- .tablero_red_estado(red, cp)
    cerrado <- cerrado || isTRUE(st$cerrado)
    if (!is.null(st$grupos)) grupos_col[[seg]] <- st$grupos
    i <- which(cr$segmento_codigo == seg)
    j <- match(fila[i], st$claves)
    estado[i] <- ifelse(is.na(j), "suprimida", st$estado[j])
    protege[i] <- ifelse(is.na(j), TRUE, st$protege[j])
    if (!is.null(st$promedios)) {
      cr_col <- list(codigos = cr$codigos[i], n = cr$n[i], pct = cr$pct[i])
      promedios$claves <- c(promedios$claves, seg); promedios$n <- c(promedios$n, st$promedios$n)
      promedios$valor <- c(promedios$valor, .tablero_red_valor_promedio(cr_col, estado[i], red$entran, minimo, var))
      promedios$estado <- c(promedios$estado, st$promedios$estado)
      promedios$protege <- c(promedios$protege, st$promedios$protege)
    }
  }
  list(crudo = cr, base = c0$base, avisos = c0$avisos, claves = c0$claves, n = c0$n, estado = estado, protege = protege,
       grupos = if (length(grupos_col)) list(columnas = grupos_col) else NULL,
       promedios = if (length(promedios$claves)) promedios else NULL, cerrado = cerrado,
       oculto = isTRUE(.tablero_red_estado(red, corte)$oculto), red = TRUE)
}

# Valor del promedio de una tabla (frecuencia o columna de un cruce), con sus
# proporciones ponderadas: la misma cuenta de `.tablero_promedio_celda`.
.tablero_red_valor_promedio <- function(cr, estado, entran, minimo, var) {
  if (is.null(entran) || !length(cr$n %||% integer(0))) return(NA_real_)
  .tablero_promedio_celda(cr$codigos, cr$n, cr$pct, estado, entran, minimo, var)$valor
}
