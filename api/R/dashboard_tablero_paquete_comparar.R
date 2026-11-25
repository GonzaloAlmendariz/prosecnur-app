# "Comparar por" de las escenas en el paquete publicado (contrato comparar-guardar-publicar,
# secciones 3, 7 y 8; ADR 0151, enmienda del 2026-11-24, tercera).
#
#   datos/_recorridos/<recorrido>/escena~<escena>.json
#     {recorrido, escena,
#      categorias_de_comparar: [{comparar, base_datos, corte, categorias: [{codigo, etiqueta, n}]}],
#      resultados: [{bloque, lado, comparar, via, parte, corte, resultado}]}
#
# Cada entrada del encuadre se pide con la regla única (`.tablero_escena_pedido_comparado`,
# dashboard_tablero_escenas_comparar.R), la misma que la app y el visor. Por parte:
#   via        "cruce", "grupos", "items" o "sustitucion" (los paneles se escriben "grupos")
#   parte      null en cruce y sustitución; el código del grupo; el id del ítem; "@<codigo>"
#              en un grupo de una fila mixta
#   bloque     siempre el id del bloque de la entrada
#   corte      el corte efectivo de la consulta de esa parte (fijos y filtro de la escena), en el
#              orden de `cortes.variables`; en una parte por grupo incluye el filtro del grupo
#   resultado  lo que publica el motor para esa consulta, con la base como código
# Los mapas por grupo no piden nada: leen los estados de página que ya viajan (0 consultas
# nuevas). No se suma ningún estado.
#
# `categorias_de_comparar`: cada pregunta (y corte) que la regla enumeró en la escena, con la
# misma función que `GET /fuente` (`.tablero_fuente_resumen` con `filtro`). `n`: casos sin
# ponderar con peso mayor que 0 de la categoría con ese corte; nivel, la categoría. Además de
# la pregunta de comparar, trae el segmento de un cruce o de un mapa de calor cuando la regla
# lo contó para decidir entre paneles y sustitución. En protección estricta no viaja: diría qué
# categorías tienen casos en un estado (sección 8). `base_datos`: el código de la base del gráfico
# cuyos grupos se enumeraron (revisión del tablero publicado, F6). La entrada se identifica por
# base, pregunta y corte; un visor que no conoce el campo la sigue leyendo por pregunta y corte,
# que hoy basta porque la revisión no deja comparar fuera de la base activa
# (dashboard_tablero_escenas_revision_comparar.R).
#
# Orden en el armado: todo se calcula en memoria antes de crear la carpeta. Una consulta que
# falla con un error del motor (`api_error`) detiene el armado con E_TABLERO_RECORRIDO (409) y
# el aviso `comparar_no_calcula` (motivo: el código del motor): no queda carpeta. Cualquier
# otro error sigue su camino (E_INTERNAL con su error_id).

# --- Grupos que enumera el motor ----------------------------------------------------------

#' `grupos_de(variable, corte)` del paquete: las categorías de `GET /fuente` con ese corte
#'
#' Una consulta por base y corte (`.tablero_fuente_resumen`), guardada en memoria.
#' @return Función `(variable, corte)`: `[{codigo, etiqueta, n}]` o NULL si la pregunta no se enumera.
#' @keywords internal
.tablero_paquete_comparar_enumerador <- function(ctx, base) {
  memo <- new.env(parent = emptyenv())
  function(variable, corte) {
    clave <- paste0("corte:", paste(vapply(corte, function(f) paste0(f$variable, "=", f$codigo), ""), collapse = "+"))
    if (is.null(memo[[clave]])) {
      r <- .tablero_fuente_resumen(.tablero_ctx_fuente(ctx, base), ctx$documento$minimo_casos, filtro = corte)
      assign(clave, stats::setNames(r$variables, vapply(r$variables, `[[`, "", "variable")), envir = memo)
    }
    info <- memo[[clave]][[variable]]
    if (is.null(info) || !isTRUE(info$sirve_como_corte)) return(NULL)
    lapply(info$categorias, function(c) list(codigo = c$codigo, etiqueta = c$etiqueta, n = c$n))
  }
}

# --- Plan ---------------------------------------------------------------------------------

