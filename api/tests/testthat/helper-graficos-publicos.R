# Dos públicos inventados con cifras contables a mano, para los gráficos por público y por opción (graficos_nuevos_plan.R).
.pub_datos <- function() {
  arma <- function(n, a, b, c, si) {
    s <- seq_len(n)
    d <- data.frame(medios.correo = +(s <= a), medios.web = +(s > n - b), medios.redes = +(s %% c == 0))
    d$medios.ninguno <- +(rowSums(d) == 0)
    d$frec_correo <- ifelse(d$medios.correo == 1, rep_len(1:3, n), NA); d$frec_web <- ifelse(d$medios.web == 1, rep_len(c(1, 1, 3), n), NA)
    d$frec_redes <- ifelse(d$medios.redes == 1, 2, NA)
    d$sede <- rep_len(1:2, n); d$beca <- ifelse(s <= si, 1, 2); d$trabaja <- ifelse(s <= n / 2, 1, 2)
    d
  }
  list(Estudiantes = arma(200, 120, 60, 4, 50), Docentes = arma(80, 60, 40, 5, 8))
}
.pub_inst <- function() {
  L <- function(n, x) data.frame(list_name = n, name = names(x), label = unname(x), stringsAsFactors = FALSE)
  ch <- rbind(L("med", c(correo = "Correo", web = "Página web", redes = "Redes sociales", ninguno = "Ninguno")),
              L("fre", c("1" = "Diario", "2" = "Semanal", "3" = "Mensual")), L("sed", c("1" = "Norte", "2" = "Sur")), L("sn", c("1" = "Sí", "2" = "No")))
  S <- function(n, t, l) data.frame(name = n, type = t, list_name = sub("^\\S+\\s+", "", t), label = l, stringsAsFactors = FALSE,
    relevant = if (startsWith(n, "frec_")) sprintf("selected(${medios}, '%s')", sub("frec_", "", n)) else "")
  sv <- rbind(S("medios", "select_multiple med", "¿Qué medios usa?"), S("frec_correo", "select_one fre", "Frecuencia del correo"),
              S("frec_web", "select_one fre", "Frecuencia de la web"), S("frec_redes", "select_one fre", "Frecuencia de las redes"),
              S("sede", "select_one sed", "Sede"), S("beca", "select_one sn", "Tiene beca"), S("trabaja", "select_one sn", "Trabaja"))
  ol <- lapply(split(sv, sv$name), function(z) { k <- ch[ch$list_name == z$list_name, ]; list(names = k$name, labels = k$label, label = z$label) })
  list(survey = sv, choices = ch, orders_list = ol)
}
.pub_insts <- function() list(Estudiantes = .pub_inst(), Docentes = .pub_inst())
.pub_grupos <- function() list(list(rotulo = "Medios digitales", codigos = c("web", "redes")), list(rotulo = "Correo", codigos = "correo"))
# Los ocho gráficos como los guarda la interfaz: refs con su base y listas de JSON.
.pub_ocho <- function() {
  R <- list("Estudiantes$medios", "Docentes$medios"); E <- "Estudiantes$medios"
  G <- lapply(.pub_grupos(), function(g) list(rotulo = g$rotulo, codigos = as.list(g$codigos)))
  list(p_puestos = list(vars = R, excluir_opciones = list("ninguno")), p_opciones_publico = list(vars = R, opcion_aparte = list("ninguno")),
       p_opciones_tipo = list(var = E, grupos = G), p_tipos_respuesta = list(vars = R, grupos = G),
       p_opciones_juntas = list(var = E, excluir_opciones = list("ninguno")),
       p_opcion_frecuencia = list(var = E, suma = list("1", "2"), excluir_opciones = list("ninguno")),
       p_diferencias_total = list(var = E, cruce = "Estudiantes$sede"), p_casos_publico = list(cruce = list("Estudiantes$sede")))
}
.pub_ppt <- function(plan) {
  out <- tempfile(fileext = ".pptx")
  suppressMessages(reporte_ppt_plan(data = .pub_datos(), instrumento = .pub_insts(), plan = plan, path_ppt = out, mensajes_progreso = FALSE))
  s <- officer::pptx_summary(officer::read_pptx(out)); s[!is.na(s$text) & nzchar(s$text), ]
}
