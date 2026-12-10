# collection_campaigns_acreditacion.R — en acreditación, una campaña por público y ronda (ADR 0125 §5 y A4).
#
# Gonzalo (2 nov 2026): «a veces hay perfiles como egresado que es correo una vez, luego llamadas y al final
# otra ronda de correos, o sea que hay campañas relacionadas». El Modelo de Monitoreo declara, por público, sus
# `canales = list(list(ronda, canal))` (monitoreo_actor_contract.R, c36597d3d). Cada ronda telefónica es una
# campaña `telefonica` propia, con `relacion = list(publico, ronda, viene_de)` en su entrada del registro:
# `viene_de` es la campaña de Material de la ronda anterior de ese público, de cualquier canal. Desde el 10-12 cada
# ronda de correo también es su campaña de correo (ver `.macr_ocupadas`).
#
# Fuera de acreditación, o sin rondas telefónicas declaradas, la telefónica sigue siendo `telefonica.principal`.

.MACR_CANAL_A_TIPO <- c(telefonico = "telefonica", presencial = "aulas", correo = "correo")

# Las rondas que el Modelo declara, una por (público, ronda), con su canal.
.macr_rondas <- function(s) {
  units <- tryCatch(s$monitoreo_config$monitoreo_profile$units, error = function(e) NULL)
  if (!is.list(units)) return(list())
  out <- list()
  for (u in units) {
    if (!is.list(u)) next
    publico <- .mtf_txt(u$actor %||% u$label %||% u$id)
    if (!nzchar(publico)) next
    canales <- tryCatch(.monitoreo_normalize_canales(u$canales), error = function(e) list())
    for (c in canales) {
      out[[length(out) + 1L]] <- list(publico = publico, etiqueta = .mtf_txt(u$label %||% publico),
                                      ronda = as.integer(c$ronda), canal = c$canal,
                                      tipo = unname(.MACR_CANAL_A_TIPO[c$canal]))
    }
  }
  out
}

# `telefonica.egresados-r2`: tipo, público y ronda; cabe en el patrón de ids del registro.
.macr_id <- function(tipo, publico, ronda) {
  slug <- gsub("_", "-", .slug_code(publico))
  paste0(tipo, ".", substr(slug, 1L, 30L), "-r", as.integer(ronda))
}

# Correo por ronda (Gonzalo 10-12: "se envía por correo, luego se empieza con la llamada, y al cerrar las llamadas
# se envía por correo otra vez o un par de veces más"). Cada ronda de correo es su propia campaña de correo: la
# ronda se guarda en la campaña (`relacion = list(publico, ronda)`, collection_mail_campaigns.R). Una campaña de
# correo anterior a esto, sin relación, se toma como la primera ronda de correo de su público (por su actor).
.macr_relacion_correo_guardada <- function(campaign) {
  r <- campaign$relacion
  if (!is.list(r)) return(NULL)
  publico <- .mtf_txt(r$publico)
  ronda <- suppressWarnings(as.integer(.mtf_txt(r$ronda)))
  if (!nzchar(publico) || is.na(ronda)) return(NULL)
  list(publico = publico, ronda = ronda)
}

# Las campañas que ocupan una ronda: (id, tipo, publico, ronda). Primero las del registro y las de correo con la
# ronda guardada; después las de correo viejas, que toman la primera ronda de correo de su público si sigue libre.
.macr_ocupadas <- function(s, reg) {
  out <- list()
  for (e in reg$campaigns %||% list()) {
    r <- e$relacion
    if (!is.list(r) || isTRUE(e$archived)) next
    n <- suppressWarnings(as.integer(.mtf_txt(r$ronda)))
    if (!nzchar(.mtf_txt(r$publico)) || is.na(n)) next
    out[[length(out) + 1L]] <- list(id = e$id, tipo = e$tipo, publico = .mtf_txt(r$publico), ronda = n)
  }
  correos <- tryCatch(.mcamp_correo_visibles(.mcamp_state(s))$campaigns, error = function(e) list())
  sueltas <- list()
  for (c in correos) {
    r <- .macr_relacion_correo_guardada(c)
    if (is.null(r)) { sueltas[[length(sueltas) + 1L]] <- c; next }
    out[[length(out) + 1L]] <- list(id = paste0("correo.", c$campaign_id), tipo = "correo", publico = r$publico, ronda = r$ronda)
  }
  if (length(sueltas)) {
    rondas <- Filter(function(r) identical(r$tipo, "correo"), .macr_rondas(s))
    for (c in sueltas) {
      clave <- .monitoreo_actor_key(.mtf_txt(c$actor))
      if (!nzchar(clave)) next
      tomadas <- vapply(Filter(function(o) identical(o$tipo, "correo"), out), function(o) paste(o$publico, o$ronda), "")
      # Solo la primera ronda de correo del público: una copia o un correo importado no se adueña de las siguientes.
      del_publico <- Filter(function(r) identical(.monitoreo_actor_key(r$publico), clave), rondas)
      if (!length(del_publico)) next
      libre <- del_publico[[which.min(vapply(del_publico, function(r) r$ronda, 0L))]]
      if (paste(libre$publico, libre$ronda) %in% tomadas) next
      out[[length(out) + 1L]] <- list(id = paste0("correo.", c$campaign_id), tipo = "correo", publico = libre$publico, ronda = libre$ronda)
    }
  }
  out
}

