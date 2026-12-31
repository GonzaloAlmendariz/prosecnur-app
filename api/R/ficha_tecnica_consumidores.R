# Consumidores de la ficha técnica única (estudio_ficha_tecnica.R, fase 2).
#
# Los KPIs de la ficha en Analítica (`.analitica_ficha_kpis`) y las cifras de la
# ficha del Word y de la hoja XLSX (`.ficha_tecnica_cfg_with_hojas_ruta`,
# `.ficha_tecnica_rows`) toman cada cifra de una pieza de la función única; aquí
# no se recalcula ninguna.
#
# De dónde salen las piezas:
#   - Con sesión y contextos propios del proyecto: `estudio_ficha_tecnica(sid)`
#     completa (casos, márgenes, confianza, efectos de diseño). Viaja en
#     `cfg$ficha_tecnica$estudio_ficha`, que se arma al exportar o al leer la
#     ficha y nunca se persiste en la configuración de Analítica.
#   - Sin sesión, o con un `.pulso` externo como contexto: las piezas de diseño
#     de esos resúmenes (`.estudio_ficha_piezas_diseno`), y los casos con
#     `.frecuencias_base_con_peso` sobre la base escrita, la misma regla.
#
# Rótulos (decisión del dueño, 2026-11-22): "Margen de diseño" (el `e` de
# Cálculo, por componente) y "Margen con la muestra lograda"; el margen que
# Hojas de ruta prevé con sus encuestas programadas se llama "Precisión prevista
# con N encuestas programadas"; "Efecto de diseño previsto" (Cálculo) y "Efecto
# de diseño de los pesos" nunca comparten rótulo. Un 0 o una cifra ausente no se
# escribe. Lo deducido (`declarado = FALSE`: tipo, campo, universo) no entra:
# esos textos los escribe el analista.

# Claves de la ficha de Analítica que apuntan a un proyecto distinto del abierto:
# con cualquiera de ellas, las piezas de la sesión no describen esos textos.
.FICHA_CONSUMIDOR_CONTEXTOS_EXTERNOS <- c(
  "hojas_ruta_pulso_path", "calc_muestra_pulso_path", "project_pulso_path", "proyecto_pulso_path",
  "metodologia_contexto", "project_context", "proyecto_contexto"
)

#' ¿Los contextos de la ficha son los del proyecto abierto?
#' @keywords internal
.ficha_consumidor_contexto_propio <- function(ft) {
  ft <- ft %||% list()
  !any(vapply(.FICHA_CONSUMIDOR_CONTEXTOS_EXTERNOS, function(k) {
    v <- ft[[k]]
    if (is.list(v)) length(v) > 0L else nzchar(.ficha_tecnica_scalar(v, ""))
  }, logical(1)))
}

#' La ficha única de la base activa, o NULL si el estudio aún no tiene base analítica
#'
#' Solo el "sin base" se convierte en NULL (la ficha de Analítica se puede leer
#' antes de preparar la base, con las piezas de diseño); cualquier otro error sube.
#' @keywords internal
.ficha_consumidor_estudio <- function(sid) {
  tryCatch(estudio_ficha_tecnica(sid), api_error = function(e) {
    if (identical(e$code, "E_TABLERO_SIN_BASE") || identical(e$code, "E_NO_RP_DATA")) return(NULL)
    stop(e)
  })
}

#' La configuración de la ficha con la ficha única de la sesión adjunta (no se persiste)
#' @param ficha Resultado de `estudio_ficha_tecnica()`; NULL lo calcula para la base activa.
#' @keywords internal
.ficha_consumidor_cfg_export <- function(sid, cfg, ficha = NULL) {
  cfg <- cfg %||% list()
  ft <- cfg$ficha_tecnica %||% list()
  if (!.ficha_consumidor_contexto_propio(ft)) return(cfg)
  ficha <- ficha %||% .ficha_consumidor_estudio(sid)
  if (is.null(ficha)) return(cfg)
  ft$estudio_ficha <- ficha
  cfg$ficha_tecnica <- ft
  cfg
}

