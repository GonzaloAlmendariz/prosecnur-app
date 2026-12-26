# Ficha técnica del estudio: la función única (ADR 0020, ADR 0151 §6).
#
# Compone, en solo lectura, los datos de la ficha técnica desde los módulos que
# los producen. Cada dato es una pieza `{valor, fuente, declarado, definicion}`:
#
#   valor       el dato (escalar o lista; las proporciones van entre 0 y 1).
#   fuente      de dónde sale: "ficha_estudio" (Ficha del estudio del Home),
#               "calculo" (Cálculo de muestra), "hojas_ruta", "monitoreo",
#               "analitica" (ficha de Analítica escrita a mano) o "dato" (se
#               calcula sobre la base).
#   declarado   FALSE cuando la app eligió el valor en lugar de una persona (tipo
#               deducido de los módulos, campo leído de la fecha de Monitoreo,
#               universo tomado del marco de Cálculo o de Hojas de ruta): se publica, y el editor lo
#               marca para que el analista lo confirme. Las cifras que se
#               calculan sobre la base van TRUE: no hay nada que confirmar.
#   definicion  qué es la cifra: denominador, base y nivel, en una frase.
#
# Lo que no se puede componer no entra a `piezas`: va a `faltan` como
# `{pieza, motivo}`, con la causa. Nada se inventa ni se descarta en silencio.
#
# Piezas y regla (orden de prioridad de izquierda a derecha):
#
#   casos             casos con peso > 0 de la base analítica, con el universo de
#                     análisis aplicado (`.frecuencias_base_con_peso`, la del
#                     conteo de casos del tablero). Nivel: la base.
#   filas             nrow de la base analítica. Solo trazabilidad: no se publica.
#   tipo              declarado en la Ficha del estudio > deducido
#                     (`.planner_deducir_perfiles`, el que fija los modos).
#   campo             ventana declarada > mínimo y máximo de la fecha de Monitoreo
#                     (`monitoreo_config$date_var`) sobre los casos que cuentan.
#                     Si una fecha no se puede leer, no hay campo (no se recorta).
#                     Las fechas con barras se leen con un solo orden de día y mes
#                     para toda la columna; si admite los dos, no hay campo
#                     (`.estudio_ficha_leer_fechas`).
#   universo          declarado por Cálculo (`calc_muestra_representatividad`, no
#                     inferido) > marco de Cálculo si es un único número > 0 (dos
#                     componentes con marcos distintos no se suman) > texto de la
#                     ficha de Analítica > población del marco de Hojas de ruta
#                     (`frame_poblacion`, un único número > 0; deducida).
#   n_programado      encuestas programadas de Hojas de ruta > muestra objetivo de
#                     Cálculo. Un 0 o un NA nunca se publica.
#   precision_prevista margen que Hojas de ruta prevé con sus N encuestas
#                     programadas. No es un margen del estudio: va con su n y
#                     con el nivel de confianza que usó Hojas de ruta.
#   margen_diseno     el `e` de Cálculo de muestra, por componente con su nombre.
#   confianza         `z` de Cálculo > `confidence_level` de Hojas de ruta.
#   margen_logrado    z * sqrt(p(1-p) / n_eff), p = 0.5, con corrección por
#                     población finita sqrt((N - n) / (N - 1)) si el universo es
#                     un número conocido; n = casos, n_eff = n efectivo de los
#                     pesos (o casos sin ponderación). Sale de
#                     `calc_e_desde_n_muestra` con deff = n / n_eff.
#   ponderacion       `.frecuencias_preview_ponderacion`: estado, modo, columna,
#                     n efectivo y `deff_pesos`.
#   deff_pesos        efecto de diseño de los pesos (Kish, 1 + CV²).
#   deff_diseno       efecto de diseño supuesto en Cálculo, por componente. Nunca
#                     comparte nombre con `deff_pesos`.
#
# Multibase: casos, filas, campo deducido, ponderación, deff de los pesos y
# margen logrado son de la base pedida; lo demás es del estudio (sesión).

