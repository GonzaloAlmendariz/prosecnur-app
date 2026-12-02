# collection_territorial_supervisores.R: supervisor de mesa y supervisores de campo de la campaña territorial
# (ADR 0155 §6: "La ficha por UMP lleva encuestador, supervisor de mesa y supervisor de campo, que se asignan en
# el Plan de campo. Monitoreo lee de ahí al responsable de cada UMP").
#
# Se guardan junto a la asignación UMP → encuestador (`material_territorial_asignacion$supervisores`, campo
# aditivo del schema v1; sin él, vacío):
#   supervisores = list(mesa = "<nombre>", campo = list(<clave del ámbito> = "<nombre>"))
# Uno de mesa por campaña y uno de campo por ámbito de supervisión. El ámbito se deduce de la propia unidad,
# nunca de un rótulo de otra fuente:
#   - UMP (titular o reemplazo): su distrito, con clave el ubigeo (o el nombre del distrito si la unidad no
#     trae ubigeo);
#   - por cuotas, una zona o sede: la propia unidad (clave `unit_id`);
#   - por cuotas, una ficha: su zona o área (`zona_o_area`).
# Una clave que no es un ámbito de la muestra enviada se rechaza al guardar (422) y, si quedó de una muestra
# anterior, el GET la devuelve en `supervisores_fuera_de_la_muestra`. Sólo nombres del equipo, nunca un DNI.

.MTS_NOMBRE_MAX <- 80L

# Un objeto JSON vacío ({}), no una lista vacía ([]).
.mts_objeto_vacio <- function() structure(list(), names = character(0))

#' Ámbito de supervisión de campo de una unidad de la campaña, o NULL si la unidad no trae con qué deducirlo.
#' @keywords internal
.mts_ambito <- function(u) {
  rol <- .mtf_txt(u$role)
  if (rol %in% c("titular", "reemplazo", "")) {
    distrito <- .mtf_txt(u$distrito)
    clave <- .mtf_txt(u$ubigeo)
    if (!nzchar(clave)) clave <- distrito
    if (!nzchar(clave)) return(NULL)
    return(list(clave = clave, rotulo = if (nzchar(distrito)) .hojas_ruta_ficha_nombre(distrito) else clave, tipo = "distrito"))
  }
  if (identical(rol, "ficha")) {
    clave <- .mtf_txt(u$zona_o_area)
    if (!nzchar(clave)) return(NULL)
    nombre <- .mtf_txt(u$zona_o_area_nombre)
    return(list(clave = clave, rotulo = if (nzchar(nombre)) nombre else clave, tipo = "zona"))
  }
  clave <- .mtf_txt(u$unit_id)
  if (!nzchar(clave)) return(NULL)
  list(clave = clave, rotulo = if (nzchar(.mtf_txt(u$label))) .mtf_txt(u$label) else clave,
       tipo = if (identical(.mtf_txt(u$tipo_unidad), "sede")) "sede" else "zona")
}

#' Ámbitos de supervisión de las unidades, en el orden en que aparecen, con cuántas unidades tiene cada uno.
#' @keywords internal
.mts_ambitos <- function(unidades) {
  out <- list()
  for (u in unidades) {
    a <- .mts_ambito(u)
    if (is.null(a)) next
    if (is.null(out[[a$clave]])) out[[a$clave]] <- c(a, list(unidades = 0L))
    out[[a$clave]]$unidades <- out[[a$clave]]$unidades + 1L
  }
  unname(out)
}

#' Los supervisores guardados, normalizados al leer: lo que no tiene forma se ignora.
#' @keywords internal
.mts_limpiar <- function(x) {
  x <- if (is.list(x)) x else list()
  mesa <- .mtf_txt(x$mesa)
  if (nchar(mesa) > .MTS_NOMBRE_MAX) mesa <- ""
  campo <- list()
  if (is.list(x$campo)) {
    for (k in names(x$campo)) {
      v <- .mtf_txt(x$campo[[k]])
      if (nzchar(k) && nzchar(v) && nchar(v) <= .MTS_NOMBRE_MAX) campo[[k]] <- v
    }
  }
  list(mesa = mesa, campo = if (length(campo)) campo else .mts_objeto_vacio())
}

