# El correo en los clientes reales (revisión de las plantillas de Material de
# campo, 2026-12-09): logos que no se pierden en modo oscuro, cabecera para
# Outlook, contenedor accesible, títulos de verdad y enlaces que dicen adónde
# llevan. Sin red.

# Un logo de tinta oscura (o clara) sobre fondo transparente, o sin alfa.
.cmcl_png <- function(tinta = c(0.04, 0.12, 0.33), alfa = TRUE, w = 40L, h = 20L) {
  path <- tempfile(fileext = ".png")
  px <- array(0, dim = c(h, w, if (alfa) 4L else 3L))
  for (k in 1:3) px[, , k] <- 1
  for (k in 1:3) px[, seq_len(w %/% 2), k] <- tinta[[k]]
  if (alfa) { px[, , 4] <- 0; px[, seq_len(w %/% 2), 4] <- 1 }
  png::writePNG(px, path)
  path
}

.cmcl_img <- function(id, path) {
  list(id = id, path = path, type = "png", size = list(width = 40L, height = 20L),
       bytes = as.numeric(file.info(path)$size), url = NULL, alt = id, export_name = paste0(id, ".png"))
}

.cmcl_tpl <- function(background = "light") {
  t <- .cmail_template_normalize(.cmail_preset_recuperacion())
  t$header <- list(kind = "logos", logo_ids = list("logo-cliente", "pulso"), background = background)
  t
}

test_that("un logo oscuro con fondo transparente en la franja clara se aplana sobre blanco y la franja usa ese archivo", {
  t <- .cmcl_tpl()
  imgs <- .cmail_logo_fondo_apply(t, list(`logo-cliente` = .cmcl_img("logo-cliente", .cmcl_png()),
                                          pulso = .cmcl_img("pulso", .cmcl_png(tinta = c(1, 1, 1)))))
  fondo <- imgs[["logo-cliente"]]$fondo
  expect_match(fondo, "^logo-cliente-fondo-[0-9a-f]{6}$")
  px <- png::readPNG(imgs[[fondo]]$path)
  expect_identical(dim(px)[3], 3L)                 # sin alfa: el fondo ya es blanco
  expect_equal(px[10, 35, ], c(1, 1, 1))           # lo transparente pasó a blanco
  expect_equal(px[10, 5, 3], 0.33, tolerance = 0.01)
  expect_true(isTRUE(imgs[["logo-cliente"]]$superseded))
  expect_identical(.cmail_header_logo(list(images = imgs), "logo-cliente", FALSE)$id, fondo)
  # El logo de tinta clara se lee sobre lo oscuro: no se toca.
  expect_null(imgs$pulso$fondo)
  html <- collection_mail_render(t, "export", images = imgs)$html
  expect_match(html, sprintf('src="%s.png"', fondo), fixed = TRUE)
  expect_false(grepl('src="logo-cliente.png"', html, fixed = TRUE))
})

test_that("sin transparencia, con URL o en la franja oscura, el logo sale como siempre", {
  sin_alfa <- .cmail_logo_fondo_apply(.cmcl_tpl(), list(`logo-cliente` = .cmcl_img("logo-cliente", .cmcl_png(alfa = FALSE))))
  expect_null(sin_alfa[["logo-cliente"]]$fondo)
  con_url <- .cmcl_img("logo-cliente", .cmcl_png()); con_url$url <- "https://ejemplo.org/logo.png"
  expect_null(.cmail_logo_fondo_apply(.cmcl_tpl(), list(`logo-cliente` = con_url))[["logo-cliente"]]$fondo)
  oscura <- .cmail_logo_fondo_apply(.cmcl_tpl("dark"), list(`logo-cliente` = .cmcl_img("logo-cliente", .cmcl_png())))
  expect_null(oscura[["logo-cliente"]]$fondo)
  # Un logo que también va en el cuerpo sigue viajando en su versión original.
  t <- .cmcl_tpl()
  t$blocks <- append(t$blocks, list(list(block_id = "img", type = "image", image_ref = "logo-cliente", alt = "Logo")))
  imgs <- .cmail_logo_fondo_apply(t, list(`logo-cliente` = .cmcl_img("logo-cliente", .cmcl_png())))
  expect_false(isTRUE(imgs[["logo-cliente"]]$superseded))
})

test_that("la decisión de aplanar mira la tinta: azul marino sí, verde medio y blanco no", {
  png_px <- function(...) png::readPNG(.cmcl_png(...))
  expect_true(.cmail_logo_se_pierde(png_px(tinta = c(0.04, 0.12, 0.33))))
  expect_false(.cmail_logo_se_pierde(png_px(tinta = c(0.45, 0.75, 0.30))))
  expect_false(.cmail_logo_se_pierde(png_px(tinta = c(1, 1, 1))))
  expect_false(.cmail_logo_se_pierde(png_px(alfa = FALSE)))
})

