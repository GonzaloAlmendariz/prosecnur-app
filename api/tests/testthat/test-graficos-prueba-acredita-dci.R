# Fallas del PPT de Acreditación y DCI armados en la app (2026-12-20): nombre del público, rótulos de premisa, una premisa
# entre más de seis públicos en "una barra por pregunta" y saltos de línea del texto junto al gráfico.

test_that("el nombre de un público va con espacios y mayúscula inicial, sin tocar siglas", {
  expect_identical(.radar_mb_capitalizar(c("Estudiantes_de_pregrado", "docentes", "Egresados_de_posgrado_CENTRUM", NA)),
                   c("Estudiantes de pregrado", "Docentes", "Egresados de posgrado CENTRUM", NA))
  expect_identical(.panorama_rotulo_publico("Estudiantes_de_pregrado", c("Estudiantes_de_pregrado", "Docentes")), "Estudiantes de pregrado")
})

test_that("los rótulos de público de una lámina por premisa no pasan como nombre corto de la premisa", {
  plan <- list(slides = list(
    list(overrides = list(etiquetas_vars = list(`Docentes$p3_4` = "Docentes", `Estudiantes$p3_4` = "Estudiantes"))),
    list(overrides = list(etiquetas_vars = list(`Docentes$p3_5` = "Información a tiempo")))))
  expect_identical(.plan_nombres_cortos(plan), list(`Docentes$p3_5` = "Información a tiempo"))
})

test_that("una premisa en más de seis públicos con una barra por pregunta va como un tema entre públicos", {
  bases <- paste0("b", 1:7)
  el <- p_barras_multiapiladas(modo = "var", vars = paste0(bases, "$p3_4"), overrides = list(etiquetas_vars = list(`b1$p3_4` = "Uno")))
  expect_identical(el$modo, "var_cruce")
  expect_identical(names(el$vars), "p3_4")
  expect_identical(unname(unlist(el$vars)), paste0(bases, "$p3_4"))
  expect_null(el$overrides$etiquetas_vars)
  # Hasta seis no cambia (el Word la reparte por público); dos preguntas distintas tampoco.
  expect_identical(p_barras_multiapiladas(modo = "var", vars = paste0(bases[1:6], "$p3_4"))$modo, "var")
  expect_null(.multiapiladas_premisa_entre_publicos(c("b1$p1", "b2$p2", "b3$p1")))
  expect_null(.multiapiladas_premisa_entre_publicos(c("b1$p1", "b1$p1")))
  expect_identical(.multiapiladas_tema_por_defecto("p3_4", c("b1$p3_4", "b2$p3_4"), function(r) "La Facultad informa."), "La Facultad informa.")
  expect_identical(.multiapiladas_tema_por_defecto("mision", c("b1$p6_1", "b2$p6_1"), function(r) "X"), "mision")
})

test_that("el texto junto al gráfico guarda sus saltos de línea como párrafos", {
  prop <- officer::fp_text(font.size = 12); par <- officer::fp_par()
  expect_s3_class(.ppt_parrafos_cuerpo("Una sola línea.", prop, par), "fpar")
  b <- .ppt_parrafos_cuerpo("Primera.\nSegunda.\r\n\nCuarta.", prop, par)
  expect_s3_class(b, "block_list")
  expect_length(b, 4L)
})

test_that("un cuadro de texto que parte líneas convierte cada salto en un salto de verdad", {
  lz <- new.env(); lz$xml <- character(0)
  testthat::local_mocked_bindings(.lam_registrar = function(lz, xml, ...) { lz$xml <- c(lz$xml, xml); invisible(NULL) })
  .lam_txt(lz, "Uno\nDos", 1, 1, 3, 1)
  x <- xml2::read_xml(paste0('<r xmlns:p="p" xmlns:a="a">', lz$xml, "</r>"))
  expect_identical(xml2::xml_text(xml2::xml_find_all(x, "//a:t")), c("Uno", "Dos"))
  expect_length(xml2::xml_find_all(x, "//a:br"), 1L)
})

describe("el nombre del público sale del rótulo de la base, como en el Dashboard", {
  it("las formas multibase escriben el rótulo declarado y nunca la clave de la base", {
    withr::local_options(prosecnur.rotulos_base = list(docentes_adm_egresados = "Docentes, administrativos y egresados",
                                                         est_pre = "Estudiantes de pregrado"))
    claves <- c("docentes_adm_egresados", "est_pre", "egresados_2024")
    out <- .radar_mb_capitalizar(claves)
    expect_equal(out, c("Docentes, administrativos y egresados", "Estudiantes de pregrado", "Egresados 2024"))
    rot <- getOption("prosecnur.rotulos_base")
    # Contrato: ningún rótulo de serie es la clave de una base que tiene nombre distinto.
    expect_false(any(out %in% names(rot)[unlist(rot) != names(rot)]))
    expect_equal(.base_rotulo("docentes_adm_egresados"), "docentes, administrativos y egresados")
    expect_equal(.base_sufijo_de_fuente("est_pre"), "estudiantes de pregrado")
    expect_equal(.base_sufijo_de_fuente("egresados_2024"), "egresados 2024")
  })
  it("la palabra elegida en Gráficos manda sobre el rótulo", {
    withr::local_options(prosecnur.rotulos_base = list(est_pre = "Estudiantes de pregrado"),
                         prosecnur.base_sufijos = list(est_pre = "estudiantes"))
    expect_equal(.base_sufijo_de_fuente("est_pre"), "estudiantes")
  })
  it("el worker fija los rótulos que manda el router y los devuelve al terminar", {
    withr::local_options(prosecnur.rotulos_base = NULL)
    previa <- .sig_informe_preparar(list(rotulos_base = list(b1 = "Público uno")), list(b1 = data.frame(x = 1)), list(b1 = list()), "b1")
    expect_equal(getOption("prosecnur.rotulos_base"), list(b1 = "Público uno"))
    options(previa)
    expect_null(getOption("prosecnur.rotulos_base"))
  })
})

