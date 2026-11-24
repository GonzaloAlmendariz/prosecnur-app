# Tarjeta de diferencias de las escenas en el paquete publicado (ADR 0151, enmienda del
# 2026-11-23; contrato E3, 21.3 y 21.4).
#
#   datos/_recorridos/<recorrido>/diferencias~<escena>.json
#       `{recorrido, escena, diferencias}`: la tarjeta guardada en `estado.diferencias`,
#       calculada al publicar con la misma consulta que la tarjeta en vivo
#       (`.tablero_diferencias_en`) y reducida a lo que viaja (`.tablero_dif_publicable`).
#       Su copia .js la escribe el armado, como la de todo archivo de datos.
#
# El nombre no choca con otro: `~` no entra en un id y un archivo de estado lleva `=` o
# se llama todos.json. No va dentro de `escena~<escena>.json`, que solo existe con
# "comparar por" y tiene su propio consumidor.
#
# Orden en el armado: las tarjetas se calculan en memoria después de la revisión de los
# recorridos y antes de crear la carpeta, así un fallo no deja nada escrito. Una tarjeta
# en abstención o sin prueba es un resultado y viaja, salvo la que no cuadra con el cruce
# (`.tablero_dif_publicable` la rechaza). Una consulta que falla con un error del motor
# (`api_error`) detiene el armado con E_TABLERO_RECORRIDO (409) y el aviso
# `diferencias_no_calcula` (decisión D3, opción a): una escena no se publica sin su
# tarjeta. Cualquier otro error sigue su camino (E_INTERNAL con su error_id).
#
# La regla de diferencias (`.tablero_dif_regla`, la del inspector de Gráficos) se lee una
# vez por base: `.sig_contexto_sesion` vuelve a preparar las fuentes de Gráficos en cada
# llamada.

.tablero_paquete_diferencias_archivo <- function(escena) {
  paste0("diferencias~", .tablero_paquete_segmento(escena), ".json")   # dashboard_tablero_paquete.R
}

#' Escenas con tarjeta de diferencias, en el orden del documento
#' @return Lista de `{recorrido, escena, ruta}` (la escena entera).
#' @keywords internal
.tablero_paquete_diferencias_plan <- function(documento) {
  out <- list()
  for (r in documento$recorridos %||% list()) for (e in r$pasos %||% list()) {
    if (is.null(e$estado$diferencias)) next
    out[[length(out) + 1L]] <- list(
      recorrido = r$id, escena = e,
      ruta = file.path(.tablero_paquete_escenas_carpeta(r$id), .tablero_paquete_diferencias_archivo(e$id)))   # dashboard_tablero_paquete_escenas.R
  }
  out
}

#' Rutas de los archivos de tarjetas (para el resumen previo)
#' @keywords internal
.tablero_paquete_diferencias_rutas <- function(documento) {
  vapply(.tablero_paquete_diferencias_plan(documento), `[[`, "", "ruta")
}

#' Entrada de la consulta de diferencias para una escena guardada
#'
#' El corte es el filtro de la escena más el de su lado (`.tablero_filtros_del_lado`):
#' el mismo que ve quien presenta la escena. La base sale del bloque.
#' @keywords internal
.tablero_paquete_diferencias_entrada <- function(escena) {
  d <- escena$estado$diferencias
  entrada <- .tablero_dif_entrada_de_escena(escena)   # dashboard_tablero_escenas_diferencias.R
  list(variable = d$variable, codigo = d$codigo, por = d$por, otra = d$otra,
       corte = .tablero_filtros_del_lado(escena$estado$filtro %||% list(), entrada$filtro %||% list()),
       bloque = d$bloque, base_datos = NULL)
}

# Base en la que se calcula la tarjeta (para el memo de la regla); NA si el bloque compara
# bases: entonces la consulta falla con su propia causa.
.tablero_paquete_diferencias_base <- function(ctx, bloque) {
  pb <- .tablero_dif_bloque(ctx$documento, bloque)   # dashboard_tablero_diferencias.R
  .tablero_base_de_bloque(ctx$documento, pb$pagina, pb$bloque, .tablero_ctx_activa(ctx)) %||%
    .tablero_ctx_predeterminada(ctx)
}

