# prosecnur

Paquete de R para procesar encuestas: carga, validación, codificación, analítica y gráficos. Usa el mismo motor que la aplicación Prosecnur, así que con los mismos datos y las mismas decisiones da las mismas cifras.

## Instalación

Descarga `prosecnur_<versión>.tar.gz` de la [página de versiones](https://github.com/GonzaloAlmendariz/prosecnur-app/releases) y, en R:

```r-sin-correr
install.packages(c("dplyr", "ggplot2", "haven", "hms", "janitor", "jsonlite", "digest", "magrittr", "openxlsx", "png", "purrr", "readr",
                   "readxl", "rlang", "scales", "stringi", "stringr", "systemfonts", "tibble", "tidyr", "vctrs", "zip"))
install.packages("prosecnur_<versión>.tar.gz", repos = NULL, type = "source")
```

## Forma de las funciones

- El estudio va primero y cada función devuelve el estudio con el cambio, así que los pasos se encadenan con `|>`.
- La primera palabra dice lo que hace: `tabla_` devuelve una tabla, `grafico_` un gráfico, `exportar_` escribe un archivo, `regla_` e `indicador_` describen una regla o un indicador.
- Un argumento significa lo mismo en todas: `variables` son nombres entre comillas, `cruces` son los grupos, `codigos` son opciones por su código o por su etiqueta.
- Las condiciones y las fórmulas se escriben como en R: `edad < 18 & sexo == 1`.
- Los cambios en los datos piden un `motivo`, que queda en `tabla_decisiones()`.

`diccionario()` muestra todas las funciones con sus argumentos. `diccionario("Validación")` muestra una sección, `diccionario("codificar_rangos")` una función, y `?codificar_rangos` su ayuda con un ejemplo.

## Recorrido

Los datos del ejemplo son inventados: 200 visitantes de una biblioteca.

### Carga

```r
library(prosecnur)

carpeta <- system.file("ejemplo", package = "prosecnur")
estudio <- leer_estudio(
  datos = file.path(carpeta, "datos.xlsx"),
  formulario = file.path(carpeta, "formulario.xlsx")
)
estudio
tabla_comprobaciones(estudio)
```

### Validación

`revisar_reglas()` aplica las reglas que ya trae el formulario y las que se añadan.

```r
estudio <- revisar_reglas(estudio, reglas = list(
  horas_altas = regla_rango("horas", maximo = 60),
  trato_igual = regla_bateria(paste0("trato_", 1:4))
))
tabla_hallazgos(estudio)
tabla_casos(estudio, "edad_restriccion")

estudio <- estudio |>
  corregir_valores("edad", 21, regla = "edad_restriccion", motivo = "La ficha indica 21 años") |>
  vaciar_valores("sexo", regla = "sexo_lista", motivo = "El código 7 no existe") |>
  vaciar_valores("horas", regla = "horas_altas", motivo = "Supera las horas de atención") |>
  aceptar_casos("trato_igual", motivo = "La respuesta es posible")
tabla_decisiones(estudio)
```

### Codificación

```r
tabla_textos(estudio, "servicios")

estudio <- estudio |>
  codificar_otro("servicios", list(
    "Impresiones" = c("Impresiones", "impresion de documentos"),
    "Actividades culturales" = c("Taller de lectura", "Talleres para niños")
  )) |>
  codificar_abierta("comentario", list(
    "Horario" = c("Más horas de atención", "Que abran los domingos"),
    "Colección" = c("Más libros nuevos", "Faltan libros de ciencia"),
    "Internet" = c("Mejor internet", "El wifi es lento"),
    "Mobiliario" = c("Más enchufes", "Sillas más cómodas")
  )) |>
  codificar_rangos("edad", list("16 a 29" = c(16, 29), "30 a 44" = c(30, 44), "45 a más" = c(45, Inf)))
```

Con muchos textos es más cómodo hacerlo en Excel: `exportar_codigos()` escribe la lista, se llena la columna categoria y `leer_codigos()` la devuelve para usarla en `codigos`.

### Analítica

```r
estudio <- estudio |>
  marcar_especiales(99) |>
  etiquetar_variables(c(edad_recod = "Grupo de edad", servicios_recod = "Servicios usados")) |>
  calcular_indicadores(list(
    satisfechos = indicador_porcentaje("satisfaccion", c("Satisfecho", "Muy satisfecho")),
    trato = indicador_puntaje(paste0("trato_", 1:4), etiqueta = "Puntaje de trato")
  ))

tabla_frecuencias(estudio, "servicios_recod")
tabla_cruces(estudio, "satisfaccion", cruces = "edad_recod")
tabla_diferencias(estudio, cruces = c("sexo", "edad_recod"))
tabla_indicadores(estudio, cruces = "edad_recod")
```

Para ponderar, basta con indicar la composición de la población. Desde ahí todo sale ponderado.

```r
ponderado <- ponderar_margenes(estudio, list(distrito = c("Norte" = 30, "Centro" = 30, "Sur" = 25, "Este" = 15)))
tabla_ponderacion(ponderado)
```

### Gráficos

Son gráficos de ggplot2: admiten más capas y otro tema con `+`.

```r
grafico_barras(estudio, "servicios_recod", orden = "mayor")
grafico_apiladas(estudio, paste0("trato_", 1:4))
grafico_cajas(estudio, "horas", cruces = "edad_recod")
```

### Archivos

```r
salida <- tempdir()
exportar_base(estudio, file.path(salida, "base.sav"))
exportar_libro_codigos(estudio, file.path(salida, "libro_de_codigos.xlsx"))
exportar_frecuencias(estudio, archivo = file.path(salida, "frecuencias.xlsx"))
exportar_decisiones(estudio, file.path(salida, "decisiones.xlsx"))
exportar_grafico(grafico_barras(estudio, "sexo"), file.path(salida, "sexo.png"))
```

## Diferencias con la aplicación

El paquete no incluye la conexión con Kobo ni SurveyMonkey, Monitoreo, los informes completos en PowerPoint y Word, los tableros ni el archivo `.pulso`. Para volver a un paso anterior se conserva el objeto de ese paso. El propio script es el registro de lo que se hizo.
