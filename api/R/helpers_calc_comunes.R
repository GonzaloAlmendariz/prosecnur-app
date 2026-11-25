# =============================================================================
# Helpers comunes de cálculo muestral y micro-helpers compartidos del paquete
# =============================================================================
#
# Funciones puras compartidas entre el calculador (`calc_muestra_engine.R`) y
# cualquier otro consumidor de fórmulas estadísticas básicas. No dependen de
# Plumber, sesión ni I/O — sólo aritmética y validación.
#
# Fuente canónica: outputs/fuentes_metodologicas/00_COMPENDIO_METODOLOGICO_PULSO.md §2.

# ---------------------------------------------------------------------------
# Operador null-coalescing canónico del paquete
# ---------------------------------------------------------------------------
#
# Semántica: cae al default cuando `a` es NULL O un escalar NA. Es EXACTAMENTE
# la variante que ganaba históricamente en el namespace (la última en orden de
# collation vivía en `validacion_rule_factory.R`); consolidarla aquí no cambia
# comportamiento. No redefinir `%||%` a nivel top-level en otros archivos del
# paquete: esas copias quedan muertas (la última en collation pisa a las demás)
# y solo confunden sobre qué semántica aplica.
#
# Divergencias deliberadas que NO se fusionan aquí (cubren solo NULL, sin NA):
# las redefiniciones locales dentro de funciones de render (`graficador_*.R`,
# `reporte_plan_ppt.R`, `reporte_plan_word.R`, `reporte_spss.R`,
# `construir_plantilla_ppt.R`, `indicador_dimensiones.R`, `reporte_ficha_tecnica.R`,
# `reporte_filter_helpers.R`) usan `if (!is.null(x)) x else y`; borrarlas les
# cambiaría el manejo de NA escalar en pleno render, así que se quedan locales.
# El `%||%` de la casa: NULL y el NA escalar caen al defecto.
#
# `is.list(a)` NO es un adorno. Para un data frame `length()` es el numero de
# COLUMNAS, asi que un data frame de una sola columna entraba en la rama del NA
# escalar y `is.na(a)` devolvia una matriz — `&&` recibia un vector y abortaba
# con «invalid argument type». Las bases reales tienen decenas de columnas y
# nunca lo tocaban; un fixture de prueba con una si.
#
# La regla es la misma de siempre —solo el NA de longitud uno cuenta como
# ausencia— y las listas quedan fuera porque una lista vacia o de un elemento es
# un valor, no un hueco.
`%||%` <- function(a, b) {
  if (is.null(a)) return(b)
  if (!is.list(a) && length(a) == 1L && is.na(a)) return(b)
  a
}

# ---------------------------------------------------------------------------
# Redondeo de la casa: el 0,5 SIEMPRE sube
# ---------------------------------------------------------------------------
#
# `round()` de R redondea al entero PAR ante un empate (`round(12.5) == 12`,
# `round(13.5) == 14`) y el `sprintf` de C hace exactamente lo mismo, así que
# el mismo 0,5 subía o bajaba según la paridad del vecino. En un solo gráfico
# de los informes ACRD Ingeniería convivían 87,5 % → 88 % y 12,5 % → 12 %: no
# hay regla que el lector pueda seguir.
#
# La familia de dimensiones ya redondeaba hacia arriba con un helper propio,
# duplicado en `indicador_dimensiones_shared.R` e `interactivo_dimensiones.R`.
# Ésta es la única implementación del paquete; aquellos delegan aquí.
#
# `.pulso_fmt_half_up()` existe porque cambiar sólo las llamadas a `round()`
# no basta: `sprintf("%.1f", x)` redondea al par por su cuenta, y
# `format(x, nsmall = d)` iguala los decimales de TODO el vector (con
# `nsmall = 1`, `c(12.5, 3.25)` sale como "12.50" "3.25"). El formateo va
# elemento por elemento sobre el valor ya redondeado.
#
# La mitad se decide sobre `round(x * s, 6)` y no sobre `x * s` crudo: un
# porcentaje que es una mitad exacta casi nunca lo es en binario. 114 de 400 es
# 28.5 %, pero `114 / 400 * 100` vale 28.499999999999996 y `floor(x + 0.5)` lo
# dejaba en 28, mientras 210 de 400 (52.5 exacto) subía a 53 en el mismo
# gráfico. Seis decimales absorben ese error de representación y no mueven
# ninguna cifra que no sea una mitad: para confundirse haría falta un valor a
# menos de 0.0000005 de la mitad, que ningún conteo de encuesta produce.

