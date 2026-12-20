# Catálogo del recetario con datos llevados al extremo (auditoría de desbordes de Gráficos, 2026-12-19).
#
# Las mismas 142 láminas del catálogo (`.catalogo_recetario_sesion`), con rótulos de 40 a 60 caracteres en opciones y
# escalas, afirmaciones y títulos de tres líneas, seis públicos (tres nuevos de 6, 23 y 41 casos) y 16 opciones en la
# pregunta de varias respuestas. Todo sintético. Lo usa el gate `test-graficos-geometria-extrema.R`.

.CEX_MAPA <- list(
  "Totalmente en desacuerdo" = "Totalmente en desacuerdo con la afirmación", "En desacuerdo" = "En desacuerdo con la afirmación",
  "De acuerdo" = "De acuerdo con la afirmación", "Totalmente de acuerdo" = "Totalmente de acuerdo con la afirmación",
  "Muy insatisfecho" = "Muy insatisfecho con la atención recibida", "Insatisfecho" = "Insatisfecho con la atención recibida",
  "Satisfecho" = "Satisfecho con la atención recibida", "Muy satisfecho" = "Muy satisfecho con la atención recibida",
  "Nada útil" = "Nada útil para mi desempeño", "Poco útil" = "Poco útil para mi desempeño", "Útil" = "Útil para mi desempeño",
  "Totalmente útil" = "Totalmente útil para mi desempeño", "Prefiero no responder" = "Prefiero no responder a esta pregunta",
  "Quinto ciclo" = "Quinto ciclo (tercer año de estudios)", "Sexto ciclo" = "Sexto ciclo (tercer año de estudios)",
  "Séptimo ciclo" = "Séptimo ciclo (cuarto año de estudios)", "Octavo ciclo" = "Octavo ciclo (cuarto año de estudios)",
  "Noveno ciclo" = "Noveno ciclo (quinto año de estudios)", "Décimo ciclo" = "Décimo ciclo (quinto año de estudios)",
  "Dependiente" = "Trabaja como dependiente en una empresa pública o privada",
  "Independiente" = "Trabaja de forma independiente o tiene su propio negocio",
  "Dependiente e independiente" = "Trabaja como dependiente e independiente a la vez",
  "Busca empleo" = "No trabaja y está buscando empleo activamente",
  "Página web de la Facultad" = "Página web institucional de la Facultad y de la Universidad",
  "Reuniones con autoridades" = "Reuniones informativas con las autoridades de la Facultad",
  "Redes sociales" = "Redes sociales oficiales (Facebook, Instagram, LinkedIn)", "Inducción" = "Inducción de inicio de ciclo",
  "Sesiones de clase" = "Sesiones de clase con los docentes")

.cex_textos <- function() list(
  .CR_GESTION = c(
    "Las autoridades de la Facultad informan con la debida anticipación las decisiones académicas y administrativas que afectan a la Unidad y a su comunidad.",
    "Los procesos administrativos de la Unidad (matrícula, constancias, convalidaciones y reclamos) son ágiles y se resuelven en los plazos establecidos.",
    "Los requisitos para los trámites académicos están publicados de forma clara, completa y actualizada en los canales oficiales de la Facultad.",
    "La Unidad escucha las sugerencias de su comunidad y comunica qué cambios hizo a partir de ellas.",
    "Los espacios de estudio individuales y grupales son suficientes en número, horario y equipamiento.",
    "La biblioteca cuenta con el material bibliográfico físico y digital que necesito para mis cursos."),
  .CR_COMPETENCIAS = c("Elaboración e interpretación de estados financieros consolidados", "Planeamiento y cumplimiento tributario",
                       "Auditoría financiera, operativa y de cumplimiento", "Finanzas corporativas y evaluación de inversiones",
                       "Visión empresarial y emprendimiento sostenible", "Gestión de costos, presupuestos y control de gestión"),
  .CR_OE = c("OE1: Diseña soluciones sostenibles, seguras y económicamente viables para problemas complejos de su entorno profesional",
             "OE2: Gestiona proyectos en equipos multidisciplinarios con liderazgo, comunicación efectiva y enfoque en resultados",
             "OE3: Se actualiza de forma permanente en su campo profesional mediante estudios de posgrado y certificaciones",
             "OE4: Actúa con ética, responsabilidad social y compromiso con el desarrollo del país"),
  .CR_SERVICIOS = c("Biblioteca central y bibliotecas especializadas", "Bienestar estudiantil y apoyo psicopedagógico", "Servicio de salud y tópico"),
  .CR_ASPECTOS = c("Trato amable y respetuoso del personal administrativo", "Tiempo de espera hasta ser atendido en ventanilla",
                   "Claridad y exactitud de la información recibida", "Infraestructura, limpieza y señalización de las oficinas"))

# Reemplaza un nombre del entorno del paquete hasta que termine `envir` (lo restaura `withr::defer`).
.cex_poner <- function(ns, nm, val, envir) {
  viejo <- get(nm, envir = ns)
  bloq <- bindingIsLocked(nm, ns)
  if (bloq) unlockBinding(nm, ns)
  assign(nm, val, envir = ns)
  withr::defer({ assign(nm, viejo, envir = ns); if (bloq) lockBinding(nm, ns) }, envir = envir)
}