#' Piezas con valor: las de la ficha única adjunta o, sin ella, las de diseño de los resúmenes
#' @keywords internal
.ficha_consumidor_piezas <- function(ft, hr = NULL, calc = NULL) {
  f <- (ft %||% list())$estudio_ficha
  if (is.list(f) && is.list(f$piezas)) return(f$piezas)
  Filter(function(x) !is.null(x$valor), .estudio_ficha_piezas_diseno(hr, calc))
}

#' Casos de la ficha: la pieza `casos` (peso > 0) o la misma regla sobre la base escrita
#' @return Entero o NA.
#' @keywords internal
.ficha_consumidor_casos <- function(cfg, data = NULL) {
  piezas <- ((((cfg %||% list())$ficha_tecnica %||% list())$estudio_ficha) %||% list())$piezas
  if (!is.null(piezas$casos$valor)) return(as.integer(piezas$casos$valor))
  if (is.data.frame(data)) return(as.integer(.frecuencias_base_con_peso(data)))
  NA_integer_
}

#' Encuestas programadas de Hojas de ruta (pieza `n_programado` o la de la precisión prevista)
#' @keywords internal
.ficha_consumidor_programadas_hr <- function(piezas) {
  n <- piezas$n_programado
  if (!is.null(n$valor) && identical(n$fuente, "hojas_ruta")) return(n$valor)
  piezas$precision_prevista$valor$n_programado
}

#' Valores de una pieza por componente (`margen_diseno`, `deff_diseno`), sin repetir
#' @keywords internal
.ficha_consumidor_por_componente <- function(pieza) {
  v <- vapply(pieza$valor %||% list(), function(x) as.numeric(x$valor), numeric(1))
  unique(v)
}

#' Un margen en palabras: "±4.5 puntos porcentuales"
#'
#' Con un decimal siempre: redondeado al entero, 4.5 se leía igual que el 5 del diseño. Es una distancia entre dos
#' porcentajes, así que va en puntos porcentuales; el de una media se declaró en Cálculo como parte de la media.
#' @param x Margen como proporción (0.045).
#' @param corto `TRUE` en tablas e indicadores: "±4.5 pp".
#' @param media `TRUE` si el componente estima una media.
#' @return Texto, o "" sin cifra.
#' @keywords internal
.ficha_tecnica_fmt_margen <- function(x, corto = FALSE, media = FALSE) {
  x <- suppressWarnings(as.numeric(x))
  if (length(x) != 1L || !is.finite(x)) return("")
  paste0("±", .pulso_fmt_pct_half_up(x, 1, sufijo = if (media) " % de la media" else if (corto) " pp" else " puntos porcentuales"))
}

#' Frase del margen con la muestra lograda, o "" sin la pieza
#' @keywords internal
.ficha_consumidor_frase_margen_logrado <- function(piezas) {
  ml <- piezas$margen_logrado$valor
  if (is.null(ml$valor)) return("")
  conf <- piezas$confianza$valor$nivel
  sprintf("El margen con la muestra lograda, de %s casos, es de %s%s.",
          .ficha_tecnica_fmt_int(ml$n), .ficha_tecnica_fmt_margen(ml$valor),
          if (is.null(conf)) "" else sprintf(", con un nivel de confianza de %s", .ficha_tecnica_fmt_pct(conf)))
}