#' @keywords internal
.pulso_round_half_up <- function(x, digits = 0L) {
  s <- 10^as.integer(digits)
  u <- round(x * s, 6)
  out <- ifelse(
    is.na(x),
    NA_real_,
    ifelse(u >= 0, floor(u + 0.5), ceiling(u - 0.5)) / s
  )
  as.numeric(out)
}

#' @keywords internal
.pulso_fmt_half_up <- function(x, digits = 0L) {
  digits <- suppressWarnings(as.integer(digits)[1])
  if (!is.finite(digits) || digits < 0L) digits <- 0L
  x <- suppressWarnings(as.numeric(x))
  if (!length(x)) return(character(0))
  out <- formatC(.pulso_round_half_up(x, digits), format = "f", digits = digits)
  # Un valor ausente no tiene etiqueta. Devolver "NA" pintaba literalmente
  # «NA%» sobre el gráfico (y sobre los breaks fuera de rango de un eje).
  out[!is.finite(x)] <- NA_character_
  out
}

#' @keywords internal
.pulso_fmt_pct_half_up <- function(x, digits = 0L, escala = 100, sufijo = "%") {
  x <- suppressWarnings(as.numeric(x))
  if (!length(x)) return(character(0))
  out <- paste0(.pulso_fmt_half_up(x * escala, digits), sufijo)
  out[!is.finite(x)] <- NA_character_
  out
}

# ---------------------------------------------------------------------------
# Fórmula clásica de tamaño muestral con FPC y deff
# ---------------------------------------------------------------------------

#' Calcula el tamaño muestral n para una proporción con efecto de diseño.
#'
#' Fórmula clásica con corrección por población finita:
#'
#'   n = (N · z² · p · q · deff) / ((N - 1) · e² + z² · p · q · deff)
#'
#' Cuando N → ∞ se reduce a `n = z² · p · q · deff / e²`.
#'
#' @param N Tamaño del universo (puede ser Inf).
#' @param p Proporción esperada (default 0.5).
#' @param z Valor crítico normal (default 1.96 para 95%).
#' @param e Margen de error (entre 0 y 1).
#' @param deff Efecto del diseño (≥ 1).
#' @return Entero — tamaño muestral redondeado hacia arriba.
calc_n_muestra <- function(N, p = 0.5, z = 1.96, e, deff = 1) {
  if (any(is.na(c(N, p, z, e, deff)))) {
    stop_api(400, "E_CALC_PARAMS",
             "Parámetros del cálculo no pueden ser NA.")
  }
  if (e <= 0 || e >= 1) {
    stop_api(400, "E_CALC_ERROR_RANGO",
             sprintf("El margen de error debe estar en (0, 1), recibido: %s", e))
  }
  if (p < 0 || p > 1) {
    stop_api(400, "E_CALC_P_RANGO",
             sprintf("La proporción p debe estar en [0, 1], recibida: %s", p))
  }
  if (deff < 1) {
    stop_api(400, "E_CALC_DEFF_RANGO",
             sprintf("deff debe ser ≥ 1, recibido: %s", deff))
  }

  q <- 1 - p
  num <- z^2 * p * q * deff
  if (is.infinite(N) || N <= 0) {
    n <- num / e^2
  } else {
    n <- (N * num) / ((N - 1) * e^2 + num)
  }
  as.integer(ceiling(n))
}

