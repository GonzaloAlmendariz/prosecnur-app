# =============================================================================
# monitoreo_supervision_marcados.R — casos que el analista guarda para la ronda
# =============================================================================
#
# Decisión de Gonzalo (2026-11-17): la selección manual de un caso que al
# analista le parece sospechoso "puede ir guardando casos mientras aún no lanza
# la supervisión, y una vez la lanza incluye esos casos".
#
# Clave de sesión persistible `monitoreo_supervision_marcados` (viaja en el
# .pulso): lista de list(codigo, nota, marcado_en) con los casos marcados que
# todavía no entraron a ninguna ronda. El código es el CodPulso del caso tal
# como lo publica el corte; se compara en clave (`.monitoreo_nombre_clave`), así
# que "DSC-001" y "DSC001" son el mismo caso.
#
#   - Marcar: el código tiene que estar en el corte, entre las efectivas de la
#     plataforma o en la hoja (`discrepancias_telefonicas`); si no, 422. Un caso
#     que ya salió en una ronda guardada no se marca (409): nunca se repite.
#     Marcar dos veces no duplica; la nota nueva reemplaza a la anterior.
#   - Quitar: por código; quitar uno que no está devuelve `quitado = FALSE`.
#   - Al guardar una ronda, los marcados que entraron (o que ya habían salido en
#     otra) dejan la lista (`.monitoreo_supervision_marcados_consumir`).
# =============================================================================

.MONITOREO_SUPERVISION_MARCADOS_CLAVE <- "monitoreo_supervision_marcados"
# La nota es una frase de por qué el caso parece sospechoso, no un acta.
.MONITOREO_SUPERVISION_NOTA_MAX <- 300L

#' Lista de marcados normalizada: list(codigo, nota, marcado_en), una por caso.
#' Acepta la lista guardada o un data.frame. Una entrada sin código no es un
#' caso (solo puede venir de un estado dañado) y no se conserva.
#' @noRd
.monitoreo_supervision_marcados_normalizar <- function(x) {
  lista <- if (is.list(x) && !is.data.frame(x) && !is.null(x$marcados)) x$marcados else x
  if (is.data.frame(lista)) lista <- lapply(seq_len(nrow(lista)), function(i) as.list(lista[i, , drop = FALSE]))
  if (!is.list(lista) || !length(lista)) return(list())
  out <- lapply(lista, function(m) {
    if (!is.list(m)) return(NULL)
    codigo <- trimws(.monitoreo_scalar(m$codigo, ""))
    if (!nzchar(codigo)) return(NULL)
    list(codigo = codigo, nota = trimws(.monitoreo_scalar(m$nota, "")), marcado_en = .monitoreo_scalar(m$marcado_en, ""))
  })
  out <- Filter(Negate(is.null), out)
  if (!length(out)) return(list())
  out[!duplicated(.monitoreo_nombre_clave(vapply(out, function(m) m$codigo, character(1))))]
}

.monitoreo_supervision_marcados_de_sesion <- function(s) {
  .monitoreo_supervision_marcados_normalizar((s %||% list())[[.MONITOREO_SUPERVISION_MARCADOS_CLAVE]])
}

.monitoreo_supervision_marcados_codigos <- function(marcados) {
  vapply(marcados %||% list(), function(m) m$codigo, character(1))
}

.monitoreo_supervision_marcados_guardar <- function(sid, marcados) {
  session_set(sid, "monitoreo_supervision_marcados", marcados)
  .monitoreo_mark_project_dirty_if_open(sid)
  invisible(marcados)
}

# El código pedido, sin espacios; vacío es un 400 que dice qué falta.
.monitoreo_supervision_marcados_exigir_codigo <- function(codigo, para = "marcar para supervisar") {
  codigo <- trimws(.monitoreo_scalar(codigo, ""))
  if (!nzchar(codigo)) {
    stop_api(400, "E_MONITOREO_SUPERVISION_MARCADO_CODIGO", sprintf("Indica el código del caso que quieres %s.", para))
  }
  codigo
}

