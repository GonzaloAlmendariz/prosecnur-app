# Brecha entre grupos en el tablero (diseño en docs/qa/diseno-graficos-de-resumen-2026-11-25.md, ficha
# "Brecha entre grupos"; decisiones del dueño del 2026-11-25: Q1, Q2 y Q4).
#
# Consulta: `brecha: true` en un bloque que se parte por un grupo (`cruce`), con medida frecuencia, múltiple o
# cruce. Las cifras de cada grupo no se calculan aquí: son las celdas del cruce del resolver
# (`.tablero_medida_cruce` y, para el indicador, `.tablero_grupos_cruce`, la agrupación por código que el
# documento declara, por ejemplo los extremos de una escala). Este archivo solo resta.
#
#   cifra         Diferencia en puntos entre los grupos (las columnas del cruce, en su orden).
#                 Dos grupos: el primero menos el segundo, con signo.
#                 Tres o cuatro: el mayor menos el menor, sin signo (`.contraste_diferencia`, la misma regla
#                 de Gráficos).
#   redondeo      se resta entre las cifras que se leen: cada porcentaje redondeado a un decimal, mitad hacia
#                 arriba (`.pulso_round_half_up`), como `graficador_dumbbell.R` y `graficos_espec_contraste.R`.
#                 Las cifras redondeadas viajan en `porcentajes` para que se escriba lo mismo que se restó.
#   escala        `porcentajes` de 0 a 100 y `puntos` en puntos porcentuales, ya redondeados. No es la escala
#                 de `celdas` (proporción de 0 a 1), y `puntos` no es la `diferencia` de una celda frente al
#                 total (`comparar_total`): por eso los nombres son otros.
#   base          la de cada grupo: el `denominador` de su celda (casos del grupo que respondieron la
#                 pregunta, con la regla de Analítica). Nivel: grupo.
#   estado        el peor de las celdas de la fila: "suprimida" si alguna lo está, "base_insuficiente" si
#                 alguna lo está, "sin_casos" si algún grupo no tiene casos (modo aviso, `sin_casos` de la
#                 celda), si no "publicable". Sin todas las cifras no hay diferencia: restar cifras
#                 publicadas no abre ningún despeje, pero completar una que falta sí.
#                 Además, grupo por grupo y por el peor caso (diseño, sección 5; decisión del lead tras la
#                 revisión metodológica del 2026-11-25), con la base de cada grupo (`denominador` de su
#                 celda): si alguno tiene menos de `suprimir` casos la fila va sin diferencia
#                 ("base_pequena_grupo"); si el más chico tiene de `suprimir` a `insuficiente` - 1, la
#                 diferencia se publica con estado "grupo_chico" (se dibuja con trama). Las dos llevan su
#                 aviso arriba (`brecha_base_pequena_grupo`, `brecha_grupo_chico`). En modo estricto esas
#                 celdas ya no son publicables, así que solo cambia el modo aviso.
#   grupos        de 2 a 4 (`TABLERO_BRECHA_GRUPOS`, pregunta 4). Con otro número no hay diferencia y el
#                 resultado lo avisa (`brecha_no_calculada`) con su causa; las cifras de los grupos se
#                 publican igual.
#
#   total         la raya del total de cada fila (`total`, de 0 a 100, redondeado a un decimal como las de los
#                 grupos): la columna Total de la misma tabla de Cruces (`.cruces_tabla_archivo`, `total$pct`),
#                 con la misma definición de las columnas de los grupos (sus códigos de fila, su peso y su
#                 corte) y sobre todos los casos del cruce. En una agrupación, la suma de las filas de sus
#                 códigos, como `.tablero_grupos_cruce`. No sale de la frecuencia suelta: con un código fuera de
#                 la lista del instrumento (un 98 sin rótulo) Frecuencias lo cuenta en la base y Cruces no.
#                 Sin múltiple agrupada (no se suman marcas). Protección: en modo aviso se publica; en modo
#                 estricto solo si la fila es publicable, la base del total llega a `insuficiente`, su n es 0
#                 o pasa de `suprimir` - 1, y lo que el total suma fuera de los grupos (casos sin grupo) en esa
#                 fila es 0 o pasa de `suprimir` - 1, para que restar los grupos no despeje una celda chica.
#                 Todos o ninguno (revisión metodológica 2, 2026-11-25): ocultar el total de una sola fila no
#                 protege nada, porque se despeja con 100 menos los visibles. En modo estricto, si una fila no
#                 pasa o si los casos fuera de los grupos en toda la columna (base del total menos la suma de
#                 las bases de los grupos) quedan entre 1 y `suprimir` - 1, ningún total de la parte se publica
#                 (`.tablero_brecha_totales_todos`).
#   códigos fuera de la lista: Cruces deja fuera de sus cifras las respuestas con un código que no está en la
#                 lista de la pregunta; Frecuencias las cuenta. Hasta que se alineen (decisión del dueño), el
#                 resultado lo avisa con cuántas son (`codigos_fuera_de_lista`, `.tablero_codigos_fuera_de_lista`).
#
# Forma: el resultado del cruce (o cada parte, con varias preguntas) trae `brecha`:
#   {grupos: [{codigo, etiqueta}], calculo: "primero_menos_segundo" | "mayor_menos_menor", sentido,
#    filas: [{codigo, etiqueta, tipo: "opcion" | "agrupacion", porcentajes, puntos, total, estado}]}
# Una fila sin código del instrumento se reconoce por su rótulo dentro de la misma tabla, como en
# `.tablero_alinear_filas`. Con varias preguntas, el resultado de arriba trae además `brecha.orden`: por cada
# fila (opción o agrupación), las claves de las partes de mayor a menor diferencia absoluta; un empate conserva
# el orden de la consulta y una parte sin diferencia va al final.