test_that("el HTML trae la cabecera de Outlook, el contenedor con idioma y rol, y títulos h2/h3", {
  t <- .cmail_template_normalize(.cmail_preset_recuperacion())
  t$blocks <- append(t$blocks, list(
    list(block_id = "t1", type = "heading", text = "Fechas", level = "titulo"),
    list(block_id = "t2", type = "heading", text = "Cómo responder", level = "subtitulo")
  ), after = 1L)
  t <- .cmail_template_normalize(t)
  for (m in c("export", "preview")) {
    r <- collection_mail_render(t, m, values = .cmail_synthetic_values(t))
    html <- r$html
    expect_match(html, '<o:PixelsPerInch>96</o:PixelsPerInch>', fixed = TRUE, info = m)
    expect_match(html, 'xmlns:o="urn:schemas-microsoft-com:office:office"', fixed = TRUE, info = m)
    expect_match(html, sprintf('<div role="article" aria-roledescription="email" aria-label="%s" lang="es" dir="ltr"',
                               htmltools::htmlEscape(r$subject, attribute = TRUE)), fixed = TRUE, info = m)
    expect_match(html, "</table></div></body></html>", fixed = TRUE, info = m)
    expect_match(html, '<h2 style="margin:0;font-size:22px;line-height:28px;font-weight:bold;"[^>]*>Fechas</h2>', perl = TRUE, info = m)
    expect_match(html, '<h3 style="margin:0;font-size:17px;line-height:24px;font-weight:bold;"[^>]*>Cómo responder</h3>', perl = TRUE, info = m)
  }
  # La importación de HTML lee esos títulos con su nivel.
  imp <- .cmail_import_html_parse(charToRaw(enc2utf8(collection_mail_render(t, "export")$html)))
  heads <- Filter(function(b) identical(b$type, "heading"), imp$template$blocks)
  expect_identical(vapply(heads, function(b) b$level, ""), c("titulo", "subtitulo"))
})

test_that("link_text avisa de un enlace que dice aquí o muestra la dirección, de un botón genérico y de una imagen enlazada sin alt", {
  base <- .cmail_template_normalize(.cmail_preset_recuperacion())
  ok <- .cmail_link_text_check(base)
  expect_identical(ok$status, "ok")
  t <- base
  t$blocks <- append(t$blocks, list(
    list(block_id = "p1", type = "paragraph", text = "Las fechas están [aquí](https://ejemplo.org/fechas)."),
    list(block_id = "p2", type = "paragraph", text = "Más en [https://ejemplo.org](https://ejemplo.org)."),
    list(block_id = "p3", type = "paragraph", text = "Vea el [calendario de la encuesta](https://ejemplo.org/c)."),
    list(block_id = "b1", type = "button", text = "Clic aquí", url = "{{enlace}}"),
    list(block_id = "i1", type = "image", image_ref = "banner", alt = "", url = "https://ejemplo.org")
  ))
  ch <- .cmail_link_text_check(t)
  expect_identical(ch$status, "warning")
  expect_identical(ch$value, 4L)
  expect_setequal(vapply(ch$targets, `[[`, "", "block_id"), c("p1", "p2", "b1", "i1"))
  expect_match(ch$detail, "un enlace", fixed = TRUE)
  expect_match(ch$detail, "un botón", fixed = TRUE)
  expect_match(ch$detail, "una imagen con enlace", fixed = TRUE)
  # "Empezar aquí" dice qué hace el botón: no avisa.
  expect_false(.cmail_link_label_vacio("Empezar aquí"))
  expect_true(.cmail_link_label_vacio("Haga clic AQUÍ"))

  # Las secciones con llamado (fecha límite, destacado) también: su botón es button_text.
  d <- base
  d$blocks <- append(d$blocks, list(list(block_id = "fecha", type = "deadline", eyebrow = "La encuesta cierra el",
                                         title = "Viernes 7 de noviembre", button_text = "Aquí", url = "{{enlace}}")))
  dh <- .cmail_link_text_check(d)
  expect_identical(dh$status, "warning")
  expect_identical(vapply(dh$targets, `[[`, "", "block_id"), "fecha")
  d$blocks[[length(d$blocks)]]$button_text <- "Responder antes del cierre"
  expect_identical(.cmail_link_text_check(d)$status, "ok")
})

test_that("logo_franja_oscura avisa de un logo oscuro transparente sobre la franja oscura con logos a color", {
  imgs <- list(`logo-cliente` = .cmcl_img("logo-cliente", .cmcl_png()),
               pulso = .cmcl_img("pulso", .cmcl_png(tinta = c(1, 1, 1))))
  t <- .cmcl_tpl("dark")
  ch <- .cmail_logo_franja_check(t, imgs)
  expect_identical(ch$code, "logo_franja_oscura")
  expect_identical(ch$status, "warning")
  expect_identical(ch$value, 1L)
  expect_identical(unlist(ch$items), "logo-cliente")
  expect_identical(ch$targets[[1]]$block_id, "__cabecera")
  # Con "Logos en blanco", con franja clara o sin transparencia, no avisa.
  blanco <- t; blanco$header$logo_tone <- "blanco"
  expect_null(.cmail_logo_franja_check(blanco, imgs))
  expect_null(.cmail_logo_franja_check(.cmcl_tpl("light"), imgs))
  expect_null(.cmail_logo_franja_check(t, list(`logo-cliente` = .cmcl_img("logo-cliente", .cmcl_png(alfa = FALSE)))))
  # Sobre una franja de color propio clara se lee la tinta oscura y se pierde la blanca.
  propio <- t; propio$header$color <- "#9fc2ff"
  expect_identical(unlist(.cmail_logo_franja_check(propio, imgs)$items), "pulso")
})

test_that("link_text también se revisa con SurveyMonkey", {
  t <- .cmail_template_normalize(.cmail_preset_recuperacion())
  t$blocks <- append(t$blocks, list(list(block_id = "p1", type = "paragraph", text = "Vea [aquí](https://ejemplo.org).")))
  r <- .cmail_review_checks(list(), t, list(campaign_id = "c1", platform = "surveymonkey"), scope = "plantilla")
  codes <- vapply(r$checks, `[[`, "", "code")
  expect_true("link_text" %in% codes)
  expect_identical(r$checks[[which(codes == "link_text")]]$status, "warning")
})
