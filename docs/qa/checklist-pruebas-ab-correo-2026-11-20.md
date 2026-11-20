# Checklist: Material de campo › Correo, flujo de respuesta y pruebas A/B de recordatorios (2026-11-20)

Tipo: Checklist QA fechado
Estado: En curso
Fecha: 2026-11-20
Autoridad: Evidencia de la ejecución que documenta; no reemplaza contratos ejecutables ni ADR aceptados

Pedido relevado desde la sesión de Acreditación Institucional PUCP 2026 y ampliado por Gonzalo el 2026-11-20
("comparar la naturaleza o flujo de respuesta de los envíos de forma general para cualquier campaña"). Rama 1 y
Rama 3. Sólo Gonzalo da este checklist por terminado. Parte de lo construido el 2026-11-11
(`checklist-material-campo-correos-ab-2026-11-11.md`): sección Seguimiento con Prueba de horarios y Correo personal.

## Diseño aprobado (2026-11-20)

- Se amplía Seguimiento (sin sección nueva). Pestaña nueva "Flujo de respuesta" antes de las dos pruebas.
- Persona = token del enlace personal, leído del campo de combinación del reporte "sent-to" de Mailchimp (la llave
  de Monitoreo). La medición no guarda correos: guarda por persona quién recibió cada campaña, la hora de sus clics
  en el enlace de la encuesta y por qué dirección llegó (institucional o personal). Vive en `files/contactos/`
  (ADR 0112); la configuración (campañas, series, recordatorios, corte) en `state.rds`.
- Brazo por campaña, no por grupo: cada recordatorio registra las campañas de Mailchimp de cada brazo.
- Cifra principal a 24 h, secundaria a 2 h, contadas desde la hora real de envío de cada campaña.
- Denominador: quienes figuran en el "sent-to" de las campañas del brazo, sin quienes ya habían completado antes
  del envío. Comparación con Cochran-Mantel-Haenszel por público; con un solo público, prueba exacta de Fisher.
- Atribución de una completa: el último clic de esa persona en el enlace (en cualquiera de sus direcciones) antes de
  completar; sin clic, la última campaña recibida, rotulada "sin clic registrado".
- Conclusiones del PDF armadas por el motor con reglas fijas.

## Ítems

| # | Indicación | Dónde vive | Estado |
|---|---|---|---|
| 1 | Diseño de la prueba en la app: asignación con semilla por persona, estratificada por público, brazos fijos; hora (A contra B, con cruce) y canal (80/20); guardado en el `.pulso` | ya existía (`collection_mail_prueba_horario.R`, `collection_mail_correo_personal.R`); nuevo: importar asignación (`collection_mail_medicion_importar`) y recordatorios con campañas por brazo (`collection_mail_medicion_config`, `desde_plan`) | hecho; QA visual hecha el 20/11 (ver Evidencia). La cabecera ahora cuenta la asignación importada cuando no hubo asignación en la app |
| 2 | Medición por recordatorio: completas válidas con `id`, a 2 y 24 h desde la hora real de envío; denominador "sent-to" sin completas previas; CMH por público o Fisher; canal por último clic | `collection_mail_medicion_calculo.R` (`.mmed_recordatorio`, `.mmed_comparar`, `.mmed_atribuir`, `.mmed_canal`) + `collection_mail_medicion_lectura.R` | hecho y contrastado con lo real (ítem 5) |
| 3 | Flujo de respuesta general: cualquier conjunto de campañas agrupado en series (dirección, público, recordatorio, hora, día), con curva desde el envío, tiempo hasta completar, hora del día | `.mmed_serie`, `.mmed_series_rapidas`, `.mmed_hora_del_dia` + UI pestaña `flujo` | hecho; QA visual hecha con datos reales |
| 4 | PDF de resultados con estética Pulso: tarjeta por recordatorio, tabla por público, curva por hora del día, canal, flujo de respuesta, conclusiones | `collection_mail_medicion_informe.R` (`.mmed_pdf_render`), conclusiones en `.mmed_conclusiones` | hecho; render real de 7 páginas leído entero el 20/11 y corregido (ver Evidencia) |
| 5 | Reproducir con Acreditación Institucional 2026 (R1 a R8) y verificar R2, R3, R4, R5 y canal al 20/11 | scripts en la carpeta de notas (ver Traspaso) + render leído página por página | hecho: las cifras calzan (tabla de abajo, columna Obtenido) |
| 6 | UI en Material de campo › correo › Seguimiento, con contrato de superficie | `features/recopiladores/seguimiento/` + `src/api/mailMedicion.ts` | hecho; QA visual el 20/11 a 1440x1000 y 1024x600 con el .pulso de correos y la medición real sembrada: `ui-quick-check` ok=true, geometryIssues=0, geometryCoverageMisses=0, apiErrors=0 |
| 7 | Tests testthat del motor y cierre con `verificador` | `test-collection-mail-medicion.R` | hecho: `verificador` en verde el 20/11 (tsc exit 0; `make gate-front AREA=recopiladores` 2329 tests; `make gate-area AREA=correos` 1557 pass; redacción y `--audit` sin hallazgos). Después se añadió el contrato del PDF (informe registrado en Entregables, PDF de varias páginas, 409 sin datos): 95 pass. Pendiente: test HTTP del router de la medición (hoy los tests llaman al engine) |