ESTUDIO_FICHA_FUENTES <- c("ficha_estudio", "calculo", "hojas_ruta", "monitoreo", "analitica", "dato")

# p del margen logrado: el caso más desfavorable.
.ESTUDIO_FICHA_P <- 0.5

# Texto no vacío o NULL.
.estudio_ficha_texto <- function(x) {
  v <- trimws(as.character(x %||% "")[1])
  if (is.na(v) || !nzchar(v)) NULL else v
}

# Número finito o NULL.
.estudio_ficha_numero <- function(x) {
  v <- suppressWarnings(as.numeric(gsub(",", "", as.character(x %||% NA_character_)))[1])
  if (length(v) && is.finite(v)) v else NULL
}

# Número finito mayor que 0, o NULL (un 0 programado no es un dato).
.estudio_ficha_positivo <- function(x) {
  v <- .estudio_ficha_numero(x)
  if (!is.null(v) && v > 0) v else NULL
}

.estudio_ficha_pieza <- function(valor, fuente, declarado, definicion) {
  stopifnot(fuente %in% ESTUDIO_FICHA_FUENTES)
  list(valor = valor, fuente = fuente, declarado = isTRUE(declarado), definicion = definicion)
}

# --- Fuentes de solo lectura ------------------------------------------------------

# Resumen de Hojas de ruta de la sesión, o NULL.
.estudio_ficha_hojas_ruta <- function(s) {
  if (is.null(s$hojas_ruta_workspace_outputs)) return(NULL)
  .ficha_tecnica_hojas_ruta_summary(list(hojas_ruta_config = s$hojas_ruta_config %||% list(),
                                         hojas_ruta_workspace_outputs = s$hojas_ruta_workspace_outputs))
}

# Resumen de Cálculo de muestra de la sesión, o NULL.
.estudio_ficha_calculo <- function(s) {
  if (is.null(s$calc_muestra_estudio)) return(NULL)
  .ficha_tecnica_calc_muestra_summary(list(calc_muestra_estudio = s$calc_muestra_estudio))
}

# Un parámetro de cada componente de Cálculo, con el nombre del componente.
.estudio_ficha_param_por_componente <- function(calc, clave) {
  comps <- (calc %||% list())$components %||% list()
  out <- lapply(seq_along(comps), function(i) {
    v <- .estudio_ficha_numero(((comps[[i]] %||% list())$parametros %||% list())[[clave]])
    if (is.null(v)) return(NULL)
    # El margen de una media se declara como parte de la media, no en puntos porcentuales.
    es_media <- clave == "e" && .cm_general_es_media((comps[[i]] %||% list())$parametros)
    c(list(componente = .ficha_tecnica_calc_component_label(comps[[i]], i), valor = v), if (es_media) list(media = TRUE))
  })
  Filter(Negate(is.null), out)
}

# --- Piezas ---------------------------------------------------------------------

.estudio_ficha_tipo <- function(s) {
  decl <- .planner_leer(s)$secciones$perfiles
  tipo <- if (!is.null(decl) && length(decl$valor)) .estudio_ficha_texto(decl$valor[[1]]$tipo) else NULL
  if (!is.null(tipo) && tipo %in% PLANNER_TIPOS_PERFIL) {
    return(.estudio_ficha_pieza(tipo, "ficha_estudio", TRUE, "Tipo de estudio declarado en la Ficha del estudio."))
  }
  deducidos <- .planner_deducir_perfiles(s)
  tipo <- if (length(deducidos)) .estudio_ficha_texto(deducidos[[1]]$tipo) else NULL
  if (is.null(tipo)) return(list(motivo = "La Ficha del estudio no declara el tipo y ningún módulo permite deducirlo."))
  .estudio_ficha_pieza(tipo, "ficha_estudio", FALSE,
                       "Tipo de estudio deducido de los módulos configurados (Monitoreo, Material de campo o Cálculo de muestra); la Ficha del estudio no lo declara.")
}

