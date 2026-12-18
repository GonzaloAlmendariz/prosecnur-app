# Documentación de Prosecnur

Esta es la entrada única a la documentación mantenida en `docs/`. El índice
distingue contratos vigentes, referencias de dominio, planes y evidencia para
evitar que un plan de trabajo o una auditoría fechada se interpreten como norma.

## Cómo interpretar la documentación

Cuando dos documentos parezcan discrepar, use este orden de precedencia:

1. El contrato ejecutable o metadato declarado como fuente única, como
   `api/DESCRIPTION` para la versión y
   `frontend/src/lib/modules.ts` para la navegación.
2. El [ADR aceptado](adrs/README.md) más reciente que gobierne el asunto.
3. La [arquitectura canónica](arquitectura-prosecnur.md).
4. La norma de dominio o de superficie aplicable.
5. El plan vigente, solo para ordenar la ejecución dentro de su alcance.
6. El baseline, auditoría o matriz QA, como evidencia observada y fechada.
7. El tutorial, prompt reutilizable o documento histórico.

Los planes y los informes de QA no crean por sí mismos contratos de producto.
Antes de seguir uno, revise el estado y la fecha que declara en su cabecera.

## Empiece aquí

| Necesidad | Entrada | Autoridad |
| --- | --- | --- |
| Entender el sistema | [Arquitectura de Prosecnur](arquitectura-prosecnur.md) | Canónica |
| Consultar una decisión | [Registro de ADR](adrs/README.md) | Canónica para decisiones aceptadas |
| Reparar o cambiar código | [Loops de reparación](loops-reparacion.md) | Protocolo de trabajo |
| Entender los agentes y adaptadores | [Agentic OS](agentic-os.md) | Contrato de operación agentic |
| Construir o revisar una superficie | [Gramática de layout](ui-layout-grammar.md) | Norma de superficie |
| Ejecutar la auditoría integral | [Auditoría canónica](auditoria-canonica.md) | Guía operativa |
| Revisar calidad y deuda | [Índice de QA](qa/README.md) | Evidencia y baselines |

## Arquitectura y contratos

- [Arquitectura canónica de Prosecnur](arquitectura-prosecnur.md): límites,
  módulos y características arquitectónicas del producto.
- [Arquitectura multibase](arquitectura-multi-base.md): modelos de convivencia
  entre bases, perfiles y hermanos independientes.
- [Registro de decisiones arquitectónicas](adrs/README.md): estados y enlaces a
  todos los ADR. Los ADR propuestos todavía no alteran el contrato.
- [Agentic OS](agentic-os.md): compatibilidad Claude–Codex, manifiesto y
  adaptadores generados.
- [Grafo del Agentic OS](sistema/agentic/README.md): las 16 skills, 13 agentes
  y 8 ramas de enrutamiento, generadas desde el manifiesto canónico.
- [Loops de reparación](loops-reparacion.md): protocolo de alcance, iteración,
  evidencia y parada.
- [Gramática de layout](ui-layout-grammar.md): jerarquía y contrato de las
  superficies de la aplicación.
- [Índice de direcciones](sistema/direcciones/README.md): cada dirección del
  contrato de navegación con su sello, qué documento la gobierna y si la bóveda
  de producto la documentaba. Lo generaba `make vaults-index`, retirado el
  1/11/2026 con la bóveda de producto: queda como foto de esa fecha.

## Referencias por dominio

### Diseño del estudio y muestra

- [Tipos de estudio 2024–2026](tipos-estudio-2024-2026.md): familias y ruta del
  evaluador de muestra; remite a los catálogos ejecutables canónicos.
- [Recorrido de Cálculo de muestra](calc-muestra-recorrido-spec.md): recorrido y
  comportamiento esperado del módulo.
- [Copys metodológicos de Cálculo de muestra](calc-muestra-copys-metodologicos.md):
  vocabulario y explicaciones metodológicas.

### Formularios

- [Vista «Filtros de opciones»](vista-filtros-opciones-spec.md): especificación
  original de la vista; contraste su estado declarado con el producto actual.

### Hojas de ruta

- [Detalle de cartografía](hojas-ruta-cartografia-detalle.md): fuentes,
  transformación y uso de cartografía.
- [Pendientes operativos](hojas-ruta-pendientes.md): estado aplicado y pendientes
  residuales; no reemplaza un ADR.

### Recopiladores

