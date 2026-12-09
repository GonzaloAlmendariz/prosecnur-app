# Fixtures SINTÉTICOS para los correos de Material de campo (ADR 0110 §2).
# Ningún dato sale de un estudio real: nombres, correos y carreras inventados.

.cmail_fx_recipients_csv <- function() {
  paste(
    "N°,Código,Apellidos y nombres,Correo institucional,Carrera,Enlace",
    "1,20260001,\"QUISPE MAMANI, ANA LUCIA\",ana.quispe@ejemplo.org,Sociología,https://ejemplo.org/e/1",
    "2,20260002,\"ROJAS VEGA, CARLOS\",carlos.rojas@ejemplo.org,,https://ejemplo.org/e/2",
    "3,20260003,LUZ TORRES,luz.torres@ejemplo.org,Antropología,https://ejemplo.org/e/3",
    "4,20260004,\"PAREDES, MARIA\",correo-invalido,Economía,https://ejemplo.org/e/4",
    "5,20260005,\"QUISPE MAMANI, ANA LUCIA\",ana.quispe@ejemplo.org,Sociología,https://ejemplo.org/e/1",
    sep = "\n"
  )
}

.cmail_fx_import <- function(sid, csv = .cmail_fx_recipients_csv(), mapping = NULL) {
  collection_mail_recipients_import(
    sid, file_name = "destinatarios.csv",
    content_base64 = jsonlite::base64_enc(charToRaw(enc2utf8(csv))),
    mapping = mapping
  )
}

# Logo PNG sintético registrado como brand_logo del proyecto.
.cmail_fx_logo <- function(sid, name, width = 160L, height = 46L) {
  s <- session_get(sid)
  path <- file.path(s$dir, "uploads", paste0(uuid::UUIDgenerate(), ".png"))
  img <- array(0.2, dim = c(height, width, 3))
  png::writePNG(img, path)
  files <- s$files
  id <- uuid::UUIDgenerate()
  files[[id]] <- list(file_id = id, kind = "brand_logo", original_name = name, path = path,
                      size = as.integer(file.info(path)$size), ext = "png")
  session_set(sid, "files", files)
  invisible(path)
}

.cmail_fx_session <- function(logos = TRUE) {
  sid <- session_create()
  if (logos) {
    .cmail_fx_logo(sid, "logo-cliente.png")
    .cmail_fx_logo(sid, "pulso.png")
  }
  sid
}

.cmail_fx_call <- function(pr, sid, method, path, body = "") {
  raw_body <- charToRaw(enc2utf8(body))
  input <- list(read = function(...) raw_body, rewind = function() invisible(0), read_lines = function(...) body)
  req <- as.environment(list(
    REQUEST_METHOD = method, PATH_INFO = path, QUERY_STRING = "",
    CONTENT_TYPE = "application/json",
    HTTP_X_PULSO_SESSION = sid, HEADERS = c(`x-pulso-session` = sid), rook.input = input
  ))
  r <- pr$call(req)
  list(status = as.integer(r$status), raw = as.character(r$body),
       body = jsonlite::fromJSON(as.character(r$body), simplifyVector = FALSE))
}

.cmail_fx_json <- function(x) {
  as.character(jsonlite::toJSON(x, auto_unbox = TRUE, null = "null", na = "null", digits = NA))
}

# Revisión vigente del estado de Recopiladores (el export la exige: M1).
.cmail_fx_rev <- function(sid) collection_mail_template_get(sid)$state_revision

# Importa bytes crudos (para probar codificaciones).
.cmail_fx_import_raw <- function(sid, raw, file_name = "destinatarios.csv", mapping = NULL) {
  collection_mail_recipients_import(sid, file_raw = raw, file_name = file_name, mapping = mapping)
}

# Llamada HTTP real con un cuerpo crudo y su Content-Type (multipart incluido).
.cmail_fx_call_raw <- function(pr, sid, method, path, raw_body, content_type) {
  input <- list(read = function(...) raw_body, rewind = function() invisible(0),
                read_lines = function(...) rawToChar(raw_body))
  req <- as.environment(list(
    REQUEST_METHOD = method, PATH_INFO = path, QUERY_STRING = "",
    CONTENT_TYPE = content_type, HTTP_CONTENT_TYPE = content_type,
    HTTP_X_PULSO_SESSION = sid, HEADERS = c(`x-pulso-session` = sid, `content-type` = content_type),
    rook.input = input
  ))
  r <- pr$call(req)
  list(status = as.integer(r$status), raw = as.character(r$body),
       body = jsonlite::fromJSON(as.character(r$body), simplifyVector = FALSE))
}