.estudio_ficha_campo <- function(s, data) {
  decl <- .planner_leer(s)$secciones$ventana
  if (!is.null(decl)) {
    inicio <- .estudio_ficha_texto(decl$valor$inicio)
    fin <- .estudio_ficha_texto(decl$valor$fin)
    if (!is.null(inicio) && !is.null(fin)) {
      return(.estudio_ficha_pieza(list(inicio = inicio, fin = fin), "ficha_estudio", TRUE,
                                  "Ventana de campo declarada en la Ficha del estudio (AAAA-MM-DD)."))
    }
  }
  dv <- .estudio_ficha_texto((s$monitoreo_config %||% list())$date_var)
  if (is.null(dv)) return(list(motivo = "La Ficha del estudio no declara la ventana de campo y Monitoreo no tiene variable de fecha."))
  if (!dv %in% names(data)) {
    return(list(motivo = sprintf("La Ficha del estudio no declara la ventana de campo y la variable de fecha de Monitoreo (%s) no está en la base.", dv)))
  }
  x <- data[[dv]][.peso_vec(data) > 0]
  presentes <- !is.na(x) & nzchar(trimws(as.character(x)))
  if (!any(presentes)) return(list(motivo = sprintf("La variable de fecha de Monitoreo (%s) está vacía en los casos que cuentan.", dv)))
  lectura <- .estudio_ficha_leer_fechas(x[presentes])
  if (isTRUE(lectura$ambigua)) {
    return(list(motivo = sprintf("La variable de fecha de Monitoreo (%s) admite las dos lecturas, día/mes/año y mes/día/año, y ningún caso permite decidir entre ellas.", dv)))
  }
  ilegibles <- sum(is.na(lectura$fechas))
  if (ilegibles > 0L) {
    return(list(motivo = sprintf("La variable de fecha de Monitoreo (%s) no se pudo leer como fecha en %d de %d casos.",
                                 dv, ilegibles, length(lectura$fechas))))
  }
  rango <- format(range(lectura$fechas), "%Y-%m-%d")
  .estudio_ficha_pieza(list(inicio = rango[[1]], fin = rango[[2]]), "monitoreo", FALSE,
                       paste0(sprintf("Primera y última fecha de la variable %s de Monitoreo entre los casos que cuentan (peso > 0); la Ficha del estudio no declara la ventana.", dv),
                              if (is.null(lectura$orden)) "" else sprintf(" Las fechas con barras se leyeron como %s.", lectura$orden)))
}

# Fecha con barras: día y mes en cualquier orden, año de cuatro cifras y, si
# viene, la hora (con segundos y AM/PM opcionales). Es la forma de la exportación
# de SurveyMonkey ("05/26/2026 08:57:58 PM").
.ESTUDIO_FICHA_FECHA_BARRAS <- "^\\s*(\\d{1,2})/(\\d{1,2})/(\\d{4})(\\s+\\d{1,2}:\\d{2}(:\\d{2}(\\.\\d+)?)?(\\s*[AaPp]\\.?\\s?[Mm]\\.?)?)?\\s*$"

