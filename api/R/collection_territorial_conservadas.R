# collection_territorial_conservadas.R — manzanas que el equipo decidió conservar tras revisarlas.
#
# Origen de la muestra avisa de las manzanas fuera de lo habitual (muy grandes, sin viviendas, que no alcanzan). Quien
# coordina puede pedir otra o conservarla con una nota: lo segundo se guarda aquí y esa manzana deja de avisar.
#
# Clave de sesión persistible `material_territorial_conservadas`: lista de {campaign_id, unit_id, motivo, viviendas,
# nota, en}. Vale para esa manzana, con ese motivo y con las viviendas que tenía: si la muestra cambia y trae otra
# cosa, vuelve a avisar.
#
#   POST /api/recopiladores/campaigns/territorial/conservadas           {id, unit_id, motivo, nota}
#   POST /api/recopiladores/campaigns/territorial/conservadas/quitar    {id, unit_id}  vuelve a avisar
#
# Las dos devuelven las unidades de la campaña, cada una con su `conservada` (o NA).

.MTCO_NOTA_MAX <- 300L

.mtco_de_sesion <- function(s, campaign_id) {
  x <- s$material_territorial_conservadas
  if (!is.list(x)) return(list())
  unname(Filter(function(r) is.list(r) && identical(.mtf_txt(r$campaign_id), campaign_id) && nzchar(.mtf_txt(r$unit_id)), x))
}

# Cada unidad con la constancia que le corresponde; NA si no la hay o si sus viviendas cambiaron.
.mtco_en_unidades <- function(s, campaign_id, units) {
  x <- .mtco_de_sesion(s, campaign_id)
  de_id <- stats::setNames(x, vapply(x, function(r) .mtf_txt(r$unit_id), ""))
  lapply(units, function(u) {
    r <- if (length(de_id)) de_id[[u$unit_id]] else NULL
    vigente <- !is.null(r) && identical(.mtf_txt(r$viviendas), .mtf_txt(u$viviendas))
    c(u, list(conservada = if (vigente) list(motivo = .mtf_txt(r$motivo), nota = .mtf_txt(r$nota), en = .mtf_txt(r$en)) else NA))
  })
}

.mtco_guardar <- function(sid, campaign_id, unit_id, nueva = NULL) {
  todas <- session_get(sid)$material_territorial_conservadas
  if (!is.list(todas)) todas <- list()
  otras <- Filter(function(r) !(identical(.mtf_txt(r$campaign_id), campaign_id) && identical(.mtf_txt(r$unit_id), unit_id)), todas)
  session_set(sid, "material_territorial_conservadas", c(unname(otras), if (!is.null(nueva)) list(nueva)))
  collection_territorial_unidades(sid, campaign_id)
}

.mtco_unidad <- function(sid, campaign_id, unit_id) {
  l <- collection_territorial_unidades(sid, campaign_id)
  u <- if (identical(l$kind, "ump")) Find(function(x) identical(x$unit_id, .mtf_txt(unit_id)), l$units) else NULL
  if (is.null(u)) {
    stop_api(404, "E_COLLECTION_TERRITORIAL_CONSERVADA_UNIDAD", "Esa manzana no está en la muestra enviada.",
             details = list(unit_id = .mtf_txt(unit_id)))
  }
  list(campaign_id = l$campaign_id, u = u)
}

#' Conserva una manzana observada, con la nota de quien la revisó.
#' @keywords internal
collection_territorial_conservar <- function(sid, campaign_id = NULL, unit_id = NULL, motivo = NULL, nota = NULL) {
  x <- .mtco_unidad(sid, campaign_id, unit_id)
  motivo <- .mtf_txt(motivo); nota <- .mtf_txt(nota)
  if (!nzchar(motivo) || !nzchar(nota) || nchar(nota) > .MTCO_NOTA_MAX) {
    stop_api(422, "E_COLLECTION_TERRITORIAL_CONSERVADA_INVALIDA",
             sprintf("La nota explica por qué se conserva la manzana: de 1 a %d caracteres.", .MTCO_NOTA_MAX),
             details = list(unit_id = x$u$unit_id))
  }
  .mtco_guardar(sid, x$campaign_id, x$u$unit_id,
                list(campaign_id = x$campaign_id, unit_id = x$u$unit_id, motivo = motivo, viviendas = .mtf_txt(x$u$viviendas),
                     nota = nota, en = .collection_now_iso()))
}

#' Quita la constancia: la manzana vuelve a la lista por revisar.
#' @keywords internal
collection_territorial_conservar_quitar <- function(sid, campaign_id = NULL, unit_id = NULL) {
  x <- .mtco_unidad(sid, campaign_id, unit_id)
  .mtco_guardar(sid, x$campaign_id, x$u$unit_id)
}

mount_territorial_conservadas <- function(pr) {
  B <- "/api/recopiladores/campaigns/territorial/conservadas"
  pr |>
    plumber::pr_post(B, wrap_endpoint(function(req, res, ...) {
      b <- .collection_parse_body(req)
      collection_territorial_conservar(session_header(req), b[["id"]], b[["unit_id"]], b[["motivo"]], b[["nota"]])
    })) |>
    plumber::pr_post(paste0(B, "/quitar"), wrap_endpoint(function(req, res, ...) {
      b <- .collection_parse_body(req)
      collection_territorial_conservar_quitar(session_header(req), b[["id"]], b[["unit_id"]])
    }))
}
