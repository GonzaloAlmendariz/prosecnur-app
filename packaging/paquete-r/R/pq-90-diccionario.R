# Diccionario del paquete: la única descripción de cada función y de cada
# argumento. De aquí salen la ayuda (`?funcion`), `diccionario()` y la prueba de
# que un argumento significa lo mismo en todas las funciones.

.PQ_SECCIONES <- c(
  carga = "Carga", validacion = "Validación", codificacion = "Codificación", analitica = "Analítica", graficos = "Gráficos", ayuda = "Ayuda"
)

# Lo que devuelve cada función, por su primera palabra.
.PQ_DEVUELVE <- c(
  tabla = "Una tabla (data.frame).", exportar = "El mismo estudio o gráfico, sin mostrarlo. El resultado es el archivo.",
  grafico = "Un gráfico de ggplot2, que admite más capas y otro tema con `+`.", regla = "Una regla para `revisar_reglas()`.",
  indicador = "Un indicador para `calcular_indicadores()`.", diccionario = "Una tabla (data.frame).",
  otra = "El estudio con el cambio. El que se pasó queda como estaba."
)

.PQ_ARGUMENTOS <- c(
  estudio = "El estudio que devuelve `leer_estudio()`.",
  estudios = "Lista de estudios con un nombre cada uno: `list(docentes = a, estudiantes = b)`.",
  variables = "Nombres de las variables, entre comillas. En las tablas y los archivos, sin indicarlas entran todas las preguntas con opciones.",
  cruces = "Variables que forman los grupos, entre comillas.",
  codigos = "Opciones de la pregunta, por su código o por su etiqueta.",
  condicion = "Condición escrita como en R, con los nombres de las variables: `edad < 18 & sexo == 1`.",
  cuando = "Condición que limita los casos a los que se aplica. Sin ella se aplica a todos.",
  formula = "Cuenta escrita como en R, con los nombres de las variables: `2026 - nacimiento`.",
  motivo = "Justificación del cambio. Es obligatoria y queda en `tabla_decisiones()`.",
  regla = "Nombre de una regla de `tabla_reglas()`. El cambio alcanza a los casos que esa regla marcó.",
  casos = "Casos por su número de fila en el archivo recibido, o por su identificador entre comillas.",
  archivo = "Ruta del archivo. La extensión define el formato.",
  titulo = "Título. Sin indicarlo se usa el enunciado, y con \"\" sale sin título.",
  etiqueta = "Nombre que se lee en tablas y archivos. Sin él se usa el nombre de la variable o del indicador.",
  etiquetas = "Etiquetas nuevas, con el nombre de la variable o el código al que corresponden: `c(sexo = \"Sexo de la persona\")`.",
  mensaje = "Texto que describe el hallazgo. Sin él se redacta a partir de la regla.",
  gravedad = "\"inconsistencia\", cuando el dato no puede ser así, o \"revisar\", cuando es posible pero poco común.",
  minimo = "Límite inferior. Entra en el rango.",
  maximo = "Límite superior. Entra en el rango.",
  rangos = "Lista con el nombre de cada rango y sus límites: `list(\"16 a 29\" = c(16, 29), \"30 a más\" = c(30, Inf))`. Los dos límites entran.",
  grupos = "Lista con el nombre de cada grupo y sus opciones: `list(\"De acuerdo\" = c(4, 5))`.",
  orden = "\"formulario\", \"mayor\" o \"menor\". Una escala conserva su orden, y \"Otro\" y \"No responde\" quedan al final.",
  datos = "Archivo de datos (.xlsx, .csv o .sav) o una tabla de R.",
  formulario = "XLSForm (.xlsx) con las preguntas y sus opciones. Una base de SPSS se puede leer sin él.",
  hoja = "Nombre de la hoja del Excel. Sin indicarla se lee la primera.",
  seccion = "Hoja de una sección repetible, para trabajar con sus registros en vez de con las encuestas.",
  llave = "Variable que identifica a la misma persona en los dos archivos. Si se llama distinto en el segundo: `c(\"codigo\" = \"id\")`.",
  nombre = "Nombre de la variable que dice de qué estudio viene cada caso.",
  equivalencias = "Variables que son la misma pregunta con otro nombre: `list(edad = c(docentes = \"edad_doc\"))`.",
  reglas = "Lista con el nombre de cada regla: `list(horas = regla_rango(\"horas\", 0, 60))`. Se suman a las del formulario.",
  omitir = "Nombres de reglas que no se revisan.",
  valor = "Valor nuevo: un código, una etiqueta, un número o un texto.",
  agregar = "Opciones que se añaden a la respuesta.",
  quitar = "Opciones que se quitan de la respuesta.",
  patron = "\"iguales\", todas con la misma respuesta; \"codigo\", demasiadas con los códigos indicados; \"vacias\", demasiadas sin respuesta.",
  formato = "\"digitos\", \"correo\", \"url\" o una expresión regular.",
  digitos = "Número de dígitos.",
  inicio = "Dígitos con los que empieza.",
  unidad = "\"dias\" o \"minutos\".",
  escala = "Límites de la escala: `c(1, 5)`. Sin indicarla se toma de las opciones.",
  sentido = "\"alguna\", \"todas\" o \"ninguna\" de las opciones.",
  esperado = "Condición que deben cumplir los casos de `condicion`.",
  departamento = "Variable con el departamento.", provincia = "Variable con la provincia.", distrito = "Variable con el distrito.", ubigeo = "Variable con el código de ubigeo.",
  muestra = "\"conglomerados\" (aulas, manzanas), \"aleatoria\" (simple, sistemática o estratificada) o \"no_probabilistica\" (cuotas, conveniencia, censo o lista completa).",
  conglomerado = "Variable con el aula, la manzana u otra unidad de la que se eligieron las personas.",
  estrato = "Variable con el estrato del que se sacó la muestra.",
  ordinal = "TRUE si las opciones forman una escala, FALSE si no.",
  margenes = "Porcentaje de cada opción en la población: `list(sexo = c(\"Mujer\" = 52, \"Hombre\" = 48))`. También acepta una parte de `tabla_censo()`.",
  tope = "Peso más alto que puede tener un caso. Sin él no hay límite.",
  distritos = "Distritos, por nombre o por ubigeo. Sin indicarlos se suman todos los que trae el censo del paquete.",
  edades = "Grupos de edad, escritos como `rangos`.",
  indicadores = "Lista con el nombre de cada indicador: `list(satisfechos = indicador_porcentaje(\"satisfaccion\", c(4, 5)))`.",
  positivos = "Opciones que suman.", negativos = "Opciones que restan.",
  invertir = "Variables cuya escala va al revés de las demás.",
  numerador = "Variable que se divide.", denominador = "Variable entre la que se divide.",
  pesos = "Peso de cada variable, en el mismo orden. Sin indicarlos pesan igual.",
  valores = "\"etiquetas\", \"codigos\" o, en Excel, \"ambos\".",
  ficha = "Datos del estudio con su nombre: `list(\"Universo\" = \"Visitantes de la biblioteca\")`.",
  grafico = "Lo que devuelve una función `grafico_`.",
  ancho = "Ancho en pulgadas.", alto = "Alto en pulgadas."
)