#' Fechas de una columna de campo, sin adivinar el orden de día y mes
#'
#' Primero el lector de Monitoreo (`.monitoreo_parse_time_vec`, formatos
#' AAAA-MM-DD con o sin hora). Lo que no lee y tiene barras se lee con un solo
#' orden para toda la columna: el que da una fecha válida en todos esos casos
#' (un 26 en la segunda posición decide mes/día/año). Si los dos órdenes valen y
#' dan fechas distintas, la columna es ambigua y no se devuelve ninguna fecha; si
#' ninguno vale para todos, esos casos quedan sin leer. Solo importa el día
#' calendario: la hora no se usa.
#' @return `list(fechas = Date, ambigua, orden)`; `orden` es "mes/día/año",
#'   "día/mes/año" o NULL si no hubo fechas con barras.
#' @keywords internal
.estudio_ficha_leer_fechas <- function(x) {
  t <- .monitoreo_parse_time_vec(x)
  fechas <- as.Date(format(t, "%Y-%m-%d", tz = "UTC"), format = "%Y-%m-%d")
  ch <- as.character(x)
  pend <- which(is.na(fechas) & grepl(.ESTUDIO_FICHA_FECHA_BARRAS, ch, perl = TRUE))
  if (!length(pend)) return(list(fechas = fechas, ambigua = FALSE, orden = NULL))
  m <- regmatches(ch[pend], regexec(.ESTUDIO_FICHA_FECHA_BARRAS, ch[pend], perl = TRUE))
  a <- as.integer(vapply(m, `[[`, "", 2L))
  b <- as.integer(vapply(m, `[[`, "", 3L))
  y <- as.integer(vapply(m, `[[`, "", 4L))
  armar <- function(mes, dia) {
    iso <- sprintf("%04d-%02d-%02d", y, mes, dia)
    f <- as.Date(iso, format = "%Y-%m-%d")
    f[!is.na(f) & format(f, "%Y-%m-%d") != iso] <- NA   # 02/30 no se corre a marzo
    f
  }
  mdy <- armar(a, b)
  dmy <- armar(b, a)
  vale_mdy <- !anyNA(mdy)
  vale_dmy <- !anyNA(dmy)
  if (vale_mdy && vale_dmy && any(mdy != dmy)) {
    fechas[pend] <- NA
    return(list(fechas = fechas, ambigua = TRUE, orden = NULL))
  }
  if (vale_mdy) {
    fechas[pend] <- mdy
    return(list(fechas = fechas, ambigua = FALSE, orden = "mes/día/año"))
  }
  if (vale_dmy) {
    fechas[pend] <- dmy
    return(list(fechas = fechas, ambigua = FALSE, orden = "día/mes/año"))
  }
  list(fechas = fechas, ambigua = FALSE, orden = NULL)
}

.estudio_ficha_universo <- function(s, calc, cfg_analitica, hr = NULL) {
  u <- (s[["calc_muestra_representatividad"]] %||% list())$universo
  if (is.list(u) && !isTRUE(u$inferido) && !is.null(.estudio_ficha_texto(u$etiqueta))) {
    pob <- .estudio_ficha_numero(u$poblacion)
    return(.estudio_ficha_pieza(
      list(nivel = .estudio_ficha_texto(u$nivel), etiqueta = .estudio_ficha_texto(u$etiqueta),
           poblacion = if (is.null(pob)) NULL else as.integer(round(pob))),
      "calculo", TRUE, "Universo declarado en Cálculo de muestra (representatividad)."))
  }
  marcos <- if (!is.null(calc) && is.data.frame(calc$rows) && nrow(calc$rows)) {
    m <- suppressWarnings(as.numeric(gsub(",", "", as.character(calc$rows$Marco))))
    unique(m[is.finite(m) & m > 0])
  } else numeric(0)
  if (length(marcos) > 1L) {
    motivo_marco <- sprintf("Cálculo de muestra tiene marcos distintos por componente (%s); no se suman ni se elige uno.",
                            paste(format(marcos, big.mark = ",", scientific = FALSE, trim = TRUE), collapse = ", "))
  } else motivo_marco <- NULL
  if (length(marcos) == 1L) {
    return(.estudio_ficha_pieza(list(nivel = NULL, etiqueta = "Marco muestral", poblacion = as.integer(round(marcos))),
                                "calculo", FALSE,
                                "Marco muestral de Cálculo de muestra; el universo no está declarado."))
  }
  texto <- .estudio_ficha_texto(.ficha_tecnica_cfg(cfg_analitica, "universo_estudio", ""))
  if (!is.null(texto)) {
    return(.estudio_ficha_pieza(list(nivel = NULL, etiqueta = texto, poblacion = NULL), "analitica", TRUE,
                                "Universo escrito en la ficha técnica de Analítica."))
  }
  # Última fuente: la población del marco de Hojas de ruta (decisión del lead del
  # 2026-11-22, reversible). Deducida: el editor pide confirmarla.
  pobs <- suppressWarnings(as.numeric(gsub(",", "", as.character((hr %||% list())$frame_poblacion %||% NA_character_))))
  pobs <- unique(pobs[is.finite(pobs) & pobs > 0])
  if (length(pobs) == 1L) {
    return(.estudio_ficha_pieza(list(nivel = NULL, etiqueta = "Población del marco", poblacion = as.integer(round(pobs))),
                                "hojas_ruta", FALSE,
                                "Población del marco muestral de Hojas de ruta; ni Cálculo de muestra ni la ficha de Analítica declaran el universo."))
  }
  motivo_hr <- if (length(pobs) > 1L) {
    sprintf(" Hojas de ruta tiene poblaciones de marco distintas (%s); no se suman ni se elige una.",
            paste(format(pobs, big.mark = ",", scientific = FALSE, trim = TRUE), collapse = ", "))
  } else if (is.null(hr)) " Hojas de ruta no tiene una muestra con su marco." else " Hojas de ruta no tiene una población de marco mayor que 0."
  list(motivo = paste0(motivo_marco %||% "Ni Cálculo de muestra ni la ficha de Analítica declaran el universo, y Cálculo no tiene un marco mayor que 0.",
                       motivo_hr))
}

