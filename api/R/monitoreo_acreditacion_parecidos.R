# monitoreo_acreditacion_parecidos.R: personas del universo parecidas a lo que declaró una respuesta.
#
# Para proponer a quién pertenece una respuesta sin cruce, la revisión asistida comparaba el correo y el
# nombre declarados con los de cada persona, un par cada vez: 39 correos y 3,250 personas daban 53,581
# comparaciones y más de la mitad del cálculo. Aquí la distancia se mide en una sola operación y solo las
# personas que podrían pasar el umbral van a la revisión detallada (`.monitoreo_internal_assignment_evidence`),
# que sigue siendo la que decide la evidencia y su puntaje.

# Umbrales de `.monitoreo_internal_assignment_evidence`: parecido de correo y de nombre.
.MONITOREO_PARECIDO_CORREO <- 72L
.MONITOREO_PARECIDO_NOMBRE <- 88L

# Correos y nombres del universo en forma comparable, una vez por cruce.
.monitoreo_parecidos_universo <- function(ctx) {
  if (!is.null(ctx$parecidos)) return(ctx$parecidos)
  correos <- lapply(ctx$base_records, .monitoreo_internal_base_detail_values, type = "email")
  persona <- rep(seq_along(correos), lengths(correos))
  correo <- .monitoreo_text_key(as.character(unlist(correos, use.names = FALSE)))
  con_correo <- grepl("@", correo, fixed = TRUE)
  correo <- correo[con_correo]
  ctx$parecidos <- list(
    persona = persona[con_correo],
    correo = correo,
    usuario = sub("@.*$", "", correo),
    dominio = sub("^.*@", "", correo),
    nombre = .monitoreo_text_key(vapply(ctx$base_records, function(base) .monitoreo_scalar(base$person, ""), character(1)))
  )
  ctx$parecidos
}

# Mismo puntaje que `.monitoreo_text_similarity_score`, de un texto contra muchos.
.monitoreo_parecido_con_todos <- function(texto, otros) {
  texto <- .monitoreo_text_key(texto)
  if (!nzchar(texto) || !length(otros)) return(integer(length(otros)))
  distancia <- suppressWarnings(as.vector(utils::adist(texto, otros, ignore.case = TRUE)))
  puntaje <- round(100 * (1 - distancia / pmax(nchar(texto), nchar(otros), 1L)))
  puntaje[!nzchar(otros) | is.na(puntaje)] <- 0
  as.integer(pmax(0, pmin(100, puntaje)))
}

#' Posiciones de `idx` que pueden tener evidencia por parecido de correo o de nombre.
#'
#' Nunca deja fuera a alguien que la revisión detallada aceptaría: con el mismo dominio basta que una
#' parte del usuario aparezca en el otro, que es más amplio que la regla detallada.
#' @keywords internal
.monitoreo_parecidos_posibles <- function(ctx, idx, email_key = "", declared_name = "") {
  universo <- .monitoreo_parecidos_universo(ctx)
  posibles <- integer(0)
  if (nzchar(email_key) && length(universo$correo)) {
    usuario <- sub("@.*$", "", email_key)
    dominio <- sub("^.*@", "", email_key)
    parecido <- .monitoreo_parecido_con_todos(email_key, universo$correo) >= .MONITOREO_PARECIDO_CORREO |
      .monitoreo_parecido_con_todos(usuario, universo$usuario) >= .MONITOREO_PARECIDO_CORREO
    mismo <- which(!parecido & nzchar(dominio) & universo$dominio == dominio)
    if (length(mismo)) {
      partes <- unlist(strsplit(usuario, "[^a-z0-9]+"), use.names = FALSE)
      partes <- unique(c(partes[nchar(partes) >= 4L], if (nchar(usuario) >= 5L) usuario))
      for (parte in partes) {
        parecido[mismo] <- parecido[mismo] | grepl(parte, universo$usuario[mismo], fixed = TRUE)
      }
      otros <- universo$usuario[mismo]
      parecido[mismo] <- parecido[mismo] |
        (nchar(otros) >= 5L & vapply(otros, function(otro) nzchar(otro) && grepl(otro, usuario, fixed = TRUE), logical(1)))
    }
    posibles <- universo$persona[parecido]
  }
  if (nzchar(.monitoreo_text_key(declared_name))) {
    posibles <- c(posibles, which(.monitoreo_parecido_con_todos(declared_name, universo$nombre) >= .MONITOREO_PARECIDO_NOMBRE))
  }
  idx[idx %in% posibles]
}
