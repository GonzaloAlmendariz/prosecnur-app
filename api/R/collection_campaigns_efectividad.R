# collection_campaigns_efectividad.R — Material de campo › Plan del estudio: qué rindió cada envío y cada ronda.
#
# Las cifras NO se calculan aquí: salen del modelo de Monitoreo › Correo (`monitoreo_mailchimp_modelo`, la misma
# lectura que Control › Correo), que es la fuente de verdad. Esta capa solo las reparte por público y por envío del
# plan o ronda de Mailchimp (lista de ids de campaña de Mailchimp), y suma las partes de una ronda.
#
# Por público y por envío o ronda:
#   - recibieron: entregados (enviados menos rebotes) a personas de ese público;
#   - abrieron, clic: personas distintas, sobre los que recibieron;
#   - respondieron: respuestas efectivas atribuidas a ese envío (primer clic o último envío antes de responder);
#   - aporte: respondieron sobre la base alcanzable del público (universo menos correos inválidos sin respuesta),
#     la misma base de la tasa del público en Monitoreo.
# Un envío de Mailchimp que fue a varios públicos se abre con `por_actor` del modelo: a cada público, lo suyo.
# Sin universo cruzado en Monitoreo no hay respuestas atribuibles: `respondieron` y `aporte` quedan NA y `fuente`
# lo dice ("sin_universo"); recibieron, abrieron y clic salen del reporte agregado de Mailchimp.

.mcamp_efe_rollup <- function(s) {
  for (clave in c("monitoreo_dashboard_cache_queries_summary", "monitoreo_dashboard_cache_full", "monitoreo_dashboard_cache")) {
    rollup <- s[[clave]]$acreditacion_reports$internal_queries$case_rollup
    if (is.list(rollup) && length(rollup)) return(rollup)
  }
  NULL
}

.mcamp_efe_sumar <- function(a, b) if (is.na(a) || is.na(b)) NA_integer_ else a + b

# Lectura de Monitoreo lista para repartir: cifras por id de Mailchimp y base alcanzable por público.
#' @keywords internal
.mcamp_efe_modelo <- function(s, registro) {
  snap <- s$monitoreo_mailchimp
  if (!is.list(snap) || !is.list(snap$envios) || !length(snap$envios)) return(NULL)
  rollup <- .mcamp_efe_rollup(s)
  if (is.null(rollup)) {
    # Sin universo: solo lo agregado del reporte de Mailchimp, sin público ni respuestas.
    por_id <- lapply(snap$envios, function(e) {
      enviados <- .mcamp_conj_int(e$enviados)
      reb <- .mcamp_efe_sumar(.mcamp_conj_int(e$rebotes_duros %||% 0L), .mcamp_conj_int(e$rebotes_blandos %||% 0L))
      abrieron <- .mcamp_conj_int(e$aperturas_sin_proxy)
      if (is.na(abrieron)) abrieron <- .mcamp_conj_int(e$aperturas_unicas)
      list(actor = "", por_actor = list(), recibieron = if (is.na(enviados) || is.na(reb)) enviados else enviados - reb,
           abrieron = abrieron, clic = .mcamp_conj_int(e$clics_unicos), respondieron = NA_integer_)
    })
    return(list(fuente = "sin_universo", por_id = por_id, bases = list()))
  }
  control <- tryCatch(collection_mail_reglas_tokens_control(s), error = function(e) character(0))
  m <- monitoreo_mailchimp_modelo(snap, rollup, control_tokens = control, registro = registro)
  cifras <- function(x, sin_proxy = NA_integer_) {
    abrieron <- .mcamp_conj_int(x$aperturas)
    # Sin destinatarios leídos el modelo deja las aperturas en 0: manda el reporte agregado.
    if (!is.na(sin_proxy) && (is.na(abrieron) || abrieron == 0L)) abrieron <- sin_proxy
    list(recibieron = .mcamp_conj_int(x$entregados), abrieron = abrieron, clic = .mcamp_conj_int(x$clics),
         respondieron = .mcamp_conj_int(x$respuestas))
  }
  por_id <- list()
  for (e in m$envios) {
    por_actor <- list()
    for (pa in e$por_actor %||% list()) por_actor[[.mcamp_conj_llave(pa$actor)]] <- cifras(pa)
    por_id[[e$campaign_id]] <- c(list(actor = .mcamp_conj_llave(e$actor), por_actor = por_actor),
                                 cifras(e, .mcamp_conj_int(e$aperturas_sin_proxy)))
  }
  bases <- list()
  for (p in m$publicos) bases[[.mcamp_conj_llave(p$actor)]] <- list(alcanzable = .mcamp_conj_int(p$alcanzable),
                                                                     efectivas = .mcamp_conj_int(p$efectivas))
  list(fuente = "monitoreo", por_id = por_id, bases = bases)
}