#' Marca un caso. `conocidos`: `.monitoreo_supervision_conocidos` del corte;
#' `ya`: claves que ya salieron en una ronda guardada. Devuelve
#' list(marcados, marcado, cambio).
#' @noRd
monitoreo_supervision_marcar <- function(marcados, codigo, nota = NULL, conocidos, ya = character(0),
                                         ahora = .monitoreo_now_iso()) {
  codigo <- .monitoreo_supervision_marcados_exigir_codigo(codigo)
  pos <- .monitoreo_supervision_ubicar(codigo, conocidos)
  if (is.na(pos)) {
    stop_api(422, "E_MONITOREO_SUPERVISION_MARCADO_DESCONOCIDO",
             sprintf("El caso %s no está en el corte: no es una efectiva de la plataforma ni un caso de la hoja.", codigo),
             list(codigo = codigo))
  }
  canonico <- conocidos$CodPulso[[pos]]
  clave <- .monitoreo_nombre_clave(canonico)
  if (clave %in% ya) {
    stop_api(409, "E_MONITOREO_SUPERVISION_REPETIDO",
             sprintf("El caso %s ya se supervisó en una ronda anterior: nunca se repite un caso.", canonico),
             list(repetidos = list(canonico)))
  }
  marcados <- .monitoreo_supervision_marcados_normalizar(marcados)
  claves <- .monitoreo_nombre_clave(.monitoreo_supervision_marcados_codigos(marcados))
  nota_nueva <- if (is.null(nota)) NULL else trimws(.monitoreo_scalar(nota, ""))
  if (!is.null(nota_nueva) && nchar(nota_nueva) > .MONITOREO_SUPERVISION_NOTA_MAX) {
    stop_api(400, "E_MONITOREO_SUPERVISION_MARCADO_NOTA",
             sprintf("La nota tiene %d caracteres; el máximo es %d.", nchar(nota_nueva), .MONITOREO_SUPERVISION_NOTA_MAX),
             list(largo = nchar(nota_nueva), maximo = .MONITOREO_SUPERVISION_NOTA_MAX))
  }
  i <- match(clave, claves)
  if (is.na(i)) {
    marcado <- list(codigo = canonico, nota = nota_nueva %||% "", marcado_en = ahora)
    return(list(marcados = c(marcados, list(marcado)), marcado = marcado, cambio = TRUE))
  }
  cambio <- !is.null(nota_nueva) && !identical(nota_nueva, marcados[[i]]$nota)
  if (cambio) marcados[[i]]$nota <- nota_nueva
  list(marcados = marcados, marcado = marcados[[i]], cambio = cambio)
}

#' Quita un caso de la lista. Devuelve list(marcados, quitado).
#' @noRd
monitoreo_supervision_desmarcar <- function(marcados, codigo) {
  codigo <- .monitoreo_supervision_marcados_exigir_codigo(codigo, "quitar de la supervisión")
  marcados <- .monitoreo_supervision_marcados_normalizar(marcados)
  fuera <- .monitoreo_nombre_clave(.monitoreo_supervision_marcados_codigos(marcados)) == .monitoreo_nombre_clave(codigo)
  list(marcados = marcados[!fuera], quitado = any(fuera))
}

#' Tras guardar una ronda: los marcados que son caso de alguna ronda guardada
#' dejan la lista. Devuelve list(quedan, consumidos).
#' @noRd
.monitoreo_supervision_marcados_consumir <- function(marcados, rondas) {
  marcados <- .monitoreo_supervision_marcados_normalizar(marcados)
  if (!length(marcados)) return(list(quedan = list(), consumidos = list()))
  ya <- .monitoreo_supervision_ya_supervisados(rondas)
  dentro <- .monitoreo_nombre_clave(.monitoreo_supervision_marcados_codigos(marcados)) %in% ya
  list(quedan = marcados[!dentro], consumidos = marcados[dentro])
}

#' Las notas de los marcados como data.frame, para que el gate de PII las
#' recorra: la lista no es un data.frame y su recorrido de tablas no la ve
#' (pulso_anonimizar_proyecto.R, igual que la bitácora de Hojas de ruta).
#' @noRd
monitoreo_supervision_marcados_textos <- function(estado) {
  marcados <- .monitoreo_supervision_marcados_normalizar((estado %||% list())[[.MONITOREO_SUPERVISION_MARCADOS_CLAVE]])
  data.frame(nota = vapply(marcados, function(m) m$nota, character(1)), stringsAsFactors = FALSE)
}

#' Vacía las notas antes de que un .pulso salga del equipo: son texto libre y
#' pueden nombrar a la persona o lo que dijo. El código y la fecha quedan.
#' @noRd
monitoreo_supervision_marcados_anonimizar <- function(estado) {
  marcados <- (estado %||% list())[[.MONITOREO_SUPERVISION_MARCADOS_CLAVE]]
  if (is.null(marcados)) return(estado)
  estado[[.MONITOREO_SUPERVISION_MARCADOS_CLAVE]] <- lapply(.monitoreo_supervision_marcados_normalizar(marcados), function(m) {
    m$nota <- ""
    m
  })
  estado
}

# El código del pedido: del cuerpo JSON o, en un DELETE sin cuerpo, de la query.
.monitoreo_supervision_marcados_codigo_de <- function(req, parsed) {
  codigo <- .monitoreo_scalar(parsed$codigo, "")
  if (!nzchar(trimws(codigo))) codigo <- .monitoreo_scalar((req$argsQuery %||% list())$codigo, "")
  codigo
}