.cmail_fx_multipart <- function(boundary, file_raw, file_name, file_type, mapping_json = NULL) {
  c(
    charToRaw(paste0("--", boundary, "\r\nContent-Disposition: form-data; name=\"file\"; filename=\"", file_name,
                     "\"\r\nContent-Type: ", file_type, "\r\n\r\n")),
    file_raw,
    charToRaw("\r\n"),
    if (!is.null(mapping_json)) charToRaw(enc2utf8(paste0(
      "--", boundary, "\r\nContent-Disposition: form-data; name=\"mapping\"\r\n\r\n", mapping_json, "\r\n"
    ))),
    charToRaw(paste0("--", boundary, "--\r\n"))
  )
}

# Logo con fecha de subida explícita (para «el más reciente gana»).
.cmail_fx_logo_at <- function(sid, name, uploaded_at, width = 160L, height = 46L) {
  path <- .cmail_fx_logo(sid, name, width = width, height = height)
  files <- session_get(sid)$files
  id <- names(files)[vapply(files, function(f) identical(f$path, path), NA)]
  files[[id]]$uploaded_at <- uploaded_at
  session_set(sid, "files", files)
  invisible(list(file_id = id, path = path))
}

# HTML de preview sin los <span data-pulso-field> que tiñen los valores (E1g):
# para buscar frases como las ve el lector.
.cmail_fx_unmark <- function(html) gsub('<span data-pulso-field="[^"]*" style="[^"]*">([^<]*)</span>', "\\1", html)

# Bytes de una imagen sintética (PNG o JPEG). `noise` la vuelve incompresible
# (para probar pesos).
.cmail_fx_image_raw <- function(width, height, type = c("png", "jpeg"), noise = FALSE) {
  type <- match.arg(type)
  img <- if (noise) array(stats::runif(height * width * 3), dim = c(height, width, 3)) else {
    a <- array(0.85, dim = c(height, width, 3)); a[, , 3] <- 0.35; a
  }
  tmp <- tempfile(fileext = paste0(".", type)); on.exit(unlink(tmp), add = TRUE)
  if (identical(type, "png")) png::writePNG(img, tmp) else jpeg::writeJPEG(img, tmp, quality = 0.95)
  readBin(tmp, "raw", file.info(tmp)$size)
}

# Sube una imagen de correo por la vía real (save_upload con kind mail_image).
.cmail_fx_mail_image <- function(sid, name, width = 600L, height = 200L, type = "png", noise = FALSE) {
  save_upload(sid, "mail_image", name, .cmail_fx_image_raw(width, height, type, noise))
}