.estudio_ficha_n_programado <- function(hr, calc) {
  n_hr <- .estudio_ficha_positivo(hr$total_interviews) %||% .estudio_ficha_positivo(hr$n_objetivo)
  if (!is.null(n_hr)) {
    return(.estudio_ficha_pieza(as.integer(round(n_hr)), "hojas_ruta", TRUE,
                                "Encuestas programadas en Hojas de ruta (manzanas titulares)."))
  }
  n_calc <- .estudio_ficha_positivo(calc$total_n_objetivo)
  if (!is.null(n_calc)) {
    return(.estudio_ficha_pieza(as.integer(round(n_calc)), "calculo", TRUE,
                                "Muestra objetivo de Cálculo de muestra, suma de sus componentes."))
  }
  list(motivo = "Ni Hojas de ruta ni Cálculo de muestra tienen una muestra programada mayor que 0.")
}

.estudio_ficha_confianza <- function(hr, calc) {
  zs <- unique(vapply(.estudio_ficha_param_por_componente(calc, "z"), `[[`, 0, "valor"))
  if (length(zs) > 1L) {
    return(list(motivo = sprintf("Los componentes de Cálculo de muestra usan valores críticos distintos (%s).", paste(zs, collapse = ", "))))
  }
  if (length(zs) == 1L) {
    return(.estudio_ficha_pieza(list(nivel = round(2 * stats::pnorm(zs) - 1, 4), z = zs), "calculo", TRUE,
                                "Nivel de confianza del valor crítico z de Cálculo de muestra."))
  }
  cl <- .estudio_ficha_numero(hr$confidence_level)
  if (!is.null(cl) && cl > 0 && cl < 1) {
    return(.estudio_ficha_pieza(list(nivel = cl, z = stats::qnorm(1 - (1 - cl) / 2)), "hojas_ruta", TRUE,
                                "Nivel de confianza de Hojas de ruta."))
  }
  list(motivo = "Ni Cálculo de muestra ni Hojas de ruta declaran el nivel de confianza.")
}

