# Checklist: segmentos de avance en DCI 2026 y Acreditación Institucional (2026-12-02)

Tipo: Checklist de pedido con varias indicaciones
Estado: En curso
Fecha: 2026-12-02
Autoridad: Pedido de Gonzalo; sólo él da por terminado un ítem

Pedido: llevar a Monitoreo de DCI 2026 el avance por segmento que tiene Acreditación, sin que se vuelva lento, y
simplificar los cortes en los dos estudios: estudiantes por unidad académica, docentes por departamento académico,
administrativos por unidad agrupada y egresados por año de egreso.

| # | Indicación | Dónde vive | Estado |
|---|---|---|---|
| 1 | Medir el costo de los segmentos con la base de DCI | Copia del `.pulso` en el scratchpad; `.monitoreo_state_payload(..., "advance_summary")` y `monitoreo_segmentos_*` | Hecho. Armar el corte: 165 s sin columnas de control y 160 s con 11 columnas; las tablas de 10 cortes, 0.4 s; completas por público idénticas. Los segmentos no encarecen el Actualizar |
| 2 | Explicar de dónde sale el universo de DCI | Fuente `universo_dci` del `.pulso`: Sheets "Universo DCI Monitoreo" (`1fPaudT94PJ5l7zi0lUq-7YIh7BZk9HctZgLnK5bYoMo`), pestaña "Untitled", en el Drive compartido "21_2026_DCI_Medios Institucionales > 3. Trabajo de campo" | Hecho. Un solo Sheets con una sola pestaña para los cinco públicos (columna "Público"), creado el 30/11. Solo trae Token, Correo, Nombre, Público y Formulario. Acreditación, en cambio, usa un Sheets (`19Fq2cIgkFD1Ez-jEuVAKbCYpXv-qPLIF5u1wnb9JbgQ`) con una pestaña por público y sus columnas de control |
| 3 | Estudiantes: un corte, unidad académica | DCI: columna "Unidad académica" del Sheets, desde la base de pregrado de Acreditación (cruce por correo, 22,820 de 22,820). Acreditación: columna que ya estaba en el marco | Hecho en los Sheets y declarado en los dos `.pulso`. Falta Actualizar |
| 4 | Docentes: un corte, departamento académico | DCI: columna "Departamento académico" del Sheets, desde la base de docentes de Acreditación (2,599 de 2,599). Acreditación: corte ya declarado en Docentes Campus | Hecho en el Sheets y declarado en el `.pulso` de DCI. Falta Actualizar |
| 5 | Administrativos: unidad agrupada | Mapa de bloque (tres primeros dígitos del código de unidad) a dependencia; tabla en "Avance de campo/Dependencias por código de unidad_02.12.2026.xlsx" de Acreditación | Hecho: columna "Dependencia" en los dos Sheets, 87 dependencias. Los 25 bloques que el archivo de equivalencias del 24/11 dejó "sin identificar" (421 personas) se identificaron con la "Unidad General" de la base de personal PUCP enviada para DCI: cada bloque cae en una sola dependencia. Resultado: 87 dependencias en 7 áreas |
| 6 | Egresados: un corte, año de egreso | DCI: columna "Año de egreso" del Sheets, del csv de contactos (24,293 de 24,293). Acreditación: "Cohorte", rotulado "Año de egreso", ya declarado en pregrado | Hecho en DCI (falta Actualizar). Egresados de posgrado de Acreditación queda sin corte: los 1,266 egresaron en 2025 (ciclos 2025-1 y 2025-2), así que por año sería una sola fila |
| 7 | Validar los nombres de las dependencias | Base de personal PUCP (columna "Unidad General") y búsqueda web | Hecho para los 88 bloques. Única discrepancia: el bloque 532 figura en la base como "Departamento de Ciencias Administrativas", nombre antiguo; hoy es "Departamento Académico de Ciencias Contables" (memoria 2023 de la Facultad de Ciencias Contables y la revista Contabilidad y Negocios) |
| 8 | Estudiantes de posgrado sin unidad académica | Las bases traen "Programa" (133) y "Nivel" | Decidido por Gonzalo el 02/12: sin corte |
| 9 | Nivel de agrupación de administrativos | Dependencia (87) o área (7) | Decidido por Gonzalo el 02/12: dependencia (87). Columna "Dependencia" en los dos Sheets |
| 10 | Llevar la dependencia a Acreditación | Pestaña "Administrativos" del Sheets de Acreditación, columna H; cruce Token (parámetro `id` del enlace en los archivos de importación Mailchimp del 29/10), correo, código de unidad (base DAA) | Hecho: 2,194 de 2,194, y la dependencia coincide persona por persona con la de DCI. Falta Actualizar |
| 11 | Escribir las columnas nuevas en los Sheets | Sheets de DCI (columnas F a I) y de Acreditación (columna H de Administrativos) | Hecho el 02/12 con visto bueno de Gonzalo; columnas existentes sin tocar, comprobado releyendo los dos Sheets |

## Agrupación de administrativos por área (primer dígito del código)

| Área | Personas | Dependencias |
|---|---|---|
| Rectorado y oficinas | 289 | 19 |
| Vicerrectorado Académico | 211 | 7 |
| Vicerrectorado Administrativo | 478 | 8 |
| Facultades y Escuela de Posgrado | 418 | 16 |
| Departamentos académicos | 277 | 15 |
| Centros, institutos y servicios | 454 | 18 |
| Vicerrectorado de Investigación | 67 | 4 |

De las 87 dependencias, 13 tienen menos de 5 personas y 28 menos de 10.

## Dónde quedó (02/12)

