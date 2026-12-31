# Una base sintética con lo que hacía caer una lámina: quince grupos, preguntas de nueve y de veinte opciones con texto
# largo, doce afirmaciones de escala y una frecuencia. Datos inventados, sin azar.

.ld_regiones <- c("Lima", "Arequipa", "Cusco", "La Libertad", "Piura", "Lambayeque", "Junín", "Puno", "Áncash", "Ica", "Loreto", "Cajamarca",
                  "Tacna", "Ayacucho", "Otra región")
.ld_temas <- c("Vida universitaria (actividades en el campus, deportes, arte y cultura)", "Eventos académicos abiertos a toda la comunidad (coloquios, seminarios y congresos)",
               "Temas de actualidad nacional e internacional que comentan los docentes", "Gestión institucional (actividades entre instituciones, convenios, autoridades, etc.)",
               "Bienestar y salud mental", "Investigación, formación y oportunidades de financiamiento",
               "Logros de los estudiantes, los docentes y los egresados de la Universidad", "Información sobre las decisiones de la gestión central y su efecto en las facultades",
               "Otros temas")
.ld_frecuencia <- c("Todos los días", "Varias veces a la semana", "Una vez a la semana", "Una vez al mes", "Nunca")
.ld_escala <- c("Totalmente en desacuerdo", "En desacuerdo", "De acuerdo", "Totalmente de acuerdo")
.ld_afirmaciones <- sprintf("El servicio %s de la Unidad responde a lo que necesito", c("académico", "administrativo", "de biblioteca", "de bienestar",
                            "de salud", "de comedor", "de transporte", "de deportes", "de cultura", "de tutoría", "de cómputo", "de laboratorio"))

.ld_fuente <- function(n = 300L) {
  i <- seq_len(n)
  d <- data.frame(region = as.character((i - 1L) %% 15L + 1L), horas = 8 + (i * 7L) %% 23L, tema = as.character(findInterval((i * 13L) %% 100L, c(0, 24, 42, 56, 68, 78, 86, 92, 97))),
                  op20 = as.character(rep_len(rep(1:20, times = 24:5), n)), frec = as.character(findInterval((i * 13L) %% 100L, c(0, 38, 64, 80, 93))),
                  sn = ifelse((i * 13L) %% 100L < 59L, "1", "2"), stringsAsFactors = FALSE)
  for (k in 1:12) d[[paste0("a", k)]] <- as.character(findInterval((i * (13L + 2L * k)) %% 100L, c(0, 6, 22 + k, 60 + k)))
  et <- function(l, e) data.frame(list_name = l, name = as.character(seq_along(e)), label = e, stringsAsFactors = FALSE)
  fila <- function(nm, l, q) data.frame(name = nm, type = if (nzchar(l)) paste("select_one", l) else "integer", list_name = l, label = q, stringsAsFactors = FALSE)
  survey <- rbind(fila("region", "rg", "¿En qué región nació?"), fila("horas", "", "Horas de estudio a la semana"), fila("tema", "tm", "¿Qué tema le interesa más?"),
                  fila("op20", "op", "¿Qué curso libre llevaría?"), fila("frec", "fr", "¿Con qué frecuencia revisa el correo?"),
                  fila("sn", "sn", "¿Conoce la misión de la Facultad?"), do.call(rbind, lapply(1:12, function(k) fila(paste0("a", k), "lk", .ld_afirmaciones[k]))))
  choices <- rbind(et("rg", .ld_regiones), et("tm", .ld_temas), et("op", sprintf("Curso libre de formación número %d", 1:20)), et("fr", .ld_frecuencia),
                   et("sn", c("Sí", "No")), et("lk", .ld_escala))
  list(data = list(est = d), inst = list(est = .ola2_instrumento(survey, choices)))
}

#' Láminas de la ruta real con esa base: formas y textos de cada una (`.tp_mazo`)
.ld_mazo <- function(...) .tp_mazo(list(...), fx = .ld_fuente())
.ld_lamina <- function(grafico, titulo = "Resultado de la consulta", ...) .ld_mazo(p_slide_1_grafico(grafico = grafico, titulo = titulo, ...))

#' Formas con ese nombre de todas las láminas, con el número de la lámina
.ld_formas <- function(mazo, nombre) {
  do.call(rbind, lapply(seq_along(mazo), function(k) { f <- mazo[[k]]$formas; f <- f[f$nombre == nombre, , drop = FALSE]; if (nrow(f)) cbind(lamina = k, f) }))
}
#' Texto de una forma sin sus saltos de línea
.ld_texto <- function(x) gsub("[[:space:]]+", " ", x)