# Margen logrado: la única función que lo calcula.
.estudio_ficha_margen_logrado <- function(confianza, casos, n_eff, universo) {
  if (is.null(confianza$valor$z)) return(list(motivo = "Sin nivel de confianza no se calcula el margen logrado."))
  if (!is.finite(n_eff) || n_eff <= 0 || casos <= 0) return(list(motivo = "La base no tiene casos que cuenten."))
  z <- confianza$valor$z
  p <- .ESTUDIO_FICHA_P
  N <- .estudio_ficha_numero((universo$valor %||% list())$poblacion)
  finita <- !is.null(N) && N > casos
  e <- if (finita) {
    calc_e_desde_n_muestra(n = casos, N = N, p = p, z = z, deff = casos / n_eff)
  } else {
    z * sqrt(p * (1 - p) / n_eff)
  }
  .estudio_ficha_pieza(
    list(valor = e, z = z, p = p, n = casos, n_efectivo = as.numeric(n_eff), poblacion = if (finita) N else NULL),
    "dato", TRUE,
    paste0("Margen de error con la muestra lograda: z por raíz de p(1-p) sobre el n efectivo, p = 0.5",
           if (finita) ", con corrección por población finita del universo." else "; sin corrección por población finita (universo sin número)."))
}

#' Piezas de diseño de la ficha, desde los resúmenes de Hojas de ruta y Cálculo
#'
#' Parte pura de `estudio_ficha_tecnica()`: no lee la sesión ni la base. La usan
#' la función única y los compositores que reciben esos resúmenes de otro lado
#' (un `.pulso` externo en la ficha de Analítica, `ficha_tecnica_consumidores.R`).
#' @param hr Resumen de Hojas de ruta (`.ficha_tecnica_hojas_ruta_summary`) o NULL.
#' @param calc Resumen de Cálculo (`.ficha_tecnica_calc_muestra_summary`) o NULL.
#' @return Lista con `n_programado`, `precision_prevista`, `margen_diseno`,
#'   `confianza` y `deff_diseno`: cada una pieza o `list(motivo)`.
#' @keywords internal
.estudio_ficha_piezas_diseno <- function(hr, calc) {
  prev <- .estudio_ficha_positivo(hr$margin_total_estimated)
  n_hr <- .estudio_ficha_positivo(hr$total_interviews)
  cl_hr <- .estudio_ficha_numero(hr$confidence_level)
  md <- .estudio_ficha_param_por_componente(calc, "e")
  dd <- .estudio_ficha_param_por_componente(calc, "deff")
  list(
    n_programado = .estudio_ficha_n_programado(hr, calc),
    # `confianza` es la de Hojas de ruta, la que usó para prever esa precisión.
    precision_prevista = if (!is.null(prev) && !is.null(n_hr)) {
      .estudio_ficha_pieza(list(valor = prev, n_programado = as.integer(round(n_hr)),
                                confianza = if (!is.null(cl_hr) && cl_hr > 0 && cl_hr < 1) cl_hr else NULL),
                           "hojas_ruta", TRUE,
                           "Precisión prevista por Hojas de ruta con las encuestas programadas; no es el margen de la muestra lograda.")
    } else list(motivo = "Hojas de ruta no tiene una precisión prevista con encuestas programadas."),
    margen_diseno = if (length(md)) {
      .estudio_ficha_pieza(md, "calculo", TRUE, "Margen de error de diseño (e) de cada componente de Cálculo de muestra.")
    } else list(motivo = "Cálculo de muestra no declara margen de error."),
    confianza = .estudio_ficha_confianza(hr, calc),
    deff_diseno = if (length(dd)) {
      .estudio_ficha_pieza(dd, "calculo", TRUE, "Efecto de diseño supuesto en Cálculo de muestra, por componente.")
    } else list(motivo = "Cálculo de muestra no declara efecto de diseño.")
  )
}

.estudio_ficha_ponderacion <- function(sid, base, data) {
  cfg <- .analitica_cfg_with_effective_source(sid, .analitica_get_config(sid))
  p <- .frecuencias_preview_ponderacion(data, .analitica_ponderacion_cfg_base(sid, base, cfg))
  nulo <- function(x) if (is.null(x) || (length(x) == 1L && is.na(x))) NULL else x
  aplicada <- identical(p$estado, "aplicada")
  list(estado = nulo(p$estado) %||% "sin_config", modo = nulo(p$modo), columna = nulo(p$peso_columna),
       n_efectivo = if (aplicada) nulo(p$n_efectivo) else NULL,
       deff_pesos = if (aplicada) nulo(p$deff) else NULL)
}

