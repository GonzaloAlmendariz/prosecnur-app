# xlsform_control_contrato.R — el uso de un formulario y los campos que exige un formulario de control.
#
# Decisión de Gonzalo (9 dic 2026): el uso de un formulario se declara EN EL FORMULARIO, en Formularios. Un
# formulario es la encuesta del estudio o un formulario de control de campo (auditoría: el consolidado del
# recorrido de la UMP, la verificación de una llamada, el control de un aula). Material de campo asigna los de
# control a su campaña y Monitoreo los lee como fuentes de control sin volver a preguntarlo.
#
# Un formulario de control sólo sirve si trae los campos con los que Monitoreo cruza y cuenta, y esos campos
# dependen del tipo de estudio (y por eso de su perfil de Monitoreo): en territorial el consolidado se cruza por
# código del encuestador y UMP; en telefónico la verificación, por la llave del caso. Cada tipo declara aquí sus
# campos obligatorios y los opcionales que Monitoreo aprovecha si están. Fuera de esa lista el formulario puede
# llevar lo que quiera.
#
# Se empareja por el `name` de la fila del XLSForm (sin mayúsculas ni tildes, aceptando los alias de cada campo y
# el último segmento de una ruta), nunca por la etiqueta, y se comprueba el tipo base de la pregunta.
#
# Guardado: `s$xlsform_forms[[id]]$uso` ("encuesta" | "control"; sin valor es "encuesta"). Lo preserva el upsert
# del autosave igual que `$impreso` (xlsform_forms.R).

# "registro" y sus campos: xlsform_registro_contrato.R.
XLSFORM_USOS <- c("encuesta", "control", "registro")

#' Uso declarado de una entrada de la colección de formularios.
#' @keywords internal
xlsform_uso_de <- function(entry) {
  uso <- trimws(as.character((entry %||% list())$uso %||% "")[1])
  if (is.na(uso) || !uso %in% XLSFORM_USOS) "encuesta" else uso
}

.xcc_campo <- function(nombre, rotulo, tipos, para, alias = character(0)) {
  list(nombre = nombre, rotulo = rotulo, tipos = tipos, para = para, alias = alias)
}

.XCC_CODIGO <- c("select_one", "text", "integer")
# Un conteo puede ser una pregunta o un cálculo: el consolidado que arma el exportador territorial de Monitoreo
# calcula `total_intentos` como efectivas más no efectivas.
.XCC_CONTEO <- c("integer", "calculate")
.XCC_ELECCION <- c("select_one")
.XCC_TEXTO <- c("text")