## Cifras a reproducir (Profesores y pregrado, 24 h)

| Recordatorio | Brazos | Esperado | Obtenido el 20/11 (`reproducir.R`, lectura de 69 campañas) |
|---|---|---|---|
| R2 | 12:30 p. m. contra 8:00 p. m. | 2.04 % y 2.57 % (p = 0.001) | 2.04 % (363 de 17 756) y 2.57 % (459 de 17 846), p = 0.001, CMH |
| R3 | 9:30 a. m. contra 8:00 p. m. | 2.21 % y 2.55 % (p = 0.046) | 2.21 % (365 de 16 524) y 2.55 % (421 de 16 529), p = 0.046 |
| R4 | 9:30 a. m. contra 8:00 p. m., grupos cruzados | 1.27 % y 1.37 % (p = 0.45) | 1.27 % (204 de 16 098) y 1.37 % (221 de 16 116), p = 0.45 |
| R5 | 7:30 a. m. contra 8:00 p. m. (viernes) | 1.42 % y 1.07 % (p = 0.02) | 1.42 % (151 de 10 640) y 1.07 % (113 de 10 589), p = 0.024 |
| Canal al 20/11 9:19 | 80 % contra 20 % | 2.33 % (211 de 9 074) y 1.81 % (41 de 2 269); 71 % por correo PUCP y 28 % por el personal | 2.33 % (211 de 9 074) y 1.81 % (41 de 2 269), p = 0.15; 72 % por correo PUCP (151) y 28 % por el personal (60). El 71 % esperado era 151/211 = 71.6 % truncado; el motor redondea |

## Evidencia

- `test-collection-mail-medicion.R`: 74 expectativas, 0 fallas (CMH contra `stats::mantelhaen.test`, Fisher con un
  público, razón de odds independiente del orden, base y ventanas, exclusiones, atribución, series, canal,
  conclusiones, asignación importada, ida y vuelta del almacén en el `.pulso`). El test de conclusiones destapó un
  defecto real (el recordatorio salía "no comparable" por un nombre duplicado en la lista) que se corrigió.
- `make gate-area AREA=correos GATE_ARGS='--patron "mail-medicion|mail-seguimiento|mail-contactos|mail-campaigns|entregables"'`:
  1743 pass, 0 fail, exit 0, con los contratos transversales (errores, namespace, secretos de jobs).
- Lectura real (solo GET): el token llega en el campo de combinación del enlace también en las campañas al correo
  personal (8 030 de 8 030 en 0968cbda9d). Catálogo: 75 campañas enviadas con su hora.
- PDF con datos sintéticos: 4 páginas leídas. Corregido en el render: tabla por público montada sobre la curva,
  subtítulo de la prueba de canal fuera de la página, conclusión que repetía el nombre de la serie, tarjeta que
  rozaba su borde.