# La campaña de la ronda anterior de ese público (de cualquier canal), o NULL.
.macr_viene_de_en <- function(ocupadas, publico, ronda) {
  if (ronda <= 1L) return(NULL)
  previa <- Find(function(o) identical(o$publico, publico) && identical(o$ronda, as.integer(ronda) - 1L), ocupadas)
  if (is.null(previa)) NULL else previa$id
}

.macr_viene_de <- function(reg, publico, ronda, s = NULL) {
  .macr_viene_de_en(if (is.null(s)) .macr_ocupadas_del_registro(reg) else .macr_ocupadas(s, reg), publico, ronda)
}

.macr_ocupadas_del_registro <- function(reg) {
  Filter(Negate(is.null), lapply(reg$campaigns %||% list(), function(e) {
    r <- e$relacion
    n <- if (is.list(r)) suppressWarnings(as.integer(.mtf_txt(r$ronda))) else NA_integer_
    if (is.na(n)) NULL else list(id = e$id, tipo = e$tipo, publico = .mtf_txt(r$publico), ronda = n)
  }))
}

# La ronda que ocupa una campaña de correo (guardada o tomada por su actor), con su `viene_de`; NULL si ninguna.
.macr_relacion_de_correo <- function(s, reg, campaign_id) {
  ocupadas <- .macr_ocupadas(s, reg)
  o <- Find(function(x) identical(x$id, paste0("correo.", campaign_id)), ocupadas)
  if (is.null(o)) return(NULL)
  list(publico = o$publico, ronda = o$ronda, viene_de = .macr_viene_de_en(ocupadas, o$publico, o$ronda))
}

# Las rondas de un tipo que todavía no tienen su campaña, con el id y el `viene_de` que llevarían.
.macr_rondas_libres <- function(s, reg, tipo) {
  ocupadas <- .macr_ocupadas(s, reg)
  tomadas <- c(vapply(reg$campaigns %||% list(), function(e) as.character(e$id %||% ""), ""),
               vapply(ocupadas, function(o) paste(o$tipo, o$publico, o$ronda), ""))
  libres <- Filter(function(r) identical(r$tipo, tipo) && !.macr_id(tipo, r$publico, r$ronda) %in% tomadas &&
                     !paste(tipo, r$publico, r$ronda) %in% tomadas, .macr_rondas(s))
  lapply(libres, function(r) c(r, list(id = .macr_id(tipo, r$publico, r$ronda), viene_de = .macr_viene_de_en(ocupadas, r$publico, r$ronda))))
}

# ¿Esta telefónica se arma por público y ronda? En acreditación, con alguna ronda telefónica declarada.
.macr_por_rondas <- function(s, tipo = "telefonica") {
  identical(.mcamp_proposito(s), "acreditacion") && any(vapply(.macr_rondas(s), function(r) identical(r$tipo, tipo), TRUE))
}

# El tipo correo en acreditación con rondas de correo declaradas: disponible mientras haya una ronda de correo sin
# su campaña. NULL fuera de ese caso (el correo se crea libre, como siempre).
.mcamp_correo_tipo_por_rondas <- function(s, reg) {
  if (!.macr_por_rondas(s, "correo")) return(NULL)
  libres <- .macr_rondas_libres(s, reg, "correo")
  if (!length(libres)) {
    return(list(tipo = "correo", disponible = FALSE,
                motivo = "Cada ronda de correo ya tiene su campaña: suma una ronda en Canales por público."))
  }
  list(tipo = "correo", disponible = TRUE,
       rondas_libres = lapply(libres, function(r) r[c("publico", "etiqueta", "ronda", "id", "viene_de")]))
}

# La ronda de correo que abre una campaña nueva: la pedida o, si hay una sola libre, esa.
.mcamp_correo_ronda_elegida <- function(s, reg, publico, ronda) {
  libres <- .macr_rondas_libres(s, reg, "correo")
  p <- .mtf_txt(publico); n <- suppressWarnings(as.integer(.mtf_txt(ronda)))
  elegida <- if (nzchar(p) || !is.na(n)) {
    Find(function(r) identical(r$publico, p) && identical(r$ronda, n), libres)
  } else if (length(libres) == 1L) libres[[1]] else NULL
  if (is.null(elegida)) {
    stop_api(409, "E_COLLECTION_CAMPAIGN_CORREO_SIN_RONDA",
             if (length(libres)) "Elige el público y la ronda de correo que abre esta campaña."
             else "Cada ronda de correo ya tiene su campaña: suma una ronda en Canales por público.",
             details = list(publico = p, ronda = if (is.na(n)) NULL else n,
                            libres = lapply(libres, function(r) r[c("publico", "ronda")])))
  }
  list(publico = elegida$publico, ronda = elegida$ronda)
}