# ---- E1j: paridad del dialecto mailchimp (huellas en fixtures/mail-import) ----
# Casos sintéticos cuyo HTML de Mailchimp se capturó ANTES de introducir el
# dialecto (commit bff880635). Las imágenes van resueltas a mano: sin archivos.
.cmail_fx_parity_images <- function() {
  list(
    `logo-cliente` = list(id = "logo-cliente", path = NULL, type = "png", size = list(width = 320L, height = 92L),
                          url = NULL, alt = "Unidad", export_name = "logo-cliente.png"),
    pulso = list(id = "pulso", path = NULL, type = "png", size = list(width = 300L, height = 92L),
                 url = "https://pulsopucp.github.io/correo-/pulso.png", alt = "Pulso PUCP", export_name = "pulso.png"),
    `linea-cierre` = list(id = "linea-cierre", path = NULL, type = "jpeg", size = list(width = 1200L, height = 400L),
                          url = NULL, alt = "", export_name = "linea-cierre.jpg"),
    banner = list(id = "banner", path = NULL, type = "png", size = list(width = 1200L, height = 600L),
                  url = "https://pulsopucp.github.io/correo-/Arte1-960.png", alt = "PULSO", export_name = "banner.png")
  )
}
.cmail_fx_parity_cases <- function() {
  # Las plantillas sintéticas de abajo, no los presets: las huellas son de sus textos.
  rec <- .cmail_template_normalize(.cmail_fx_recuperacion())
  inv <- .cmail_template_normalize(.cmail_fx_invitacion())
  full <- rec
  full$theme$link <- "#1a56b8"
  full$blocks <- append(full$blocks, list(
    list(block_id = "titulo", type = "heading", text = "Hola {{carrera}}", level = "subtitulo", align = "center"),
    list(block_id = "sep", type = "divider", style = "linea", size = "l"),
    list(block_id = "esp", type = "divider", style = "espacio", size = "s"),
    list(block_id = "img-cierre", type = "image", image_ref = "linea-cierre", alt = "Gracias", width = 300L,
         align = "right", url = "{{enlace}}"),
    list(block_id = "img-sangre", type = "image", image_ref = "linea-cierre", alt = "Cierre", bleed = TRUE),
    list(block_id = "lista", type = "list", ordered = TRUE, items = list("Uno [web](https://pulso.pucp.edu.pe/)", "Dos **{{codigo}}**")),
    list(block_id = "tinte", type = "callout", variant = "tinte", title = "Nota", items = list("A", "B"))
  ), after = 2L)
  full$blocks[[2]]$text <- paste(full$blocks[[2]]$text, "Ver [la web](https://pulso.pucp.edu.pe/?a={{codigo}}).")
  full$blocks[[2]]$size <- "pequeno"; full$blocks[[2]]$tone <- "suave"
  full <- .cmail_template_normalize(full)
  ban <- inv
  ban$header <- list(kind = "banner", image_ref = "banner")
  ban$images <- list(banner = list(alt = "PULSO", url = "https://pulsopucp.github.io/correo-/Arte1-960.png"))
  ban$blocks[[8]]$fill <- "contorno"; ban$blocks[[8]]$size <- "compacto"; ban$blocks[[8]]$align <- "left"
  ban <- .cmail_template_normalize(ban)
  list(recuperacion = list(t = rec, images = list()),
       invitacion = list(t = inv, images = list()),
       recuperacion_img = list(t = rec, images = .cmail_fx_parity_images()),
       completo = list(t = full, images = .cmail_fx_parity_images()),
       banner = list(t = ban, images = .cmail_fx_parity_images()["banner"]))
}

.cmail_fx_sha <- function(x) paste0("sha256:", digest::digest(x, algo = "sha256", serialize = FALSE))

# Las huellas de paridad son de antes de L17 (GOAL editor de correos): el pie
# sobrio pasó de #8a909c (2,83:1) a `.CMAIL_FOOTER_TEXT` para leerse (AA). Ese
# es el único cambio deliberado; se devuelve al de antes para que la huella siga
# probando que nada más cambió.
.cmail_fx_pie_l17 <- function(html) gsub(sprintf("color:%s;", .CMAIL_FOOTER_TEXT), "color:#8a909c;", .cmail_fx_accesible(html), fixed = TRUE)

# Las huellas también son de antes de la pasada de accesibilidad y clientes
# (plantillas de Material de campo, 2026-12-09): cabecera de Outlook (VML, 96 ppp,
# Arial), contenedor `role="article"` con idioma y títulos en h2/h3. Se deshacen
# esos tres cambios, y sólo esos, para que la huella siga probando el resto.
.cmail_fx_accesible <- function(html) {
  html <- sub(' xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office"', "", html, fixed = TRUE)
  html <- sub(.CMAIL_MSO_HEAD, "", html, fixed = TRUE)
  html <- sub('<div role="article" aria-roledescription="email" aria-label="[^"]*" lang="es" dir="ltr" style="margin:0;padding:0;background-color:#?[0-9a-zA-Z]+;">', "", html, perl = TRUE)
  html <- sub("</table></div></body></html>", "</table></body></html>", html, fixed = TRUE)
  html <- gsub('<(h[23]) style="margin:0;font-size:[0-9]+px;line-height:[0-9]+px;font-weight:bold;"(.*?)</\\1>',
               '<p style="margin:0;font-weight:bold;"\\2</p>', html, perl = TRUE)
  html <- gsub('<h2 (style="margin:0;font-family:[^"]*font-size:22px;line-height:28px;font-weight:bold;[^"]*")(.*?)</h2>',
               "<p \\1\\2</p>", html, perl = TRUE)
  .cmail_fx_logos_fijos(html)
}