#' Inversa de calc_n_muestra: calcula el margen de error real alcanzado por un n dado.
#'
#' @param n Tamaño muestral logrado.
#' @param N Tamaño del universo.
#' @param p Proporción esperada.
#' @param z Valor crítico.
#' @param deff Efecto de diseño.
#' @return Margen de error e (entre 0 y 1) o NA si n inválido.
calc_e_desde_n_muestra <- function(n, N, p = 0.5, z = 1.96, deff = 1) {
  if (is.na(n) || n <= 0) return(NA_real_)
  q <- 1 - p
  num <- z^2 * p * q * deff * pmax(N - n, 0)
  den <- n * pmax(N - 1, 1)
  if (den <= 0) return(NA_real_)
  sqrt(num / den)
}

# ---------------------------------------------------------------------------
# Distribución proporcional con cuadratura
# ---------------------------------------------------------------------------

#' Distribuye un total proporcionalmente a una columna de pesos.
#'
#' Reparto por mayor resto (Hamilton): piso de cada cuota cruda y las
#' unidades sobrantes a los mayores decimales, empates por el orden de
#' entrada. La suma cierra exacta y ninguna categoría con peso queda en cero
#' por arrastrar el residuo de otra (research H01; decisión de Gonzalo del
#' 2026-09-24, P1 del loop de Cálculo de muestra).
#'
#' Hasta esa decisión, «cuadratura» hacía ceiling y cargaba el residuo entero
#' en la categoría mayor —5 sobre (100,1×6) daba 0,1,1,1,1,1,1: suma 6 y la
#' del 94 % en cero— y «round_residuo_controlado» hacía round() con el residuo
#' también a la mayor. Ambos nombres se aceptan y hoy significan mayor resto;
#' sobre hsvg2026 el cambio no movió ninguna cifra (delta medido, docs/qa/
#' goal-calc-muestra-paridad-aulas-2026-09-23.md).
#'
#' @param n_total Tamaño total a distribuir.
#' @param pesos Vector numérico con pesos relativos (típicamente N por categoría).
#' @param redondeo `"cuadratura"` o `"round_residuo_controlado"` (ambos mayor
#'   resto) o `"arriba"` (ceiling de cada cuota, sin cuadrar la suma).
#' @return Vector entero con asignación por categoría.
distribuir_proporcional_pesos <- function(n_total, pesos, redondeo = "cuadratura") {
  if (length(pesos) == 0L) return(integer())
  pesos <- suppressWarnings(as.numeric(pesos))
  pesos[!is.finite(pesos) | pesos < 0] <- 0
  total_peso <- sum(pesos)
  if (total_peso <= 0) return(rep(0L, length(pesos)))
  # En double: n·peso pasa de 2^31 con marcos de millones.
  crudo <- as.numeric(n_total) * pesos / total_peso
  if (identical(redondeo, "arriba")) return(as.integer(ceiling(crudo)))
  reparto_mayor_resto(crudo, n_total)
}

#' Redondea cuotas crudas a enteros que suman exactamente `n_total`: piso de
#' cada una y las unidades que faltan a los mayores decimales (empates por
#' orden de entrada).
reparto_mayor_resto <- function(crudo, n_total) {
  base <- floor(crudo)
  faltan <- as.integer(round(as.numeric(n_total) - sum(base)))
  if (faltan > 0L) {
    orden <- order(-(crudo - base), seq_along(crudo))
    idx <- orden[seq_len(min(faltan, length(crudo)))]
    base[idx] <- base[idx] + 1
  }
  as.integer(base)
}