# Los campos de cada tipo de estudio. `familia` es la del perfil de Monitoreo (monitoreo_profile$family).
.xcc_contratos <- function() {
  conteos_territorial <- lapply(.monitoreo_territorial_occurrence_outcomes(), function(o) {
    .xcc_campo(o$name, o$label, .XCC_CONTEO, "Desglose de las visitas no efectivas")
  })
  list(
    territorial = list(
      titulo = "Consolidado del recorrido de la UMP",
      descripcion = "Lo llena el encuestador al cerrar cada UMP: cuántas visitas hizo y cómo terminaron.",
      obligatorios = list(
        # Los alias son exactamente los que acepta el lector del consolidado
        # (.monitoreo_territorial_occurrence_canonical_field): un nombre que el lector no reconoce no debe cumplir.
        .xcc_campo("codigo_pulso", "Código del encuestador", .XCC_CODIGO,
                   "Cruzar el consolidado con la producción del encuestador",
                   c("cod_pulso", "codigo", "pulso_codigo")),
        .xcc_campo("ump", "UMP", .XCC_CODIGO, "Cruzar el consolidado con la UMP asignada en Hojas de ruta"),
        .xcc_campo("encuestas_efectivas", "Encuestas efectivas", .XCC_CONTEO,
                   "Comparar lo que reporta el encuestador con lo que llegó a la plataforma"),
        .xcc_campo("total_intentos", "Total de intentos", .XCC_CONTEO, "Medir el esfuerzo por UMP")
      ),
      opcionales = c(
        conteos_territorial,
        list(
          .xcc_campo("total_no_efectivas", "Total de no efectivas", .XCC_CONTEO, "Cuadrar efectivas e intentos"),
          .xcc_campo("observaciones", "Observaciones", .XCC_TEXTO, "Leer las notas del encuestador")
        )
      )
    ),
    telefonico = list(
      titulo = "Verificación de llamadas",
      descripcion = "Lo llena el supervisor al volver a llamar a una parte de los casos efectivos.",
      obligatorios = list(
        .xcc_campo("codigo", "Código del caso", .XCC_CODIGO, "Cruzar la verificación con el caso del barrido",
                   c("cod_pulso", "codigo_pulso", "codigo_caso", "llave")),
        .xcc_campo("supervisor", "Supervisor", c(.XCC_ELECCION, .XCC_TEXTO), "Saber quién verificó cada caso",
                   c("responsable_supervision", "responsable")),
        .xcc_campo("veredicto", "Veredicto", .XCC_ELECCION, "Contar casos confirmados y no confirmados",
                   c("status_final", "resultado_supervision"))
      ),
      opcionales = list(
        .xcc_campo("estatus_llamada", "Estatus de la llamada de supervisión", .XCC_ELECCION,
                   "Separar los no contactados de los no confirmados", c("status_supervision", "estatus")),
        .xcc_campo("operador", "Operador que hizo la encuesta", c(.XCC_ELECCION, .XCC_TEXTO),
                   "Ver la verificación por operador", c("encuestador", "responsable_llamada")),
        .xcc_campo("observaciones", "Observaciones del supervisor", .XCC_TEXTO, "Leer las notas del supervisor",
                   c("observacion", "comentarios"))
      )
    ),
    aulas_universitarias = list(
      titulo = "Control de aula",
      descripcion = "Lo llena quien supervisa la aplicación en cada curso-horario.",
      obligatorios = list(
        .xcc_campo("operational_code", "Código del curso-horario", .XCC_CODIGO,
                   "Cruzar el control con el curso-horario del marco", c("codigo_curso", "codigo_aula", "codigo")),
        .xcc_campo("applied_by", "Aplicador", c(.XCC_ELECCION, .XCC_TEXTO), "Ver el control por aplicador",
                   c("aplicador", "encuestador")),
        .xcc_campo("application_status", "Estado de la aplicación", .XCC_ELECCION,
                   "Saber si el aula se aplicó, se reprogramó o no se pudo", c("estado_aplicacion", "estado"))
      ),
      opcionales = list(
        .xcc_campo("applied_date", "Fecha de aplicación", c("date"), "Ordenar los controles por día", c("fecha_aplicacion", "fecha")),
        .xcc_campo("asistentes", "Estudiantes presentes", .XCC_CONTEO, "Comparar presentes con encuestas recibidas",
                   c("presentes", "eligible_n")),
        .xcc_campo("observaciones", "Observaciones", .XCC_TEXTO, "Leer las notas de quien supervisa", c("observacion", "comentarios"))
      )
    ),
    acreditacion = list(
      titulo = "Verificación de casos por actor",
      descripcion = "Lo llena quien verifica una parte de las respuestas de cada actor.",
      obligatorios = list(
        .xcc_campo("codigo", "Código del caso", .XCC_CODIGO, "Cruzar la verificación con la respuesta",
                   c("cod_pulso", "codigo_pulso", "codigo_caso", "llave")),
        .xcc_campo("actor", "Actor", c(.XCC_ELECCION, .XCC_TEXTO), "Contar la verificación dentro de la cuota de cada actor",
                   c("publico", "segmento")),
        .xcc_campo("veredicto", "Veredicto", .XCC_ELECCION, "Contar casos confirmados y no confirmados",
                   c("status_final", "resultado_supervision"))
      ),
      opcionales = list(
        .xcc_campo("supervisor", "Supervisor", c(.XCC_ELECCION, .XCC_TEXTO), "Saber quién verificó cada caso", c("responsable")),
        .xcc_campo("observaciones", "Observaciones", .XCC_TEXTO, "Leer las notas de la verificación", c("observacion", "comentarios"))
      )
    ),
    digital_general = list(
      titulo = "Verificación de casos",
      descripcion = "Lo llena quien verifica una parte de las respuestas.",
      obligatorios = list(
        .xcc_campo("codigo", "Código del caso", .XCC_CODIGO, "Cruzar la verificación con la respuesta",
                   c("cod_pulso", "codigo_pulso", "codigo_caso", "llave")),
        .xcc_campo("veredicto", "Veredicto", .XCC_ELECCION, "Contar casos confirmados y no confirmados",
                   c("status_final", "resultado_supervision"))
      ),
      opcionales = list(
        .xcc_campo("supervisor", "Supervisor", c(.XCC_ELECCION, .XCC_TEXTO), "Saber quién verificó cada caso", c("responsable")),
        .xcc_campo("observaciones", "Observaciones", .XCC_TEXTO, "Leer las notas de la verificación", c("observacion", "comentarios"))
      )
    )
  )
}

#' La familia de Monitoreo del estudio abierto ("" si todavía no se declaró).
#' @keywords internal
xlsform_familia_del_estudio <- function(s) {
  cfg <- (s %||% list())$monitoreo_config %||% list()
  profile <- cfg$monitoreo_profile %||% (s %||% list())$monitoreo_profile %||% list()
  fam <- trimws(as.character(profile$family %||% profile$familia %||% "")[1])
  if (is.na(fam)) "" else fam
}