# Los logos de la cabecera ceden sin media query (width:100% con su max-width,
# para Gmail con cuentas que no son de Gmail); antes llevaban ancho y alto fijos
# en el estilo y la regla de teléfono ponía el tope. Se deshace para la huella.
.cmail_fx_logos_fijos <- function(html) {
  html <- gsub('(<img class="cmail-logo"[^>]*? width="([0-9]+)" height="([0-9]+)"[^>]*?style="[^"]*?)width:100%;max-width:[0-9]+px;height:auto;',
               "\\1width:\\2px;height:\\3px;", html, perl = TRUE)
  sub(".cmail-logo{height:auto !important;}", ".cmail-logo{max-width:100% !important;height:auto !important;}", html, fixed = TRUE)
}

# Las huellas también son de antes de que la firma fuera una sola fila (recorrido
# del editor, 2026-11-26): despedida y firma eran dos filas hermanas. Se quita la
# fila que hoy las envuelve para que la huella siga probando que nada más cambió.
.cmail_fx_firma_dos_filas <- function(html) {
  gsub(paste0(
    '<td style="padding:0;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>',
    '(<td[^>]*padding:8px (?:48|24)px 22px (?:48|24)px(?:(?!</table>).)*?padding-top:20px;(?:(?!</table>).)*?</p></td></tr></table></td></tr>)',
    '</table></td></tr>'
  ), "\\1", html, perl = TRUE)
}

.cmail_fx_mail_import_path <- function(name) test_path("fixtures", "mail-import", name)

.cmail_fx_read_text <- function(path) {
  txt <- rawToChar(readBin(path, "raw", file.info(path)$size))
  Encoding(txt) <- "UTF-8"
  txt
}

# ---- Plantilla sintética con datos de lista --------------------------------------
# Un correo con tres campos de la lista ({{carrera}} con respaldo, {{codigo}} y
# {{enlace}}) y un saludo con respaldo escrito: lo que necesitan las pruebas de
# importación, mapeo, revisión "sin dato", audiencia y exportación. Los presets
# del producto son genéricos y solo piden el enlace, así que esas pruebas no
# pueden apoyarse en ellos. Es la forma que tenía el preset
# `recuperacion_estudiantes_v1` cuando se capturaron las huellas de paridad.
#
# Las suites que dependen de esos campos por la ruta del producto (la campaña
# por defecto de una sesión nueva) la ponen en su lugar con
# `.cmail_fx_usar_plantilla_de_lista()` al inicio del archivo.
.cmail_fx_recuperacion <- function() {
  list(
    schema = COLLECTION_MAIL_TEMPLATE_SCHEMA,
    template_id = "correo-recuperacion",
    preset_id = "recuperacion_estudiantes_v1",
    title = "Recuperación de estudiantes",
    revision = 1L,
    subject = "[Nombre del estudio]: invitación a participar",
    preheader = "Su respuesta no quedó registrada en clase. Puede completarla en línea en unos diez minutos.",
    theme = list(accent = .CMAIL_DEFAULT_ACCENT),
    header = list(kind = "logos", logo_ids = list("logo-cliente", "pulso"), background = "dark"),
    images = list(
      `logo-cliente` = list(alt = "[Unidad solicitante]"),
      pulso = list(alt = "Pulso PUCP")
    ),
    fields = list(
      list(key = "carrera", tag = "CARRERA", label = "Carrera", fallback = "su carrera"),
      list(key = "codigo", tag = "CODIGO", label = "Código"),
      list(key = "enlace", tag = "ENLACE", label = "Enlace a la encuesta", sm = "SurveyLink", destino = "encuesta")
    ),
    blocks = list(
      list(block_id = "saludo", type = "greeting", text = "Estimado(a) {{nombre}}:", fallback = "Estimado(a) estudiante:",
           trato = .cmail_trato_preset()),
      list(block_id = "contexto", type = "paragraph",
           text = "Pulso PUCP, por encargo de **[unidad solicitante]**, viene desarrollando el estudio **[nombre del estudio]**, cuyo objetivo es [objetivo del estudio]."),
      list(block_id = "motivo", type = "paragraph",
           text = "La encuesta se aplicó en **aulas seleccionadas aleatoriamente**, entre ellas una en la que usted se encuentra matriculado(a) como estudiante de {{carrera}}. Al no haber sido posible registrar su respuesta en esa oportunidad, le invitamos a **completarla en línea**. Su participación es muy importante para que los resultados reflejen adecuadamente la opinión de los estudiantes."),
      list(block_id = "tiempo", type = "paragraph",
           text = "Le pedimos responder **con calma y sinceridad**. El cuestionario toma **aproximadamente diez minutos**."),
      list(block_id = "accion", type = "button", text = "Acceder a la encuesta", url = "{{enlace}}"),
      list(block_id = "importante", type = "callout", variant = "box", title = "Importante:",
           items = list(
             "La encuesta es **confidencial**. Se solicitará su código **únicamente para verificar su participación** y evitar respuestas duplicadas; la información se analizará solo de forma agregada.",
             "[Incentivo, si lo hay: por ejemplo, un sorteo entre quienes completen la encuesta.]",
             "Si ya respondió la encuesta en clase, **no es necesario volver a hacerlo**."
           )),
      list(block_id = "consultas", type = "paragraph",
           text = "Para cualquier consulta sobre el estudio, puede responder directamente a este correo."),
      .cmail_signature_pulso(),
      .cmail_footer_default()
    )
  )
}

