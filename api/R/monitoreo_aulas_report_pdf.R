# El reporte de avance a cliente del perfil de aulas universitarias.
#
# Gonzalo pidió la misma tabla en tres soportes: «una en avance y las otras dos
# en un PDF para poder enviarlos a sus correos y un excel para poder
# compartírselos». El Excel es la hoja «Avance de campo» del libro y la
# pantalla es `AulasAvanceParaCliente`; esto es el tercero.
#
# POR QUÉ HACE FALTA UN MODELO PROPIO
#
# `.monitoreo_client_report_model_for_snapshot()` ramifica en tres y aulas caía
# al de ACREDITACIÓN por descarte —no a un genérico—. Ese modelo y su
# renderizador hablan de `actors`, `daily_actor` y `channel_labels`: reusarlo
# obligaría a llamar «actores» a las facultades, que es el defecto que este
# perfil ya arrastra con las tasas homónimas. Ver
# `docs/qa/checklist-monitoreo-criterios-2026-08-26.md` § T8c.
#
# EL CONTENIDO NO SE RECALCULA
#
# La tabla la decide `.calaf_avance_por_facultad()`, la misma que escribe la
# hoja del libro. Si este modelo la rehiciera, habría tres tablas del mismo
# nombre con cifras distintas — exactamente lo que las tres formas existen para
# evitar.