#' Plan de las comparaciones: por escena con `estado.comparar`, el pedido de cada entrada
#'
#' @param ctx Contexto del armado (`.tablero_ctx` con el documento con los gráficos propios).
#' @param documento Documento normalizado (sin los gráficos como páginas).
#' @return Lista de `{recorrido, escena, ruta, estricta, entradas = [{pagina, bloque, lado, comparar,
#'   pares, territorio, pedido}], categorias}`: solo las escenas con alguna entrada que se compara.
#' @keywords internal
.tablero_paquete_comparar_plan <- function(ctx, documento) {
  calc <- .tablero_documento_con_graficos(documento)   # dashboard_tablero_escenas.R
  activa <- .tablero_ctx_activa(ctx)
  estricta <- identical(documento$proteccion, "estricta")
  donde <- list()
  for (p in calc$paginas) for (b in p$bloques) donde[[b$id]] <- list(pagina = p, bloque = b)
  enumeradores <- list()
  enumerador_de <- function(base) {
    k <- paste0("base:", base %||% "")
    if (is.null(enumeradores[[k]])) enumeradores[[k]] <<- .tablero_paquete_comparar_enumerador(ctx, base)
    enumeradores[[k]]
  }
  declaradas <- as.character(unlist(documento$cortes$variables))
  out <- list()
  for (r in documento$recorridos %||% list()) for (escena in r$pasos %||% list()) {
    comparar <- escena$estado$comparar
    if (is.null(comparar)) next
    entradas <- list()
    # Lo que la regla enumera en esta escena: cada pregunta con su corte, una vez.
    vistas <- list()
    for (e in escena$encuadre$bloques) {
      x <- donde[[e$bloque]]
      if (is.null(x) || !is.null(.tablero_motivo_sin_comparar(x$bloque))) next
      base <- .tablero_base_de_bloque(calc, x$pagina, x$bloque, activa)
      enumerar <- enumerador_de(base)
      grupos_de <- function(variable, corte) {
        cats <- enumerar(variable, corte)
        orden <- .tablero_visor_ordenar_corte(corte, declaradas)
        # La base entra en la clave: la misma pregunta y corte en dos bases son dos listas de grupos.
        k <- paste(base, variable, paste(vapply(orden, function(f) paste0(f$variable, "=", f$codigo), ""), collapse = "+"),
                   sep = "|")
        if (!is.null(cats) && !k %in% names(vistas)) {
          vistas[[k]] <<- list(comparar = variable, base_datos = base, corte = orden, categorias = cats)
        }
        cats
      }
      territorio <- .tablero_territorio_del_bloque(calc, x$pagina, x$bloque, activa)
      pares <- .tablero_filtros_del_lado(escena$estado$filtro, e$filtro)
      pedido <- .tablero_escena_pedido_comparado(x$bloque, x$pagina, comparar, pares, e$comparar_grupos,
                                                 proteccion = documento$proteccion %||% TABLERO_PROTECCION_DEFECTO,
                                                 cortes = documento$cortes, grupos_de = grupos_de,
                                                 territorio = territorio)
      entradas[[length(entradas) + 1L]] <- list(pagina = x$pagina, bloque = x$bloque, lado = e$lado, comparar = comparar,
                                                pares = pares, territorio = territorio, pedido = pedido)
    }
    if (!length(entradas)) next
    out[[length(out) + 1L]] <- list(
      recorrido = r$id, escena = escena$id, estricta = estricta, entradas = entradas,
      categorias = if (estricta) list() else unname(vistas),
      ruta = file.path(.tablero_paquete_escenas_carpeta(r$id), .tablero_paquete_escenas_archivo_comparar(escena$id)))
  }
  out
}

# Partes del plan que piden una consulta (los mapas no piden nada).
.tablero_paquete_comparar_partes <- function(en) Filter(function(p) !is.null(p$consulta), en$pedido$partes)

#' ¿La escena escribe su archivo? Si trae alguna parte calculada o grupos enumerados
#' @keywords internal
.tablero_paquete_comparar_escribe <- function(cm) {
  length(cm$categorias) > 0L || any(vapply(cm$entradas, function(en) length(.tablero_paquete_comparar_partes(en)) > 0L, logical(1)))
}

