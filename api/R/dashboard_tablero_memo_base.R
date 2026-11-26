# Base preparada del tablero entre pedidos (ADR 0151 §5).
#
# Preparar una base para el tablero (leer las fuentes de Analítica, aplicar la
# revisión de datos, el peso, las exclusiones y el completado de listas) no
# depende del documento. Aquí se guarda preparada, por sesión y por base, y los
# pedidos siguientes la reusan mientras no cambie nada de lo que la produce.
#
# Dónde vive: en memoria, en un entorno de este archivo indexado por sesión, y
# NO en el estado de la sesión. No llega a `state.rds` ni al `.pulso` y no marca
# el proyecto. Lo de una sesión que ya no existe se descarta al escribir.
#
# Qué la invalida. La firma (`.tablero_memo_firma`) junta todo lo que la
# preparación lee de la sesión; si cualquier parte cambia, se descarta lo
# guardado de la sesión y se prepara de nuevo:
#   - las bases que Analítica tiene preparadas (contenido de
#     `analitica_rp_data_sources` y `analitica_rp_inst_sources`) y la clave con
#     que las preparó (`analitica_fuente`). La clave que pediría hoy
#     (`.analitica_source_cache_key`) sale de la fuente efectiva, del universo de
#     análisis y de la base activa: los tres están en la configuración y en el
#     estudio, que también entran;
#   - los archivos de cada base (ruta, fecha y tamaño del XLSForm y de la data,
#     `.analitica_lectura_signature`): una limpieza o una codificación aplicadas
#     dejan otro archivo;
#   - la configuración de Analítica del estudio y la de cada base (peso, códigos
#     especiales, exclusiones, orden de categorías, etiquetas de la revisión de
#     datos);
#   - Codificación de cada base (recodificaciones y par adaptado);
#   - el estudio (bases, madre de cada una, base activa, casos válidos) y la base
#     activa de Codificación de los proyectos anteriores;
#   - las etiquetas propias del proyecto y las revisiones del instrumento.
# La firma se toma DESPUÉS de preparar, porque preparar puede poblar la caché de
# Analítica. Al leer se toma antes: si coincide con la guardada, nada cambió.
#
# Una base que Analítica no tiene preparada (una hermana independiente que no es
# la activa) se lee por `.armz_fuentes_hermanas` en cada pedido; su entrada
# lleva además un hash de esa lectura, así que solo se reusa lo que sigue.
#
# El rótulo de la base, el documento y las memorias de cada pedido no se
# guardan aquí: `.tablero_fuente` los pone en cada pedido.
#
# También se guardan, atados a la base preparada de la que salen:
#   - el resumen de la fuente (GET /fuente), por lo que el documento le aporta;
#   - la preparación de Cruces de cada segmento (`.tablero_fuente_cruces`), que
#     vuelve a revisar todas las bases. Lee además la base activa que Analítica
#     guarda aparte (`analitica_rp_data`, `analitica_rp_inst`), así que su
#     entrada lleva un hash de las dos.

.tablero_memo_estado <- new.env(parent = emptyenv())

# Resúmenes de la fuente que se guardan por base (uno por filtro y por lo que el
# documento aporta); al pasar el tope se descartan los más viejos.
.TABLERO_MEMO_RESUMENES_MAX <- 24L
# Preparaciones de Cruces por base (una por segmento); cada una lleva su copia de la data.
.TABLERO_MEMO_CRUCES_MAX <- 8L

.tablero_memo_hash <- function(x) {
  if (is.null(x)) NA_character_ else digest::digest(x, algo = "xxhash64")
}

# Firma de lectura de los archivos de cada base del estudio, sin leerlos.
.tablero_memo_archivos <- function(sid, s, cfg) {
  bases <- (s$estudio %||% list())$bases %||% list()
  if (!length(bases)) return(NULL)
  fuente <- .analitica_effective_source(s, cfg, bases)
  lapply(stats::setNames(names(bases), names(bases)), function(b) {
    # Sin par o sin archivo no hay firma: la parte queda en NA y deciden las demás.
    tryCatch(.analitica_lectura_signature(.analitica_pair_for_base(s, bases[[b]], fuente, b), bases[[b]]) %||% NA_character_,
             error = function(e) NA_character_)
  })
}

