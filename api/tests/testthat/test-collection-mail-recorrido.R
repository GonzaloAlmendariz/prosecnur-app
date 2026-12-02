# Recorrido manual del editor de correos (docs/qa/checklist-editor-correos-recorrido-2026-11-26.md):
# imagen a todo el ancho con estilo propio (10), firma en una sola fila marcada (11),
# respaldo del saludo opcional (13), enlaces con blancos invisibles (18), presets
# genéricos (3) y trato al duplicar (19). Plantilla propia: no depende de los presets.

.cmr_tpl <- function(blocks) {
  .cmail_template_normalize(list(
    schema = COLLECTION_MAIL_TEMPLATE_SCHEMA, template_id = "recorrido", title = "Recorrido", revision = 1L,
    subject = "Asunto de prueba", preheader = "",
    theme = list(accent = "#0b1f54"),
    header = list(kind = "logos", logo_ids = list("logo-uno"), background = "light"),
    images = list(`logo-uno` = list(alt = "Logo"), foto = list(alt = "Foto")),
    fields = list(list(key = "enlace", tag = "ENLACE", label = "Enlace", sm = "SurveyLink", destino = "encuesta")),
    blocks = c(blocks, list(list(block_id = "pie", type = "footer_legal")))
  ))
}
.cmr_codes <- function(t) vapply(collection_mail_template_validate(t)$problems, `[[`, "", "code")
.cmr_saludo <- function(...) c(list(block_id = "saludo", type = "greeting"), list(...))
.cmr_firma <- function(...) c(list(block_id = "firma", type = "signature", name = "Equipo del estudio"), list(...))

# ---- Ítem 10: `bleed` gana al estilo propio ------------------------------------

test_that("una imagen a todo el ancho sale igual con estilo propio que sin él: 600 px, sin caja ni márgenes", {
  img <- list(foto = list(size = list(width = 1600L, height = 900L), url = "https://ejemplo.org/foto.png"))
  bloque <- function(box = NULL, bleed = TRUE) {
    b <- list(block_id = "im", type = "image", image_ref = "foto", alt = "Foto")
    if (bleed) b$bleed <- TRUE
    if (!is.null(box)) b$box <- box
    b
  }
  html <- function(b) collection_mail_render(.cmr_tpl(list(b)), "export", "mailchimp", images = img)$html
  sin <- html(bloque())
  for (box in list(list(bg = "tinte"), list(bg = "acento", border = "fino", spacing = "amplio"), list(bg = "#ffcc00"))) {
    con <- html(bloque(box))
    expect_identical(con, sin, label = paste("box", box$bg))
    expect_false(grepl(.CMAIL_BOX_CLASS, con, fixed = TRUE))
  }
  expect_match(sin, '<img src="https://ejemplo.org/foto.png" width="600"', fixed = TRUE)
  expect_match(sin, 'style="padding:0;line-height:0;font-size:0;"><img ', fixed = TRUE)
  # Sin `bleed`, el estilo propio sigue envolviendo la imagen.
  expect_match(html(bloque(list(bg = "tinte"), bleed = FALSE)), .CMAIL_BOX_CLASS, fixed = TRUE)
})

test_that("una imagen a todo el ancho no deja pegada a la caja vecina", {
  img <- list(foto = list(size = list(width = 1600L, height = 900L), url = "https://ejemplo.org/foto.png"))
  t <- .cmr_tpl(list(
    list(block_id = "im", type = "image", image_ref = "foto", alt = "Foto", bleed = TRUE,
         box = list(bg = "tinte", join = "siguiente")),
    list(block_id = "p", type = "paragraph", text = "Texto en caja", box = list(bg = "tinte", corners = "redondas"))
  ))
  html <- collection_mail_render(t, "export", "mailchimp", images = img)$html
  # La caja del párrafo conserva sus cuatro esquinas: no hay caja arriba a la cual unirse.
  expect_match(html, "border-radius:16px;", fixed = TRUE)
})

# ---- Ítem 11: la firma entera en una fila marcada ------------------------------

test_that("la marca de la firma abarca despedida, nombre, líneas y enlace", {
  t <- .cmr_tpl(list(.cmr_firma(closing = "Atentamente,", lines = list("Área de estudios"), url = "https://ejemplo.org/")))
  html <- collection_mail_render(t, "preview", "mailchimp")$html
  doc <- xml2::read_html(html)
  filas <- xml2::xml_find_all(doc, "//tr[@data-pulso-block='firma']")
  expect_length(filas, 1L)
  props <- xml2::xml_attr(xml2::xml_find_all(filas[[1]], ".//*[@data-pulso-prop]"), "data-pulso-prop")
  expect_setequal(props, c("closing", "name", "lines.0", "url"))
  expect_identical(xml2::xml_attr(filas[[1]], "data-pulso-type"), "signature")
})

