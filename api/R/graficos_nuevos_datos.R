# =============================================================================
# graficos_nuevos_datos.R — cifras de los gráficos por público y por opción
# =============================================================================
#
# Ocho gráficos comparten la misma lectura: puestos por público, barras por público, opciones por tipo, tipos de
# respuesta, opciones que se eligen juntas, opciones y su detalle, diferencias con el total y casos por público. Toda
# cifra de esos gráficos sale de `.gn_publicos()` y `.gn_porcentajes()`.
#
# Grano: una persona por fila. Público: una base, o un grupo del cruce dentro de su base. Denominador: quienes
# respondieron la pregunta (en opción múltiple, quienes marcaron alguna opción), con los filtros de la lámina y el peso
# de la base. N: esas mismas personas, sin ponderar. Las opciones se emparejan entre bases por su código y los grupos del
# cruce por su código; el rótulo nunca empareja.

#' Referencias de pregunta limpias (`"variable"` o `"base$variable"`)
#' @keywords internal
.gn_refs <- function(x, fn, arg, minimo = 1L) {
  refs <- trimws(as.character(unlist(x %||% character(0))))
  refs <- unique(refs[!is.na(refs) & nzchar(refs)])
  if (length(refs) < minimo) .plan_spec_abort(fn, ": falta `", arg, "`.")
  refs
}

#' Un texto opcional: `NULL` si no se escribió
#' @keywords internal
.gn_texto <- function(x) {
  x <- as.character(unlist(x %||% ""))[1]
  if (is.na(x) || !nzchar(trimws(x))) NULL else trimws(x)
}

#' Un número entero positivo o su valor de fábrica
#' @keywords internal
.gn_entero <- function(x, defecto) {
  x <- suppressWarnings(as.numeric(unlist(x %||% NA))[1])
  if (length(x) && is.finite(x) && x >= 1) as.integer(round(x)) else defecto
}

#' Códigos en vector, vengan separados por comas o en lista
#' @keywords internal
.gn_codigos <- function(x) {
  x <- trimws(unlist(strsplit(as.character(unlist(x %||% character(0))), ",", fixed = TRUE)))
  unique(x[!is.na(x) & nzchar(x)])
}

#' Grupos de opciones que define el analista: `list(list(rotulo, codigos))`
#'
#' Una opción pertenece a un solo grupo. Si está en dos, se avisa y queda en el primero.
#' @keywords internal
.gn_grupos <- function(grupos) {
  g <- lapply(as.list(grupos %||% list()), function(x) {
    x <- as.list(x)
    list(rotulo = .gn_texto(x$rotulo) %||% "", codigos = .gn_codigos(x$codigos))
  })
  g <- Filter(function(x) length(x$codigos) > 0L, g)
  vistos <- character(0)
  for (i in seq_along(g)) {
    rep <- intersect(g[[i]]$codigos, vistos)
    if (length(rep)) .pulso_aviso(sprintf("%s: %s ya está en otro grupo y se cuenta solo en el primero.",
                                          g[[i]]$rotulo, .base_lista(rep)))
    g[[i]]$codigos <- setdiff(g[[i]]$codigos, vistos)
    vistos <- c(vistos, g[[i]]$codigos)
  }
  Filter(function(x) length(x$codigos) > 0L, g)
}