TABLERO_BRECHA_GRUPOS <- c(2L, 4L)
TABLERO_BRECHA_DECIMALES <- 1L
.TABLERO_BRECHA_MEDIDAS <- c("frecuencia", "multiple", "cruce")

#' Normaliza `brecha` de una consulta
#'
#' @param x Valor de `consulta$brecha`.
#' @param consulta La consulta ya normalizada, sin `brecha`.
#' @return `TRUE` si la pide; `NULL` si no (y la clave no se escribe).
#' @keywords internal
.tablero_norm_brecha <- function(x, consulta, bloque = NA_character_) {
  x <- .tablero_nulo(x)
  if (is.null(x)) return(NULL)
  ctx <- list(bloque = bloque)
  if (!(is.logical(x) && length(x) == 1L && !is.na(x))) {
    .tablero_falla("E_TABLERO_CONSULTA", "'brecha' de la consulta debe ser verdadero o falso.", ctx, campo = "brecha")
  }
  if (!isTRUE(x)) return(NULL)
  if (is.null(consulta$cruce) || !consulta$medida %in% .TABLERO_BRECHA_MEDIDAS) {
    .tablero_falla("E_TABLERO_CONSULTA",
      "La diferencia entre grupos necesita una pregunta que defina los grupos ('cruce') y una medida de porcentajes (frecuencia, múltiple o cruce).",
      ctx, campo = "brecha", medida = consulta$medida)
  }
  if (length(consulta$items %||% list()) || length(consulta$comparar_bases %||% list())) {
    .tablero_falla("E_TABLERO_CONSULTA",
      "La diferencia entre grupos se calcula entre los grupos de una pregunta, no en una fila de cifras ni entre bases.",
      ctx, campo = "brecha")
  }
  TRUE
}

#' Diferencia en puntos entre las cifras ya redondeadas de una fila
#'
#' @param valores Porcentajes de la fila (0 a 100) ya redondeados, uno por grupo, en el orden de los grupos.
#' @return La diferencia redondeada al mismo decimal, o NA si falta alguna cifra.
#' @keywords internal
.tablero_brecha_restar <- function(valores) {
  if (length(valores) < 2L || anyNA(valores)) return(NA_real_)
  .pulso_round_half_up(.contraste_diferencia(matrix(valores, nrow = 1L)), TABLERO_BRECHA_DECIMALES)
}

.TABLERO_BRECHA_ESTADOS <- c("suprimida", "base_insuficiente", "sin_casos", "base_pequena_grupo", "grupo_chico", "publicable")