#' Modelo del PDF de avance de aulas.
#'
#' @param snapshot snapshot de Monitoreo (`data`, `synced_at`).
#' @param cfg config de Monitoreo ya normalizada o normalizable.
#' @param include_targets si el documento incluye metas.
#' @param padron el padrón de la sesión que traduce código de alumno → valor del
#'   eje. Viaja por argumento y no dentro de `cfg` (ADR 0087). Sólo lo usa un
#'   estudio cuyo eje de cuota se atribuye por PERSONA; sin él, la tabla de ese
#'   estudio publica sus celdas sin efectivas en vez de inventarlas.
#' @return lista con `report_kind`, `facultades`, `total` y la procedencia.
#' @export
build_monitoreo_aulas_report_model <- function(snapshot, cfg, include_targets = FALSE,
                                               padron = NULL) {
  if (is.null(snapshot) || !is.data.frame(snapshot$data) || !nrow(snapshot$data)) {
    stop_api(409, "E_NO_MONITOREO_DATA", "Sincroniza datos antes de generar el reporte de avance.")
  }
  aulas_cfg <- (cfg$aulas_universitarias %||% cfg)
  plan <- aulas_cfg$plan %||% list()
  if (!length(plan)) {
    stop_api(409, "E_AULAS_SIN_PLAN", "El estudio no trae plan de cursos-horario del que informar.")
  }
  # La misma meta por aula que el tablero (monitoreo_aulas_meta_del_diseno.R).
  plan <- monitoreo_aulas_meta_del_diseno(plan, aulas_cfg)
  data <- snapshot$data
  efectivas <- monitoreo_aulas_efectivas_por_aula(plan, data, aulas_cfg)
  validas <- .monitoreo_aulas_valid_response(data, aulas_cfg)

  # El bloque de avance contra la cuota, UNA vez: lo consumen la tabla por celda
  # del eje y el avance diario, y calcularlo dos veces daría dos lecturas del
  # mismo cruce.
  bloque_cuota <- monitoreo_aulas_avance_cuota_del_plan(plan, data, aulas_cfg, padron = padron)

  # UNA sola fuente del contenido: la misma función que escribe la hoja del
  # libro. No se recalcula aquí.
  facultades <- .calaf_avance_por_facultad(
    plan, efectivas = efectivas, cuotas = aulas_cfg$design_targets,
    responses = data, validas = validas, cfg = aulas_cfg,
    # Los partes también, para que «Aulas aplicadas» sea la misma cifra que en
    # el libro: la definición de aula aplicada es una sola.
    partes = aulas_cfg$partes_campo %||% list(),
    # Y el avance contra la cuota, por la misma razón: con el eje declarable las
    # celdas del diseño pueden no ser facultades y sus cifras salen de ahí. Ver
    # `monitoreo_aulas_avance_cuota_libro.R`.
    avance_cuota = bloque_cuota
  )

  # Sin cuotas del diseño no hay avance que informar a un cliente: se dice, no
  # se publica un documento con ceros que se leerían como medidos.
  if (is.null(facultades) || !nrow(facultades)) {
    stop_api(409, "E_AULAS_SIN_CUOTAS",
             "El estudio no trae la cuota del diseño por facultad: sin ella el reporte de avance no se puede afirmar.")
  }

  # La SERIE DIARIA, que es lo que sostiene los gráficos de ritmo. Sale de la
  # misma función que escribe el bloque «Avance diario» del libro, y
  # `monitoreo_aulas_ritmo_de_avance()` se queda sólo con las columnas de avance:
  # las de rendimiento no cruzan a un documento de cliente.
  diario <- tryCatch(
    .calad_avance_diario(plan, responses = data, validas = validas,
                         cuotas = aulas_cfg$design_targets, cfg = aulas_cfg,
                         # La misma máscara que usa la hoja: el PDF de cliente no
                         # puede contar cuestionarios donde el libro cuenta
                         # entrevistas efectivas.
                         efectivas_resp = attr((bloque_cuota %||% list())$casos,
                                               "efectiva", exact = TRUE)),
    error = function(e) NULL
  )
  ritmo <- monitoreo_aulas_ritmo_de_avance(diario, facultades)

  # Cursos-horario TITULARES por facultad: el denominador de «cuántas aulas de
  # las previstas se han visitado». La tabla por facultad sólo trae las
  # aplicadas, y sin su plan una cifra de aulas no dice si va bien.
  aulas_plan <- .marp_titulares_por_facultad(plan)

  suma <- function(col) sum(suppressWarnings(as.numeric(facultades[[col]])), na.rm = TRUE)
  # **Una columna SIN NINGÚN dato suma NA, no cero.** `na.rm = TRUE` sobre una
  # columna entera de `NA` devuelve `0`, y desde que las celdas del eje pueden no
  # ser facultades las cuatro columnas de aulas van a raya a propósito: un aula
  # no pertenece a un nivel. Publicar «0 aulas aplicadas» ahí sería reintroducir
  # en la portada del PDF el mismo cero que la tabla acaba de quitar. Es la misma
  # función que suma la tabla «Avance general» del libro.
  suma_o_raya <- function(col) .calam_suma(facultades, col)
  muestra <- suma("Muestra")
  # Las columnas se llaman como las dictó Gonzalo el 2026-09-08 («efectivas»,
  # «faltantes»); «Conseguidas», «Faltan» y «Aulas del plan» ya no existen en
  # la tabla, y este modelo lee la MISMA tabla que el libro.
  conseguidas <- suma("Efectivas")
  sobremuestra <- suma("Sobremuestra")

  # Los DEFECTOS de la portada: derivados de lo que el motor ya sabe, y
  # sobreescribibles uno por uno desde la UI (`pulso_pdf_portada_normalizar()`).
  # Viajan en el modelo para que el panel pueda mostrarlos como placeholder: un
  # defecto que no se ve no es sobreescribible, es una sorpresa.
  portada_defecto <- list(
    titulo = "Avance del trabajo de campo",
    subtitulo = .marp_nombre_del_estudio(aulas_cfg),
    cliente = "",
    periodo = .marp_periodo_de_campo(ritmo),
    corte = .marp_corte_legible(snapshot$synced_at %||% ""),
    nota = ""
  )
  # Con la cuota por un eje que no es la facultad (ADR 0086), la facultad es el
  # ÁMBITO del estudio: sin nombre declarado, la portada dice cuál es en vez de
  # «Monitoreo de cursos-horario». Ver `monitoreo_aulas_report_eje.R`.
  ambito <- .marp_ambito_del_plan(plan)
  eje_no_es_facultad <- .marp_eje_no_es_facultad(list(eje = bloque_cuota$eje))
  if (eje_no_es_facultad && nzchar(ambito) &&
      identical(portada_defecto$subtitulo, .marp_nombre_del_estudio(list()))) {
    portada_defecto$subtitulo <- ambito
  }

  list(
    report_kind = "aulas_advance_pdf",
    family = "aulas_universitarias",
    generated_at = format(Sys.time(), "%Y-%m-%dT%H:%M:%SZ", tz = "UTC"),
    synced_at = .monitoreo_scalar(snapshot$synced_at %||% "", ""),
    include_targets = isTRUE(include_targets),
    facultades = facultades,
    ritmo = ritmo,
    aulas_planificadas = aulas_plan,
    portada_defecto = portada_defecto,
    # De qué son las celdas, en qué facultad vive el estudio, lo que no entra en
    # ninguna meta y cómo se compone lo recogido. Todo LEÍDO del bloque de
    # cuota; el renderizador despacha por `eje` (HSVG no los consume).
    eje = bloque_cuota$eje %||% NULL,
    ambito = ambito,
    fuera_de_meta = .marp_fuera_de_meta(bloque_cuota),
    composicion = bloque_cuota$composicion %||% NULL,
    # La tabla traspuesta de «Avance general», la primera de las dos que Gonzalo
    # aprobó del libro. Se pide a la MISMA función que la escribe allí; el PDF
    # decide qué filas muestra, no cómo se calculan.
    general = tryCatch(
      .marp_general_en_cuota(.calag_tabla_general(facultades, list(
        aplicadas = suma_o_raya("Aulas aplicadas"),
        # PLANIFICADAS son los TITULARES, no las filas del plan: el plan lleva
        # dentro el banco de reservas, y contarlo entero publicaba «56 aulas
        # aplicadas de 1.392 planificadas», que es 25 veces el operativo real y
        # se lee como un campo que no arrancó. Es el mismo criterio que
        # `aulas_libro_indicadores()` usa para la hoja.
        planificadas = sum(vapply(plan, function(u) {
          identical(.cai_txt(u$sample_role), "titular")
        }, logical(1)))
      ))),
      error = function(e) NULL
    ),
    total = list(
      muestra = muestra,
      conseguidas = conseguidas,
      # Lo cubierto de la cuota, que es de donde sale el avance: lo mismo que el
      # faltante, no las efectivas a secas (ver `monitoreo_aulas_report_cubierto.R`).
      cubierto = .marp_cubierto(muestra, suma("Faltantes muestra")),
      avance = if (muestra > 0 && is.finite(.marp_cubierto(muestra, suma("Faltantes muestra")))) {
        .marp_cubierto(muestra, suma("Faltantes muestra")) / muestra
      } else NA_real_,
      cubierto_sobremuestra = if (sobremuestra > 0) {
        .marp_cubierto(sobremuestra, suma("Faltantes sobremuestra"))
      } else NA_real_,
      # Los faltantes se SUMAN por facultad y no se netean: pasarse en una no
      # cubre lo que falta en otra (ADR 0079). Un neto siempre sale más
      # favorable y es el número que un cliente citaría.
      faltan = suma("Faltantes muestra"),
      facultades_abiertas = sum(suppressWarnings(as.numeric(facultades[["Faltantes muestra"]])) > 0, na.rm = TRUE),
      aulas_aplicadas = suma_o_raya("Aulas aplicadas"),
      # La segunda meta, con el mismo trato que la primera (decisión de Gonzalo,
      # 2026-09-08: «dos metas, la de 2 500 y la de 3 750»).
      sobremuestra = if (sobremuestra > 0) sobremuestra else NA_real_,
      faltan_sobremuestra = if (sobremuestra > 0) suma("Faltantes sobremuestra") else NA_real_
    )
  )
}