#' Rutas de los archivos de comparación que el paquete escribirá (para el resumen previo)
#' @keywords internal
.tablero_paquete_comparar_rutas <- function(plan) {
  vapply(Filter(.tablero_paquete_comparar_escribe, plan), `[[`, "", "ruta")
}

# --- Cálculo ------------------------------------------------------------------------------

.tablero_paquete_comparar_aviso <- function(e, en) {
  .tablero_recorridos_aviso("comparar_no_calcula", conditionMessage(e),   # dashboard_tablero_recorridos.R
    campo = "estado.comparar", bloque = en$bloque$id, lado = en$lado, valor = en$comparar, motivo = e$code)
}

#' Fallos del armado agrupados por recorrido y escena, como en `.tablero_recorridos_revisar`
#' @param fallos Lista de `{recorrido, paso, aviso}`.
#' @keywords internal
.tablero_paquete_fallos_por_recorrido <- function(fallos) {
  recorridos <- list()
  for (f in fallos) {
    i <- Position(function(r) identical(r$recorrido, f$recorrido), recorridos)
    if (is.na(i)) {
      recorridos[[length(recorridos) + 1L]] <- list(recorrido = f$recorrido, pasos = list())
      i <- length(recorridos)
    }
    recorridos[[i]]$pasos[[length(recorridos[[i]]$pasos) + 1L]] <- list(paso = f$paso, avisos = list(f$aviso))
  }
  recorridos
}

.tablero_paquete_comparar_parte <- function(ctx, en, parte, codigos, declaradas) {
  cb <- .tablero_comparar_cabe(parte$bloque, en$pagina, en$pares, en$territorio)
  r <- .tablero_paquete_resolver_archivo(ctx, en$pagina, list(parte$bloque), cb$lector)[[parte$bloque$id]]
  list(bloque = en$bloque$id, lado = en$lado, comparar = en$comparar, via = .tablero_via_del_archivo(en$pedido),
       parte = parte$parte, corte = .tablero_visor_ordenar_corte(cb$aplica, declaradas),
       resultado = .tablero_paquete_resultado_codificado(.tablero_paquete_sanear_resultado(r), codigos))
}

#' Calcula en memoria cada comparación del plan
#'
#' @return Lista de `{ruta, contenido = {recorrido, escena, categorias_de_comparar, resultados}}`.
#'   Si alguna consulta falla con un error del motor, falla con E_TABLERO_RECORRIDO (409) y en
#'   `details` las escenas que no se calculan, con la forma de la revisión.
#' @keywords internal
.tablero_paquete_comparar_calcular <- function(ctx, plan, codigos) {
  declaradas <- as.character(unlist(ctx$documento$cortes$variables))
  out <- list()
  fallos <- list()
  for (cm in Filter(.tablero_paquete_comparar_escribe, plan)) {
    resultados <- list()
    for (en in cm$entradas) {
      hechos <- tryCatch(lapply(.tablero_paquete_comparar_partes(en), .tablero_paquete_comparar_parte, ctx = ctx, en = en,
                                codigos = codigos, declaradas = declaradas),
                         api_error = function(e) e)
      if (inherits(hechos, "api_error")) {
        fallos[[length(fallos) + 1L]] <- list(recorrido = cm$recorrido, paso = cm$escena,
                                              aviso = .tablero_paquete_comparar_aviso(hechos, en))
        next
      }
      resultados <- c(resultados, hechos)
    }
    contenido <- list(recorrido = cm$recorrido, escena = cm$escena)
    if (!cm$estricta) {
      # La base viaja como código, como en los resultados (dashboard_tablero_paquete_bases.R).
      contenido$categorias_de_comparar <- lapply(cm$categorias, function(x) {
        x$base_datos <- .tablero_paquete_codigo_de(x$base_datos, codigos)
        x
      })
    }
    contenido$resultados <- resultados
    out[[length(out) + 1L]] <- list(ruta = cm$ruta, contenido = contenido)
  }
  if (length(fallos)) {
    primero <- fallos[[1]]
    stop_api(409, "E_TABLERO_RECORRIDO",
             sprintf("El gráfico comparado de la escena '%s' del recorrido '%s' no se puede calcular: %s Corrígelo antes de publicar.",
                     primero$paso, primero$recorrido, primero$aviso$mensaje),
             details = list(avisos = length(fallos), total = length(fallos), recorridos = .tablero_paquete_fallos_por_recorrido(fallos)))
  }
  out
}