test_that("la firma conserva sus dos filas de siempre, ahora dentro de una sola", {
  t <- .cmr_tpl(list(.cmr_firma(closing = "Atentamente,", lines = list("Área de estudios"), url = "https://ejemplo.org/")))
  html <- collection_mail_render(t, "export", "mailchimp")$html
  despedida <- paste0('<tr><td class="cmail-pad" style="padding:8px 48px 22px 48px;font-family:', .CMAIL_FONT,
                      ';font-size:16px;line-height:26px;color:', .CMAIL_TEXT_COLOR,
                      ';text-align:left;"><p style="margin:0;">Atentamente,</p></td></tr>')
  cuerpo <- '<tr><td class="cmail-pad" style="padding:0 48px 40px 48px;">'
  expect_match(html, paste0(despedida, cuerpo), fixed = TRUE)
  expect_match(html, paste0('<tr><td style="padding:0;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">',
                            despedida), fixed = TRUE)
  # Sin despedida la firma ya era una sola fila: no cambia.
  sola <- collection_mail_render(.cmr_tpl(list(.cmr_firma())), "preview", "mailchimp")$html
  expect_match(sola, '<tr data-pulso-block="firma" data-pulso-type="signature"><td class="cmail-pad" style="padding:0 48px 40px 48px;">',
               fixed = TRUE)
})

# ---- Ítem 13: el respaldo del saludo es opcional -------------------------------

test_that("un saludo con campo y sin respaldo valida; un respaldo de solo espacios se guarda vacío", {
  t <- .cmr_tpl(list(.cmr_saludo(text = "Estimado(a) {{nombre}}:")))
  expect_false("missing_fallback" %in% .cmr_codes(t))
  expect_true(collection_mail_template_validate(t)$ok)
  for (vacio in c("", "   ", "  ​")) {
    tv <- .cmr_tpl(list(.cmr_saludo(text = "Estimado(a) {{nombre}}:", fallback = vacio)))
    expect_null(tv$blocks[[1]]$fallback, label = sprintf("fallback [%s]", vacio))
    expect_true(collection_mail_template_validate(tv)$ok)
  }
})

test_that("el saludo sin el nombre limpia el espacio y la puntuación que sobran", {
  casos <- c(
    "Estimado(a) {{nombre}}:" = "Estimado(a):",
    "Estimado(a) **{{nombre}}**:" = "Estimado(a):",
    "Hola, {{nombre}}:" = "Hola:",
    "¡Hola, {{nombre}}!" = "¡Hola!",
    "Hola {{nombre}}, le escribimos por la encuesta." = "Hola, le escribimos por la encuesta.",
    "{{nombre}}, buenos días:" = "Buenos días:",
    "Estimado(a)  {{ nombre }} :" = "Estimado(a):"
  )
  for (texto in names(casos)) expect_identical(.cmail_greeting_sin_nombre(texto), casos[[texto]], label = texto)
  # Un saludo que es solo el nombre no deja respaldo.
  expect_null(.cmail_greeting_sin_nombre("{{nombre}}:"))
  expect_null(.cmail_greeting_sin_nombre("Estimado(a):"))
})

test_that("sin respaldo, la vista previa y Mailchimp usan el saludo sin el nombre; SurveyMonkey no tiene condicional", {
  for (fb in list(NULL, "  ")) {
    b <- .cmr_saludo(text = "Estimado(a) {{nombre}}:")
    if (!is.null(fb)) b$fallback <- fb
    t <- .cmr_tpl(list(b))
    sin_dato <- collection_mail_render(t, "preview", "mailchimp", values = list(nombre = ""))$html
    expect_match(sin_dato, '<p style="margin:0;" data-pulso-prop="fallback">Estimado(a):</p>', fixed = TRUE)
    con_dato <- .cmail_fx_unmark(collection_mail_render(t, "preview", "mailchimp", values = list(nombre = "Ana"))$html)
    expect_match(con_dato, ">Estimado(a) Ana:</p>", fixed = TRUE)
    mc <- collection_mail_render(t, "export", "mailchimp")$html
    expect_match(mc, "*|IF:FNAME|*Estimado(a) *|FNAME|*:*|ELSE:|*Estimado(a):*|END:IF|*", fixed = TRUE)
    sm <- collection_mail_render(t, "export", "surveymonkey")$html
    expect_match(sm, ">Estimado(a) [FirstName]:</p>", fixed = TRUE)
    # La revisión "sin dato" lo cuenta como saludo cubierto.
    expect_identical(.cmail_key_usage(t)$nombre, "saludo")
  }
})