.pq_f <- function(.seccion, titulo, ejemplo, detalle = "", ...) list(seccion = .seccion, titulo = titulo, ejemplo = ejemplo, detalle = detalle, precisa = c(...))

.PQ_FUNCIONES <- list(
  # Carga
  leer_estudio = .pq_f("carga", "Lectura de una encuesta", "estudio", "Une los datos con su formulario y los lleva a los códigos que este declara. Lo que no coincide queda en `tabla_comprobaciones()`."),
  tabla_comprobaciones = .pq_f("carga", "Comprobaciones de la carga", "tabla_comprobaciones(estudio)", "Diferencias entre los datos y el formulario."),
  tabla_variables = .pq_f("carga", "Variables del estudio", "tabla_variables(estudio)", "Etiqueta, tipo, opciones, casos con dato y procedencia de cada variable."),
  unir_columnas = .pq_f("carga", "Columnas de otro archivo", "socios <- data.frame(id = c(\"P001\", \"P002\"), socio = c(\"Sí\", \"No\"))\nunir_columnas(estudio, socios, llave = \"id\")", "Añade columnas de otro archivo a cada caso, por un identificador común. Para llevar datos del hogar a los registros de una sección repetible: `unir_columnas(personas, hogares, llave = c(\"_parent_index\" = \"_index\"), variables = \"zona\")`.", datos = "Archivo (.xlsx, .csv o .sav), tabla de R u otro estudio, del que se conservan etiquetas y opciones.", variables = "Columnas que se añaden. Sin indicarlas entran todas."),
  unir_estudios = .pq_f("carga", "Varios públicos en una base", "a <- filtrar_casos(estudio, distrito == 1, motivo = \"Solo Norte\")\nb <- filtrar_casos(estudio, distrito == 2, motivo = \"Solo Centro\")\nunir_estudios(list(norte = a, centro = b), nombre = \"zona\")", "Pone los casos de varios estudios uno debajo de otro. Las preguntas se emparejan por su nombre o por `equivalencias`."),
  unir_mediciones = .pq_f("carga", "Mediciones de las mismas personas", "unir_mediciones(list(antes = estudio, despues = estudio), llave = \"id\")", "Pone en una fila las respuestas de cada persona en varias mediciones."),
  crear_variable = .pq_f("carga", "Variable calculada", "crear_variable(estudio, \"horas_semana\", horas / 4, etiqueta = \"Horas por semana\")", variables = "Nombre de la variable nueva."),
  filtrar_casos = .pq_f("carga", "Selección de casos", "filtrar_casos(estudio, edad >= 18, motivo = \"El estudio es de personas adultas\")", condicion = "Condición que cumplen los casos que se quedan."),

  # Validación
  revisar_reglas = .pq_f("validacion", "Revisión de la base", "revisar_reglas(estudio, reglas = list(horas = regla_rango(\"horas\", maximo = 60)))", "Aplica las reglas del formulario (respuestas obligatorias, saltos, restricciones y opciones) y las que se añadan."),
  tabla_reglas = .pq_f("validacion", "Reglas revisadas", "tabla_reglas(revisado)"),
  tabla_hallazgos = .pq_f("validacion", "Reglas con casos", "tabla_hallazgos(revisado)", "Solo las reglas que marcaron casos, con el número de casos por resolver."),
  tabla_casos = .pq_f("validacion", "Casos de una regla", "tabla_casos(revisado, \"edad_restriccion\")", "Los casos que marcó una regla, con las respuestas que intervienen."),
  tabla_numericas = .pq_f("validacion", "Resumen de variables numéricas", "tabla_numericas(estudio)", variables = "Variables numéricas. Sin indicarlas entran todas."),
  tabla_sugerencias = .pq_f("validacion", "Relaciones que conviene revisar", "tabla_sugerencias(estudio)", "Valores lejos del resto y respuestas que suelen ir juntas y en algunos casos no. Son pistas, no errores."),
  aceptar_casos = .pq_f("validacion", "Casos que se dejan como están", "aceptar_casos(revisado, \"horas\", motivo = \"La persona lo confirmó\")"),
  corregir_valores = .pq_f("validacion", "Corrección de un valor", "corregir_valores(revisado, \"edad\", 21, casos = \"P012\", motivo = \"La ficha indica 21\")"),
  vaciar_valores = .pq_f("validacion", "Retiro de un valor", "vaciar_valores(revisado, \"sexo\", casos = \"P088\", motivo = \"El código 7 no existe\")"),
  recodificar_valores = .pq_f("validacion", "Cambio de un código por otro", "recodificar_valores(estudio, \"distrito\", c(\"4\" = \"3\"), motivo = \"Este se administra desde Sur\")", codigos = "Código actual como nombre y código nuevo como valor: `c(\"4\" = \"3\")`."),
  ajustar_opciones = .pq_f("validacion", "Opciones de una respuesta múltiple", "ajustar_opciones(estudio, \"servicios\", agregar = \"Computadoras\", casos = \"P001\", motivo = \"Lo indicó en el comentario\")"),
  excluir_casos = .pq_f("validacion", "Casos que salen de la base", "excluir_casos(estudio, casos = \"P001\", motivo = \"Entrevista de prueba\")"),
  tabla_decisiones = .pq_f("validacion", "Registro de decisiones", "tabla_decisiones(vaciar_valores(revisado, \"sexo\", casos = \"P088\", motivo = \"El código 7 no existe\"))"),
  exportar_reglas = .pq_f("validacion", "Plan de validación en Excel o CSV", "exportar_reglas(revisado, file.path(tempdir(), \"reglas.xlsx\"))"),
  exportar_hallazgos = .pq_f("validacion", "Hallazgos en Excel", "exportar_hallazgos(revisado, file.path(tempdir(), \"hallazgos.xlsx\"))"),
  exportar_decisiones = .pq_f("validacion", "Decisiones en Excel o CSV", "exportar_decisiones(aceptar_casos(revisado, \"horas\", motivo = \"Confirmado\"), file.path(tempdir(), \"decisiones.xlsx\"))"),
  regla_obligatoria = .pq_f("validacion", "Regla: respuesta obligatoria", "regla_obligatoria(\"comentario\", cuando = satisfaccion <= 2)"),
  regla_rango = .pq_f("validacion", "Regla: valor entre dos límites", "regla_rango(\"horas\", minimo = 0, maximo = 60)"),
  regla_lista = .pq_f("validacion", "Regla: solo opciones admitidas", "regla_lista(\"sexo\", c(\"Mujer\", \"Hombre\"))", codigos = "Opciones admitidas. Sin indicarlas, las del formulario."),
  regla_formato = .pq_f("validacion", "Regla: formato de un texto", "regla_formato(\"celular\", digitos = 9, inicio = \"9\")"),
  regla_fechas = .pq_f("validacion", "Regla: tiempo entre dos fechas", "regla_fechas(c(\"inicio\", \"fin\"), minimo = 5, unidad = \"minutos\")", variables = "Dos variables: primero la de inicio y luego la de fin.", minimo = "Tiempo mínimo entre las dos fechas.", maximo = "Tiempo máximo entre las dos fechas."),
  regla_unica = .pq_f("validacion", "Regla: valor sin repetir", "regla_unica(\"id\")", variables = "Variables que, juntas, no se repiten."),
  regla_coherencia = .pq_f("validacion", "Regla: si pasa esto, se espera aquello", "regla_coherencia(frecuencia == 3, is.na(horas))"),
  regla_condicion = .pq_f("validacion", "Regla: condición que marca un caso", "regla_condicion(edad < 18 & horas > 40)", condicion = "Condición que cumplen los casos con problema."),
  regla_bateria = .pq_f("validacion", "Regla: respuestas repetidas en una batería", "regla_bateria(paste0(\"trato_\", 1:4))", codigos = "Códigos que se cuentan con `patron = \"codigo\"`.", minimo = "Porcentaje de preguntas desde el que se marca el caso."),
  regla_opuestas = .pq_f("validacion", "Regla: respuestas que se contradicen", "regla_opuestas(c(\"trato_3\", \"trato_4\"))", "Marca a quien responde en el mismo extremo dos afirmaciones que dicen lo contrario.", variables = "La afirmación de referencia y las que dicen lo contrario."),
  regla_grupo = .pq_f("validacion", "Regla: distinta de la mayoría de su grupo", "regla_grupo(\"frecuencia\", cruces = \"distrito\")", minimo = "Porcentaje del grupo que debe coincidir para que haya una mayoría."),
  regla_lugar = .pq_f("validacion", "Regla: departamento, provincia y distrito que corresponden", "regla_lugar(departamento = \"dep\", provincia = \"prov\", distrito = \"dist\")"),
  regla_cantidad = .pq_f("validacion", "Regla: cantidad de opciones marcadas", "regla_cantidad(\"servicios\", maximo = 3)", minimo = "Menor cantidad de opciones.", maximo = "Mayor cantidad de opciones."),
  regla_excluyente = .pq_f("validacion", "Regla: opción que no admite otras", "regla_excluyente(\"servicios\", \"Otro\")", codigos = "Opciones que van solas, por ejemplo \"Ninguno\"."),
  regla_juntas = .pq_f("validacion", "Regla: opciones que van juntas", "regla_juntas(\"servicios\", c(\"2\" = \"1\"))", codigos = "Opción marcada como nombre y opción que la acompaña como valor: `c(\"2\" = \"1\")` pide la 1 a quien marcó la 2."),
  regla_esperada = .pq_f("validacion", "Regla: opciones esperadas", "regla_esperada(\"servicios\", \"Sala de lectura\", cuando = frecuencia == 1)"),

  # Codificación
  tabla_abiertas = .pq_f("codificacion", "Preguntas abiertas", "tabla_abiertas(estudio)", "Preguntas de texto, con cuántas respuestas y cuántos textos distintos tiene cada una."),
  tabla_textos = .pq_f("codificacion", "Respuestas de una pregunta abierta", "tabla_textos(estudio, \"comentario\")", "Un texto escrito con otras mayúsculas o tildes cuenta como el mismo.", variables = "Una pregunta abierta, o una con opciones para ver los textos de su \"Otro\"."),
  tabla_palabras = .pq_f("codificacion", "Palabras más frecuentes", "tabla_palabras(estudio, \"comentario\")", variables = "Una pregunta abierta."),
  codificar_abierta = .pq_f("codificacion", "Categorías para una pregunta abierta", "codificar_abierta(estudio, \"comentario\", list(\n  \"Horario\" = c(\"Más horas de atención\", \"Que abran los domingos\"),\n  \"Colección\" = c(\"Más libros nuevos\", \"Faltan libros de ciencia\")\n))", "Crea `<variable>_recod`. Si un texto está en dos categorías, la variable nueva admite varias respuestas.", variables = "Una pregunta abierta.", codigos = "Lista con el nombre de cada categoría y sus textos, o lo que devuelve `leer_codigos()`."),
  codificar_otro = .pq_f("codificacion", "Respuestas de \"Otro\"", "codificar_otro(estudio, \"servicios\", list(\n  \"Impresiones\" = c(\"Impresiones\", \"impresion de documentos\"),\n  \"Actividades culturales\" = c(\"Taller de lectura\", \"Talleres para niños\")\n))", "Crea `<variable>_recod`. Una categoría con el nombre de una opción que ya existe suma a esa opción. Lo que no se asigna queda en \"Otro\".", variables = "La pregunta con opciones, no su texto.", codigos = "Lista con el nombre de cada categoría y sus textos, o lo que devuelve `leer_codigos()`."),
  codificar_rangos = .pq_f("codificacion", "Rangos de una variable numérica", "codificar_rangos(estudio, \"edad\", list(\"16 a 29\" = c(16, 29), \"30 a 44\" = c(30, 44), \"45 a más\" = c(45, Inf)))", "Crea `<variable>_recod`.", variables = "Una variable numérica."),
  codificar_grupos = .pq_f("codificacion", "Grupos de opciones en otra variable", "codificar_grupos(estudio, \"distrito\", list(\"Norte y Centro\" = c(\"Norte\", \"Centro\"), \"Sur y Este\" = c(\"Sur\", \"Este\")))", "Crea `<variable>_recod` y deja la original. Para mostrar opciones juntas sin crear otra variable, `unir_opciones()`.", variables = "Una pregunta de respuesta única."),
  exportar_codigos = .pq_f("codificacion", "Textos en Excel para codificar", "exportar_codigos(estudio, \"comentario\", file.path(tempdir(), \"codigos.xlsx\"))", "Escribe una hoja por pregunta. La columna categoria se llena en Excel y se lee con `leer_codigos()`. Dos categorías para un texto se separan con punto y coma."),
  leer_codigos = .pq_f("codificacion", "Lectura del Excel codificado", "ruta <- file.path(tempdir(), \"codigos.xlsx\")\nexportar_codigos(estudio, \"comentario\", ruta)\nleer_codigos(ruta)"),

  # Analítica
  etiquetar_variables = .pq_f("analitica", "Etiquetas de las variables", "etiquetar_variables(estudio, c(distrito = \"Zona\"))"),
  etiquetar_opciones = .pq_f("analitica", "Etiquetas de las opciones", "etiquetar_opciones(estudio, \"satisfaccion\", c(\"99\" = \"Sin respuesta\"))", "En una columna con códigos que el formulario no describe, declara sus opciones."),
  excluir_variables = .pq_f("analitica", "Variables fuera del análisis", "excluir_variables(estudio, \"fecha\")", "Salen de las tablas y de los archivos. La base no cambia."),
  ordenar_opciones = .pq_f("analitica", "Orden de las opciones", "ordenar_opciones(estudio, \"distrito\", orden = c(\"Centro\", \"Norte\", \"Sur\", \"Este\"))", "Vale para todas las preguntas que usan las mismas opciones.", orden = "Las opciones, por código o etiqueta, en el orden que tendrán."),
  unir_opciones = .pq_f("analitica", "Opciones que se muestran juntas", "unir_opciones(estudio, \"distrito\", list(\"Sur y Este\" = c(\"Sur\", \"Este\")))", "Junta opciones en las tablas y los archivos de resultados. La base conserva las originales. Las escalas no se unen.", minimo = "Porcentaje por debajo del cual una opción pasa a \"Otras respuestas\"."),
  marcar_especiales = .pq_f("analitica", "Códigos sin respuesta", "marcar_especiales(estudio, 99)", "Se muestran solo en las preguntas donde alguien los tiene.", codigos = "Códigos numéricos que indican que no hay respuesta."),
  declarar_muestra = .pq_f("analitica", "Tipo de muestra", "declarar_muestra(estudio, \"aleatoria\")", "Decide la prueba con la que se comparan los grupos. Con conglomerados se usa la varianza del diseño. Las comparaciones de una misma pregunta se corrigen para que ninguna salga significativa solo por ser muchas. En una no probabilística no hay prueba: se señalan las diferencias de 10 puntos o más entre grupos de al menos 50 casos."),
  ponderar_margenes = .pq_f("analitica", "Ponderación por márgenes", "ponderar_margenes(estudio, list(distrito = c(\"Norte\" = 30, \"Centro\" = 30, \"Sur\" = 25, \"Este\" = 15)))", "Calcula el peso de cada caso para que la muestra tenga la composición de la población. Desde ahí, tablas, indicadores y gráficos salen ponderados."),
  ponderar_columna = .pq_f("analitica", "Ponderación con un peso de la base", "con_peso <- crear_variable(estudio, \"peso_diseno\", 1 + edad / 100)\nponderar_columna(con_peso, \"peso_diseno\")", variables = "La columna con el peso."),
  tabla_censo = .pq_f("analitica", "Población del Censo 2025", "tabla_censo(edades = list(\"18 a 29\" = c(18, 29), \"30 a más\" = c(30, Inf)))", "Población por sexo, edad y nivel educativo de los distritos del Perú que trae el paquete, para usarla en `ponderar_margenes()`."),
  tabla_ponderacion = .pq_f("analitica", "Resultado de la ponderación", "tabla_ponderacion(ponderar_margenes(estudio, list(distrito = c(\"Norte\" = 30, \"Centro\" = 30, \"Sur\" = 25, \"Este\" = 15))))", "Composición de la muestra antes y después de ponderar, junto a la meta."),
  calcular_indicadores = .pq_f("analitica", "Cálculo de indicadores", "calcular_indicadores(estudio, list(\n  satisfechos = indicador_porcentaje(\"satisfaccion\", c(4, 5)),\n  trato = indicador_puntaje(paste0(\"trato_\", 1:4))\n))", "Guarda los indicadores en el estudio. Los que tienen un valor por caso añaden su columna a la base, que se puede usar en otro indicador."),
  tabla_indicadores = .pq_f("analitica", "Resultados de los indicadores", "e <- calcular_indicadores(estudio, list(trato = indicador_puntaje(paste0(\"trato_\", 1:4))))\ntabla_indicadores(e, cruces = \"distrito\")", "La columna alfa es la consistencia interna de un puntaje. Con menos de 30 casos se muestra la base y no la cifra."),
  indicador_porcentaje = .pq_f("analitica", "Indicador: porcentaje", "indicador_porcentaje(\"satisfaccion\", c(\"Satisfecho\", \"Muy satisfecho\"))", "Con varias variables, el porcentaje que tiene alguna de las opciones en alguna de ellas.", cuando = "Condición que cumplen los casos de la base del porcentaje."),
  indicador_neto = .pq_f("analitica", "Indicador: diferencia entre positivos y negativos", "indicador_neto(\"satisfaccion\", positivos = c(4, 5), negativos = c(1, 2))"),
  indicador_promedio = .pq_f("analitica", "Indicador: promedio", "indicador_promedio(\"horas\")"),
  indicador_puntaje = .pq_f("analitica", "Indicador: puntaje de una escala", "indicador_puntaje(paste0(\"trato_\", 1:4))", "Lleva las opciones de cada pregunta a un puntaje y promedia. Una persona tiene puntaje si respondió al menos la mitad.", minimo = "Puntaje de la primera opción.", maximo = "Puntaje de la última opción."),
  indicador_suma = .pq_f("analitica", "Indicador: suma", "indicador_suma(\"horas\")"),
  indicador_razon = .pq_f("analitica", "Indicador: razón entre dos variables", "indicador_razon(\"horas\", \"edad\")", "Total de una variable entre el total de la otra."),
  indicador_clasificacion = .pq_f("analitica", "Indicador: niveles de una medida", "indicador_clasificacion(\"horas\", list(\"Bajo\" = c(0, 4), \"Alto\" = c(4, Inf)))", rangos = "Lista con el nombre de cada nivel y sus límites. Un valor en el límite de dos niveles va en el de arriba."),
  indicador_compuesto = .pq_f("analitica", "Indicador: promedio ponderado de otros", "indicador_compuesto(c(\"trato\", \"espacios\"), pesos = c(2, 1))", variables = "Variables o indicadores ya calculados."),
  indicador_formula = .pq_f("analitica", "Indicador: fórmula", "indicador_formula(horas / 4)"),
  tabla_frecuencias = .pq_f("analitica", "Frecuencias", "tabla_frecuencias(estudio, \"satisfaccion\")", "Casos, porcentaje y base. La base es quienes respondieron la pregunta."),
  tabla_cruces = .pq_f("analitica", "Cruces", "tabla_cruces(estudio, \"satisfaccion\", cruces = \"sexo\")", "Cada grupo lleva una letra. Con ponderación, casos son personas y ponderado es la suma de pesos. mayor_que dice de qué grupos está por encima de forma significativa, en minúscula si la diferencia es frágil. La prueba depende de `declarar_muestra()`."),
  tabla_diferencias = .pq_f("analitica", "Diferencias entre grupos", "tabla_diferencias(estudio, cruces = \"frecuencia\")", "Reúne las diferencias significativas de todas las preguntas, de mayor a menor.", minimo = "Puntos porcentuales desde los que se muestra una diferencia."),
  exportar_base = .pq_f("analitica", "Base en SPSS, Excel o CSV", "exportar_base(estudio, file.path(tempdir(), \"base.sav\"))", "En los registros de una sección repetible no se exportan las columnas técnicas que los enlazan con su encuesta."),
  exportar_libro_codigos = .pq_f("analitica", "Libro de códigos en Excel o PDF", "exportar_libro_codigos(estudio, file.path(tempdir(), \"libro.xlsx\"))"),
  exportar_frecuencias = .pq_f("analitica", "Frecuencias en Excel", "exportar_frecuencias(estudio, \"satisfaccion\", file.path(tempdir(), \"frecuencias.xlsx\"))"),
  exportar_cruces = .pq_f("analitica", "Cruces en Excel", "exportar_cruces(estudio, \"satisfaccion\", \"sexo\", file.path(tempdir(), \"cruces.xlsx\"))"),
  exportar_formulario = .pq_f("analitica", "Formulario con las variables nuevas", "exportar_formulario(estudio, file.path(tempdir(), \"formulario.xlsx\"))"),
  exportar_ficha = .pq_f("analitica", "Ficha técnica en Excel", "exportar_ficha(estudio, list(\"Universo\" = \"Visitantes de la biblioteca\"), file.path(tempdir(), \"ficha.xlsx\"))", "Reúne lo que se indica en `ficha` con lo que el estudio ya sabe: casos, reglas, decisiones, variables codificadas y ponderación."),

  # Gráficos
  grafico_barras = .pq_f("graficos", "Barras de una pregunta", "grafico_barras(estudio, \"servicios\", orden = \"mayor\")", variables = "Una pregunta con opciones."),
  grafico_apiladas = .pq_f("graficos", "Barras apiladas", "grafico_apiladas(estudio, paste0(\"trato_\", 1:4))", variables = "Varias preguntas con las mismas opciones, o una sola con `cruces`."),
  grafico_agrupadas = .pq_f("graficos", "Barras agrupadas", "grafico_agrupadas(estudio, \"frecuencia\", cruces = \"sexo\")", variables = "Una pregunta con opciones."),
  grafico_anillo = .pq_f("graficos", "Anillo", "grafico_anillo(estudio, \"frecuencia\")", variables = "Una pregunta de respuesta única, con seis opciones como máximo."),
  grafico_histograma = .pq_f("graficos", "Histograma", "grafico_histograma(estudio, \"edad\")", variables = "Una variable numérica."),
  grafico_cajas = .pq_f("graficos", "Diagrama de cajas", "grafico_cajas(estudio, \"horas\", cruces = \"distrito\")", variables = "Una variable numérica."),
  exportar_grafico = .pq_f("graficos", "Gráfico en PNG, PDF o SVG", "exportar_grafico(grafico_barras(estudio, \"sexo\"), file.path(tempdir(), \"sexo.png\"))"),
  diccionario = .pq_f("ayuda", "Funciones y argumentos del paquete", "diccionario()\ndiccionario(\"Codificación\")\ndiccionario(\"codificar_rangos\")", seccion = "Una sección (\"Carga\", \"Validación\", \"Codificación\", \"Analítica\" o \"Gráficos\") o el nombre de una función.")
)