.tablero_brecha_estado <- function(estados) .TABLERO_BRECHA_ESTADOS[[min(match(estados, .TABLERO_BRECHA_ESTADOS))]]

# Estado de una celda para la fila: el suyo o, si su grupo no tiene casos, "sin_casos".
.tablero_brecha_estado_celda <- function(c) {
  if (is.null(c)) return("suprimida")
  if (isTRUE(c$sin_casos) && identical(c$estado, "publicable")) return("sin_casos")
  as.character(c$estado)
}

# Clave de una fila dentro de una tabla: su código o, sin código, su rótulo (`.tablero_alinear_filas`).
.tablero_brecha_clave <- function(tipo, codigo, etiqueta) {
  paste0(tipo, "\001", ifelse(is.na(codigo), paste0("\001", etiqueta), codigo))
}

# Estado por la base de cada grupo (cabecera, "estado"): solo cambia una fila publicable.
.tablero_brecha_estado_por_base <- function(estado, bases, minimo) {
  if (!identical(estado, "publicable") || anyNA(bases)) return(estado)
  if (any(bases < minimo$suprimir)) return("base_pequena_grupo")
  if (any(bases < minimo$insuficiente)) return("grupo_chico")
  estado
}

# Filas de unas celdas de cruce: clave de fila (código o rótulo) y celdas por grupo.
.tablero_brecha_filas <- function(celdas, grupos, tipo, minimo = TABLERO_MINIMO_DEFECTO) {
  if (!length(celdas)) return(list())
  cod <- vapply(celdas, function(c) as.character(c$codigo %||% NA_character_), character(1))
  eti <- vapply(celdas, function(c) as.character(c$etiqueta %||% NA_character_), character(1))
  seg <- vapply(celdas, function(c) as.character(c$segmento_codigo %||% NA_character_), character(1))
  clave <- .tablero_brecha_clave(tipo, cod, eti)
  lapply(unique(clave), function(k) {
    i <- match(grupos, seg[clave == k])
    fila <- celdas[clave == k][i]
    valor <- vapply(fila, function(c) if (is.null(c)) NA_real_ else as.numeric(c$valor %||% NA_real_), numeric(1))
    bases <- vapply(fila, function(c) if (is.null(c)) NA_real_ else as.numeric(c$denominador %||% NA_real_), numeric(1))
    estado <- vapply(fila, .tablero_brecha_estado_celda, character(1))
    valores <- .pulso_round_half_up(100 * valor, TABLERO_BRECHA_DECIMALES)
    estado <- .tablero_brecha_estado_por_base(.tablero_brecha_estado(estado), bases, minimo)
    puntos <- if (estado %in% c("publicable", "grupo_chico")) .tablero_brecha_restar(valores) else NA_real_
    j <- which(clave == k)[[1]]
    list(codigo = cod[[j]], etiqueta = eti[[j]], tipo = tipo, porcentajes = as.list(valores),
         puntos = puntos, estado = estado)
  })
}