.tablero_paquete_diferencias_aviso <- function(e, d) {
  .tablero_recorridos_aviso("diferencias_no_calcula", conditionMessage(e),   # dashboard_tablero_recorridos.R
    campo = "estado.diferencias", bloque = d$bloque, lado = d$lado, valor = d$variable, motivo = e$code)
}

#' Calcula en memoria la tarjeta de cada escena que la guarda
#'
#' @param ctx Contexto del armado (`.tablero_ctx` con el documento con los gráficos propios).
#' @param documento Documento normalizado (sin los gráficos como páginas).
#' @return Lista de `{ruta, contenido = {recorrido, escena, diferencias}}`. Si alguna
#'   consulta falla con un error del motor, falla con E_TABLERO_RECORRIDO (409) y en
#'   `details` la lista de las escenas que no se calculan, con la forma de la revisión.
#' @keywords internal
.tablero_paquete_diferencias_calcular <- function(ctx, documento) {
  plan <- .tablero_paquete_diferencias_plan(documento)
  if (!length(plan)) return(list())
  memo <- new.env(parent = emptyenv())
  regla_de <- function(base) {
    if (is.na(base)) return(NULL)
    if (is.null(memo[[base]])) {
      .tablero_exigir_base(ctx, base)
      assign(base, .tablero_dif_regla(ctx$sid, .tablero_ctx_fuente(ctx, base)), envir = memo)
    }
    memo[[base]]
  }
  tarjetas <- list()
  fallos <- list()
  for (pl in plan) {
    d <- pl$escena$estado$diferencias
    r <- tryCatch({
      regla <- regla_de(.tablero_paquete_diferencias_base(ctx, d$bloque))
      .tablero_dif_publicable(.tablero_diferencias_en(ctx, .tablero_paquete_diferencias_entrada(pl$escena), regla = regla))
    }, api_error = function(e) e)
    if (inherits(r, "api_error")) {
      fallos[[length(fallos) + 1L]] <- list(recorrido = pl$recorrido, paso = pl$escena$id,
                                            aviso = .tablero_paquete_diferencias_aviso(r, d))
      next
    }
    tarjetas[[length(tarjetas) + 1L]] <- list(
      ruta = pl$ruta,
      contenido = list(recorrido = pl$recorrido, escena = pl$escena$id, diferencias = r))
  }
  if (length(fallos)) .tablero_paquete_diferencias_fallar(fallos)
  tarjetas
}

# E_TABLERO_RECORRIDO con la lista de las tarjetas que no se calculan, agrupadas por
# recorrido y escena como en `.tablero_recorridos_revisar`.
.tablero_paquete_diferencias_fallar <- function(fallos) {
  recorridos <- list()
  for (f in fallos) {
    i <- Position(function(r) identical(r$recorrido, f$recorrido), recorridos)
    if (is.na(i)) {
      recorridos[[length(recorridos) + 1L]] <- list(recorrido = f$recorrido, pasos = list())
      i <- length(recorridos)
    }
    recorridos[[i]]$pasos[[length(recorridos[[i]]$pasos) + 1L]] <- list(paso = f$paso, avisos = list(f$aviso))
  }
  primero <- fallos[[1]]
  stop_api(409, "E_TABLERO_RECORRIDO",
           sprintf("La tarjeta de diferencias de la escena '%s' del recorrido '%s' no se puede calcular: %s Corrígela antes de publicar.",
                   primero$paso, primero$recorrido, primero$aviso$mensaje),
           details = list(total = length(fallos), recorridos = recorridos))
}

#' Escribe las tarjetas ya calculadas
#'
#' @param escribir Función `(x, ruta, clase)` del armado (JSON, su .js y el registro).
#' @return Número de archivos de datos escritos.
#' @keywords internal
.tablero_paquete_diferencias_escribir <- function(tarjetas, escribir) {
  for (t in tarjetas) escribir(t$contenido, t$ruta, "datos")
  length(tarjetas)
}