#' Escribe las comparaciones ya calculadas
#' @return Número de archivos de datos escritos.
#' @keywords internal
.tablero_paquete_comparar_escribir <- function(comparaciones, escribir) {
  for (cm in comparaciones) escribir(cm$contenido, cm$ruta, "datos")
  length(comparaciones)
}

# --- Peso estimado (contrato, 3.5) ----------------------------------------------------------

# Bytes por parte calculada y por celda de su resultado (de 183 a 188 medidos por celda de
# cruce, dashboard_tablero_html_unico_mapas.R), y por grupo de `categorias_de_comparar`.
TABLERO_HTML_BYTES_POR_PARTE <- 400
TABLERO_HTML_BYTES_POR_CELDA <- 200
TABLERO_HTML_BYTES_POR_LISTA_DE_GRUPOS <- 120
TABLERO_HTML_BYTES_POR_GRUPO_ENUMERADO <- 60

# Opciones de una pregunta para la cuenta de celdas: 1 en un promedio, una media o un conteo.
.tablero_paquete_comparar_opciones <- function(inst, medida, variable) {
  if (!isTRUE(medida %in% c("frecuencia", "multiple", "cruce"))) return(1L)
  k <- .tablero_html_opciones_de(inst, variable)   # dashboard_tablero_html_unico_mapas.R
  if (is.na(k)) TABLERO_HTML_OPCIONES_SIN_INSTRUMENTO else k
}

#' Bytes estimados de las comparaciones del plan: por parte, 400 más 200 por celda
#'
#' Celdas: opciones por grupos por preguntas. Una parte partida por la pregunta de comparar
#' (cruce, ítem de una fila, sustitución) publica todos sus grupos, no solo los elegidos: los
#' que la regla enumeró, con y sin casos; en protección estricta, donde no se enumeran, las
#' categorías del instrumento (o el tope de 12). Una parte de un grupo cuenta un grupo, por las
#' categorías de su segmento si lo tiene. Cada pregunta o ítem que el motor publica como parte
#' de un resultado (una batería, una fila de cifras) suma además los 400 bytes de una parte.
#' @keywords internal
.tablero_paquete_comparar_bytes <- function(s, plan, documento, activa) {
  total <- 0
  opciones_de <- function(inst, v) { k <- .tablero_html_opciones_de(inst, v); if (is.na(k)) TABLERO_HTML_OPCIONES_SIN_INSTRUMENTO else k }
  for (cm in Filter(.tablero_paquete_comparar_escribe, plan)) {
    total <- total + sum(vapply(cm$categorias, function(x) TABLERO_HTML_BYTES_POR_LISTA_DE_GRUPOS +
                                  length(x$categorias) * TABLERO_HTML_BYTES_POR_GRUPO_ENUMERADO, 0))
    for (en in cm$entradas) {
      inst <- .tablero_html_instrumento(s, .tablero_base_de_bloque(documento, en$pagina, en$bloque, activa) %||% activa)
      todos <- if (!is.null(en$pedido$con_casos)) en$pedido$con_casos + length(en$pedido$sin_casos) else opciones_de(inst, en$comparar)
      por_archivo <- .tablero_via_del_archivo(en$pedido)
      for (p in .tablero_paquete_comparar_partes(en)) {
        q <- p$consulta
        vars <- as.character(unlist(q$variables))
        por_grupo <- (!is.null(p$parte) && !identical(por_archivo, "items")) || startsWith(p$parte %||% "", "@")
        grupos <- if (!por_grupo) todos else if (!is.null(q$cruce)) opciones_de(inst, q$cruce) else 1L
        sub <- if (length(q$items)) length(q$items) else if (length(vars) > 1L) length(vars) else 0L
        celdas <- if (length(q$items)) length(q$items) * grupos
                  else sum(vapply(if (length(vars)) vars else NA_character_,
                                  function(v) .tablero_paquete_comparar_opciones(inst, q$medida, v), numeric(1))) * grupos
        total <- total + (1 + sub) * TABLERO_HTML_BYTES_POR_PARTE + celdas * TABLERO_HTML_BYTES_POR_CELDA
      }
    }
  }
  total
}