#' Marcas de una pregunta por persona: matriz personas x opciones
#' @keywords internal
.gn_leer <- function(datos, ctx, excluir = NULL) {
  lec <- .explorador_leer(datos, ctx$var, ctx$instrumento)
  if (!lec$tipo %in% c("so", "sm")) {
    stop(sprintf("La pregunta %s no es de respuesta única ni múltiple.", ctx$var_requested %||% ctx$var), call. = FALSE)
  }
  niv <- lec$niveles
  mat <- if (identical(lec$tipo, "sm")) lec$mat else {
    vapply(niv$codigo, function(cd) !is.na(lec$codigo) & lec$codigo == cd, logical(nrow(datos)))
  }
  mat <- matrix(mat, nrow = nrow(datos), dimnames = list(NULL, niv$codigo))
  # Un código que no está en la lista ni lo marcó nadie no es una opción de la pregunta.
  ok <- niv$en_lista | colSums(mat) > 0
  niv <- niv[ok, , drop = FALSE]; mat <- mat[, ok, drop = FALSE]
  excluir <- .reporte_plan_excluir_opciones(excluir)
  if (length(excluir)) {
    fuera <- niv$codigo %in% excluir | .reporte_plan_norm_option_alias(niv$etiqueta) %in% .reporte_plan_norm_option_alias(excluir)
    # En respuesta única quien eligió una opción excluida sale de la base; en múltiple solo se oculta la opción, como en
    # el resto de gráficos.
    if (identical(lec$tipo, "so")) lec$valido <- lec$valido & !rowSums(mat[, fuera, drop = FALSE])
    niv <- niv[!fuera, , drop = FALSE]; mat <- mat[, !fuera, drop = FALSE]
  }
  list(tipo = lec$tipo, etiqueta = lec$label, niveles = niv, mat = mat, valido = lec$valido)
}

#' Los públicos de un gráfico con sus marcas
#'
#' @param refs La pregunta en cada base. @param cruce Preguntas de respuesta única que dividen a cada base.
#' @return Lista de públicos: `clave`, `nombre`, `base`, `mat`, `valido`, `peso`, `n` (casos), `niveles`, `tipo`.
#' @keywords internal
.gn_publicos <- function(refs, cruce = NULL, filtros = list(), excluir = NULL, resolver, filtrar) {
  cruce <- .gn_codigos(cruce)
  usados <- character(0)
  salida <- list()
  for (ref in refs) {
    ctx <- resolver(ref, arg_name = "vars")
    datos <- filtrar(filtros, source = ctx$source)
    lec <- .gn_leer(datos, ctx, excluir)
    peso <- if (nrow(datos)) .peso_vec(datos) else numeric(0)
    base <- ctx$source
    nombre_base <- if (.gn_base_sin_nombre(base)) "" else .radar_mb_capitalizar(base)
    uno <- function(clave, nombre, idx) list(
      clave = clave, nombre = nombre, base = base, nombre_base = nombre_base, tipo = lec$tipo, etiqueta = lec$etiqueta,
      niveles = lec$niveles, mat = lec$mat[idx, , drop = FALSE], valido = lec$valido[idx], peso = peso[idx], n = sum(lec$valido[idx]))
    grupos <- NULL
    for (cr in cruce) {
      partes <- .graficos_ref_parts(cr)
      if (nzchar(partes$source %||% "") && !identical(partes$source, base)) next
      cx <- tryCatch(resolver(partes$name, source = base, arg_name = "cruce"), error = function(e) NULL)
      if (is.null(cx) || !cx$var %in% names(cx$data)) next
      gl <- .gn_leer(datos, cx, NULL)
      if (!identical(gl$tipo, "so")) stop(sprintf("La pregunta %s que divide al público no es de respuesta única.", cr), call. = FALSE)
      usados <- c(usados, cr)
      grupos <- lapply(seq_len(nrow(gl$niveles)), function(i) {
        cd <- gl$niveles$codigo[i]
        uno(paste(base, cx$var, cd, sep = "|"), gl$niveles$etiqueta[i], gl$mat[, cd])
      })
      sin <- sum(lec$valido & !gl$valido)
      if (sin > 0) .pulso_aviso(sprintf("%s: %d %s sin respuesta en %s no entran a la comparación.", nombre_base %||% base, sin,
                                        if (sin == 1L) "caso" else "casos", cr))
      break
    }
    salida <- c(salida, grupos %||% list(uno(base, nombre_base, rep(TRUE, nrow(datos)))))
  }
  falta <- setdiff(cruce, usados)
  if (length(falta)) .pulso_aviso(sprintf("%s no está en las bases del gráfico y no las divide.", .base_lista(falta)))
  # Un público con nombre repetido en dos bases lleva el de su base.
  nombres <- vapply(salida, `[[`, "", "nombre")
  rep <- nombres %in% nombres[duplicated(nombres)]
  for (i in which(rep)) if (nzchar(salida[[i]]$nombre_base) && !identical(salida[[i]]$nombre_base, nombres[i])) {
    salida[[i]]$nombre <- paste(salida[[i]]$nombre_base, nombres[i], sep = ", ")
  }
  Filter(function(p) p$n > 0L, salida)
}