#' El contrato de un formulario de control para una familia; sin familia conocida, el general.
#'
#' En telefónico la llave del caso que declaró Material de campo se suma como alias del código: si el estudio
#' cruza por "dni", un campo `dni` cumple.
#' @keywords internal
xlsform_contrato_control <- function(familia = "", s = NULL) {
  contratos <- .xcc_contratos()
  familia <- as.character(familia %||% "")[1]
  clave <- if (!is.na(familia) && familia %in% names(contratos)) familia else "digital_general"
  contrato <- contratos[[clave]]
  llave <- tryCatch(if (is.null(s)) NULL else estudio_llave_del_caso(s), error = function(e) NULL)
  if (!is.null(llave)) {
    extra <- unique(.xcc_clave(c(llave$nombre, llave$campo)))
    extra <- extra[nzchar(extra)]
    contrato$obligatorios <- lapply(contrato$obligatorios, function(campo) {
      if (identical(campo$nombre, "codigo")) campo$alias <- unique(c(campo$alias, extra))
      campo
    })
  }
  c(list(familia = clave), contrato)
}

.xcc_clave <- function(x) {
  x <- tolower(trimws(as.character(x %||% character(0))))
  x <- iconv(x, from = "UTF-8", to = "ASCII//TRANSLIT", sub = "")
  x[is.na(x)] <- ""
  gsub("[^a-z0-9]+", "_", x)
}

# Filas de pregunta del survey: nombre normalizado (último segmento) y tipo base.
.xcc_preguntas <- function(workbook) {
  survey <- (workbook %||% list())$survey %||% list()
  cols <- as.character(unlist(survey$columns %||% list(), use.names = FALSE))
  rows <- survey$rows %||% list()
  i_type <- match("type", tolower(cols))
  i_name <- match("name", tolower(cols))
  if (is.na(i_type) || is.na(i_name) || !length(rows)) {
    return(data.frame(name = character(0), clave = character(0), tipo = character(0), stringsAsFactors = FALSE))
  }
  celda <- function(row, i) {
    v <- if (length(row) >= i) row[[i]] else ""
    v <- as.character(v %||% "")[1]
    if (is.na(v)) "" else trimws(v)
  }
  name <- vapply(rows, celda, "", i = i_name)
  tipo <- tolower(sub("\\s.*$", "", vapply(rows, celda, "", i = i_type)))
  tipo[tipo == "select_one_from_file"] <- "select_one"
  ok <- nzchar(name) & nzchar(tipo) & !tipo %in% c("begin_group", "end_group", "begin_repeat", "end_repeat", "note")
  name <- name[ok]
  data.frame(name = name, clave = .xcc_clave(sub("^.*/", "", name)), tipo = tipo[ok], stringsAsFactors = FALSE)
}

.xcc_revisar_campo <- function(campo, preguntas) {
  claves <- .xcc_clave(c(campo$nombre, campo$alias))
  k <- which(preguntas$clave %in% claves)
  if (!length(k)) {
    return(list(nombre = campo$nombre, rotulo = campo$rotulo, para = campo$para, tipos = campo$tipos,
                estado = "falta", encontrado = NA_character_, tipo = NA_character_))
  }
  # Si hay varias, gana la del nombre canónico, después la primera del cuestionario.
  k <- k[order(preguntas$clave[k] != .xcc_clave(campo$nombre))][[1]]
  tipo <- preguntas$tipo[[k]]
  estado <- if (tipo %in% campo$tipos) "ok" else "tipo"
  list(nombre = campo$nombre, rotulo = campo$rotulo, para = campo$para, tipos = campo$tipos,
       estado = estado, encontrado = preguntas$name[[k]], tipo = tipo)
}

#' Revisa un formulario contra el contrato de control de su estudio.
#'
#' @return `{familia, titulo, descripcion, cumple, obligatorios, opcionales, faltan}`; cada campo dice su estado:
#'   `"ok"`, `"falta"` (no hay pregunta con ese nombre ni sus alias) o `"tipo"` (la hay, pero de otro tipo).
#'   `cumple` es TRUE sólo si todos los obligatorios están `"ok"`. Los opcionales nunca bloquean.
#' @keywords internal
xlsform_control_revisar <- function(workbook, familia = "", s = NULL) {
  contrato <- xlsform_contrato_control(familia, s)
  preguntas <- .xcc_preguntas(workbook)
  obligatorios <- lapply(contrato$obligatorios, .xcc_revisar_campo, preguntas = preguntas)
  opcionales <- lapply(contrato$opcionales, .xcc_revisar_campo, preguntas = preguntas)
  pendientes <- Filter(function(x) !identical(x$estado, "ok"), obligatorios)
  list(
    familia = contrato$familia,
    titulo = contrato$titulo,
    descripcion = contrato$descripcion,
    cumple = !length(pendientes),
    obligatorios = obligatorios,
    opcionales = opcionales,
    faltan = vapply(pendientes, function(x) x$rotulo, "")
  )
}
