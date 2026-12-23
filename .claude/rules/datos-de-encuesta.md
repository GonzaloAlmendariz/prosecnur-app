---
paths:
  - "api/R/{validacion_,reglas_,codificacion_,limpieza_,ponderacion_,analitica_,indicadores_,base_,carga_,data_normalizer,surveymonkey_,kobo_}*.R"
  - "api/R/{monitoreo_,calc_muestra_,hojas_ruta_,aulas_}*.R"
  - "frontend/src/features/{carga,validacion,codificacion,analitica,procesamiento,monitoreo,calcMuestra,hojasRuta,muestra}/**"
---

# Datos de encuesta

**Cifras.** Cada una declara qué cuenta (encuestas, personas, aulas, vueltas de un repeat), su denominador y su base. Un total del estudio no aparece dentro del foco de una facultad o un aula. Dos pantallas no usan la misma palabra para números distintos. Un resumen correcto no prueba cada celda: se busca la que peor sale.

**Códigos especiales.** 90 no aplica, 94 no sabe o no responde, 95 no piensa votar, 96 blanco o viciado, 97 no votó, 98 no sabe, 99 no responde. No se borran de la base y se muestran solo si están presentes.

**Código y rótulo.** Los datos viajan por código. El rótulo se toma del instrumento al mostrar y nunca sirve para cruzar.

**Selección múltiple.** La variable madre (códigos separados por espacio) y sus columnas 0/1 cambian siempre juntas.

**Validación.** Una regla nueva se arma con `validacion_rule_factory.R` y se registra en `validacion_ast_registry.R`. `construir_plan_limpieza()` es la versión anterior y no se extiende.

**Limpieza.** Un cambio en los datos invalida todo lo que se calculó con ellos: `.limpieza_invalidate_downstream()`.

**Ponderación.** `ponderacion_compute()` vuelve a calcular `peso` cada vez; no se guarda. El raking de `ponderacion_engine.R` está escrito sin el paquete `survey`, para que cada paso se pueda seguir. Hay diseños que no llevan ponderación.

**Muestra.** Hay estudios que se cubren o se cuotean y no calculan un tamaño de muestra: `docs/tipos-estudio-2024-2026.md`.

**Carga.** `normalize_data_for_xlsform()` lleva los datos hacia el XLSForm, que manda. El orden de sus pasos es parte del contrato: alias de variables, alias con ceros a la izquierda, hijo único, mapas de códigos, "Otro" de SurveyMonkey, variable madre, descarte de columnas 0/1 y metadata. Un repeat conserva sus claves de padre e hijo. Las bases hermanas no se apilan.

**Plataformas.** En SurveyMonkey y Kobo, importar, actualizar e importar bases hermanas son caminos distintos y no se intercambian. Los tokens se guardan con `api/R/secrets.R`, fuera del `.pulso`, y no salen en mensajes ni registros. Las pruebas usan los archivos de `api/tests/testthat/fixtures/`. En Google Sheets hay personas trabajando en vivo: se escribe solo si Gonzalo lo pidió y solo en las hojas que creó la app.

**Datos de prueba.** `api/inst/reference_projects/` tiene estudios anonimizados y ficticios. Un `.pulso` de cliente no entra al repo sin pasar por `api/scripts/pulso_anonimizar.R`.