# Varios casos del pedido (`codigos`), sin repetir; vacío si el pedido es de uno.
.monitoreo_supervision_marcados_codigos_de <- function(parsed) {
  codigos <- trimws(as.character(unlist(parsed$codigos, use.names = FALSE)))
  unique(codigos[!is.na(codigos) & nzchar(codigos)])
}

#' Marca varios casos a la vez. Un caso que no se puede marcar (ya salió en una
#' ronda o no está en el corte) no detiene a los demás: vuelve en `omitidos`
#' con su motivo.
#' @noRd
monitoreo_supervision_marcar_varios <- function(marcados, codigos, conocidos, ya = character(0)) {
  omitidos <- list()
  for (codigo in codigos) {
    hecho <- tryCatch(monitoreo_supervision_marcar(marcados, codigo, conocidos = conocidos, ya = ya),
                      api_error = function(e) {
                        omitidos[[length(omitidos) + 1L]] <<- list(codigo = codigo, motivo = conditionMessage(e))
                        NULL
                      })
    if (!is.null(hecho)) marcados <- hecho$marcados
  }
  list(marcados = .monitoreo_supervision_marcados_normalizar(marcados), omitidos = omitidos)
}

mount_monitoreo_supervision_marcados <- function(pr) {
  ruta <- "/api/monitoreo/telefonico/supervision/marcados"
  pr |>
    plumber::pr_get(ruta, wrap_endpoint(function(req, res, ...) {
      sid <- .monitoreo_session(req, res)
      s <- session_get(sid)
      list(ok = TRUE, marcados = .monitoreo_supervision_marcados_de_sesion(s),
           supervisados = .monitoreo_supervision_supervisados(.monitoreo_supervision_rondas_normalizar(s[["monitoreo_supervision_rondas"]])))
    })) |>
    plumber::pr_post(ruta, wrap_endpoint(function(req, res, ...) {
      sid <- .monitoreo_session(req, res)
      parsed <- .monitoreo_parse_body(req)
      varios <- .monitoreo_supervision_marcados_codigos_de(parsed)
      if (length(varios)) {
        ctx <- .monitoreo_supervision_contexto(sid)
        hecho <- monitoreo_supervision_marcar_varios(
          .monitoreo_supervision_marcados_de_sesion(ctx$s), varios,
          conocidos = .monitoreo_supervision_conocidos(ctx$base, ctx$externos),
          ya = .monitoreo_supervision_ya_supervisados(ctx$rondas)
        )
        .monitoreo_supervision_marcados_guardar(sid, hecho$marcados)
        return(list(ok = TRUE, marcados = hecho$marcados, omitidos = hecho$omitidos))
      }
      # Primero lo barato: sin código no se arma el corte.
      codigo <- .monitoreo_supervision_marcados_exigir_codigo(.monitoreo_supervision_marcados_codigo_de(req, parsed))
      ctx <- .monitoreo_supervision_contexto(sid)
      hecho <- monitoreo_supervision_marcar(
        .monitoreo_supervision_marcados_de_sesion(ctx$s), codigo,
        nota = parsed$nota, conocidos = .monitoreo_supervision_conocidos(ctx$base, ctx$externos),
        ya = .monitoreo_supervision_ya_supervisados(ctx$rondas)
      )
      if (isTRUE(hecho$cambio)) .monitoreo_supervision_marcados_guardar(sid, hecho$marcados)
      list(ok = TRUE, marcado = hecho$marcado, marcados = hecho$marcados)
    })) |>
    plumber::pr_delete(ruta, wrap_endpoint(function(req, res, ...) {
      sid <- .monitoreo_session(req, res)
      parsed <- .monitoreo_parse_body(req)
      varios <- .monitoreo_supervision_marcados_codigos_de(parsed)
      if (length(varios)) {
        marcados <- .monitoreo_supervision_marcados_de_sesion(session_get(sid))
        for (codigo in varios) marcados <- monitoreo_supervision_desmarcar(marcados, codigo)$marcados
        .monitoreo_supervision_marcados_guardar(sid, marcados)
        return(list(ok = TRUE, marcados = marcados))
      }
      hecho <- monitoreo_supervision_desmarcar(.monitoreo_supervision_marcados_de_sesion(session_get(sid)),
                                               .monitoreo_supervision_marcados_codigo_de(req, parsed))
      if (isTRUE(hecho$quitado)) .monitoreo_supervision_marcados_guardar(sid, hecho$marcados)
      list(ok = TRUE, quitado = hecho$quitado, marcados = hecho$marcados)
    }))
}