#' Valida los supervisores pedidos contra los ámbitos de la muestra enviada.
#' @return `list(valor, problemas)`; `valor` ya limpio, `problemas` con su campo y su motivo.
#' @keywords internal
.mts_validar <- function(pedido, ambitos) {
  problemas <- list()
  agregar <- function(...) problemas[[length(problemas) + 1L]] <<- list(...)
  if (is.data.frame(pedido)) pedido <- as.list(pedido)
  if (!is.list(pedido) || (length(pedido) && is.null(names(pedido)))) {
    agregar(campo = "supervisores", motivo = "Los supervisores llegan como un objeto con \"mesa\" y \"campo\".")
    return(list(valor = .mts_limpiar(NULL), problemas = problemas))
  }
  for (k in setdiff(names(pedido), c("mesa", "campo"))) agregar(campo = k, motivo = "Ese campo de supervisores no existe.")
  mesa <- .mtf_txt(pedido$mesa)
  if (nchar(mesa) > .MTS_NOMBRE_MAX) {
    agregar(campo = "mesa", motivo = sprintf("El nombre tiene más de %d caracteres.", .MTS_NOMBRE_MAX))
    mesa <- ""
  }
  campo_in <- pedido$campo %||% list()
  if (is.data.frame(campo_in)) campo_in <- as.list(campo_in)
  campo <- list()
  if (!is.list(campo_in) || (length(campo_in) && is.null(names(campo_in)))) {
    agregar(campo = "campo", motivo = "El supervisor de campo llega por distrito o zona, con su clave.")
  } else {
    claves <- vapply(ambitos, `[[`, "", "clave")
    for (k in names(campo_in)) {
      v <- .mtf_txt(campo_in[[k]])
      if (!k %in% claves) {
        agregar(campo = "campo", clave = k, motivo = "No es un distrito ni una zona de la muestra enviada.")
      } else if (nchar(v) > .MTS_NOMBRE_MAX) {
        agregar(campo = "campo", clave = k, motivo = sprintf("El nombre tiene más de %d caracteres.", .MTS_NOMBRE_MAX))
      } else if (nzchar(v)) {
        campo[[k]] <- v
      }
    }
  }
  list(valor = list(mesa = mesa, campo = if (length(campo)) campo else .mts_objeto_vacio()), problemas = problemas)
}

#' El supervisor de campo de una unidad ("" si su ámbito no tiene uno).
#' @keywords internal
.mts_de_unidad <- function(sup, u) {
  a <- .mts_ambito(u)
  if (is.null(a)) return(list(clave = "", supervisor_campo = ""))
  list(clave = a$clave, supervisor_campo = .mtf_txt((sup$campo %||% list())[[a$clave]]))
}

#' Lo que el GET de la asignación agrega sobre supervisores: el par guardado, los ámbitos de la muestra con su
#' supervisor y las claves guardadas que ya no son de la muestra.
#' @keywords internal
.mts_lectura <- function(sup, unidades) {
  ambitos <- .mts_ambitos(unidades)
  claves <- vapply(ambitos, `[[`, "", "clave")
  list(
    supervisores = sup,
    ambitos_supervision = lapply(ambitos, function(a) c(a, list(supervisor = .mtf_txt((sup$campo %||% list())[[a$clave]])))),
    supervisores_fuera_de_la_muestra = as.list(setdiff(names(sup$campo %||% list()), claves))
  )
}

#' Cada fila de la asignación con el ámbito y el supervisor de campo de su unidad (cruce por `id_manzana`).
#' @keywords internal
.mts_en_filas <- function(filas, unidades, sup) {
  de <- stats::setNames(unidades, vapply(unidades, `[[`, "", "unit_id"))
  lapply(filas, function(f) {
    u <- de[[.mtf_txt(f$id_manzana)]]
    x <- if (is.null(u)) list(clave = "", supervisor_campo = "") else .mts_de_unidad(sup, u)
    f$ambito_supervision <- x$clave
    f$supervisor_campo <- x$supervisor_campo
    f
  })
}

#' Encuestador, supervisor de mesa y supervisor de campo de una UMP, para la sección A de la ficha.
#'
#' Lee la campaña territorial de Material: sólo si su foto es la muestra vigente y la asignación es de esa foto.
#' Si no, todo vacío con el `motivo` (la ficha deja las celdas en blanco para llenarlas a mano, como antes).
#' El encuestador sólo se escribe si está en el equipo de Monitoreo, como en las hojas de ruteo.
#' @keywords internal
collection_territorial_personal_de_ficha <- function(sid, id_manzana) {
  .mts_personal_resolver(sid)(id_manzana)
}