#' Ficha técnica del estudio, compuesta desde sus módulos
#'
#' La función única de la ficha técnica (cabecera de `estudio_ficha_tecnica.R`).
#' El tablero la envuelve (`.tablero_ficha_datos`).
#' @param sid Sesión.
#' @param base Base analítica; `NULL` es la activa.
#' @param data Base analítica ya preparada; `NULL` la prepara como el tablero
#'   (`.tablero_fuente`, el camino de Analítica).
#' @return `list(piezas, faltan)`: `piezas` con nombre, cada una
#'   `{valor, fuente, declarado, definicion}`; `faltan` lista de `{pieza, motivo}`.
#' @keywords internal
estudio_ficha_tecnica <- function(sid, base = NULL, data = NULL) {
  if (is.null(data)) {
    fuente <- .tablero_fuente(sid, base)
    data <- fuente$data
    base <- fuente$base
  }
  if (!is.data.frame(data)) {
    stop_api(409, "E_NO_RP_DATA", "La ficha técnica necesita la base analítica preparada.", details = list(base = base))
  }
  base <- base %||% .tablero_fuentes_preparadas(sid)$activa
  s <- session_get(sid)
  hr <- .estudio_ficha_hojas_ruta(s)
  calc <- .estudio_ficha_calculo(s)
  cfg_analitica <- .analitica_get_config(sid)

  casos <- .frecuencias_base_con_peso(data)
  pond <- .estudio_ficha_ponderacion(sid, base, data)
  n_eff <- pond$n_efectivo %||% casos
  piezas <- list()
  faltan <- list()
  poner <- function(nombre, x) {
    if (is.null(x$valor) && !is.null(x$motivo)) {
      faltan[[length(faltan) + 1L]] <<- list(pieza = nombre, motivo = x$motivo)
    } else {
      piezas[[nombre]] <<- x
    }
  }

  poner("casos", .estudio_ficha_pieza(casos, "dato", TRUE,
                                      "Casos con peso mayor que 0 de la base analítica, con el universo de análisis aplicado. Nivel: la base."))
  poner("filas", .estudio_ficha_pieza(nrow(data), "dato", TRUE, "Filas de la base analítica (trazabilidad; no se publica)."))
  poner("tipo", .estudio_ficha_tipo(s))
  poner("campo", .estudio_ficha_campo(s, data))
  universo <- .estudio_ficha_universo(s, calc, cfg_analitica, hr)
  poner("universo", universo)
  diseno <- .estudio_ficha_piezas_diseno(hr, calc)
  poner("n_programado", diseno$n_programado)
  poner("precision_prevista", diseno$precision_prevista)
  poner("margen_diseno", diseno$margen_diseno)
  confianza <- diseno$confianza
  poner("confianza", confianza)
  poner("margen_logrado", .estudio_ficha_margen_segun_diseno((.sig_diseno_del_estudio(s) %||% list())$clase, confianza, casos,
                                                             n_eff, universo, diseno$deff_diseno))   # D5
  poner("ponderacion", .estudio_ficha_pieza(pond, "dato", TRUE,
                                            "Ponderación con que salen las cifras de la base (estado de la corrida de Analítica)."))
  poner("deff_pesos", if (!is.null(pond$deff_pesos)) {
    .estudio_ficha_pieza(pond$deff_pesos, "dato", TRUE, "Efecto de diseño de los pesos (Kish, 1 + CV²) de la base.")
  } else list(motivo = "La base no tiene ponderación aplicada."))
  poner("deff_diseno", diseno$deff_diseno)
  list(piezas = piezas, faltan = faltan)
}
