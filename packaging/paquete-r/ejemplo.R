# Encuesta inventada para la ayuda y las pruebas del paquete: 200 personas que
# visitaron una biblioteca. Trae errores puestos a propósito para que las reglas
# tengan qué encontrar. La escribe generar.R en `inst/ejemplo/`.

escribir_ejemplo <- function(carpeta) {
  dir.create(carpeta, recursive = TRUE, showWarnings = FALSE)
  set.seed(173, kind = "Mersenne-Twister", normal.kind = "Inversion", sample.kind = "Rejection")
  n <- 200L
  al <- function(x, p = NULL) sample(x, n, TRUE, p)
  edad <- pmin(80, pmax(16, round(stats::rnorm(n, 34, 13))))
  frecuencia <- al(1:3, c(0.35, 0.45, 0.2))
  servicios <- vapply(seq_len(n), function(i) paste(sort(sample(1:4, sample(1:3, 1), prob = c(4, 3, 2, 2))), collapse = " "), "")
  otro <- rep(NA_character_, n)
  i <- sort(sample(n, 12))
  servicios[i] <- paste(servicios[i], 5)
  otro[i] <- rep(c("Impresiones", "impresion de documentos", "Taller de lectura", "Talleres para niños"), 3)
  animo <- stats::rnorm(n)
  acuerdo <- function(m) pmin(5, pmax(1, round(m + 0.75 * animo + stats::rnorm(n, 0, 0.7))))
  satisfaccion <- acuerdo(3.8)
  satisfaccion[c(20, 77, 140)] <- 99
  comentario <- rep(NA_character_, n)
  j <- sort(sample(n, 80))
  comentario[j] <- sample(c("Más horas de atención", "Que abran los domingos", "Más libros nuevos", "Faltan libros de ciencia", "Mejor internet",
                            "El wifi es lento", "Más enchufes", "Sillas más cómodas"), 80, TRUE)
  datos <- data.frame(id = sprintf("P%03d", seq_len(n)), fecha = format(as.Date("2026-03-02") + sample(0:20, n, TRUE)), sexo = al(1:2, c(0.56, 0.44)), edad = edad,
    distrito = al(1:4, c(0.4, 0.3, 0.2, 0.1)), frecuencia = frecuencia, horas = ifelse(frecuencia == 3, NA, pmax(1, round(stats::rnorm(n, 5, 2)))), servicios = servicios,
    servicios_otro = otro, trato_1 = acuerdo(4), trato_2 = acuerdo(3.6), trato_3 = acuerdo(3.9), trato_4 = acuerdo(3.2), satisfaccion = satisfaccion, comentario = comentario)
  datos$edad[12] <- 210
  datos$horas[45] <- 95
  datos$sexo[88] <- 7
  datos[c(60, 131), paste0("trato_", 1:4)] <- 3
  opciones <- list(sexo = c("Mujer", "Hombre"), distrito = c("Norte", "Centro", "Sur", "Este"), frecuencia = c("Cada semana", "Cada mes", "Primera visita"),
    servicios = c("Sala de lectura", "Préstamo de libros", "Computadoras", "Actividades culturales", "Otro"),
    acuerdo = c("Muy en desacuerdo", "En desacuerdo", "Ni de acuerdo ni en desacuerdo", "De acuerdo", "Muy de acuerdo"),
    satisfaccion = c("Muy insatisfecho", "Insatisfecho", "Ni satisfecho ni insatisfecho", "Satisfecho", "Muy satisfecho", "No responde"))
  choices <- do.call(rbind, lapply(names(opciones), function(l) data.frame(list_name = l, name = as.character(seq_along(opciones[[l]])), label = opciones[[l]])))
  choices$name[choices$label == "No responde"] <- "99"
  p <- function(type, name, label, relevant = "", constraint = "", required = "yes") data.frame(type, name, label, relevant, constraint, required)
  survey <- rbind(
    p("text", "id", "Código de la persona"), p("date", "fecha", "Fecha de la entrevista"),
    p("begin_group", "perfil", "Perfil", required = ""),
    p("select_one sexo", "sexo", "Sexo"), p("integer", "edad", "Edad", constraint = ".>=16 and .<=99"), p("select_one distrito", "distrito", "Zona donde vive"),
    p("end_group", "", "", required = ""), p("begin_group", "uso", "Uso de la biblioteca", required = ""),
    p("select_one frecuencia", "frecuencia", "¿Con qué frecuencia visita la biblioteca?"),
    p("integer", "horas", "¿Cuántas horas al mes pasa en la biblioteca?", relevant = "${frecuencia} != '3'"),
    p("select_multiple servicios", "servicios", "¿Qué servicios usó?"), p("text", "servicios_otro", "Otro servicio", relevant = "selected(${servicios}, '5')"),
    p("end_group", "", "", required = ""), p("begin_group", "opinion", "Opinión", required = ""),
    p("select_one acuerdo", "trato_1", "El personal es amable"), p("select_one acuerdo", "trato_2", "El personal resuelve mis dudas"),
    p("select_one acuerdo", "trato_3", "El personal está disponible"), p("select_one acuerdo", "trato_4", "La espera es corta"),
    p("select_one satisfaccion", "satisfaccion", "En general, ¿qué tan satisfecho está con la biblioteca?"),
    p("text", "comentario", "¿Qué mejoraría?", required = ""), p("end_group", "", "", required = ""))
  openxlsx::write.xlsx(list(survey = survey, choices = choices, settings = data.frame(form_title = "Visitantes de la biblioteca", form_id = "biblioteca")), file.path(carpeta, "formulario.xlsx"))
  openxlsx::write.xlsx(datos, file.path(carpeta, "datos.xlsx"))
}
