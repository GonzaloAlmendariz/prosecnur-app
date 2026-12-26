# Mailchimp en memoria para probar a quién llega un envío: audiencia "L1", campos, etiquetas (segmentos estáticos) y
# campañas. El segmento se evalúa al preguntar, como en Mailchimp al enviar. Sin red.

.mcm_nuevo <- function() {
  e <- new.env()
  e$miembros_ <- list(); e$campos_ <- list(); e$segmentos_ <- list(); e$campanas_ <- list(); e$seq <- 0L
  e$fallas <- list()
  ok <- function(body = list(), status = 200L) list(status = status, body = body, headers = list())
  id_nuevo <- function() { e$seq <- e$seq + 1L; e$seq }

  e$miembros <- function() e$miembros_
  e$campanas <- function() e$campanas_
  e$etiqueta <- function(nombre) {
    s <- Filter(function(s) identical(s$name, nombre), e$segmentos_)
    if (length(s)) s[[1]]$members else character(0)
  }
  # La siguiente llamada que calce falla (`veces` seguidas): con `status`, un HTTP; sin él, un corte de red. Con
  # `perder`, Mailchimp hace el trabajo y lo que se pierde es la respuesta.
  e$fallar <- function(metodo, patron, veces = 1L, status = NULL, perder = FALSE) {
    e$fallas[[length(e$fallas) + 1L]] <- list(metodo = metodo, patron = patron, veces = veces, status = status, perder = perder)
  }
  e$perder_respuesta <- function(metodo, patron) e$fallar(metodo, patron, perder = TRUE)
  e$destinatarios <- function(id) {
    activos <- names(e$miembros_)[vapply(e$miembros_, function(m) identical(m$status, "subscribed"), NA)]
    for (c in e$campanas_[[id]]$recipients$segment_opts$conditions) {
      del <- e$segmentos_[[as.character(c$value)]]$members
      activos <- if (identical(c$op, "static_is")) intersect(activos, del) else setdiff(activos, del)
    }
    activos
  }
  atender <- function(method, url, body) {
    ruta <- sub("\\?.*$", "", sub("^https://[^/]+/3\\.0", "", url))
    seg <- strsplit(sub("^/", "", ruta), "/", fixed = TRUE)[[1]]
    if (identical(seg[[1]], "file-manager")) return(ok(list(full_size_url = "https://mcusercontent.example.test/x.png")))
    if (identical(seg[[1]], "campaigns")) {
      if (length(seg) == 1L && method == "GET") {
        return(ok(list(campaigns = unname(lapply(e$campanas_, function(c) c[c("id", "web_id", "create_time", "settings")])))))
      }
      if (length(seg) == 1L) {
        n <- id_nuevo(); id <- paste0("mc", n)
        e$campanas_[[id]] <- c(list(id = id, web_id = n, html = "", status = "save",
                                    create_time = format(Sys.time(), "%Y-%m-%dT%H:%M:%S+00:00", tz = "UTC")), body)
        return(ok(list(id = id, web_id = n)))
      }
      id <- seg[[2]]
      if (is.null(e$campanas_[[id]])) return(ok(list(detail = "no existe"), 404L))
      if (method == "DELETE") { e$campanas_[[id]] <- NULL; return(ok(status = 204L)) }
      if (method == "PUT") { e$campanas_[[id]]$html <- body$html; return(ok()) }
      if (identical(seg[4], "unschedule")) { e$campanas_[[id]]$status <- "save"; return(ok(status = 204L)) }
      if (method == "PATCH") { for (k in names(body)) e$campanas_[[id]][[k]] <- body[[k]]; return(ok()) }
      return(ok(list(web_id = e$campanas_[[id]]$web_id, status = e$campanas_[[id]]$status,
                     send_time = e$campanas_[[id]]$send_time,
                     recipients = list(recipient_count = length(e$destinatarios(id))))))
    }
    if (length(seg) == 2L && method == "POST") {
      nuevos <- 0L
      for (m in body$members) {
        k <- tolower(m$email_address)
        if (is.null(e$miembros_[[k]])) { nuevos <- nuevos + 1L; e$miembros_[[k]] <- list(status = m$status_if_new, merge_fields = list()) }
        e$miembros_[[k]]$merge_fields <- utils::modifyList(e$miembros_[[k]]$merge_fields, m$merge_fields)
      }
      return(ok(list(total_created = nuevos, total_updated = length(body$members) - nuevos, error_count = 0L, errors = list())))
    }
    if (identical(seg[3], "merge-fields")) {
      if (method == "POST") e$campos_[[body$tag]] <- body
      return(ok(list(merge_fields = unname(e$campos_))))
    }
    if (identical(seg[3], "segments")) {
      if (length(seg) == 3L && method == "GET") return(ok(list(segments = unname(lapply(e$segmentos_, function(s) s[c("id", "name")])))))
      if (length(seg) == 3L) {
        n <- id_nuevo(); e$segmentos_[[as.character(n)]] <- list(id = n, name = body$name, members = character(0))
        return(ok(list(id = n)))
      }
      s <- e$segmentos_[[seg[[4]]]]
      if (length(seg) == 5L) return(ok(list(members = lapply(s$members, function(k) list(email_address = k)), total_items = length(s$members))))
      agrega <- intersect(tolower(unlist(body$members_to_add)), names(e$miembros_))
      e$segmentos_[[seg[[4]]]]$members <- setdiff(union(s$members, agrega), tolower(unlist(body$members_to_remove)))
      return(ok(list(total_added = length(agrega), total_removed = length(body$members_to_remove))))
    }
    if (identical(seg[3], "members")) {
      activos <- names(e$miembros_)[vapply(e$miembros_, function(m) identical(m$status, "subscribed"), NA)]
      return(ok(list(members = lapply(activos, function(k) list(email_address = k)), total_items = length(activos))))
    }
    stop("llamada inesperada: ", method, " ", url)
  }
  e$http <- function(method, url, key, body = NULL) {
    for (i in seq_along(e$fallas)) {
      f <- e$fallas[[i]]
      if (f$veces < 1L || !identical(f$metodo, method) || !grepl(f$patron, url)) next
      e$fallas[[i]]$veces <- f$veces - 1L
      if (!is.null(f$status)) return(ok(list(detail = "rechazado"), f$status))
      if (isTRUE(f$perder)) atender(method, url, body)
      stop("Timeout was reached")
    }
    atender(method, url, body)
  }
  e
}