- PDF real (20/11, 7 páginas, `pdftoppm -r 90`, leídas todas). Corregido sobre lo real: líneas de "En 2 horas" que se
  pisaban entre brazos y con la columna de diferencia (ahora en dos renglones); rótulo "R4 Administrativos, miércoles"
  cortado en la línea de horas (la columna de rótulos mide el más largo); punto doble en "Fuera de la comparación";
  "41 de 2 269" partido entre renglones (espacio duro en los miles); portada con 7 793 completas contra 7 738 del
  gráfico por hora (la portada ahora cuenta hasta el corte, como el gráfico). Con los datos sintéticos, antes:
  conclusiones repetidas en portada y al final (ahora una vez), "Cochran−Mantel−Haenszel" con signo menos (el
  dispositivo pdf() dibuja el guion ASCII como menos; entre letras va el guion blando), "pp" en la tarjeta (ahora
  "puntos"), la curva del flujo separada de su tabla, leyenda repetida en "Por dónde entraron", mediana en blanco y
  conclusión de grupos cruzados que restaba porcentajes redondeados (10.82 contra 10.83 de la tabla).
- Tests nuevos que se vieron en rojo con el código anterior: estado de la medición sin configurar (devolvía 500,
  `I(unlist(list()))` es `I(NULL)`), diferencia de grupos cruzados igual a `dif_pp`, completas de la portada hasta el
  corte, miles con espacio duro, cabecera con asignación importada (vitest).
- QA visual (20/11): pestañas vacías y con la medición real sembrada en una copia del .pulso de correos. Corregido:
  tabla "Comparación descriptiva" que escondía "Valor p" a 1024 (celdas de dos líneas, 680 px declarados); cabecera de
  Prueba de horarios que decía "Sin asignar" con 7 recordatorios comparados (y Correo personal igual) cuando la
  asignación vino de Importar asignación; contratos geométricos de chips, barras por hora, tarjetas por recordatorio
  y carga en Mailchimp. Queda fuera de esta unidad: la tabla de Correo personal (ya commiteada) esconde "Rechazados"
  tras scroll horizontal a 1024.

## Decisiones de Gonzalo (20/11)

| Decisión | Opciones | Estado |
|---|---|---|
| Tarjeta vieja "Efecto del correo personal" | aceptar su reemplazo por el bloque "Resultado" o volver a ponerla | decidido: se deja el reemplazo |
| `ResultadosDeHorarios.tsx` sin uso en la vista | borrarlo o conservarlo. Solo lo importaba `SeguimientoVista.test.tsx` | hecho: borrado a pedido de Gonzalo, con su test y `resultados`/`horizonte` del store (fbbb2fd3c) |
| "Ajustes de la lectura" enlazable | declarar el panel en `PANELES_POR_MODULO` o dejarlo con estado del store | hecho: `?panel=ajustes-lectura` (fbbb2fd3c) |
| Formato de miles | coma "9,074" o espacio "9 074" en pantalla y PDF | hecho: coma en los dos (1340ef964) |

## Informe en lenguaje llano (20/11, pedido de Gonzalo: "más fácil de entender")

Hecho en 1340ef964 y leído entero sobre el render real (7 páginas). La portada responde primero: "3 de 7"
recordatorios con una hora claramente mejor, el canal ("+0.52 puntos con correo personal; puede ser azar"), la base
(7,738 completas hasta el corte), una tabla con el resultado en palabras y las conclusiones. El valor p se lee como
"diferencia clara" o "puede ser azar"; la razón de odds y el nombre de la prueba salen del cuerpo y quedan en "Cómo
se midió", que explica puntos, valor p, quiénes cuentan y por qué 24 horas. Las conclusiones, que también ve la
pantalla, quedaron en frases cortas (los recordatorios sin diferencia en una sola línea; los grupos cruzados
explicados). Pendiente: test HTTP del router de la medición.

## Traspaso (2026-11-20, para continuar desde otra cuenta o sesión)

Nada está commiteado. Archivos de esta unidad (commitear solo estos, por nombre; hay otras sesiones en el árbol):

- Backend nuevo: `api/R/collection_mail_medicion.R`, `collection_mail_medicion_calculo.R`,
  `collection_mail_medicion_lectura.R`, `collection_mail_medicion_informe.R`, `router_recopiladores_medicion.R`,
  `api/tests/testthat/test-collection-mail-medicion.R`.
- Backend tocado: `collection_mail_contactos_pulso.R` (empaca y restaura `files/contactos/seguimiento/medicion.rds`),
  `project_pulso.R` (línea de `contactos_campanas` para no contar la medición como campaña), `errors_registry.R`
  (seis códigos `E_MAIL_MEDICION_*`), `entregables_catalogo.R` (`collection_mail_medicion_pdf`), `plumber_app.R`
  (monta `mount_recopiladores_medicion`).