#' El personal de todas las UMP y reemplazos de la campaña territorial, por identificador de manzana.
#'
#' Para la entrega ZIP: el job no tiene sesión, así que esto se calcula antes de lanzarlo y viaja en sus
#' argumentos. Solo lleva las unidades del envío con algún dato; sin campaña vigente devuelve `list()` y las
#' fichas quedan en blanco, como en la vista previa.
#' @return lista con nombre `id_manzana` de `list(encuestador, supervisor_mesa, supervisor_campo)`.
#' @keywords internal
collection_territorial_personal_de_fichas <- function(sid) {
  s <- session_get(sid)
  hit <- .mcamp_list(s)$territorial
  if (is.null(hit)) return(list())
  asig <- collection_territorial_asignacion_get(sid, hit$entry$id)
  if (isTRUE(asig$sin_fuente) || isTRUE(asig$stale) || isTRUE(asig$desactualizada)) return(list())
  ids <- vapply(.mta_unidades(.mcamp_territorial_envio(s, asig$fase)), function(u) .mtf_txt(u$unit_id), "")
  resolver <- .mts_personal_resolver(sid)
  campos <- c("encuestador", "supervisor_mesa", "supervisor_campo")
  out <- list()
  for (id in unique(ids[nzchar(ids)])) {
    p <- resolver(id)[campos]
    if (any(nzchar(unlist(p)))) out[[id]] <- p
  }
  out
}

# Lee la campaña una sola vez y devuelve `function(id_manzana)` con el personal de esa unidad.
.mts_personal_resolver <- function(sid) {
  vacio <- function(motivo) list(encuestador = "", supervisor_mesa = "", supervisor_campo = "", motivo = motivo)
  s <- session_get(sid)
  hit <- .mcamp_list(s)$territorial
  if (is.null(hit)) return(function(id_manzana) vacio("sin_campana"))
  asig <- collection_territorial_asignacion_get(sid, hit$entry$id)
  if (isTRUE(asig$sin_fuente)) return(function(id_manzana) vacio("sin_envio"))
  if (isTRUE(asig$stale) || isTRUE(asig$desactualizada)) return(function(id_manzana) vacio("otra_muestra"))
  unidades <- .mta_unidades(.mcamp_territorial_envio(s, asig$fase))
  nombre_de <- stats::setNames(vapply(asig$equipo, `[[`, "", "nombre"), vapply(asig$equipo, `[[`, "", "codigo"))
  function(id_manzana) {
    id <- .mtf_txt(id_manzana)
    u <- Find(function(x) identical(x$unit_id, id), unidades)
    if (is.null(u)) return(vacio("fuera_de_la_muestra"))
    fila <- Find(function(a) identical(.mtf_txt(a$id_manzana), id), asig$asignacion)
    cod <- .mtf_txt((fila %||% list())$codigo)
    enc <- if (nzchar(cod) && !is.na(nombre_de[cod])) .mtp_encuestador_rotulo(cod, unname(nombre_de[cod])) else ""
    list(encuestador = enc, supervisor_mesa = .mtf_txt(asig$supervisores$mesa),
         supervisor_campo = .mts_de_unidad(asig$supervisores, u)$supervisor_campo, motivo = "")
  }
}

#' Agrega los supervisores al Excel de asignación: el de mesa en la fila sobre la cabecera y el de campo en una
#' columna al final, por fila (cruce por el identificador de la unidad). Se escriben para campo; al subir el
#' archivo no se leen: se editan en Material de campo.
#' @param ids identificador de la unidad de cada fila de datos, en orden.
#' @return el número de la columna agregada (invisible).
#' @keywords internal
.mts_excel_agregar <- function(wb, hoja, ids, unidades, sup, fila_cabecera, col) {
  de <- stats::setNames(unidades, vapply(unidades, `[[`, "", "unit_id"))
  valores <- vapply(ids, function(id) {
    u <- de[[id]]
    if (is.null(u)) "" else .mts_de_unidad(sup, u)$supervisor_campo
  }, "")
  openxlsx::writeData(wb, hoja, data.frame(`Supervisor de campo` = valores, check.names = FALSE), startCol = col, startRow = fila_cabecera,
                      headerStyle = openxlsx::createStyle(textDecoration = "bold", fgFill = "#1F3A5F", fontColour = "#FFFFFF",
                                                          border = "Bottom", wrapText = TRUE, valign = "center"))
  openxlsx::setColWidths(wb, hoja, cols = col, widths = 28)
  mesa <- .mtf_txt(sup$mesa)
  if (nzchar(mesa)) {
    openxlsx::writeData(wb, hoja, sprintf("Supervisor de mesa: %s", mesa), startRow = fila_cabecera - 1L)
    openxlsx::addStyle(wb, hoja, openxlsx::createStyle(textDecoration = "bold"), rows = fila_cabecera - 1L, cols = 1)
  }
  invisible(col)
}