- Sheets "Universo DCI Monitoreo", pestaña "Untitled": columnas F a I (Unidad académica, Departamento académico,
  Dependencia, Año de egreso), cada una llena solo para su público.
- Sheets de Acreditación, pestaña "Administrativos": columna H, Dependencia.
- `.pulso` de los dos estudios con los cortes declarados y `min_celda` 0 (cada categoría se publica tal cual, como ya
  estaba en Acreditación). Respaldo previo en "Versiones anteriores", con sufijo "_antes de segmentos_02.12.2026".
  El de DCI se armó sobre la versión guardada a las 09:25 del 02/12.
- DCI: Estudiantes de pregrado por unidad académica, Docentes por departamento académico, Administrativos por
  dependencia y Egresados por año de egreso.
- Acreditación: Docentes Campus por departamento académico, Estudiantes de pregrado por unidad académica,
  Administrativos por dependencia y Egresados de pregrado por año de egreso (columna Cohorte).
- Hasta el próximo Actualizar, cada corte avisa que su columna no está en el marco: el corte guardado es anterior a las
  columnas nuevas.

## Pendiente

| # | Tema | Estado |
|---|---|---|
| 12 | Pulsar Actualizar en los dos proyectos y revisar Avance > Por segmento | Pendiente. Comprobado el 02/12 con una copia del `.pulso` de Acreditación guardado a las 11:55: el corte de las 10:30 no trae la columna Dependencia y la pestaña Administrativos se leyó por última vez el 26/11. El botón Actualizar (modo avance) solo relee SurveyMonkey y Kobo en acreditación (`monitoreo_fuentes_avance`, `api/R/monitoreo_sync_fuentes.R`). Hay que elegir en el menú de Actualizar la hoja del universo (o "Las hojas de Sheets" o "Traer todo de nuevo"). Vale igual para DCI: su hoja "Universo DCI (contactos por correo)" |
| 14 | Unidad académica de DCI en nombres legibles | Columna F del Sheets de DCI | Hecho el 02/12 con visto bueno de Gonzalo: los 15 valores en mayúsculas y abreviados ("CIENCIAS Y ARTES DE LA COMUN.", "EDUCACION") pasaron a la forma que ya usa el Sheets de Acreditación ("Ciencias y Artes de la Comunicación", "Educación"). Mismos conteos por categoría antes y después; Acreditación no se tocó. Se ve en la app con el próximo Actualizar |
| 15 | Salidas y el PDF omiten un corte con aviso sin decir por qué: Administrativos simplemente no aparece | Hecho el 02/12 (Gonzalo eligió la opción B): Salidas muestra "Fuera del informe." con el aviso de cada corte sin tabla (`cortesFueraDelInforme`, `OpcionDeSegmentos.tsx`), con prueba vitest. Sin captura en pantalla |
| 17 | Siglas en las dependencias | Columna Dependencia de los dos Sheets y la tabla de dependencias | Hecho el 02/12 con visto bueno de Gonzalo: 33 de las 87 llevan la sigla oficial de la base de personal, por ejemplo "Instituto de Analítica Social e Inteligencia Estratégica (PULSO)" y "Dirección de Tecnología de la Información (DTI)". Se ve en el próximo Actualizar que traiga las hojas |
| 18 | Tokens del universo de DCI que no coincidían con el enlace del correo | Sheets "Universo DCI Monitoreo"; respaldo en "Trabajo de campo/Correo/Contactos/Universo DCI Monitoreo antes de corregir tokens_02.12.2026.csv" | Hecho el 02/12 con visto bueno de Gonzalo. Causas: 35 personas estaban en Egresados y en otro público con el mismo correo (la base de egresados es de DCI, no de Acreditación), y Mailchimp guardaba un solo enlace, el de egresado; y 3 destinatarios de las pruebas (Gonzalo y Gabriela entre ellos) conservaban el token de prueba. Se borró la fila de Egresados de los 35 (quedan en su otro público, decisión de Gonzalo) y su fila tomó el token del enlace, salvo 1 que respondió con el del otro público; los 3 de prueba tomaron el token de su enlace. Resultado: 54,667 filas, sin correos ni tokens repetidos, y las 1,875 respuestas de Kobo cruzan. Pendiente: los tokens de las campañas guardados en el `.pulso` (contactos) siguen con el valor viejo para esas 37 personas: no usar "Cargar audiencia" de la app para recordatorios |
| 13 | El aviso "La columna X ya no está en el marco" también sale cuando la columna aún no llegó | Hecho el 02/12: ahora dice "La columna X no está en el marco de P: falta en su hoja del universo o el Sheets no se ha vuelto a leer." (`monitoreo_segmentos_cortes`), con prueba |
| 16 | Que Actualizar relea el universo cuando cambia (opción B, elegida por Gonzalo el 02/12) | Hecho en código, sin probar en la app: en modo avance, fuera de telefónico y aulas, el endpoint suma las hojas de universo y barrido que cambiaron (`monitoreo_fuentes_avance`, `.monitoreo_hojas_que_cambiaron` en `api/R/monitoreo_sync_fuentes.R`). Pregunta a Drive la fecha del archivo; si Drive no responde compara los títulos de cada pestaña con las columnas del corte (Gonzalo eligió "Drive y cabeceras"). Comprobado el 02/12: la API de Drive no está habilitada en el proyecto de Google de la conexión (781351648396), así que hoy decide por títulos. Con los Sheets reales relee solo `universo_dci` en DCI (1.6 s) y solo Administrativos en Acreditación (1.0 s). 21 pruebas nuevas, 7 de 8 bloques rojos contra HEAD; gate de área 289 pass; verificador aprobado. Falta: reinstalar el paquete (el job usa el instalado) y un Actualizar real |