#' ¿La base no tiene un nombre que mostrar? (estudio de una sola base)
#' @keywords internal
.gn_base_sin_nombre <- function(base) {
  base <- as.character(base %||% "")[1]
  is.na(base) || !nzchar(base) || identical(base, "default") || isTRUE(.base_fuente_sin_nombre(base))
}

#' Opciones de todos los públicos, por código y en el orden de la primera base que las trae
#' @keywords internal
.gn_opciones <- function(publicos) {
  todas <- do.call(rbind, lapply(publicos, function(p) p$niveles[, c("codigo", "etiqueta")]))
  todas <- todas[!duplicated(todas$codigo), , drop = FALSE]
  rownames(todas) <- NULL
  todas
}

#' Proporción ponderada de cada columna de marcas sobre quienes respondieron
#' @keywords internal
.gn_prop <- function(mat, valido, peso) {
  base <- sum(peso[valido])
  if (!is.finite(base) || base <= 0) return(stats::setNames(rep(NA_real_, ncol(mat)), colnames(mat)))
  colSums(mat[valido, , drop = FALSE] * peso[valido]) / base
}

#' Matriz opciones x públicos con la proporción de cada una; `NA` si la opción no existe en la base del público
#' @keywords internal
.gn_porcentajes <- function(publicos, codigos) {
  V <- vapply(publicos, function(p) unname(.gn_prop(p$mat, p$valido, p$peso)[codigos]), numeric(length(codigos)))
  matrix(V, nrow = length(codigos), dimnames = list(codigos, vapply(publicos, `[[`, "", "clave")))
}

#' Junta opciones en los grupos del analista: la persona cuenta en un grupo si marcó al menos una de sus opciones
#' @keywords internal
.gn_agrupar <- function(publicos, grupos) {
  if (!length(grupos)) return(publicos)
  lapply(publicos, function(p) {
    M <- vapply(grupos, function(g) rowSums(p$mat[, intersect(g$codigos, colnames(p$mat)), drop = FALSE]) > 0, logical(nrow(p$mat)))
    M <- matrix(M, nrow = nrow(p$mat))
    ids <- paste0("grupo_", seq_along(grupos))
    libres <- setdiff(colnames(p$mat), unlist(lapply(grupos, `[[`, "codigos")))
    p$mat <- cbind(matrix(M, nrow = nrow(p$mat), dimnames = list(NULL, ids)), p$mat[, libres, drop = FALSE])
    p$niveles <- rbind(
      data.frame(codigo = ids, etiqueta = vapply(grupos, `[[`, "", "rotulo"), stringsAsFactors = FALSE),
      p$niveles[p$niveles$codigo %in% libres, c("codigo", "etiqueta")])
    p
  })
}

#' Porcentaje entero, como se escribe
#' @keywords internal
.gn_ent <- function(p) .pulso_round_half_up(100 * p)
#' @keywords internal
.gn_pct <- function(p) ifelse(is.finite(p), paste0(.gn_ent(p), "%"), "")
#' Diferencia en puntos entre dos porcentajes tal como se leen en la lámina
#' @keywords internal
.gn_puntos <- function(p, ref) .gn_ent(p) - .gn_ent(ref)
#' "+12", "-4" o "0"
#' @keywords internal
.gn_signo <- function(d) ifelse(!is.finite(d), "", ifelse(d > 0, paste0("+", d), as.character(d)))

#' Nota de base: los casos de cada base
#'
#' Los grupos de una misma base suman en ella: sus casos ya van junto a su nombre y la etiqueta de una respuesta no sirve
#' de sustantivo ("214 18 a 29").
#' @keywords internal
.gn_nota_base <- function(publicos) {
  if (!length(publicos)) return("")
  base <- vapply(publicos, function(p) as.character(p$base %||% ""), ""); uno <- publicos[!duplicated(base)]
  n <- vapply(unique(base), function(b) as.character(.dumbbell_fmt_casos(sum(vapply(publicos[base == b], function(p) as.numeric(p$n), 0)))), "")
  nom <- vapply(uno, function(p) if (nzchar(p$nombre_base %||% "")) .base_rotulo(p$nombre_base) else "", "")
  paste0("Base: ", .base_lista(trimws(paste(n, nom))), ".")
}