#' Brecha de un resultado de cruce
#'
#' @param res Resultado de `.tablero_calcular_consulta` con medida "cruce".
#' @return `list(brecha, avisos)`.
#' @keywords internal
.tablero_brecha_de_cruce <- function(fuente, res, segmento, minimo = TABLERO_MINIMO_DEFECTO) {
  celdas <- res$celdas %||% list()
  seg <- vapply(celdas, function(c) as.character(c$segmento_codigo %||% NA_character_), character(1))
  seg_eti <- vapply(celdas, function(c) as.character(c$segmento_etiqueta %||% NA_character_), character(1))
  cols <- !duplicated(seg) & !is.na(seg)
  grupos <- lapply(which(cols), function(i) list(codigo = seg[[i]], etiqueta = seg_eti[[i]]))
  k <- length(grupos)
  calculo <- if (k == 2L) "primero_menos_segundo" else "mayor_menos_menor"
  sentido <- if (k == 2L) sprintf("%s menos %s", grupos[[1]]$etiqueta, grupos[[2]]$etiqueta) else "El grupo mayor menos el menor"
  out <- list(grupos = grupos, calculo = calculo, sentido = sentido, filas = list())
  # Sin celdas (base suprimida o sin casos) no hay grupos: el resultado ya dice por qué.
  if (!k) return(list(brecha = out, avisos = list()))
  if (k < TABLERO_BRECHA_GRUPOS[[1]] || k > TABLERO_BRECHA_GRUPOS[[2]]) {
    return(list(brecha = out, avisos = list(list(
      codigo = "brecha_no_calculada",
      mensaje = sprintf("La diferencia entre grupos se calcula con %d a %d grupos y %s tiene %d %s: no se calcula.",
                        TABLERO_BRECHA_GRUPOS[[1]], TABLERO_BRECHA_GRUPOS[[2]], .tablero_pregunta_en_aviso(fuente, segmento), k,
                        if (k == 1L) "grupo" else "grupos"),
      variable = segmento, grupos = k))))
  }
  cod <- vapply(grupos, `[[`, "", "codigo")
  out$filas <- c(.tablero_brecha_filas(celdas, cod, "opcion", minimo),
                 .tablero_brecha_filas(res$grupos %||% list(), cod, "agrupacion", minimo))
  list(brecha = out, avisos = list())
}

#' Orden de las partes por fila: de mayor a menor diferencia absoluta
#' @keywords internal
.tablero_brecha_orden <- function(partes) {
  claves <- vapply(partes, function(p) as.character(p$clave), character(1))
  filas <- lapply(partes, function(p) p$resultado$brecha$filas %||% list())
  id_de <- function(x) .tablero_brecha_clave(x$tipo, x$codigo %||% NA_character_, x$etiqueta %||% NA_character_)
  todas <- unlist(filas, recursive = FALSE)
  ids <- vapply(todas, id_de, character(1))
  lapply(which(!duplicated(ids)), function(j) {
    dif <- vapply(filas, function(f) {
      x <- Find(function(x) identical(id_de(x), ids[[j]]), f)
      if (is.null(x)) NA_real_ else abs(as.numeric(x$puntos))
    }, numeric(1))
    o <- order(is.na(dif), -ifelse(is.na(dif), 0, dif), seq_along(dif))
    list(tipo = todas[[j]]$tipo, codigo = todas[[j]]$codigo, etiqueta = todas[[j]]$etiqueta, claves = as.list(claves[o]))
  })
}

# Columna Total de la tabla de Cruces de una pregunta, con el corte del resultado (los mismos pasos de
# `.tablero_medida_cruce`): por fila, su proporción, su n sin ponderar (casos con peso > 0) y la base.
# Con `niveles` (códigos de columnas del cruce), además `n_fuera`: por fila, los casos que no están en ninguna de esas
# columnas (sin grupo o en otra), contados como las celdas (`contar_por_opcion` con la clave de cada columna).
.tablero_brecha_total_cruces <- function(fuente, var, segmento, corte, niveles = NULL) {
  fc <- .tablero_fuente_cruces(fuente, segmento)
  data <- .tablero_filtrar(fc$data, corte)
  grano <- .cruces_grano_preparar(data, fc$repeat_design, unique(c(fc$cruzar_configurado, segmento)))
  g <- .cruces_grano_tabla(grano, var, data, fc$repeat_design, fc$notas)
  tdata <- g$data
  col_sin_peso <- ".pulso_sin_peso"
  while (col_sin_peso %in% names(tdata)) col_sin_peso <- paste0(col_sin_peso, "_")
  tb <- .cruces_tabla_archivo(
    data = tdata, var = var, CRUZAR_CON = segmento, survey = fc$ctx$survey,
    orders_list = fc$ctx$orders_list, orden = fc$orden, ordinal_lists = fc$ordinal_lists,
    dic_vars = fc$ctx$dic_vars, notas = g$notas, col_sin_peso = col_sin_peso,
    repeat_design = g$repeat_design, casos_sin_ponderar = TRUE
  )
  if (isTRUE(tb$sin_datos) || is.null(tb$total)) return(NULL)
  codigos <- as.character(tb$codes_row)
  n <- contar_por_opcion(data = tdata, var = var, codes = codigos, tp = tb$tp,
                         mask = get_pesos(tdata, "peso") > 0, weight_col = col_sin_peso)
  out <- list(codigos = codigos, etiquetas = as.character(tb$opciones), pct = as.numeric(tb$total$pct),
              n = as.integer(round(n)), base = as.integer(tb$total$casos %||% NA_integer_), multiple = identical(tb$tp, "sm"),
              fuera_de_lista = .tablero_codigos_fuera_de_lista(tdata, var, codigos, identical(tb$tp, "sm")))
  e <- tb$estratos[[segmento]]
  if (!is.null(niveles) && !is.null(e)) {
    claves <- if (identical(e$clave, "codigo")) e$codes else e$labels
    j <- match(as.character(niveles), as.character(e$codes))
    v <- as.character(tdata[[segmento]])
    dentro <- !is.na(v) & v %in% as.character(claves[j[!is.na(j)]])
    out$n_fuera <- as.integer(round(contar_por_opcion(data = tdata, var = var, codes = codigos, tp = tb$tp,
                                                      mask = !dentro & get_pesos(tdata, "peso") > 0, weight_col = col_sin_peso)))
  }
  out
}