- [Plan de Recopiladores](plan-recopiladores-2026-07.md): alcance y olas del
  despliegue de recolección. Su contrato arquitectónico está en el ADR enlazado
  desde el propio plan.

### Monitoreo

- [Monitoreo digital](monitoreo-digital.md): referencia funcional y técnica del
  módulo.
- [Publicación web](deploy-web.md): operación de Dashboard y salidas vigentes de
  Monitoreo; ante conflicto prevalecen los ADR aceptados.
- [Lecciones de Acreditación](lecciones-monitoreo-2026-07.md): retrospectiva
  fechada para revisar otros perfiles, no norma independiente.
- [Protocolo de pulido estético](prompt-pulido-monitoreo.md): prompt operativo
  para iterar sobre las superficies de Monitoreo; su registro de avance es
  evidencia fechada, no contrato de producto.

### Entregables

- [Preview de PowerPoint](pptx-preview-renderer.md): renderer y flujo de vista
  previa de presentaciones.
- [Documentación de PDF](pdf/README.md): sistema de diseño y briefs de trabajo.

## Operación y ciclo de vida

- [Auditoría canónica](auditoria-canonica.md): comandos y recorrido de auditoría
  reproducible.
- [Publicación web](deploy-web.md): despliegue del Dashboard como artefacto
  público controlado.
- [Versiones de la aplicación](versiones-app.md): historial de cortes; la fuente
  única de la versión actual es `api/DESCRIPTION`.
- [Identidad de versión y canales de distribución](adrs/0048-identidad-version-y-canales-distribucion.md):
  decisión aceptada que separa preview interno y stable fail-closed.
- [Deuda estructural del pipeline](deuda-estructural-pipeline-2026-07.md):
  constancia fechada de deuda diferida, no descripción del estado actual.

## Planes de trabajo

Los siguientes documentos gobiernan ejecución dentro del alcance y estado que
ellos mismos declaran. No tienen precedencia sobre contratos ejecutables, ADR o
arquitectura canónica.

### Planes de dominio y mejora

- [GOAL de Cálculo de muestra con paridad de aulas](qa/goal-calc-muestra-paridad-aulas-2026-09-23.md):
  loop de septiembre 2026 — tablero E0–E10, lo que cambió y las decisiones
  pendientes de Gonzalo.
- [Research metodológico del motor general de Cálculo de muestra](qa/research-calc-muestra-robustez-2026-09-23.md):
  28 reglas contra Cochran, Kish, Lohr y Tillé con lo que hacía el motor
  (loop de septiembre 2026); con su [Monte Carlo del sorteo](qa/montecarlo-muestra-general-2026-09-24.md)
  y la [regresión de aulas sobre hsvg2026](qa/regresion-aulas-hsvg2026-2026-09-24.md).
- [GOAL de Cálculo de muestra desde el segundo sorteo](qa/goal-calc-muestra-ult2-2026-08-28.md):
  el módulo mirado sobre HSVG26ULT2 — la cadena del marco (1.632 → 1.573 →
  1.392), el criterio «Aula asignada» y el barrido estético de las 21 pestañas.
- [GOAL v2 de Cálculo de muestra](qa/goal-loop-calc-muestra-v2-2026-08-01.md):
  loop permanente vigente, ledger y cola de lotes del módulo.
- [GOAL de la superficie de Cálculo de muestra](qa/goal-loop-calc-muestra-frontend-2026-08-02.md):
  loop de la superficie del módulo, con su cola de lotes y transversales.
- [GOAL de la matriz y los criterios de curso-horario](qa/goal-loop-matriz-criterios-2026-08-03.md):
  serie G; la matriz de cascada, las tarjetas de criterio y el recorrido vivo.
- [GOAL del motor PPT/Word de Gráficos](qa/goal-loop-motor-ppt-2026-08-03.md):
  auditoría total e indefinida del motor de reportes; bitácora B y cola viva.
- [GOAL multibase de Gráficos](qa/goal-loop-graficos-multibase-2026-08-03.md):
  la superficie declara de qué base habla; cobertura y validación por base.
- [GOAL del radar entre públicos](qa/goal-loop-radar-multibase-2026-08-06.md):
  el radar compara públicos y el analista declara el indicador; forma, color y
  reparto del alto del mazo derivado de la matriz.