test_that("un respaldo escrito sigue mandando sobre el derivado", {
  t <- .cmr_tpl(list(.cmr_saludo(text = "Estimado(a) {{nombre}}:", fallback = "Estimado(a) participante:")))
  expect_identical(t$blocks[[1]]$fallback, "Estimado(a) participante:")
  mc <- collection_mail_render(t, "export", "mailchimp")$html
  expect_match(mc, "*|ELSE:|*Estimado(a) participante:*|END:IF|*", fixed = TRUE)
})

# ---- Ítem 18: blancos invisibles en un enlace ----------------------------------

test_that("un enlace con espacios o blancos invisibles en los extremos es válido y se guarda recortado", {
  bordes <- c(" https://www.ejemplo.org", "https://www.ejemplo.org ", " https://www.ejemplo.org",
              "https://www.ejemplo.org​", "﻿\t https://www.ejemplo.org  \n", " {{enlace}} ")
  for (u in bordes) {
    expect_length(.cmail_url_problems(u, "p", "enlace"), 0L)
    t <- .cmr_tpl(list(.cmr_firma(url = u), list(block_id = "btn", type = "button", text = "Ir", url = u)))
    expect_true(collection_mail_template_validate(t)$ok, label = sprintf("[%s]", u))
    esperado <- if (grepl("enlace", u, fixed = TRUE)) "{{enlace}}" else "https://www.ejemplo.org"
    expect_identical(t$blocks[[1]]$url, esperado)
    expect_identical(t$blocks[[2]]$url, esperado)
  }
})

test_that("la plantilla guardada queda con el enlace recortado", {
  sid <- .cmail_fx_session(); on.exit(session_delete(sid), add = TRUE)
  t <- .cmr_tpl(list(.cmr_firma(url = " https://www.ejemplo.org ")))
  put <- collection_mail_template_put(sid, t, .cmail_fx_rev(sid))
  guardada <- collection_mail_template_get(sid, put$campaign_id)$template
  firma <- Filter(function(b) identical(b$block_id, "firma"), guardada$blocks)[[1]]
  expect_identical(firma$url, "https://www.ejemplo.org")
})

test_that("un blanco invisible o un espacio en medio del enlace se dice con su causa", {
  for (u in c("https://www.ejem​plo.org", "https://www.ejemplo .org", "https://www.ejemplo.org/mi pagina")) {
    p <- .cmail_url_problems(u, "p", character(0))
    expect_identical(vapply(p, `[[`, "", "code"), "url_hidden_char", label = sprintf("[%s]", u))
    expect_match(p[[1]]$detail, "espacio o un carácter invisible en medio", fixed = TRUE)
  }
  # Lo que no es un enlace sigue dando el aviso de siempre.
  expect_identical(vapply(.cmail_url_problems("www.ejemplo.org", "p", character(0)), `[[`, "", "code"), "bad_url")
})

# ---- Ítem 3: presets genéricos -------------------------------------------------

test_that("los tres presets conservan su id, se rotulan en genérico y validan", {
  sid <- session_create(); on.exit(session_delete(sid), add = TRUE)
  presets <- collection_mail_presets_get(sid)$presets
  expect_identical(vapply(presets, `[[`, "", "preset_id"),
                   c("invitacion_encuesta_v1", "recuperacion_estudiantes_v1", "invitacion_capacitacion_v1"))
  expect_identical(vapply(presets, `[[`, "", "title"),
                   c("Invitación a encuesta", "Recordatorio", "Invitación a capacitación"))
  for (p in presets) {
    v <- collection_mail_template_validate(p$template)
    expect_true(v$ok, info = paste(p$preset_id, paste(vapply(v$problems, `[[`, "", "detail"), collapse = "; ")))
    expect_identical(p$template$preset_id, p$preset_id)
  }
})

test_that("ningún preset nombra un estudio, un cliente ni un público concreto", {
  vetado <- "CCSS|UNSA|[Aa]creditaci|[Hh]ostigamiento|[Rr]ecuperaci|aulas seleccionadas|matriculad|carrera|coordinador|estudiante|docente|sorteo"
  for (builder in .cmail_presets()) {
    t <- builder()
    textos <- unlist(t[c("title", "subject", "preheader", "images", "fields", "blocks")], use.names = FALSE)
    textos <- textos[is.character(textos)]
    expect_identical(grep(vetado, textos, value = TRUE), character(0), label = t$preset_id)
    # Fuera de la firma, ninguna institución con nombre propio.
    cuerpo <- unlist(Filter(function(b) !identical(b$type, "signature"), t$blocks), use.names = FALSE)
    expect_identical(grep("PUCP|Pontificia|Universidad|Instituto", c(cuerpo, t$subject, t$preheader), value = TRUE),
                     character(0), label = t$preset_id)
    # El único dato de la persona que piden es el enlace.
    expect_identical(vapply(t$fields, `[[`, "", "key"), "enlace", label = t$preset_id)
  }
})