#' Firma de todo lo que la preparación de una base lee de la sesión
#' @keywords internal
.tablero_memo_firma <- function(sid) {
  s <- session_get(sid)
  cfg <- .analitica_get_config(sid)
  digest::digest(list(
    datos = .tablero_memo_hash(s[["analitica_rp_data_sources"]]),
    instrumentos = .tablero_memo_hash(s[["analitica_rp_inst_sources"]]),
    preparada_con = s[["analitica_fuente"]],
    fuente_efectiva = .analitica_effective_source(s, cfg),
    activa_codificacion = s[["codif_source_active"]],
    archivos = .tablero_memo_archivos(sid, s, cfg),
    config = cfg,
    config_por_base = s[["analitica_config_por_base"]],
    codificacion = .tablero_memo_hash(s[["codif_por_base"]]),
    adaptado = s[c("codif_aplicado", "codif_data_adaptada_fid", "codif_inst_adaptado_fid")],
    estudio = .tablero_memo_hash(s[["estudio"]]),
    etiquetas = s[["label_overrides"]],
    revisiones = .tablero_memo_hash(s[["instrument_revisions"]])
  ), algo = "xxhash64")
}

# Lo guardado de la sesión si su firma es la vigente; si no, NULL.
.tablero_memo_vigente <- function(sid) {
  actual <- get0(sid, envir = .tablero_memo_estado, inherits = FALSE)
  if (is.null(actual)) return(NULL)
  if (!identical(actual$firma, .tablero_memo_firma(sid))) return(NULL)
  # El pedido que no vuelve a leer las fuentes deja igual las etiquetas propias
  # del proyecto en el entorno del proceso, como hace `.load_rp_sources`.
  .label_overrides_activate(session_get(sid)[["label_overrides"]])
  actual
}

# Escribe en lo guardado de la sesión bajo la firma tomada ahora. Si la firma
# cambió desde lo guardado, lo anterior se descarta antes de escribir.
# `escribir` recibe lo guardado (con `firma`) y lo devuelve cambiado.
.tablero_memo_escribir <- function(sid, escribir) {
  muertas <- setdiff(ls(.tablero_memo_estado, all.names = TRUE), ls(.session_env, all.names = TRUE))
  if (length(muertas)) rm(list = muertas, envir = .tablero_memo_estado)
  firma <- .tablero_memo_firma(sid)
  actual <- get0(sid, envir = .tablero_memo_estado, inherits = FALSE)
  if (is.null(actual) || !identical(actual$firma, firma)) {
    actual <- list(firma = firma, preparadas = NULL, fuentes = list(), resumenes = list(), cruces = list())
  }
  assign(sid, escribir(actual), envir = .tablero_memo_estado)
  invisible(NULL)
}

#' Bases que Analítica prepara, leídas una vez mientras la firma no cambie
#' @param calcular Función sin argumentos que las lee.
#' @keywords internal
.tablero_memo_preparadas <- function(sid, calcular) {
  vigente <- .tablero_memo_vigente(sid)
  if (!is.null(vigente$preparadas)) return(vigente$preparadas)
  valor <- calcular()
  .tablero_memo_escribir(sid, function(m) { m$preparadas <- valor; m })
  valor
}

#' Base preparada (la parte que no depende del documento), una vez por firma
#'
#' El valor vuelve con `preparada`: la firma con que se guardó, que identifica
#' esa preparación para lo que se guarde a partir de ella (`.tablero_memo_resumen`).
#' @param extra Lo que distingue la entrada además de la firma: la configuración
#'   con que se lee la base y, si Analítica no la tiene preparada, su lectura.
#' @param calcular Función sin argumentos que la prepara y devuelve una lista.
#' @keywords internal
.tablero_memo_fuente <- function(sid, base, extra, calcular) {
  extra <- .tablero_memo_hash(extra)
  hit <- .tablero_memo_vigente(sid)$fuentes[[base]]
  if (!is.null(hit) && identical(hit$extra, extra)) return(hit$valor)
  valor <- calcular()
  .tablero_memo_escribir(sid, function(m) {
    valor$preparada <<- paste0(m$firma, ":", extra)
    m$fuentes[[base]] <- list(extra = extra, valor = valor)
    # Con otra preparación de la base, lo que salió de la anterior ya no vale.
    m$resumenes[[base]] <- NULL
    m$cruces[[base]] <- NULL
    m
  })
  valor
}