# ---------------------------------------------------------------------------
# Helpers de coerción y validación de inputs
# ---------------------------------------------------------------------------
#
# Nota de consolidación (unidad 5.3): `.monitoreo_scalar` delega en `calc_str`
# (comportamiento idéntico). Los demás coercers de monitoreo NO se fusionan
# porque divergen a propósito: `.monitoreo_num`/`.monitoreo_int` toman el
# primer elemento de vectores (calc_num/calc_int devuelven default si
# length != 1), y `.monitoreo_bool` acepta "si"/"sí" y devuelve FALSE ante
# strings no reconocidos (calc_bool solo tokens en inglés y devuelve default).
#
# Misma regla para los coercers de aulas (`calc_muestra_aulas.R`): los
# `.cm_aulas_scalar/num/int/bool` NO son duplicados de `calc_str/calc_num/...`
# y NO se fusionan. Divergen a propósito: `.cm_aulas_scalar` recorta espacios
# con trimws y toma el primer elemento de vectores (calc_str no recorta);
# `.cm_aulas_num`/`.cm_aulas_int` también toman el primer elemento y rechazan
# no-finitos (calc_num/calc_int devuelven default ante length != 1 y validan
# rango min/max); `.cm_aulas_bool` acepta "si"/"s" vía clave normalizada y
# devuelve FALSE ante strings no reconocidos (calc_bool solo tokens en inglés
# y devuelve el default). Regla práctica: input HTTP de routers → `calc_*`;
# celdas sucias de Excel / marcos de aulas → `.cm_aulas_*`.

#' Coerce a número con default si inválido o fuera de rango.
calc_num <- function(x, default, min = -Inf, max = Inf) {
  v <- suppressWarnings(as.numeric(x))
  if (length(v) != 1L || is.na(v) || v < min || v > max) return(default)
  v
}

#' Coerce a string con default si NA o NULL.
calc_str <- function(x, default = "") {
  if (is.null(x)) return(default)
  v <- as.character(x)[1]
  if (is.na(v)) return(default)
  v
}

#' Coerce a enum (string dentro de opciones).
calc_enum <- function(x, opts, default) {
  v <- calc_str(x, default)
  if (!(v %in% opts)) return(default)
  v
}

#' Coerce a entero con default si inválido.
calc_int <- function(x, default, min = -.Machine$integer.max, max = .Machine$integer.max) {
  v <- suppressWarnings(as.integer(x))
  if (length(v) != 1L || is.na(v) || v < min || v > max) return(default)
  v
}

#' Coerce a booleano: acepta TRUE/FALSE, "true"/"false", 0/1.
calc_bool <- function(x, default = FALSE) {
  if (is.null(x)) return(default)
  v <- x[[1]]
  if (is.logical(v)) return(as.logical(v))
  if (is.numeric(v)) return(as.logical(v))
  s <- tolower(as.character(v))
  if (s %in% c("true", "t", "yes", "y", "1")) return(TRUE)
  if (s %in% c("false", "f", "no", "n", "0")) return(FALSE)
  default
}

# Reparto por resto mayor: convierte proporciones de UNA fila en unidades
# enteras que suman exactamente 100 % a la resolución pedida.
#
# Vive aquí porque tiene dos clientes que no pueden discrepar: la etiqueta, que
# rotula el resultado, y el piso de ancho de las categorías en cero, que decide
# a quién se lo aplica. Si cada uno decidiera por su cuenta qué redondea a cero,
# habría segmentos rotulados «0 %» sin piso y segmentos con piso rotulados
# «1 %», que es justo la incoherencia que el piso viene a evitar.
.pulso_pct_unidades_exactas <- function(p, dec = 0) {
  dec <- suppressWarnings(as.integer(dec)[1])
  if (!is.finite(dec) || dec < 0) dec <- 0L
  p <- suppressWarnings(as.numeric(p))
  p[is.na(p) | !is.finite(p)] <- 0

  s <- sum(p)
  if (s <= 0) return(rep.int(0L, length(p)))
  p <- p / s

  target_units <- as.integer(100L * 10^dec)
  x_units <- p * target_units
  base <- floor(x_units)
  resto <- target_units - sum(base)

  if (resto > 0L) {
    frac <- x_units - base
    idx <- order(frac, decreasing = TRUE)
    base[idx[seq_len(resto)]] <- base[idx[seq_len(resto)]] + 1L
  }
  as.integer(base)
}