- [GOAL de expansión del catálogo y UI de Gráficos](qa/goal-loop-expansion-graficos-ui-2026-08-08.md):
  loop sucesor para introducir nuevos tipos con verdad metodológica, contrato
  vertical y mejora continua de la experiencia de autoría.
- [GOAL de la interfaz de Gráficos](qa/goal-loop-graficos-ui-honesta-2026-08-10.md):
  loop indefinido para que la interfaz sea honesta, se deje encontrar y explique
  su capa, sin cambiar cómo se hace lo que ya funciona.
  [Prompt](qa/prompt-goal-loop-graficos-ui-honesta.md).
- [Registro del motor de gráficos](qa/registro-motor-graficos-2026-08-10.md):
  estado consolidado de errores resueltos, persistentes y pendientes, y cuánto
  del formato del deck 2021 alcanza al analista sin escribir R.
- [Validación contra el deck de acreditación 2021](qa/validacion-deck-acreditacion-2021.md):
  medición rasgo a rasgo de los cuatro tipos de lámina contra la vara de la casa.
- [Checklist de readiness con marcas anidadas](qa/checklist-readiness-anidada-2026-09-25.md):
  por qué la readiness lee todas las marcas y una superficie terminal publica
  `vacio:<motivo>` en vez de quedarse en false.
- [GOAL del formulario en papel (réplica de Ser Adolescente)](qa/goal-formulario-replica-ser-adolescente-2026-09-24.md):
  loop para que el motor produzca el instrumento sin retoques a mano.
- [Checklist de `respondent_id` y decimales de Frecuencias](qa/checklist-respondent-id-decimales-2026-08-14.md):
  las tres barreras que dejaban el identificador de caso fuera de la BBDD y
  hasta dónde se decidió llevar la metadata de SurveyMonkey.
- [Checklist de cifra destacada, media y rango y menús laterales](qa/checklist-cifra-media-rango-menus-2026-10-15.md):
  pedidos de la tanda posterior al revamp de Gráficos.
- [Checklist de la UI de reglas del editor de Formularios (corte 0.9.4)](qa/checklist-ui-reglas-editor-formularios-0-9-4-2026-10-16.md):
  lo que falta pulir en Visibilidad, Validación y Restricciones, por confirmar con Gonzalo.
- [Checklist de la matriz de armonización de HSyVbG](qa/checklist-matriz-armonizacion-hsyvbg-2026-10-21.md): lo que la matriz de Ulises destapó en el comparativo (filas de misma escala, dummies, sello del instrumento) y su estado.
- [Checklist del estudio de láminas de síntesis](qa/checklist-estudio-laminas-sintesis-2026-11-07.md): selector por intención, reglas de preguntas, láminas de resumen y mazo del resumen ejecutivo, con su estado.
- [Checklist del isotipo «Trenza»](qa/checklist-isotipo-trenza-2026-11-07.md): el paso del isotipo nuevo a vector y a la app (ADR 0132), con lo hecho y lo pendiente (manual de identidad, build empaquetado, QA con proyecto).
- [Checklist de cierre del revamp de Monitoreo](qa/checklist-cierre-revamp-monitoreo-2026-12-06.md): hallazgos del recorrido de los cuatro modos y pendientes heredados, con su estado.
- [Checklist de Monitoreo, ítems 137 a 139](qa/checklist-monitoreo-control-2026-12-09.md): zonas de clic en Control, aviso de base en Excel en Supervisión y avance por semana en el PDF.
- [Checklist del revamp visual de Material de campo](qa/checklist-revamp-material-campo-2026-12-08.md): hallazgos del recorrido de las cinco formas de campaña, la segunda pasada y su estado.
- [Checklist del flujo entre módulos](qa/checklist-flujo-entre-modulos-2026-12-09.md): recorrido de estudios telefónico, territorial, de aulas y multiactor de la Ficha al Dashboard, con lo arreglado, lo derivado y lo que decide Gonzalo.
- [Checklist de Material de campo en profundidad](qa/checklist-material-campo-profundidad-2026-12-09.md): mejoras de funciones, estética e identidad del módulo y la validación de los flujos de la guía, con su estado.
- [Checklist de campañas territoriales y de aulas](qa/checklist-campanas-territorial-aulas-2026-12-09.md): rediseño de las campañas territorial, por manzanas y de aulas (impreso real, credenciales, vista previa de plantillas), con su estado.
- [Checklist de evaluación funcional del Dashboard](qa/checklist-dashboard-evaluacion-funcional-2026-12-09.md): estado de cada función del módulo, mejoras aplicadas y decisiones pendientes.
- [Checklist de pulido de la interfaz del Dashboard](qa/checklist-dashboard-pulido-ui-2026-12-17.md): hallazgos medidos pantalla por pantalla y su estado.
- [Checklist de buenas prácticas del Dashboard](qa/checklist-dashboard-buenas-practicas-2026-12-17.md): prácticas de tableros comparadas con el módulo, revisión de buenas prácticas y orden de partida.
- [Checklist de Recorridos y Dashboard sin fusión](qa/checklist-recorridos-dashboard-integracion-2026-12-17.md): sección propia de Recorridos, puertas entre los dos y lo que no cambia.
- [Checklist del envío por Mailchimp con Kobo](qa/checklist-correo-mailchimp-kobo-2026-12-09.md): tropiezos del recorrido de un analista nuevo, dónde vive cada arreglo y lo que falta probar con cuentas reales.
- [Checklist de la revisión visual de Procesamiento](qa/checklist-revision-visual-procesamiento-2026-12-08.md): hallazgos del recorrido de Carga a Gráficos del 2026-12-08, con su estado.
- [Checklist de la evaluación funcional de Hojas de ruta y Cálculo de muestra](qa/checklist-evaluacion-hojas-calc-muestra-2026-12-09.md): fórmulas cotejadas, defectos arreglados y decisiones del 2026-12-09, con su estado.
- [Checklist de identidad visual y flujos entre módulos](qa/checklist-identidad-transversal-2026-12-09.md): lo común a los cinco módulos de la capacitación (marco, cabeceras, cifras, fechas, guardado, saltos entre módulos y el Home), con lo derivado a cada módulo y su estado.
- [Checklist del revamp visual del módulo Formularios](qa/checklist-revamp-formularios-2026-10-16.md):
  revamp Linear/Airtable del editor (kit, pestañas Restricciones y Cálculos, lectura humana de reglas, Editor XLSForm),
  verificado sobre los seis formularios tipo del corpus.