#' Orden de las filas y recorte a las primeras `maximo`
#'
#' @param V Matriz opciones x públicos. @param orden "promedio", "primero" (el primer público) o "declarado".
#' @param al_final Códigos que cierran la lista, fuera del orden y del recorte.
#' @return Lista con `codigos` y `nota` (cuántas opciones quedaron fuera).
#' @keywords internal
.gn_orden <- function(V, orden = "promedio", maximo = NULL, al_final = character(0)) {
  cods <- setdiff(rownames(V), al_final)
  X <- V[cods, , drop = FALSE]
  punt <- if (identical(orden, "primero")) X[, 1] else rowMeans(X, na.rm = TRUE)
  punt[!is.finite(punt)] <- -1
  por_valor <- cods[order(-punt, seq_along(cods))]
  total <- length(cods); nota <- NULL
  if (!is.null(maximo) && total > maximo) {
    quedan <- por_valor[seq_len(maximo)]
    nota <- sprintf("Se muestran las %d opciones con mayor porcentaje, de %d.", maximo, total)
    por_valor <- quedan; cods <- cods[cods %in% quedan]
  }
  list(codigos = c(if (identical(orden, "declarado")) cods else por_valor, intersect(al_final, rownames(V))), nota = nota)
}

#' Quita los públicos con menos casos que el piso de las comparaciones y lo dice en el pie
#' @keywords internal
.gn_omitir_chicos <- function(publicos, piso = .COMPARACION_PISO_CASOS) {
  chico <- vapply(publicos, function(p) p$n < piso, TRUE)
  if (!any(chico) || all(chico) || length(publicos) < 2L) return(list(publicos = publicos, nota = NULL))
  quien <- vapply(publicos[chico], function(p) sprintf("%s (%d %s)", p$nombre, as.integer(p$n), if (p$n == 1) "caso" else "casos"), "")
  list(publicos = publicos[!chico], nota = sprintf("No se %s %s.", if (sum(chico) == 1L) "muestra" else "muestran", .base_lista(quien)))
}

#' La pregunta que nombra a uno de estos gráficos en el Word, donde cada figura lleva su título; `NULL` en los demás
#' @keywords internal
.gn_pregunta_titulo <- function(el) if (isTRUE(el$.element_type %in% .GN_TIPOS)) (unlist(el[["pregunta"]] %||% el[["vars"]] %||% el[["preguntas"]]) %||% NULL)[1]

#' ¿Las opciones forman una escala con un lado desfavorable? Se lee de sus extremos, como en las escalas de la lámina
#' @keywords internal
.gn_sentido <- function(etiquetas) {
  especial <- grepl(.DIVERGENTES_ESPECIAL, etiquetas, ignore.case = TRUE)
  if (sum(!especial) < 3L) NA_character_ else .escala_arm_sentido(etiquetas[!especial])
}

#' Colores de las respuestas de un detalle: los que el analista dio a su lista; en una escala con lado favorable y
#' desfavorable, los de escala del informe; en el resto (una frecuencia), tonos de azul
#' @param lista Nombre de la lista de opciones. @param paleta `.paleta_auto` del render, si lo hay.
#' @return Vector de colores en el orden de `etiquetas`, o `NULL` si van en azul.
#' @keywords internal
.gn_colores_detalle <- function(etiquetas, lista = "", paleta = NULL) {
  pal <- if (is.function(paleta)) paleta(lista, opciones = etiquetas)
  polar <- !is.na(.gn_sentido(etiquetas)) && !identical(.escala_arm_tema(etiquetas), "frecuencia")
  if (!polar && !.paleta_es_de_usuario(pal)) return(NULL)
  base <- unname(.paleta_likert_recetario(etiquetas))
  i <- match(.paleta_norm_etiqueta(etiquetas), .paleta_norm_etiqueta(names(pal)))
  ifelse(is.na(i), base, unname(as.character(pal))[i])
}