#' Resumen de la fuente (GET /fuente), una vez por base preparada y por lo que el documento le aporta
#'
#' El resumen sale de la base preparada y de lo que la fuente trae del documento
#' y del pedido: escalas, modo de las cifras, mínimo de casos, filtro, avisos y
#' la lista de bases. Todo eso va en la clave. Una fuente que no salió de
#' `.tablero_fuente` (la arma un test a mano), cuya preparación ya no es la
#' vigente o cuya data o instrumento no son los guardados no se guarda ni se sirve de aquí.
#' @param partes Lo que distingue el resumen además de la base preparada.
#' @param calcular Función sin argumentos que lo arma.
#' @keywords internal
.tablero_memo_resumen <- function(fuente, partes, calcular) {
  if (is.null(fuente$sid) || is.null(fuente$base) || is.null(fuente$preparada)) return(calcular())
  vigente <- .tablero_memo_vigente(fuente$sid)
  guardada <- vigente$fuentes[[fuente$base]]$valor
  if (!identical(guardada$preparada, fuente$preparada)) return(calcular())
  # Una fuente derivada con la data o el instrumento cambiados (la de un mapa que junta
  # opciones, la que arma un test) no es la base guardada. Sin cambios, comparar no cuesta:
  # son los mismos objetos.
  if (!identical(fuente$data, guardada$data) || !identical(fuente$instrumento, guardada$instrumento) ||
      !identical(fuente$survey, guardada$instrumento$survey) ||
      !identical(fuente$orders_list, guardada$orders_list)) {
    return(calcular())
  }
  clave <- .tablero_memo_hash(partes)
  hit <- vigente$resumenes[[fuente$base]][[clave]]
  if (!is.null(hit)) return(hit)
  valor <- calcular()
  base <- fuente$base
  .tablero_memo_escribir(fuente$sid, function(m) {
    # Solo si la preparación sigue siendo la misma después de armar el resumen.
    if (!identical(m$fuentes[[base]]$valor$preparada, fuente$preparada)) return(m)
    guardados <- m$resumenes[[base]] %||% list()
    guardados[[clave]] <- valor
    m$resumenes[[base]] <- utils::tail(guardados, .TABLERO_MEMO_RESUMENES_MAX)
    m
  })
  valor
}

# La base activa que Analítica guarda aparte y que lee la preparación de Cruces (`.load_rp_data`).
.tablero_memo_activa_de_analitica <- function(sid) {
  s <- session_get(sid)
  .tablero_memo_hash(list(.tablero_memo_hash(s[["analitica_rp_data"]]), .tablero_memo_hash(s[["analitica_rp_inst"]])))
}

#' Preparación de Cruces de un segmento, una vez por base preparada
#'
#' Igual que el resumen: solo se guarda si la fuente salió de `.tablero_fuente` y
#' su preparación sigue vigente. Un error no se guarda.
#' @param calcular Función sin argumentos que prepara y devuelve la lista de `.tablero_fuente_cruces`.
#' @keywords internal
.tablero_memo_cruces <- function(fuente, segmento, calcular) {
  if (is.null(fuente$sid) || is.null(fuente$base) || is.null(fuente$preparada)) return(calcular())
  sid <- fuente$sid
  base <- fuente$base
  vigente <- .tablero_memo_vigente(sid)
  if (!identical(vigente$fuentes[[base]]$valor$preparada, fuente$preparada)) return(calcular())
  hit <- vigente$cruces[[base]][[segmento]]
  if (!is.null(hit) && identical(hit$activa, .tablero_memo_activa_de_analitica(sid))) return(hit$valor)
  valor <- calcular()
  # Se toma después: preparar Cruces puede poblar la base activa de Analítica.
  activa <- .tablero_memo_activa_de_analitica(sid)
  .tablero_memo_escribir(sid, function(m) {
    if (!identical(m$fuentes[[base]]$valor$preparada, fuente$preparada)) return(m)
    guardadas <- m$cruces[[base]] %||% list()
    guardadas[[segmento]] <- list(activa = activa, valor = valor)
    m$cruces[[base]] <- utils::tail(guardadas, .TABLERO_MEMO_CRUCES_MAX)
    m
  })
  valor
}

#' Descarta la base preparada, los resúmenes y las preparaciones de Cruces de la sesión
#' @keywords internal
.tablero_memo_invalidar <- function(sid) {
  if (exists(sid, envir = .tablero_memo_estado, inherits = FALSE)) rm(list = sid, envir = .tablero_memo_estado)
  invisible(NULL)
}