- Frontend (lo escribió un agente; revisar antes de commitear): `frontend/src/api/mailMedicion.ts` y su test, y en
  `frontend/src/features/recopiladores/seguimiento/` los archivos nuevos (FlujoDeRespuesta, CampanasEnviadas,
  SeriesDeMedicion, ResultadosDeFlujo, CurvasAcumuladas, HistogramaPorHora, CampanasPorRecordatorio,
  MedicionDeHorarios, ResultadosPorRecordatorio, ResultadoDeCanal, ImportarAsignacion, AjustesDeMedicion,
  BarraDeMedicion, modeloMedicion, storeMedicion, medicion.css) y los existentes que modificó (SeguimientoShell,
  navegacionSeguimiento, PruebaDeHorarios, CorreoPersonal, CabeceraDeSeguimiento, enlacesDeSeguimiento,
  SeguimientoVista.test).
- Contrato de la API congelado (fuente para el frontend): `contrato-medicion-envios.md` en la carpeta de notas de
  la sesión de origen (`~/Library/Application Support/Claude/side-session-notes/local_42b24a60-57d2-48f6-a309-c3376ca83226/`).
- Scripts de reproducción (fuera del repo, con datos del cliente): en esa misma carpeta, `pruebas-ab-scripts/`:
  `leer.R` (lee de Mailchimp y SurveyMonkey las 69 campañas R1 a R8 y guarda `lectura.rds`, unos 25 minutos),
  `reproducir.R` (arma los recordatorios del protocolo, la asignación del 3/11, el sorteo 80/20, la prueba de canal
  desde el 13/11 7:30 con corte el 20/11 9:19 y dos series de Egresados, imprime las cifras y renderiza el PDF) y
  `render_sint.R` (PDF con los datos sintéticos de los tests). Ajustar en ellos la variable `OUT` a una carpeta
  propia; `leer.R` deja `lectura.rds` ahí y `reproducir.R` lo lee.

Lo que falta, en orden:

1. Correr `reproducir.R` sobre `lectura.rds` y comparar con la tabla "Cifras a reproducir". Si no calza, mirar
   primero: las campañas de cada brazo (el R2 incluye Administrativos; el R3 al R5 solo Profesores y pregrado), la
   exclusión de "Fuera de la prueba" (columna grupo), y que la atribución solo cuenta clics en el enlace de la
   encuesta (los scripts viejos contaban cualquier clic).
2. Abrir el PDF real página por página (`pdftoppm -png -r 110`) y corregir lo que se vea.
3. Revisar las decisiones que tomó el agente de UI al construir (anotadas, no aprobadas):
   - Correo personal ya no tiene la tarjeta "Efecto del correo personal" (endpoint viejo `/correo-personal/efecto`): la
     reemplaza el bloque "Resultado" de la medición. "Primer envío al correo personal" guarda en `canal.desde` y en
     `correo_personal.desde`.
   - Prueba de horarios ya no pide `/horario/resultados`; el paso 6 usa la medición nueva. `ResultadosDeHorarios.tsx`
     queda sin uso en la vista (no se borró: regla de doble confirmación) y en `store.ts` quedan `resultados` y
     `horizonte` sin uso.
   - "Ajustes de la lectura" abre con estado del store, no con `usePanelDireccionable`: para que sea enlazable hay que
     declarar el panel en `PANELES_POR_MODULO` de `lib/navegacion/manifiesto.ts`.
   - Miles con coma ("9,074"), como el resto de Seguimiento; el PDF usa espacio ("9 074"). Elegir uno.
   - La tabla de campañas usa un Switch por fila (el kit prohíbe casillas) y los brazos, chips con `aria-pressed`.
   - Tocó también `frontend/src/lib/modules.ts` (pestaña `flujo`), `modulesNavigation.test.ts` y
     `recopiladores/navegacion.test.ts`: van en el mismo commit.
4. QA visual de la UI: `pnpm -C frontend exec tsc --noEmit --pretty false`,
   `make gate-front AREA=recopiladores`, `node scripts/revisar-redaccion.mjs` sobre los archivos, y QA visual con
   `/ver-ui` en `/material-campo?modo=correo&seccion=seguimiento&pestana=flujo` a 1440x1000 y 1024x600 (contrato de
   superficie C1 a C4).
5. Agente `verificador` y commit por nombre de archivo (conventional commit en español).