- [Checklist de Identidad, Estilo del informe, índice y paletas de Gráficos](qa/checklist-graficos-identidad-estilo-2026-10-11.md):
  comentarios del 2026-10-11 sobre Identidad, texto de la base, subcapítulos del índice y paletas.
- [Checklist de códigos de respuesta en imports SurveyMonkey por API](qa/checklist-codificacion-sm-2026-10-11.md):
  por qué los mapas del editor invertían categorías al importar por API y cómo el
  instrumento adopta el orden del editor antes de codificar.
- [Checklist de los criterios de curso-horario y su nivel global](qa/checklist-criterios-ch-dos-niveles-2026-08-25.md):
  por qué la pestaña apilaba dos superficies de criterios, qué se midió antes de
  retirar la global y las capacidades que hubo que reubicar.
- [Checklist del criterio de nivel que vaciaba el marco](qa/checklist-nivel-curso-vacia-marco-2026-08-25.md):
  por qué mapear la facultad a mano dejaba el marco en 0 de 5.269, y la decisión
  sobre qué significa una facultad sin tramo declarado.
- [Checklist del lobby de proyectos y varios abiertos](qa/checklist-lobby-multiproyecto-2026-12-01.md):
  las doce indicaciones del ADR 0154, cómo se comprobó cada una y lo que falta probar en un build empaquetado.
- [Checklist del armador por piezas de Restricciones y Cálculos](qa/checklist-armador-piezas-2026-12-03.md):
  la brújula del armador, los casos clásicos de restricción y cálculo, y cómo se verificó cada pieza.
- [Checklist del banco de listas típicas y territoriales](qa/checklist-banco-listas-2026-12-03.md):
  escalas, países, ubigeos del Perú y la cascada departamento, provincia y distrito, con cómo se comprobó cada uno.
- [Checklist de la capacitación del editor de formularios](qa/checklist-capacitacion-formularios-2026-12-03.md):
  lo que se ajustó en la app para la sesión del 4 de diciembre y su estado.
- [Checklist de la reestructura de la capacitación](qa/checklist-capacitacion-reestructura-2026-12-04.md):
  la presentación por pestañas, con la encuesta que crece durante la sesión y el cierre en Probar formulario.
- [Checklist de coherencia entre módulos](qa/checklist-coherencia-modulos-2026-12-08.md):
  margen único de la app, Home, un nombre por módulo y lo derivado a cada módulo, con cómo se midió.