test_that("ningún archivo del correo cita un estudio de cliente", {
  dir_r <- test_path("..", "..", "R")
  skip_if_not(dir.exists(dir_r), "Fuentes api/R no disponibles")
  vetado <- "CCSS|UNSA|Hostigamiento|Acreditaci[oó]n|Contabilidad|Arte y Dise[nñ]o|Formaci[oó]n General|\\bDerecho\\b"
  hallazgos <- character(0)
  for (f in list.files(dir_r, pattern = "^collection_mail_.*\\.R$", full.names = TRUE)) {
    lineas <- readLines(f, encoding = "UTF-8", warn = FALSE)
    i <- grep(vetado, lineas)
    if (length(i)) hallazgos <- c(hallazgos, sprintf("%s:%d: %s", basename(f), i, trimws(lineas[i])))
  }
  expect_identical(hallazgos, character(0))
})

# ---- Ítem 19: el trato de la copia al duplicar ---------------------------------

test_that("duplicar con `registro` fija el trato de la copia y deja el de la original", {
  sid <- .cmail_fx_session(); on.exit(session_delete(sid), add = TRUE)
  t <- .cmr_tpl(list(list(block_id = "p", type = "paragraph", text = "[[Responde|Responda]] la encuesta.")))
  a <- collection_mail_campaign_create(sid, collection_mail_campaigns_get(sid)$state_revision, name = "Docentes", template = t)
  origen <- a$campaign$campaign_id
  expect_null(a$campaign$template$registro)

  d <- collection_mail_campaign_duplicate(sid, a$state_revision, origen, name = "Estudiantes", registro = "tu")
  expect_identical(d$campaign$template$registro, "tu")
  expect_identical(collection_mail_template_get(sid, origen)$template$registro, NULL)
  # El trato se escribe en la plantilla efectiva (`.cmail_registro_apply`).
  copia <- .cmail_registro_apply(collection_mail_template_get(sid, d$campaign$campaign_id)$template)
  expect_identical(copia$blocks[[1]]$text, "Responde la encuesta.")
  original <- .cmail_registro_apply(collection_mail_template_get(sid, origen)$template)
  expect_identical(original$blocks[[1]]$text, "Responda la encuesta.")

  # Sin `registro`, la copia hereda el de la original.
  d2 <- collection_mail_campaign_duplicate(sid, d$state_revision, d$campaign$campaign_id, name = "Egresados")
  expect_identical(d2$campaign$template$registro, "tu")
  d3 <- collection_mail_campaign_duplicate(sid, d2$state_revision, d$campaign$campaign_id, name = "Administrativos",
                                           registro = "usted")
  expect_identical(d3$campaign$template$registro, "usted")
})

test_that("un `registro` que no es tu ni usted se rechaza sin duplicar", {
  sid <- .cmail_fx_session(); on.exit(session_delete(sid), add = TRUE)
  a <- collection_mail_campaign_create(sid, collection_mail_campaigns_get(sid)$state_revision, name = "Docentes",
                                       template = .cmr_tpl(list(list(block_id = "p", type = "paragraph", text = "Hola."))))
  for (malo in list("vos", "", "Tú", 1L, c("tu", "usted"))) {
    err <- tryCatch(collection_mail_campaign_duplicate(sid, a$state_revision, a$campaign$campaign_id, registro = malo),
                    error = function(e) e)
    expect_s3_class(err, "api_error")
    expect_identical(err$code, "E_COLLECTION_MAIL_TEMPLATE_INVALID")
    expect_equal(err$status, 422)
  }
  expect_length(collection_mail_campaigns_get(sid)$campaigns, 1L)
})

test_that("POST mail-campaigns/duplicate lee `registro` del cuerpo y lo valida", {
  sid <- .cmail_fx_session(); on.exit(session_delete(sid), add = TRUE)
  pr <- mount_recopiladores(plumber::pr() |> plumber::pr_set_serializer(.api_serializer()))
  a <- collection_mail_campaign_create(sid, collection_mail_campaigns_get(sid)$state_revision, name = "Docentes",
                                       template = .cmr_tpl(list(list(block_id = "p", type = "paragraph", text = "Hola."))))
  ruta <- "/api/recopiladores/mail-campaigns/duplicate"
  cuerpo <- function(registro, rev) .cmail_fx_json(list(expected_revision = rev, campaign_id = a$campaign$campaign_id,
                                                        name = "Estudiantes", registro = registro))
  mal <- .cmail_fx_call(pr, sid, "POST", ruta, cuerpo("vos", a$state_revision))
  expect_identical(mal$status, 422L)
  expect_identical(mal$body$error$code %||% mal$body$code, "E_COLLECTION_MAIL_TEMPLATE_INVALID")
  ok <- .cmail_fx_call(pr, sid, "POST", ruta, cuerpo("tu", a$state_revision))
  expect_identical(ok$status, 200L)
  expect_identical(ok$body$campaign$template$registro, "tu")
})
