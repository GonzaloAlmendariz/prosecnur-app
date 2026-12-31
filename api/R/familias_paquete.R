# Familias funcionales del paquete prosecnur
#
# Convencion de organizacion por archivo:
# - validacion_*
# - codificacion_*
# - reporte_*
# - graficador_*
# - interactivo_*
# - surveymonkey_*
# - indicador_*
#
# Nota: esta definicion es interna y no cambia la API publica.

.familias_prosecnur <- list(
  validacion = "Reglas, auditoría, lectura y plan de limpieza",
  codificacion = "Flujo de codificación y adaptaciones de instrumento/data",
  reporte = "Entregables SAV, PPT, Excel, Word y producción de encuestadores",
  graficador = "Gráficos reutilizables para reportes y tableros",
  interactivo = "Dashboard y modulos interactivos",
  surveymonkey = "Traducción y adaptación de exportaciones SurveyMonkey",
  indicador = "Definición de indicadores y puntajes (0-100)"
)