# Porcentaje de un segmento apilado, en unidades enteras del reparto por resto
# mayor. `dec` es la resolución pedida: 0 -> unidades de 1 %, 1 -> de 0,1 %.
#
# La regla que justifica esta función: un segmento que llega al rotulado
# EXISTE —los de valor cero no se dibujan—, así que `units == 0` solo puede
# significar que redondea a cero. Escribir «0 %» sobre una barra visible es
# información falsa: dice que no hay nada donde hay 0,4 %. Se declara como lo
# que es, con la resolución que se pidió.
#
# Vive aquí y no dentro del graficador porque allí era una closure y no había
# forma de verificarla sin renderizar; los asserts contra el objeto ggplot de
# un canvas no ven estas etiquetas y pasaban en verde sin medir nada.
.pulso_fmt_pct_unidades <- function(units, dec = 0) {
  dec <- suppressWarnings(as.integer(dec)[1])
  if (!is.finite(dec) || dec < 0) dec <- 0L
  escala <- 10^dec
  units <- suppressWarnings(as.numeric(units))

  # Se escribe «0%», no «<1%». El «<1%» era una notación que no existe en el
  # entregable: el analista pega esa cifra en un informe y tiene que explicar un
  # símbolo que nadie usa. Lo que aquel apaño protegía —que no se lea «cero»
  # donde sí hay gente— lo resuelve ahora el interruptor de categorías en cero,
  # que hace visible el segmento y permite poner la cuenta al lado.
  paste0(format(units / escala, nsmall = dec, trim = TRUE,
                scientific = FALSE), "%")
}

# ---------------------------------------------------------------------------
# Método de redondeo de porcentajes — la decisión, en un solo sitio
# ---------------------------------------------------------------------------
#
# Antes de esto el motor no tenía UN método: tenía tres, escritos a mano dentro
# de cada familia y sin forma de elegirlos. Barras apiladas repartía por resto
# mayor; agrupadas, categóricas, numéricas e histograma usaban la regla de la
# casa; y divergentes, lollipop, dumbbell, puntos comparativos y serie temporal
# llamaban a `round()` de R, que redondea AL PAR —12,5 % baja a 12 % mientras
# 87,5 % sube a 88 % en el mismo gráfico—. El bug del par ya estaba diagnosticado
# en `graficador_barras_agrupadas.R` y era la razón de ser de
# `.pulso_round_half_up`, pero el arreglo nunca se propagó.
#
# La consecuencia práctica la trajo la revisión de ACRD CONTA (2026-08-14): 64
# celdas del PPT que no cuadraban con el SPSS. Ninguna era un error de dato —las
# bases, las N y las frecuencias coincidían—; eran los métodos discrepando entre
# sí. Ver `docs/qa/checklist-redondeo-decimales-2026-08-14.md`.
#
# Los dos métodos y lo que garantiza cada uno:
#
#   - `estandar`: cada cifra se redondea sola, el 0,5 sube. Es lo que hacen SPSS
#     y Excel, así que cualquiera con la base llega al mismo número, y la cifra
#     de una categoría no depende de las demás. A cambio, las cifras impresas
#     pueden sumar 99 % o 101 %. Es el default de fábrica.
#   - `reparto`: reparto por resto mayor. Las cifras impresas suman exactamente
#     100 %. A cambio, una cifra puede alejarse de su valor real y —el costo
#     serio— dos categorías con el MISMO dato pueden salir rotuladas distinto,
#     porque el desempate lo decide el orden de la lista. Solo tiene sentido
#     donde las categorías cierran a 100: en una batería de respuesta múltiple o
#     una serie temporal no hay resto que repartir.