#' Respuestas con un código que no está en la lista de la tabla de Cruces (sin ponderar, peso > 0)
#'
#' Cruces no las cuenta en ninguna cifra; Frecuencias sí (cabecera, "códigos fuera de la lista"). Una múltiple se
#' lee por sus columnas de marca: no tiene códigos sueltos que contar.
#' @keywords internal
.tablero_codigos_fuera_de_lista <- function(data, var, codigos, multiple = FALSE) {
  if (isTRUE(multiple) || !var %in% names(data)) return(0L)
  v <- trimws(as.character(data[[var]]))
  as.integer(sum(!is.na(v) & nzchar(v) & !v %in% as.character(codigos) & get_pesos(data, "peso") > 0))
}

#' Aviso de las respuestas con un código fuera de la lista
#' @keywords internal
.tablero_aviso_codigos_fuera <- function(k) {
  k <- as.integer(k)
  list(codigo = "codigos_fuera_de_lista", casos = k,
       mensaje = sprintf("%s %s con un código fuera de la lista no %s en estas cifras.", .tablero_aviso_cifra(k),
                         if (k == 1L) "respuesta" else "respuestas", if (k == 1L) "entra" else "entran"))
}

#' ¿Se publican los totales de la parte? Todos o ninguno en modo estricto (cabecera, "total")
#'
#' @param publica Lo que decide cada fila (`.tablero_brecha_total_publica`).
#' @param base_total Base del total de la columna (casos que respondieron la pregunta).
#' @param bases_grupos Base de cada grupo (casos del grupo que respondieron).
#' @keywords internal
.tablero_brecha_totales_todos <- function(publica, base_total, bases_grupos, estricta, minimo) {
  if (!estricta) return(TRUE)
  if (!length(publica) || !all(publica) || is.na(base_total) || anyNA(bases_grupos)) return(FALSE)
  fuera <- base_total - sum(bases_grupos)
  fuera <= 0 || fuera >= minimo$suprimir
}

# Base de cada grupo de un cruce: el `denominador` de cualquier celda del grupo que lo tenga.
.tablero_brecha_bases_grupos <- function(celdas, grupos) {
  vapply(grupos, function(g) {
    d <- vapply(Filter(function(c) identical(as.character(c$segmento_codigo %||% NA_character_), g), celdas),
                function(c) as.numeric(c$denominador %||% NA_real_), numeric(1))
    d <- d[!is.na(d)]
    if (length(d)) d[[1]] else NA_real_
  }, numeric(1))
}

# ¿Se publica el total de una fila? (cabecera, "total")
.tablero_brecha_total_publica <- function(f, n_total, base, n_grupos, estricta, minimo) {
  if (is.na(n_total) || is.na(base) || base <= 0) return(FALSE)
  if (!estricta) return(TRUE)
  if (!identical(f$estado, "publicable") || base < minimo$insuficiente) return(FALSE)
  if (n_total > 0 && n_total < minimo$suprimir) return(FALSE)
  if (anyNA(n_grupos)) return(FALSE)
  fuera <- n_total - sum(n_grupos)
  fuera <= 0 || fuera >= minimo$suprimir
}