# Descripción de un argumento en una función: la general, o la que la precisa.
.pq_argumento <- function(funcion, argumento) {
  p <- .PQ_FUNCIONES[[funcion]]$precisa
  if (argumento %in% names(p)) p[[argumento]] else unname(.PQ_ARGUMENTOS[argumento])
}

#' @export
diccionario <- function(seccion = NULL) {
  n <- names(.PQ_FUNCIONES)
  s <- unname(.PQ_SECCIONES[vapply(.PQ_FUNCIONES, `[[`, "", "seccion")])
  llamada <- function(f) paste(names(formals(f)), collapse = ", ")
  argumentos <- vapply(n, function(f) llamada(get(f, mode = "function")), "", USE.NAMES = FALSE)
  if (is.null(seccion)) return(.pq_tabla(seccion = s, funcion = n, descripcion = vapply(.PQ_FUNCIONES, `[[`, "", "titulo"), argumentos = argumentos))
  .pq_texto(seccion, "seccion")
  seccion <- sub("\\(\\)$", "", seccion)
  if (seccion %in% n) {
    a <- names(formals(get(seccion, mode = "function")))
    f <- formals(get(seccion, mode = "function"))
    return(.pq_tabla(argumento = a, obligatorio = unname(vapply(f, function(x) identical(x, quote(expr = )), NA)),
                     por_defecto = unname(vapply(f, function(x) if (identical(x, quote(expr = ))) "" else paste(deparse(x), collapse = ""), "")),
                     descripcion = vapply(a, function(x) .pq_argumento(seccion, x), "", USE.NAMES = FALSE)))
  }
  i <- .normalize_text(s) == .normalize_text(seccion)
  if (!any(i)) .pq_error("No hay una sección ni una función \"", seccion, "\". Las secciones son ", .pq_lista(unique(s)), ".")
  .pq_tabla(funcion = n[i], descripcion = vapply(.PQ_FUNCIONES[i], `[[`, "", "titulo"), argumentos = argumentos[i])
}