# --- El renderizador ---------------------------------------------------------
#
# Vía `grDevices::pdf()` + `grid`, como el resto de motores nuevos. La capa
# estética la pone el kit compartido (`pulso_pdf_theme.R`); el layout es propio.
#
# **Apaisado, y no vertical**: la tabla lleva diecisiete columnas —facultad,
# efectivas, y las dos metas con lo que le falta a cada una, todo con su reparto
# por sexo, más las aulas aplicadas— y en A4 vertical no caben sin encoger la
# tipografía hasta
# hacerla ilegible. El libro de códigos usa dos columnas verticales porque su
# unidad es una variable estrecha; aquí la unidad es una fila ancha.

.marp_pct <- function(x) {
  v <- suppressWarnings(as.numeric(x))
  if (!length(v) || !is.finite(v[1])) return("-")
  sprintf("%.1f %%", v[1] * 100)
}

# Personas ENTERAS. Lo que falta se redondea hacia arriba —decir que faltan 22
# cuando faltan 22,4 promete cerrar con menos de lo que hace falta— y lo demás
# hacia abajo, que es no prometer de más. Mismo criterio que la pantalla.
.marp_personas <- function(x, faltante = FALSE) {
  v <- suppressWarnings(as.numeric(x))
  if (!length(v) || !is.finite(v[1])) return("-")
  n <- if (faltante) ceiling(v[1]) else floor(v[1])
  formatC(as.integer(n), big.mark = ",", format = "d")
}