# Total de cada fila (cabecera, "total").
.tablero_brecha_totales <- function(fuente, r, filas, segmento, minimo) {
  if (!length(filas)) return(filas)
  var <- as.character(unlist(r$variables))[[1]]
  tot <- .tablero_brecha_total_cruces(fuente, var, segmento, r$corte %||% list())
  estricta <- .tablero_modo(fuente, minimo)$estricta   # dashboard_tablero_modo.R
  publica <- logical(0)
  filas <- lapply(filas, function(f) {
    f$total <- NA_real_
    if (is.null(tot)) { publica <<- c(publica, FALSE); return(f) }
    if (identical(f$tipo, "agrupacion")) {
      g <- Find(function(c) identical(as.character(c$codigo), f$codigo), r$grupos %||% list())
      codigos <- as.character(unlist(g$codigos))
      if (tot$multiple || !length(codigos)) return(f)
      i <- which(tot$codigos %in% codigos)
      celdas <- Filter(function(c) identical(as.character(c$codigo), f$codigo), r$grupos %||% list())
    } else {
      i <- if (!is.na(f$codigo)) match(f$codigo, tot$codigos) else match(f$etiqueta, tot$etiquetas)
      i <- i[!is.na(i)]
      celdas <- Filter(function(c) identical(.tablero_brecha_clave("opcion", as.character(c$codigo %||% NA_character_),
                                                                  as.character(c$etiqueta %||% NA_character_)),
                                             .tablero_brecha_clave("opcion", f$codigo, f$etiqueta)), r$celdas %||% list())
    }
    if (!length(i)) { publica <<- c(publica, FALSE); return(f) }
    n_grupos <- vapply(celdas, function(c) as.numeric(c$n %||% NA_real_), numeric(1))
    ok <- .tablero_brecha_total_publica(f, sum(tot$n[i]), tot$base, n_grupos, estricta, minimo)
    publica <<- c(publica, ok)
    if (ok) f$total <- .pulso_round_half_up(100 * sum(tot$pct[i]), TABLERO_BRECHA_DECIMALES)
    f
  })
  # Todos o ninguno: un total oculto entre visibles se despeja restando (cabecera, "total").
  grupos <- unique(stats::na.omit(vapply(r$celdas %||% list(), function(c) as.character(c$segmento_codigo %||% NA_character_), character(1))))
  bases <- .tablero_brecha_bases_grupos(r$celdas %||% list(), grupos)
  if (!.tablero_brecha_totales_todos(publica, tot$base %||% NA_integer_, bases, estricta, minimo)) {
    filas <- lapply(filas, function(f) { f$total <- NA_real_; f })
  }
  attr(filas, "fuera_de_lista") <- tot$fuera_de_lista %||% 0L
  filas
}

# Avisos de las filas con un grupo chico, una vez por resultado (cabecera, "estado"). Cuántas filas va en `opciones`:
# "filas" solo viaja al paquete como `brecha.filas` (dashboard_tablero_paquete.R).
# `chicos`: los rótulos de los grupos con menos de `suprimir` casos (`suprimir`) y con menos de `insuficiente`
# (`insuficiente`) en alguna celda del bloque (`.tablero_brecha_grupos_bajo`). Cada aviso lleva los suyos en
# `etiquetas` y su umbral en `umbral`, para que el pie diga qué grupo deja la fila sin diferencia.
.tablero_brecha_avisos_grupo <- function(filas, minimo, chicos = list()) {
  estados <- vapply(filas, function(f) as.character(f$estado), character(1))
  avisos <- list()
  k <- sum(estados == "base_pequena_grupo")
  if (k) avisos[[length(avisos) + 1L]] <- list(codigo = "brecha_base_pequena_grupo", opciones = k,
    mensaje = sprintf("En %d %s un grupo tiene menos de %d casos: %s sin diferencia.", k, if (k == 1L) "fila" else "filas",
                      minimo$suprimir, if (k == 1L) "va" else "van"),
    etiquetas = as.list(unique(as.character(chicos$suprimir))), umbral = minimo$suprimir)
  k <- sum(estados == "grupo_chico")
  if (k) avisos[[length(avisos) + 1L]] <- list(codigo = "brecha_grupo_chico", opciones = k,
    mensaje = sprintf("En %d %s un grupo tiene menos de %d casos: su diferencia va con trama.", k,
                      if (k == 1L) "fila" else "filas", minimo$insuficiente),
    etiquetas = as.list(unique(setdiff(as.character(chicos$insuficiente), as.character(chicos$suprimir)))),
    umbral = minimo$insuficiente)
  avisos
}