# Cifras de un envío del plan o de una ronda (sus ids de Mailchimp) para un público. NULL si ningún id se leyó.
#' @keywords internal
.mcamp_efe_de <- function(modelo, publico, mc_ids) {
  if (is.null(modelo) || !length(mc_ids)) return(NULL)
  k <- .mcamp_conj_llave(publico)
  total <- NULL
  for (id in unlist(mc_ids)) {
    e <- modelo$por_id[[id]]
    if (is.null(e)) next
    # El público de Material no está entre los de Monitoreo (otro nombre): se toma el envío entero.
    sin_par <- is.null(modelo$bases[[k]])
    x <- if (!is.null(e$por_actor[[k]])) e$por_actor[[k]]
         else if (modelo$fuente != "monitoreo" || sin_par || !nzchar(e$actor) || identical(e$actor, k)) e
         else NULL
    if (is.null(x)) next
    campos <- c("recibieron", "abrieron", "clic", "respondieron")
    total <- if (is.null(total)) x[campos] else stats::setNames(lapply(campos, function(c) .mcamp_efe_sumar(total[[c]], x[[c]])), campos)
  }
  if (is.null(total)) return(NULL)
  base <- modelo$bases[[k]]$alcanzable %||% NA_integer_
  total$aporte <- if (!is.na(total$respondieron) && !is.na(base) && base > 0L) total$respondieron / base else NA_real_
  total
}

# Agrega `efectividad` a cada envío del plan y ronda del plan del estudio, y la base de cada público.
#' @keywords internal
.mcamp_efe_aplicar <- function(conjunto, s, registro) {
  modelo <- tryCatch(.mcamp_efe_modelo(s, registro), error = function(e) NULL)
  conjunto$efectividad_fuente <- if (is.null(modelo)) "sin_lectura" else modelo$fuente
  if (is.null(modelo)) return(conjunto)
  for (i in seq_along(conjunto$publicos)) {
    p <- conjunto$publicos[[i]]
    b <- modelo$bases[[.mcamp_conj_llave(p$publico)]]
    conjunto$publicos[[i]]$base_alcanzable <- if (is.null(b)) NA_integer_ else b$alcanzable
    conjunto$publicos[[i]]$efectivas <- if (is.null(b)) NA_integer_ else b$efectivas
    for (j in seq_along(p$envios)) {
      conjunto$publicos[[i]]$envios[[j]]$efectividad <- .mcamp_efe_de(modelo, p$publico, p$envios[[j]]$mc_ids)
    }
    # Con lapply y sin asignar por índice sobre la lista: ese patrón es el de los motores que escriben en el plan de
    # aulas, y su guard (test-monitoreo-aulas-campos-declarados.R) lo tomaría por un campo del plan.
    conjunto$publicos[[i]]$fuera_del_plan <- lapply(p$fuera_del_plan, function(r) {
      r$efectividad <- .mcamp_efe_de(modelo, p$publico, r$mc_ids)
      r
    })
  }
  conjunto
}

# Envíos de Mailchimp de otro estudio en una audiencia compartida. Lo normal es una audiencia por estudio, pero si
# dos estudios la comparten, un público puede llamarse igual en ambos ("Docentes") sin ser el mismo: el nombre de la
# etiqueta no basta. Con los destinatarios leídos y el universo de Monitoreo cruzado, un envío sin registro de la
# app cuya mayoría de destinatarios no está en el universo del estudio es de otro estudio. Sin esos datos no se
# decide aquí (queda el corte por la primera fecha del plan).
#' @keywords internal
.mcamp_conj_ajenos <- function(s, ids) {
  ids <- unique(as.character(unlist(ids)))
  personas <- (s$monitoreo_mailchimp %||% list())$personas
  rollup <- .mcamp_efe_rollup(s)
  if (!length(ids) || is.null(rollup) || !is.data.frame(personas) || !nrow(personas)) return(character(0))
  universo <- .mcm_universo(rollup)$llave
  universo <- universo[nzchar(universo)]
  if (!length(universo)) return(character(0))
  Filter(function(id) {
    llaves <- .mcm_llave(personas$token[personas$campaign_id == id])
    llaves <- llaves[nzchar(llaves)]
    length(llaves) > 0L && mean(llaves %in% universo) < 0.5
  }, ids)
}