#' PDF de avance de aulas para el cliente.
#'
#' @param model salida de `build_monitoreo_aulas_report_model()`.
#' @param output_file ruta del PDF.
#' @param include_targets **ignorado a propósito**, y no por descuido. Este
#'   reporte se define CONTRA la cuota del diseño —«1.390 de 2.500», «faltan
#'   1.110», las columnas de meta de cada tabla—, así que un documento sin metas
#'   no sería una variante: sería otro documento, y vacío. Se conserva en la
#'   firma porque el runner de jobs llama igual a los cuatro renderizadores. El
#'   panel de Salidas oculta la casilla «Incluir metas» en cursos-horario por
#'   este mismo motivo (`ofreceMetasOpcionales` en `MonitoreoOutputsWorkbench`);
#'   si algún día se decide usarlo aquí, hay que reactivarla allí.
#' @param titulo,subtitulo,periodo parámetros estándar de todo motor. En este
#'   reporte son el ÚLTIMO recurso de la portada: lo que se imprime sale de
#'   `model$portada_defecto` —que el motor deriva de los datos— y de lo que el
#'   usuario escriba en el panel. Estos dos sólo asoman con un modelo armado a
#'   mano que no traiga `portada_defecto`.
#' @export
monitoreo_aulas_advance_report_pdf <- function(model, output_file,
                                               include_targets = FALSE,
                                               titulo = "Avance del trabajo de campo",
                                               subtitulo = "Cursos-horario · avance por facultad",
                                               periodo = "",
                                               portada = list(),
                                               con_portada = TRUE) {
  tok <- pulso_pdf_tokens()
  ty <- pulso_pdf_type("cliente")
  geo <- pulso_pdf_geo("landscape")
  df <- model$facultades
  if (is.null(df) || !nrow(df)) {
    stop_api(409, "E_AULAS_SIN_CUOTAS", "El modelo no trae facultades que informar.")
  }
  # La cuota por un eje que no es la facultad tiene su propio documento; el de
  # abajo —el de HSVG— queda intacto. Ver `monitoreo_aulas_report_eje.R`.
  if (.marp_eje_no_es_facultad(model)) {
    return(.marp_documento_por_eje(model, output_file, periodo = periodo,
                                   portada = portada, con_portada = con_portada))
  }

  pulso_pdf_abrir(output_file, geo = geo)
  on.exit(grDevices::dev.off(), add = TRUE)


  # Cuántas filas entran por página: se calcula, no se adivina, para que la
  # última página no quede con una fila colgando fuera del marco.
  # 0,044 y no 0,040: quince facultades a 0,040 dejaban dos centímetros muertos
  # al pie de la hoja, y el renglón más suelto se lee mejor.
  alto_fila <- 0.044
  # La tabla arranca justo bajo el cromo: con 0,645 quedaban veinte milímetros
  # de página en blanco entre la regla y la primera fila, y las quince
  # facultades se partían en dos hojas sin necesidad.
  y_tabla <- 0.755
  # El reparto lo decide la MISMA regla que usan las otras tablas del documento
  # (`.marp_reparto_de_filas()`): apretar el renglón antes que abrir hoja, y si
  # hay que abrirla, repartir parejo. Aquí vivía una copia, y tener la regla en
  # dos sitios ya costó una tabla partida en dos hojas que cabía en una.
  reparto <- .marp_reparto_de_filas(nrow(df), arriba = y_tabla,
                                    abajo = .MARP_MARCO$suelo,
                                    alto_max = alto_fila, alto_min = 0.0355)
  alto_fila <- reparto$alto
  por_pagina <- reparto$por_hoja
  paginas <- split(seq_len(nrow(df)), ceiling(seq_len(nrow(df)) / por_pagina))

  # **La tabla de detalle va en DOS páginas, no en una de diecisiete columnas.**
  # Con las diecisiete juntas cada columna medía 0,051 npc y los nombres de
  # facultad se truncaban —«ESTUDIOS GENERA...», «CIENCIAS E INGE...»—, que en
  # un documento de cliente es justo lo que no se puede recortar. Partida por
  # meta, cada página lleva diez columnas anchas y el nombre entero.
  #
  # Facultad, las tres de «Efectivas» y «Aulas» se REPITEN en las dos: son el
  # contexto contra el que se lee cualquiera de las dos metas, y quien tenga
  # delante una sola de las hojas tiene que poder leerla sola.
  col <- function(campo, rotulo, grupo = "", w = 0.066, num = TRUE) {
    list(campo = campo, rotulo = rotulo, grupo = grupo, w = w, num = num)
  }
  comunes_izq <- list(
    # 0,266 npc = 31 caracteres: entra «ESTUDIOS GENERALES LETRAS» entero, que
    # con 0,205 salía «ESTUDIOS GENERALES L...». En un documento de cliente el
    # nombre de la facultad es lo último que se puede recortar.
    col("Facultad", "Facultad", w = 0.266, num = FALSE),
    col("Efectivas", "Total", "Efectivas"),
    col("Efectivas hombres", "Hom.", "Efectivas"),
    col("Efectivas mujeres", "Muj.", "Efectivas")
  )
  comun_der <- list(col("Aulas aplicadas", "Aulas", w = 0.082))
  detalle <- function(meta) {
    prefijo <- if (identical(meta, "muestra")) "Muestra" else "Sobremuestra"
    sufijo <- if (identical(meta, "muestra")) "muestra" else "sobremuestra"
    # La banda nombra el bloque y nada más: decía «Muestra y lo que le falta»,
    # y «lo que le falta» es exactamente lo que la columna FALTAN dice debajo.
    grupo <- prefijo
    c(comunes_izq, list(
      col(prefijo, "Meta", grupo),
      col(paste("Faltantes", sufijo), "Faltan", grupo),
      col(paste(prefijo, "hombres"), "Hom.", grupo),
      col(paste0("Faltantes hombres ", sufijo), "Faltan", grupo),
      col(paste(prefijo, "mujeres"), "Muj.", grupo),
      col(paste0("Faltantes mujeres ", sufijo), "Faltan", grupo)
    ), comun_der)
  }
  # La sobremuestra sólo tiene hoja si el estudio la publica.
  hay_sobremuestra <- is.finite(suppressWarnings(as.numeric(model$total$sobremuestra))) &&
    suppressWarnings(as.numeric(model$total$sobremuestra)) > 0
  hojas_detalle <- list(list(clave = "muestra", titulo = "Detalle por facultad: muestra",
                             columnas = detalle("muestra")))
  if (hay_sobremuestra) {
    hojas_detalle[[2L]] <- list(clave = "sobremuestra",
                                titulo = "Detalle por facultad: sobremuestra",
                                columnas = detalle("sobremuestra"))
  }
  x0 <- 0.04

  # --- El documento -----------------------------------------------------------
  #
  # La numeración de páginas corre sobre TODAS las páginas dibujadas, no sobre
  # las de la tabla: `pag` se incrementa en cada `grid.newpage()`. La portada no
  # lleva número ni pie —una portada numerada se lee como si faltara algo antes—.
  ancho_util <- 1 - 2 * x0

  # El total de páginas se cuenta ANTES de dibujar —el folio «03 / 09» necesita
  # el denominador en la primera página— y lo cuenta el PLAN DEL DOCUMENTO, que
  # es una sola declaración de qué secciones hay y cuántas hojas ocupa cada una.
  # Aquí vivía una suma de seis sumandos que había que mantener sincronizada con
  # el bucle de abajo: la misma duplicación que ya costó cuatro defectos.
  plan_doc <- monitoreo_aulas_plan_del_documento(
    model, hojas_detalle = length(hojas_detalle), paginas_detalle = length(paginas))
  total_paginas <- sum(plan_doc$hojas)

  antetitulo <- "Monitoreo de cursos-horario"
  pag <- 0L
  nueva <- function(sec_titulo, sec_subtitulo, derecha = "") {
    grid::grid.newpage()
    pag <<- pag + 1L
    pulso_pdf_cromo(antetitulo, sec_titulo, sec_subtitulo, tokens = tok, ty = ty,
                    geo = geo, derecha = derecha)
  }
  pie <- function() pulso_pdf_pie(pag, total_paginas, periodo, tokens = tok, ty = ty, geo = geo)

  if (isTRUE(con_portada)) {
    port <- pulso_pdf_portada_normalizar(
      defectos = model$portada_defecto %||% list(titulo = titulo, subtitulo = subtitulo),
      usuario = portada
    )
    t <- model$total
    grid::grid.newpage()
    pulso_pdf_portada(port, tokens = tok, ty = ty, geo = geo,
                      antetitulo = "Monitoreo de cursos-horario", destacados = list(
      list(rotulo = "Avance de la muestra", valor = .marp_pct(t$avance)),
      list(rotulo = "Encuestas efectivas", valor = .marp_personas(t$conseguidas)),
      list(rotulo = "Cursos-horario aplicados", valor = .marp_personas(t$aulas_aplicadas))
    ))
    if (!nzchar(periodo) && nzchar(port$periodo)) periodo <- port$periodo
    titulo <- port$titulo
  }

  if (!nzchar(periodo)) periodo <- format(Sys.Date(), "%m-%Y")

  # Los subtítulos que sólo reformulan el título se van. «Dónde está el campo
  # respecto de la muestra del diseño» bajo «Resumen del avance» no añade un
  # dato: dice lo mismo con más palabras. El hueco del subtítulo queda para lo
  # que informa —la paginación, el alcance de la hoja— y en su ausencia el
  # título se sostiene solo.
  nueva("Resumen del avance", "")
  .marp_pagina_resumen(model, tok, ty, geo, x0, ancho_util)
  pie()

  ritmo <- model$ritmo
  if (is.list(ritmo) && is.data.frame(ritmo$total) && nrow(ritmo$total)) {
    nueva("Ritmo del campo", "")
    .marp_pagina_ritmo(ritmo, tok, ty, geo, x0, ancho_util)
    pie()

    paneles <- ritmo$facultades %||% list()
    # **Con UNA sola facultad no hay página de paneles.** Su serie es idéntica a
    # la del gráfico global —la suma de una facultad es esa facultad—, así que la
    # hoja repetiría el dibujo anterior con otro tamaño.
    if (length(paneles) > 1L) {
      # **La rejilla la fija el TOTAL de facultades, no cada hoja.** Dejando que
      # cada hoja eligiera sus columnas por su cuenta, la última —con cuatro
      # paneles en vez de cinco— pasaba a dos columnas y sus paneles salían un
      # tercio más grandes que los de las hojas anteriores. Un lector que pasa
      # de página ve el mismo gráfico cambiar de tamaño sin motivo.
      rejilla <- .marp_rejilla_de_paneles(length(paneles))
      por_hoja <- rejilla$por_hoja
      hojas <- split(seq_along(paneles), ceiling(seq_along(paneles) / por_hoja))
      for (h in seq_along(hojas)) {
        nueva("Ritmo de cada facultad",
              if (length(hojas) > 1L) {
                sprintf("Cada panel con su propia escala · %d de %d", h, length(hojas))
              } else "Cada panel con su propia escala")
        .marp_paneles_por_facultad(paneles[hojas[[h]]], tok, ty, geo, x0, ancho_util,
                                   columnas = rejilla$columnas)
        pulso_pdf_leyenda(x0, 0.100, list(
          list(texto = "Acumulado", color = tok$success, forma = "linea"),
          list(texto = "Efectivas del día", color = tok$navy, forma = "barra"),
          list(texto = "Meta de la facultad", color = tok$danger, forma = "linea", lty = 2)
        ), tokens = tok, ty = ty, centrado = TRUE, ancho = ancho_util, fontsize = ty$body)
        pie()
      }
    }
  }

  # «Metas por facultad»: el gráfico que ya se lee en pantalla, en el documento.
  nueva("Metas por facultad", "")
  .marp_pagina_metas(df, tok, ty, geo, x0, ancho_util)
  pie()

  # La lectura visual del avance, antes del detalle numérico: responde «cómo va»
  # de un vistazo; la tabla de diecisiete columnas responde «cuánto exactamente».
  reparto_avance <- .marp_reparto_avance(nrow(df))
  por_hoja_avance <- reparto_avance$por_hoja
  hojas_avance <- split(seq_len(nrow(df)), ceiling(seq_len(nrow(df)) / por_hoja_avance))
  for (h in seq_along(hojas_avance)) {
    nueva("Avance por facultad y sexo",
          if (length(hojas_avance) > 1L) sprintf("%d de %d", h, length(hojas_avance)) else "")
    .marp_pagina_avance_visual(df, hojas_avance[[h]], tok, ty, x0, ancho_util,
                               aulas_plan = model$aulas_planificadas %||% numeric(0),
                               filas_por_hoja = por_hoja_avance)
    pie()
  }

  for (hoja in hojas_detalle) {
    for (p in seq_along(paginas)) {
      nueva(
        hoja$titulo,
        if (length(paginas) > 1L) sprintf("%d de %d", p, length(paginas)) else ""
      )
      .marp_tabla_detalle(df, paginas[[p]], hoja$columnas, tok, ty, x0,
                          y_tabla = y_tabla, alto_fila = alto_fila,
                          aulas_plan = model$aulas_planificadas %||% numeric(0))
      pie()
    }
  }

  invisible(output_file)
}