# Pone la plantilla sintética en el lugar del preset por defecto mientras dura el
# archivo de pruebas (o el `test_that`) que la llama.
.cmail_fx_usar_plantilla_de_lista <- function(env = parent.frame()) {
  testthat::local_mocked_bindings(.cmail_preset_recuperacion = .cmail_fx_recuperacion,
                                  .package = "prosecnurapp", .env = env)
}

# La invitación a capacitación con los textos de cuando se capturaron las huellas
# de paridad (los casos "invitacion" y "banner" de `.cmail_fx_parity_cases`).
.cmail_fx_invitacion <- function() {
  list(
    schema = COLLECTION_MAIL_TEMPLATE_SCHEMA,
    template_id = "correo-invitacion",
    preset_id = "invitacion_capacitacion_v1",
    title = "Invitación a capacitación",
    revision = 1L,
    subject = "Invitación a la capacitación del equipo de campo. [Nombre del estudio]",
    preheader = "Dos sesiones virtuales para preparar el trabajo de campo. Confirme su asistencia respondiendo este correo.",
    theme = list(accent = .CMAIL_DEFAULT_ACCENT),
    header = list(kind = "logos", logo_ids = list("logo-cliente", "pulso"), background = "light"),
    images = list(
      `logo-cliente` = list(alt = "[Institución socia]"),
      pulso = list(alt = "Pulso PUCP")
    ),
    fields = list(
      # Sin `sm`: el enlace es a la sala virtual, no a una encuesta; mandarlo
      # como [SurveyLink] llevaría a la persona a otro sitio (E1j).
      list(key = "enlace", tag = "ENLACE", label = "Enlace a la sesión", destino = "otro")
    ),
    blocks = list(
      list(block_id = "saludo", type = "greeting", text = "Estimado(a) {{nombre}}:", fallback = "Estimado(a):",
           trato = .cmail_trato_preset()),
      list(block_id = "invitacion", type = "paragraph",
           text = "Reciba un cordial saludo. Desde el Instituto de Analítica Social e Inteligencia Estratégica (Pulso PUCP) tenemos el agrado de invitarlo(a) a la **capacitación del equipo de campo** del **[nombre del estudio]**, que desarrollamos conjuntamente con **[institución socia]**."),
      list(block_id = "relevancia", type = "paragraph",
           text = "[Por qué importa el estudio y qué evidencia busca generar.]"),
      list(block_id = "rol", type = "paragraph",
           text = "La manera en que se realice el trabajo de campo es **tan importante como sus resultados**. Por ello, **el rol del equipo es fundamental**: de su labor depende que el estudio llegue a las unidades seleccionadas y que sus resultados sean confiables."),
      list(block_id = "formato", type = "paragraph",
           text = "La capacitación se desarrollará **de manera virtual**, en **[número] sesiones de [duración]** cada una:"),
      list(block_id = "sesion-1", type = "callout", variant = "bar",
           title = "Primera sesión: [día], de [hora de inicio] a [hora de término]",
           items = list("[Temas de la primera sesión.]")),
      list(block_id = "sesion-2", type = "callout", variant = "bar",
           title = "Segunda sesión: [día], de [hora de inicio] a [hora de término]",
           items = list("[Temas de la segunda sesión.]")),
      list(block_id = "accion", type = "button", text = "Ingresar a la sesión", url = "{{enlace}}",
           note = list("ID de reunión: [ID]", "Código de acceso: [código]")),
      list(block_id = "confirmacion", type = "paragraph",
           text = "Su **participación y compromiso** son fundamentales para el éxito de este estudio. Agradeceremos **confirmar su asistencia** respondiendo a este correo."),
      .cmail_signature_pulso(),
      .cmail_footer_default()
    )
  )
}