#' Indicadores de la ficha de Analítica, cada cifra desde una pieza
#'
#' @param cfg Configuración de Analítica ya contextualizada (contextos de Hojas
#'   de ruta, Cálculo y panel en `ficha_tecnica`).
#' @param ficha Resultado de `estudio_ficha_tecnica()` o NULL (sin base o con
#'   contextos de otro proyecto: piezas de diseño de los resúmenes).
#' @return Lista de `{label, value, source, detail}`; una cifra que no existe no
#'   aparece (nunca un 0).
#' @keywords internal
.ficha_consumidor_kpis <- function(cfg, ficha = NULL) {
  ft <- (cfg %||% list())$ficha_tecnica %||% list()
  out <- list()
  add <- function(label, value, source, detail = "") {
    value <- .ficha_tecnica_scalar(value, "")
    if (!nzchar(value)) return(invisible(NULL))
    out[[length(out) + 1L]] <<- list(label = label, value = value, source = source, detail = detail)
    invisible(NULL)
  }
  hr <- .ficha_tecnica_hojas_ruta_summary(ft$hojas_ruta_context %||% .ficha_tecnica_read_pulso_state(ft$hojas_ruta_pulso_path %||% ""))
  calc <- .ficha_tecnica_calc_muestra_summary(ft$calc_muestra_context %||% .ficha_tecnica_read_pulso_state(ft$calc_muestra_pulso_path %||% ""))
  panel <- .ficha_tecnica_panel_summary(ft$panel_context)
  ft_piezas <- if (is.null(ficha)) ft else utils::modifyList(ft, list(estudio_ficha = ficha))
  piezas <- .ficha_consumidor_piezas(ft_piezas, hr, calc)

  if (!is.null(piezas$casos$valor)) {
    add("Casos", .analitica_ficha_fmt_int(piezas$casos$valor), "Base analítica", "Casos con peso mayor que 0")
  }
  if (!is.null(hr)) {
    add("Manzanas titulares", .analitica_ficha_fmt_int(hr$n_blocks), "Hojas de ruta", "Unidades primarias seleccionadas")
    add("Manzanas de reemplazo", .analitica_ficha_fmt_int(hr$n_replacements), "Hojas de ruta", "Reemplazos territoriales documentados")
  }
  if (identical(piezas$n_programado$fuente, "hojas_ruta")) {
    add("Encuestas programadas", .analitica_ficha_fmt_int(piezas$n_programado$valor), "Hojas de ruta", "Carga total prevista por rutas")
  }
  if (!is.null(hr)) add("Distritos", .analitica_ficha_fmt_int(hr$n_districts), "Hojas de ruta", "Cobertura distrital registrada")
  pp <- piezas$precision_prevista$valor
  if (!is.null(pp$valor)) {
    add(sprintf("Precisión prevista con %s encuestas programadas", .analitica_ficha_fmt_int(pp$n_programado)),
        .ficha_tecnica_fmt_margen(pp$valor, corto = TRUE), "Hojas de ruta", "Precisión esperada del diseño")
  }
  if (!is.null(calc)) {
    add("Componentes muestrales", .analitica_ficha_fmt_int(calc$n_componentes), "Cálculo de muestra", "Componentes definidos en el cálculo")
  }
  if (identical(piezas$n_programado$fuente, "calculo")) {
    add("Muestra objetivo", .analitica_ficha_fmt_int(piezas$n_programado$valor), "Cálculo de muestra", "Total previsto por el cálculo")
  }
  md <- piezas$margen_diseno$valor %||% list()
  for (m in md) {
    add(if (length(md) == 1L) "Margen de diseño" else sprintf("Margen de diseño, %s", m$componente),
        .ficha_tecnica_fmt_margen(m$valor, corto = TRUE, media = isTRUE(m$media)), "Cálculo de muestra", "Margen de error supuesto en el cálculo")
  }
  ml <- piezas$margen_logrado$valor
  if (!is.null(ml$valor)) {
    add("Margen con la muestra lograda", .ficha_tecnica_fmt_margen(ml$valor, corto = TRUE), "Base analítica",
        sprintf("Con %s casos", .analitica_ficha_fmt_int(ml$n)))
  }
  if (!is.null(panel)) {
    add("Personas longitudinales", .analitica_ficha_fmt_int(panel$n_panel_keys), "Base panel", "Llaves únicas consolidadas")
    add("Casos completos", .analitica_ficha_fmt_int(panel$n_complete_keys), "Base panel", "Personas presentes en todas las mediciones")
    add("Mediciones", .analitica_ficha_fmt_int(length(panel$waves %||% list())), "Base panel", "Bases integradas longitudinalmente")
  }
  out
}