#' Métodos válidos de redondeo de porcentajes.
#' @keywords internal
.PULSO_PCT_METODOS <- c("estandar", "reparto")

#' Normaliza el nombre del método, tolerando alias de planes guardados.
#'
#' Los alias existen porque el campo se persiste en el `.pulso` y un plan
#' escrito por una versión anterior —o a mano— no tiene por qué usar el nombre
#' canónico. Ante cualquier cosa que no se reconozca cae en `estandar`, que es
#' el default declarado: un método inválido no puede volverse un error de render
#' a mitad de un mazo.
#'
#' @param metodo Nombre del método, o `NULL`.
#' @return `"estandar"` o `"reparto"`.
#' @keywords internal
.pulso_pct_metodo <- function(metodo = NULL) {
  m <- suppressWarnings(as.character(metodo)[1])
  if (is.null(m) || is.na(m)) return("estandar")
  m <- tolower(trimws(m))
  if (!nzchar(m)) return("estandar")
  if (m %in% .PULSO_PCT_METODOS) return(m)
  if (m %in% c("resto_mayor", "resto-mayor", "restomayor", "hare",
               "exacto", "reparto_100", "suma_100", "unidades_exactas")) {
    return("reparto")
  }
  if (m %in% c("half_up", "half-up", "halfup", "clasico", "clásico",
               "comercial", "escolar", "simple", "aritmetico", "aritmético")) {
    return("estandar")
  }
  "estandar"
}

#' Porcentajes de UNA fila en unidades enteras, según el método pedido.
#'
#' Devuelve la misma escala que `.pulso_pct_unidades_exactas()` —unidades de
#' `10^-dec` por ciento, o sea 413 para 41,3 % con `dec = 1`— para que ambos
#' métodos sean intercambiables en el punto de uso y `.pulso_fmt_pct_unidades()`
#' pueda formatear cualquiera de los dos sin saber cuál corrió.
#'
#' Con `metodo = "estandar"` la suma puede no dar 100: es la propiedad del
#' método, no un defecto. Quien necesite el cierre exacto pide `"reparto"`.
#'
#' @param p Proporciones o frecuencias de una fila. Se normalizan a suma 1.
#' @param dec Resolución pedida: 0 → unidades de 1 %, 1 → de 0,1 %.
#' @param metodo `"estandar"` (default) o `"reparto"`.
#' @return Entero del mismo largo que `p`.
#' @keywords internal
.pulso_pct_unidades <- function(p, dec = 0, metodo = "estandar") {
  metodo <- .pulso_pct_metodo(metodo)
  if (identical(metodo, "reparto")) return(.pulso_pct_unidades_exactas(p, dec))

  dec <- suppressWarnings(as.integer(dec)[1])
  if (!is.finite(dec) || dec < 0) dec <- 0L
  p <- suppressWarnings(as.numeric(p))
  p[is.na(p) | !is.finite(p)] <- 0

  s <- sum(p)
  if (s <= 0) return(rep.int(0L, length(p)))

  # El redondeo va sobre las unidades enteras y no sobre el porcentaje seguido
  # de una multiplicación: `round_half_up(41.28, 1) * 10` arrastra el error
  # binario de 412.79999… y puede caer al entero de abajo.
  as.integer(.pulso_round_half_up(p / s * 100 * 10^dec, 0))
}

#' Etiquetas de porcentaje de UNA fila, ya formateadas.
#'
#' Atajo para el caso común: unidades por el método pedido y su texto. Se
#' devuelve también `units` porque quien decide el ancho de un segmento —o si
#' se dibuja— necesita preguntar exactamente lo mismo que la etiqueta responde;
#' cuando cada uno lo calculaba por su cuenta aparecían segmentos rotulados 0 %
#' junto a segmentos con piso rotulados 1 %.
#'
#' @inheritParams .pulso_pct_unidades
#' @return Lista con `units` (entero) y `labels` (carácter).
#' @keywords internal
.pulso_pct_etiquetas <- function(p, dec = 0, metodo = "estandar") {
  units <- .pulso_pct_unidades(p, dec = dec, metodo = metodo)
  list(units = units, labels = .pulso_fmt_pct_unidades(units, dec))
}

