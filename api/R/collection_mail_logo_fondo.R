# collection_mail_logo_fondo.R — los logos de la franja clara no se pierden en
# modo oscuro.
#
# Gmail en el teléfono (iOS y Android) y Outlook.com oscurecen el fondo del
# correo aunque el HTML declare `color-scheme: light only`, pero no tocan las
# imágenes. Un logo de tinta oscura con fondo TRANSPARENTE queda entonces
# oscuro sobre oscuro y desaparece (revisión de las plantillas de Material de
# campo 2026-12-09, simulación de inversión completa a 375 y 720 px).
#
# En una cabecera `logos` de fondo claro, cada logo con transparencia cuya tinta
# no se leería sobre el fondo oscuro de esos clientes se deriva a un PNG
# aplanado sobre el blanco de la franja. En modo claro se ve igual (la franja es
# blanca); en modo oscuro el logo queda sobre su recuadro blanco y se lee.
#
# El derivado se escribe en tempdir con un id `<id>-fondo-<huella>`, viaja en el
# ZIP como una imagen más y el original queda `superseded` si nadie más lo usa,
# igual que el logo blanco de la franja oscura (collection_mail_logo_blanco.R).
# Un logo sin archivo (solo URL) no se toca.

# Fondo que pintan Gmail y Outlook.com en modo oscuro (el más claro de los dos,
# el caso favorable: si ahí no se lee, en ninguno).
.CMAIL_DARK_CLIENT_BG <- "#202124"
# Tinta que no llega a 3:1 sobre ese fondo (WCAG 1.4.11, objetos gráficos).
.CMAIL_LOGO_DARK_MIN <- 3
# Parte de la tinta que tiene que perderse para aplanar el logo.
.CMAIL_LOGO_DARK_SHARE <- 0.25

#' ¿Este logo (píxeles 0..1) se pierde sobre el fondo oscuro de los clientes, o sobre `fondo`?
#' Sólo si tiene transparencia y al menos un cuarto de su tinta queda por debajo de 3:1.
#' @keywords internal
.cmail_logo_se_pierde <- function(px, fondo_hex = .CMAIL_DARK_CLIENT_BG) {
  if (is.null(px) || !.cmail_has_transparency(px)) return(FALSE)
  nc <- dim(px)[3]
  alpha <- px[, , nc]
  tinta <- alpha > 0.5
  if (!any(tinta)) return(FALSE)
  lum_canal <- function(v) ifelse(v <= 0.03928, v / 12.92, ((v + 0.055) / 1.055)^2.4)
  lum <- if (nc == 2L) lum_canal(px[, , 1]) else
    0.2126 * lum_canal(px[, , 1]) + 0.7152 * lum_canal(px[, , 2]) + 0.0722 * lum_canal(px[, , 3])
  fondo <- .cmail_rel_lum(fondo_hex)
  contraste <- (pmax(lum[tinta], fondo) + 0.05) / (pmin(lum[tinta], fondo) + 0.05)
  mean(contraste < .CMAIL_LOGO_DARK_MIN) >= .CMAIL_LOGO_DARK_SHARE
}

.cmail_rel_lum <- function(hex) {
  v <- grDevices::col2rgb(hex)[, 1] / 255
  v <- ifelse(v <= 0.03928, v / 12.92, ((v + 0.055) / 1.055)^2.4)
  sum(c(0.2126, 0.7152, 0.0722) * v)
}

.cmail_logo_fondo_file <- function(img) {
  if (!identical(img$type, "png")) return(NULL)
  raw <- readBin(img$path, "raw", file.info(img$path)$size)
  px <- .cmail_decode(raw, "png")
  if (!.cmail_logo_se_pierde(px)) return(NULL)
  sello <- substr(sub("^sha256:", "", collection_fingerprint(list(unname(tools::md5sum(img$path)), "fondo"))), 1L, 6L)
  id <- sprintf("%s-fondo-%s", img$id, sello)
  dir <- file.path(tempdir(), "prosecnur-cmail-logos-fondo")
  dir.create(dir, recursive = TRUE, showWarnings = FALSE)
  path <- file.path(dir, sprintf("%s.png", id))
  if (!file.exists(path)) writeBin(png::writePNG(.cmail_flatten_white(px)), path)
  list(id = id, path = path, type = "png", size = img$size,
       bytes = as.numeric(file.info(path)$size), url = NULL, alt = img$alt %||% "",
       export_name = sprintf("%s.png", id), flattened_from = img$id)
}

#' Suma a las imágenes resueltas los logos aplanados de la franja clara; cada
#' original anota su derivado en `fondo`.
#' @keywords internal
.cmail_logo_fondo_apply <- function(template, images) {
  h <- template$header %||% list()
  if (!identical(.cmail_one(h$kind), "logos") || identical(.cmail_one(h$background), "dark")) return(images)
  ids <- as.character(unlist(h$logo_ids %||% list(), use.names = FALSE))
  for (id in unique(ids)) {
    img <- images[[id]]
    if (is.null(img) || !is.null(img$url) || is.null(img$path) || !file.exists(img$path) || !is.null(img$fondo)) next
    entry <- tryCatch(.cmail_logo_fondo_file(img), error = function(e) NULL)
    if (is.null(entry)) next
    images[[entry$id]] <- entry
    images[[id]]$fondo <- entry$id
    otros <- vapply(template$blocks %||% list(), function(b) {
      any(vapply(c("image_ref", "left", "right", "mobile_ref"), function(k) identical(.cmail_one(b[[k]]), id), logical(1)))
    }, logical(1))
    if (!any(otros)) images[[id]]$superseded <- TRUE
  }
  images
}