# Rótulos de los grupos (columnas del cruce) con alguna celda de menos de `umbral` casos (su `denominador`), en el orden
# de las celdas. Sin denominador no se cuenta.
.tablero_brecha_grupos_bajo <- function(celdas, umbral) {
  chicas <- Filter(function(c) {
    b <- suppressWarnings(as.numeric(c$denominador %||% NA_real_))
    length(b) == 1L && !is.na(b) && b < umbral && !is.null(c$segmento_etiqueta)
  }, celdas)
  unique(vapply(chicas, function(c) as.character(c$segmento_etiqueta), character(1)))
}

#' Agrega la brecha a un resultado resuelto, si la consulta la pide
#'
#' @param res Resultado de `.tablero_resolver_consulta` (con partes o sin ellas).
#' @param consulta Consulta normalizada (ya segmentada).
#' @param minimo Umbrales del documento (los del resolver), para el estado por grupo y el total.
#' @keywords internal
.tablero_brecha_agregar <- function(fuente, consulta, res, minimo = TABLERO_MINIMO_DEFECTO) {
  if (!isTRUE(consulta$brecha)) return(res)
  minimo <- .tablero_minimo_normalizar(minimo)
  fuera_total <- 0L
  chicos <- list(suprimir = character(0), insuficiente = character(0))
  una <- function(r) {
    if (!identical(r$medida, "cruce")) return(r)
    celdas <- c(r$celdas %||% list(), r$grupos %||% list())
    chicos$suprimir <<- unique(c(chicos$suprimir, .tablero_brecha_grupos_bajo(celdas, minimo$suprimir)))
    chicos$insuficiente <<- unique(c(chicos$insuficiente, .tablero_brecha_grupos_bajo(celdas, minimo$insuficiente)))
    b <- .tablero_brecha_de_cruce(fuente, r, consulta$cruce, minimo)
    filas <- .tablero_brecha_totales(fuente, r, b$brecha$filas, consulta$cruce, minimo)
    fuera <- attr(filas, "fuera_de_lista") %||% 0L
    attr(filas, "fuera_de_lista") <- NULL
    b$brecha$filas <- filas
    r$brecha <- b$brecha
    fuera_total <<- fuera_total + as.integer(fuera)
    # El cruce ya avisa sus códigos fuera de la lista; la brecha publica uno solo por bloque, con todas sus preguntas.
    r$avisos <- c(Filter(function(a) !identical(a$codigo, "codigos_fuera_de_lista"), r$avisos), b$avisos)
    r
  }
  if (is.null(res$partes)) {
    res <- una(res)
    res$avisos <- c(res$avisos, .tablero_brecha_avisos_grupo(res$brecha$filas %||% list(), minimo, chicos),
                    if (fuera_total > 0L) list(.tablero_aviso_codigos_fuera(fuera_total)))
    return(res)
  }
  res$partes <- lapply(res$partes, function(p) { p$resultado <- una(p$resultado); p })
  res$brecha <- list(orden = .tablero_brecha_orden(res$partes))
  filas <- unlist(lapply(res$partes, function(p) p$resultado$brecha$filas %||% list()), recursive = FALSE)
  # Una vez por bloque, con las de todas sus preguntas.
  res$avisos <- c(res$avisos, .tablero_brecha_avisos_grupo(filas, minimo, chicos),
                  if (fuera_total > 0L) list(.tablero_aviso_codigos_fuera(fuera_total)))
  res
}