#' Escribe el mazo del catálogo extremo en `path` y devuelve el resultado del worker y los avisos de lámina caída
catalogo_extremo_mazo <- function(path) {
  ns <- environment(.catalogo_recetario_sesion)
  aqui <- environment()
  for (nm in names(.cex_textos())) .cex_poner(ns, nm, .cex_textos()[[nm]], aqui)

  ch0 <- get(".catalogo_recetario_choices", ns)
  .cex_poner(ns, ".catalogo_recetario_choices", function() {
    ch <- ch0()
    for (k in seq_len(nrow(ch))) { m <- .CEX_MAPA[[ch$label[k]]]; if (!is.null(m)) ch$label[k] <- m }
    i <- which(ch$list_name == "acuerdo_eg")
    ch$label[i[1:4]] <- c("Totalmente en Desacuerdo con la afirmación", "En Desacuerdo con la afirmación",
                          "De Acuerdo con la afirmación", "Totalmente de Acuerdo con la afirmación")
    extra <- c("Becas, créditos educativos y apoyo económico para estudiantes", "Movilidad e intercambio con universidades del extranjero",
               "Idiomas extranjeros con certificación internacional", "Investigación formativa y semilleros de investigación",
               "Infraestructura de aulas, laboratorios y conectividad", "Horarios más flexibles para estudiantes que trabajan")
    ch <- rbind(ch, data.frame(list_name = "mejoras", name = as.character(11:16), label = extra, stringsAsFactors = FALSE))
    ch[order(ch$list_name == "mejoras" & ch$label == "No sabe / Ninguna sugerencia"), ]   # el residual va al final
  }, aqui)

  resp0 <- get(".catalogo_recetario_respuestas", ns)
  .cex_poner(ns, ".catalogo_recetario_respuestas", function(publico, n, nivel) {
    d <- resp0(publico, n, nivel)
    if (identical(publico, "egresados")) {
      add <- vapply(seq_len(n), function(i) paste(which(stats::runif(6) < c(0.12, 0.08, 0.05, 0.03, 0.02, 0.006)) + 10L, collapse = " "), "")
      d$mejoras <- trimws(paste(d$mejoras, add))
    }
    d
  }, aqui)

  extra_pub <- c("administrativos", "autoridades", "empleadores")
  bases0 <- get(".catalogo_recetario_bases", ns)
  survey <- get(".catalogo_recetario_survey", ns)
  .cex_poner(ns, ".catalogo_recetario_bases", function() {
    b <- bases0()
    withr::local_seed(7L)
    spec <- list(administrativos = list(n = 23L, nivel = 0.2), autoridades = list(n = 6L, nivel = 1.4), empleadores = list(n = 41L, nivel = -0.4))
    for (p in names(spec)) b[[p]] <- list(survey = survey("docentes"),
                                           data = { d <- resp0("docentes", spec[[p]]$n, spec[[p]]$nivel); d$id <- sprintf("%s-%03d", substr(p, 1, 3), seq_len(nrow(d))); d })
    b
  }, aqui)

  plan0 <- get(".catalogo_recetario_plan", ns)
  .cex_poner(ns, ".catalogo_recetario_plan", function() {
    sumar <- function(x) {   # cada lista de los tres públicos de siempre suma los tres nuevos
      if (is.list(x)) { nm <- names(x); x <- lapply(x, sumar); names(x) <- nm; return(x) }
      if (is.character(x) && length(x) >= 3) {
        m <- regmatches(x, regexec("^(docentes|estudiantes|egresados)\\$(.*)$", x))
        if (all(lengths(m) == 3)) {
          bs <- vapply(m, `[`, "", 2); vs <- unique(vapply(m, `[`, "", 3))
          if (length(vs) == 1 && setequal(bs, c("docentes", "estudiantes", "egresados")) && !startsWith(vs, "serv")) x <- c(x, paste0(extra_pub, "$", vs))
        }
      }
      x
    }
    alargar <- function(x) {
      if (is.list(x)) { nm <- names(x); x <- lapply(x, alargar); names(x) <- nm; return(x) }
      if (is.character(x)) for (k in seq_along(x)) { m <- .CEX_MAPA[[x[k]]]; if (!is.null(m) && nzchar(x[k])) x[k] <- m }
      x
    }
    pl <- alargar(sumar(plan0()))
    for (i in seq_along(pl)) if (identical(pl[[i]]$tipo, "p_slide_1_grafico") || grepl("graficos|cifras", pl[[i]]$tipo)) {
      t <- pl[[i]]$payload$titulo
      if (is.character(t) && nzchar(t)) pl[[i]]$payload$titulo <- paste0(t, ", según la medición de este año en las cuatro sedes de la Facultad")
    }
    pl
  }, aqui)

  sid <- .catalogo_recetario_sesion(file.path(tempdir(), "catalogo_extremo_entradas"))
  on.exit(session_delete(sid), add = TRUE)
  cfg <- session_get(sid)$graficos_config
  a <- .graficos_ppt_job_args(sid, cfg, .normalize_plan(cfg$plan), cfg$presets, .graficos_processing_sources(sid))
  a$result_path <- path
  caidas <- character(0)
  r <- withCallingHandlers(do.call(graficos_job_worker_ppt, a), warning = function(w) {
    m <- conditionMessage(w)
    if (grepl("degradada|Sin datos|fallo", m)) caidas <<- c(caidas, m)
    invokeRestart("muffleWarning")
  })
  list(resultado = r, caidas = caidas)
}