#' Clasifica un valor de sexo en `"F"` / `"M"`, o `NA` si no es ninguno.
#'
#' **«Mujer» empieza por eme.** Tres sitios del motor se hacían su propia
#' clasificación y dos de ellas miraban la primera letra
#' (`substr(k, 1, 1) %in% c("F", "M")`), así que un padrón que etiquete
#' «Mujer»/«Hombre» —o «MUJER», o «Masculino»— metía **todas las mujeres en la
#' cuenta de hombres**, sin un solo aviso y con los totales por facultad
#' cuadrando. El tercero comparaba contra los literales y las descartaba en
#' silencio, dejando la facultad en cero.
#'
#' No es hipotético: `sex_top_1` sale del padrón de la universidad **tal cual**
#' —la regla de la casa es no normalizar lo que viene de la DTI— y
#' `audit_reference.R` mapea `"1" = "Mujer", "2" = "Hombre"`. Que HSVG2026
#' traiga `F`/`M` es una propiedad de ESE archivo, no del formato.
#'
#' El criterio es el mismo que el `sexSeriesKind` del frontend: **pertenencia
#' exacta primero, subcadena después**, para que `"M"` a secas siga siendo
#' hombre y `"Mujer"` sea mujer. Lo que no se reconoce devuelve `NA` y quien
#' llame decide; nunca cae a un sexo por descarte.
#'
#' @param x Vector de valores de sexo tal como vienen del dato.
#' @return Vector carácter de la misma longitud con `"F"`, `"M"` o `NA`.
#' @keywords internal
.pulso_sexo_fm <- function(x) {
  k <- tolower(trimws(as.character(x)))
  k <- gsub("[^a-z]", "", iconv(k, to = "ASCII//TRANSLIT", sub = ""))
  fem <- c("f", "fem", "femenino", "femenina", "female", "mujer", "mujeres", "m2")
  masc <- c("m", "masc", "masculino", "masculina", "male", "hombre", "hombres",
            "varon", "varones", "h")
  out <- rep(NA_character_, length(k))
  # Pertenencia exacta antes que subcadena: al revés, "m" caería en el
  # `grepl("mujer")` de nadie pero "mujer" sí casa un `grepl("m")`, que es
  # exactamente el error que esto viene a cerrar.
  out[k %in% fem] <- "F"
  out[k %in% masc] <- "M"
  # El `grepl` va sobre `k` ENTERO, no sobre `k[pend]`: cruzar un vector
  # recortado con una mascara de longitud completa recicla en silencio y la
  # clasificacion sale corrida. Lo cazo el test de los valores desconocidos.
  pend <- is.na(out) & nzchar(k)
  out[pend & grepl("mujer|femenin|female", k)] <- "F"
  pend <- is.na(out) & nzchar(k)
  out[pend & grepl("hombre|masculin|varon", k)] <- "M"
  out
}

# Rellena con ceros a la izquierda un código de texto (ubigeo, zona, manzana) hasta `ancho`.
# `sprintf("%06s", x)` no sirve: el flag 0 con %s depende de la libc. macOS rellena con ceros y glibc (Linux) y
# Windows rellenan con espacios, así que "70101" quedaba " 70101" y Callao (0701) desaparecía de todo filtro por
# prefijo fuera de una Mac (CI de 0.10.0). Conserva la semántica de macOS: no recorta lo que ya es más largo y NA
# se lee como "NA", igual que sprintf.
.pulso_ceros_izq <- function(ancho, x) {
  x <- as.character(x)
  x[is.na(x)] <- "NA"
  falta <- pmax(0L, as.integer(ancho) - nchar(x, type = "chars"))
  paste0(strrep("0", falta), x)
}