- [Checklist de tipografía, tablas, bordes y diálogos](qa/checklist-tipografia-tablas-bordes-2026-12-09.md):
  roles de texto, radios de token, contraste, zonas de clic y diálogos del kit, con la medición antes y después.
- [Checklist de elegancia de botones y controles](qa/checklist-elegancia-controles-2026-12-18.md):
  controles planos, deshabilitado que se distingue, foco en el tono del módulo y presión, con la medición antes y después.
- [Checklist de los distritos rurales, fase 1](qa/checklist-distritos-rurales-fase1-2026-12-03.md):
  la cartografía de distritos fuera de las ciudades del atlas y lo que falta.
- [Checklist de la muestra rural, fase 2](qa/checklist-muestra-rural-fase2-2026-12-09.md):
  la muestra rural por centros poblados del ADR 0158, la población del Censo 2017 y lo que falta.
- [Checklist de la duración activa con el registro de auditoría](qa/checklist-duracion-activa-auditoria-2026-12-04.md):
  la duración sin pausas y el tiempo por sección para las encuestas de Kobo que llevan la fila `audit`.
- [Checklist de la interfaz de Recorridos](qa/checklist-recorridos-interfaz-2026-12-17.md):
  formato del recorrido con estilos, paletas y patrón en el panel del armado, estilo de partida y revisión del guion.
- [El XLSForm final ignora los overrides en `label::es`](qa/bug-xlsform-final-label-es-sin-overrides.md):
  defecto abierto; el instrumento exportado se contradice con la base de datos.
- [Prompt del loop de la superficie](qa/prompt-goal-loop-calc-muestra-frontend.md).
- [Prompt del loop de Cálculo de muestra](qa/prompt-goal-loop-calc-muestra.md).
- [Prompt del loop del motor PPT](qa/prompt-goal-loop-motor-ppt.md).
- [Fuentes legibles de Monitoreo](plan-fuentes-legibles-2026-07.md).
- [Monitoreo de acreditación](plan-monitoreo-acreditacion-2026-07.md).
- [Monitoreo telefónico](plan-monitoreo-telefonico-2026-07.md).
- [Optimización de performance](plan-optimizacion-perf-2026-07.md).
- [Recopiladores](plan-recopiladores-2026-07.md).
- [Saneamiento del repositorio](plan-saneamiento-repo-2026-07.md).
- [Loop de bóvedas](plan-vaults-2026-07.md) (retirado el 1/11/2026): la bóveda
  de producto en Obsidian, esta documentación y la costura entre ambas.

### Suite de revamp visual

Empiece por el [índice y arbitraje de la suite](plan-revamp-ui-2026-07-INDICE.md).
Las piezas se conservan para trazabilidad, incluso cuando el índice las marca
como reemplazadas o parcialmente aplicables:

- [Plan continuo de armonía y espaciado](plan-armonia-espaciado-2026-07.md).
- [Plan base](plan-revamp-ui-2026-07.md).
- [Guía de sidebar](plan-revamp-ui-2026-07-guia-sidebar.md).
- [Indicación 2](plan-revamp-ui-2026-07-indicacion-2.md).
- [Indicación 3](plan-revamp-ui-2026-07-indicacion-3.md).
- [Indicación 4](plan-revamp-ui-2026-07-indicacion-4.md).
- [Indicación 5](plan-revamp-ui-2026-07-indicacion-5.md).

## Calidad y evidencia

El [índice de QA](qa/README.md) separa baselines, auditorías, matrices, planes y
registros de reparación para Carga, Monitoreo y operación del repositorio.
Ninguno debe leerse como contrato normativo salvo que otra fuente canónica lo
declare explícitamente.

## Capacitación

El [índice de capacitación](capacitacion/README.md) distingue fuentes editables,
guías, estilos y artefactos HTML generados.

## Convenciones para documentos nuevos

- Enlace el documento desde esta portada o desde la portada temática apropiada.
- Declare tipo, estado, fecha y autoridad; añada `superseded_by` si fue
  reemplazado.
- Use nombres en minúsculas, palabras separadas por guiones y fechas
  `YYYY-MM-DD` cuando la fecha forme parte del nombre.
- Use enlaces relativos al repositorio; no registre rutas absolutas de equipos o
  datos de cliente.
- Mantenga las fuentes editables separadas de los artefactos generados.