describe("el router toma el rótulo de cada base de la sesión", {
  it("alias de Carga y palabra de Gráficos sí; el nombre derivado de la clave no", {
    sid <- session_create()
    on.exit(session_delete(sid), add = TRUE)
    session_set(sid, "estudio", list(bases = list(
      docentes_adm_egresados = list(source_alias = "Docentes, administrativos y egresados"),
      est_pre = list(),
      egresados_2024 = list()
    )))
    session_set(sid, "graficos_config", list(presets = list(base = list(args = list(sufijo_por_base = list(est_pre = "estudiantes"))))))
    r <- .graficos_rotulos_bases_sesion(sid)
    expect_equal(r$docentes_adm_egresados, "Docentes, administrativos y egresados")
    expect_equal(r$est_pre, "Estudiantes")
    expect_null(r$egresados_2024)
  })
})

describe("el eje del radar sigue a los datos", {
  it("de diez en diez con datos repartidos y de cinco en cinco con datos apretados", {
    expect_equal(.radar_limites_a_los_datos(c(0.34, 0.75)), c(0.3, 0.8))
    expect_equal(.radar_limites_a_los_datos(c(0.73, 0.79)), c(0.7, 0.85))
    expect_equal(.radar_limites_a_los_datos(c(0.1, 0.95), c(0, 1)), c(0, 1))   # casi todo el eje: el de siempre
  })
})

describe("radar con 4 públicos de nombre largo", {
  it("no cae a la ruta anterior: si la tabla del recetario no cabe, va angosta o aparte y el radar es nativo", {
    ejes <- c("Concordancia de los elementos en el plan de es", "Articulación de los cursos", "Excelencia académica",
              "Centralidad del estudiante", "Formación integral")
    g <- c("Docentes", "Estudiantes de pregrado", "Estudiantes de posgrado", "Administrativos")
    df <- data.frame(.eje = factor(rep(ejes, 4), levels = ejes), .grupo = factor(rep(g, each = 5), levels = g),
                     .valor = rep(c(0.74, 0.75, 0.76, 0.77, 0.79), 4))
    e <- .espec_radar(df, c(0.7, 0.85), con_tabla = TRUE)
    expect_false(.lam_radar_recetario_cabe(e))
    expect_true(.lam_radar_cabe(e))
    expect_true(.lam_radar_disposicion(e) %in% c("costado", "debajo", "siguiente"))
  })
})

describe("exportar sin bloquear", {
  it("en el export, la lámina que no se dibuja se omite con aviso y el PPT sale con las demás", {
    skip_if_not_installed("officer")
    inst <- list(survey = data.frame(type = "select_one s", name = "p1", label = "Pregunta uno", stringsAsFactors = FALSE),
                 choices = data.frame(list_name = "s", name = c("1", "2"), label = c("Sí", "No"), stringsAsFactors = FALSE))
    d <- data.frame(p1 = c("1", "2", "1"), stringsAsFactors = FALSE)
    plan <- list(slides = list(
      list(id = "a", tipo = "p_slide_1_grafico", payload = list(titulo = "Buena", grafico = list(graficador = "p_barras_agrupadas", args = list(var = "p1")))),
      list(id = "b", tipo = "p_slide_1_grafico", payload = list(titulo = "Rota", grafico = list(graficador = "p_barras_agrupadas", args = list(var = "p1"))))
    ))
    slides <- lapply(.normalize_plan(plan, avisar = FALSE)$slides, .rebuild_slide)
    out <- tempfile(fileext = ".pptx")
    withr::local_options(prosecnur.exportar_sin_bloquear = TRUE)
    # La segunda lámina falla al dibujarse (un tipo que el motor no conoce).
    slides[[2]]$slots <- NULL
    slides[[2]]$.slide_type <- "tipo_que_no_existe"
    avisos <- testthat::capture_messages(reporte_ppt_plan(data = list(default = d), instrumento = list(default = inst),
                                                         plan = p_plan(slides = slides), path_ppt = out, mensajes_progreso = FALSE))
    expect_true(file.exists(out))
    expect_true(any(grepl("Lámina 2.*se omitió", avisos)))
    expect_identical(length(officer::read_pptx(out)), 1L)
    # Sin la opción, el error llega tal cual.
    withr::local_options(prosecnur.exportar_sin_bloquear = FALSE)
    expect_error(reporte_ppt_plan(data = list(default = d), instrumento = list(default = inst), plan = p_plan(slides = slides),
                                  path_ppt = tempfile(fileext = ".pptx"), mensajes_progreso = FALSE), "no implementado")
  })
})
