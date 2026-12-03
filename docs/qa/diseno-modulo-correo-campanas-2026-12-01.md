# Rediseño del módulo de correo: decisiones y estructura propuesta

Tipo: Diseño de funcionalidad
Estado: Vigente
Fecha: 2026-12-01
Autoridad: Pedido de Gonzalo; sólo él da por terminado un ítem

Versión del 01.12.2026

## Origen

Sale del primer campo grande hecho de punta a punta con el módulo: DCI (encuesta de medios, 5 públicos y 54,702 contactos), en paralelo con los recordatorios de Acreditación Institucional sobre la misma audiencia de Mailchimp. Criterio de Gonzalo: todo lo que en ese campo se hizo a mano o con scripts debe hacerlo la app.

Lo que se hizo fuera de la app:

| # | Qué | Cómo se resolvió |
|---|---|---|
| 1 | Armar las listas por público desde las bases, deduplicar entre públicos y asignar trato | Scripts de Python sobre las bases de envío de Acreditación y la base de egresados |
| 2 | Crear cuatro campañas casi iguales (tú y usted) | Funciones de la app llamadas desde un script; "Duplicar" está escondido |
| 3 | Probar el correo con nombre y enlace reales | Envíos reales a un segmento del equipo; la prueba de Mailchimp muestra "Test First Name" |
| 4 | Respetar el tope de 50,000 contactos de una audiencia compartida | Rotación a mano: archivar, cargar, enviar, archivar; foto de activos para reactivar después |
| 5 | Subir la audiencia | La app sube contacto por contacto: 80 min para 25,000 |
| 6 | Remitente y respuesta | Se escriben al crear cada borrador; no quedan en la campaña |
| 7 | HTML para que el cliente apruebe | Se generó aparte y salió con tildes rotas en otros visores |
| 8 | Universo de Monitoreo | Sheets armado desde los contactos y fuentes de Kobo configuradas por script |
| 9 | Recordatorios | Actualizar quién respondió, reactivar solo a quienes faltan y volver a archivar, coordinado entre sesiones |
| 10 | Convivir con otro estudio | Etiquetas con el mismo nombre, campos compartidos y reglas propias (siempre reciben, grupo de control) |
| 11 | Revisar los datos a la fecha | Script que cruza respuestas con contactos, avance contra la meta y clics contra completas |

## Decisiones de Gonzalo (01.12.2026)

| Tema | Decisión |
|---|---|
| Unidad de trabajo | Una campaña por público (como hoy), con duplicar y aplicar a hermanas a la vista |
| Quién envía | La app prepara el borrador en Mailchimp; el analista envía desde Mailchimp |
| Tope de contactos | La app muestra el conteo y el impacto de cada carga de forma gráfica; el analista decide. Los envíos masivos como Acreditación son excepción |
| Alcance del prototipo | Todo el flujo |
| Contactos | Un padrón del proyecto; cada campaña toma su público. Vive dentro de Correo y Monitoreo lo usa como universo |
| Pruebas | Lista de prueba del equipo que recibe un envío real con sus datos personalizados |
| Aprobación del cliente | HTML como archivo para mostrar y correo de prueba al cliente |
| Plataformas | Kobo y SurveyMonkey, con enlace personal |
| Recordatorios | Calendario por campaña: invitación y recordatorios planificados al inicio; la app prepara cada uno sin quienes respondieron |
| Seguimiento | Embudo por público y llegada de respuestas por día y hora. Revisado el mismo día: va en Monitoreo, no en Material de campo |
| Reglas de destinatarios | Siempre reciben, grupo de control sorteado, cruce con otros estudios activos |
| Respuestas de las personas al correo | Fuera del alcance |
| Orden de cada campaña | Por etapas, con el estado de cada etapa a la vista |
| Prototipo | Página interactiva con datos de DCI y Acreditación (anonimizados) |

## Alcance ampliado (01.12.2026)

Gonzalo corrigió el alcance: el rediseño es de todo Material de campo, no solo del correo, y el prototipo debe llevar la identidad de la app. Cada tipo parte de una fuente distinta, así que no hay un padrón común:

| Tipo | De dónde sale quién o qué se trabaja |
|---|---|
| Aulas | Cursos-horario seleccionados en Cálculo de muestra |
| Telefónica | Excel con números de teléfono |
| Correo | Excel de contactos por público |
| Territorial | No hay padrón: manzanas y UMP de Hojas de ruta; el contacto se hace recorriendo la manzana |
| Supervisión | Respuestas del lote a supervisar |

Propuesta de secciones comunes y propias (pendiente de aprobación):

| Sección | Aulas | Territorial | Telefónica | Correo | Supervisión |
|---|---|---|---|---|---|
| Origen (común) | Cursos-horario de la muestra | Manzanas y UMP de Hojas de ruta | Excel de números | Excel por público, con trato y enlace | Respuestas del lote |
| Material (común) | Fichas con QR y catálogo | Ficha por UMP, hojas de zona, ruteo y consolidados | Plantilla de barrido | Correo | Columnas a supervisar |
| Revisión (común) | Vista de fichas y paquetes | Vista de fichas y hojas | Prueba de la plantilla | Pruebas reales y aprobación del cliente | Vista del lote |
| Entrega (común) | Paquetes por aplicador y fecha | Paquetes y plan de campo | Asignación a operadores | Calendario de envíos | Base del lote al supervisor |
| Propias | Accesos (enlaces y QR por aula) | | | Audiencia de Mailchimp (a nivel del módulo) | |

Jerarquía (contrato de navegación v3): módulo, modo (el tipo de campaña), sección en la barra superior y pestaña en la barra lateral. Las cinco secciones comunes van en la barra superior; dentro de cada una, las pestañas de la barra lateral cambian según el tipo:

| Sección | Aulas | Territorial | Telefónica | Correo | Supervisión |
|---|---|---|---|---|---|
| Origen | Cursos-horario, De dónde sale | Manzanas y UMP | Casos, Calidad de números | Contactos, Reglas, Cruce con otros estudios | Lote |
| Material | Tipos de ficha, Editor | Ficha por UMP, Hoja de zona, Hoja de ruteo, Hoja de consolidados | Plantilla de barrido | Editor | Columnas |
| Revisión | Fichas, Paquetes | Fichas y hojas | Prueba de la plantilla | Lista de prueba, Aprobación del cliente | Vista del lote |
| Entrega | Paquetes, Plantillas del equipo, Traspaso a Monitoreo | Paquetes, Plan de campo, Traspaso a Monitoreo | Asignación a operadores, Traspaso a Monitoreo | Calendario de envíos, Traspaso a Monitoreo | Base del lote, Traspaso a Monitoreo |
| Accesos (solo aulas) | Canales, Vinculación | | | | |

Material de campo no tiene sección de Seguimiento: el avance, el control (quién respondió, insistencia, status de llamadas) y las metas son de Monitoreo, que ya tiene Insumos, Modelo, Control y Avance en cada modo. Material de campo produce y entrega; su pestaña Traspaso a Monitoreo deja listos el universo y las fuentes que Monitoreo lee en Insumos, lo que en DCI se hizo a mano. En correo, el Calendario de envíos usa el dato de quién respondió que calcula Monitoreo para armar cada recordatorio, y muestra el estado de entrega de cada envío (enviados y rebotes), no el avance.

A nivel del módulo, la barra superior tiene Campañas (la lista) y Audiencia de Mailchimp, que comparten todas las campañas de correo y los estudios de la cuenta.

## Estructura propuesta para el correo

Nivel del módulo (Correo):

- **Padrón**: bases cargadas, públicos, trato, duplicados entre públicos, reglas (siempre reciben, grupo de control, no contactar) y cruce con otros estudios activos. Alimenta a las campañas y a Monitoreo.
- **Campañas**: una tarjeta por público con su etapa actual y su avance; duplicar y aplicar a hermanas a la vista.
- **Audiencia de Mailchimp**: conteo contra el tope, qué estudio ocupa cuánto y el efecto previsto de cada carga; el analista decide qué archivar.

Etapas de cada campaña:

1. **Destinatarios**: su público del padrón, enlace personal (plataforma, formulario, campo del código) y reglas aplicadas.
2. **Correo**: el editor, con trato y remitente guardados en la campaña.
3. **Pruebas y aprobación**: envío real a la lista de prueba del equipo, correo de prueba al cliente y HTML para adjuntar.
4. **Calendario de envíos**: invitación y recordatorios con fecha, asunto y texto; cada uno muestra destinatarios previstos y efecto en el tope antes de preparar el borrador.
5. **Traspaso a Monitoreo**: deja listos el universo y las fuentes; el embudo, quién respondió y la llegada por día y hora se ven en Monitoreo.

## Prototipo de Material de campo (01.12.2026, versión 22)

El prototipo interactivo con los cuatro tipos, con correo sobre datos de DCI y Acreditación, está en un artefacto privado de Gonzalo. Lo que fijó, con las correcciones de Gonzalo y lo que se verificó en el Drive de Pulso y en el código:

| Tema | Decisión |
|---|---|
| Jerarquía | Sección en la barra superior (Origen, Material, Revisión cuando aporta, Entrega, Supervisión en telefónica, Accesos en aulas) y pestaña en la barra lateral de íconos. No hay barra de módulo con Campañas y Audiencia. |
| Identidad | Valores de la app: barra de campaña de una fila, rail de 56 px, switch para lo dicotómico, slider, paneles y tablas del kit. Todo el ancho. |
| Telefónica, Origen | Casos (formato para descargar, llenar y subir), Status del barrido (los 14 de ACNUR PDM con su clase y definición) y Operadores (solo nombre). |
| Telefónica, Material | Libro de barrido con las hojas Barrido, Información (fecha de campo, enlace, más información, definición de cada status y speech de WhatsApp) e Incidencias, en ese orden, como el libro real de ACNUR PDM. Las metas y el avance no van en el libro: son de Monitoreo. Cola real: Responsable, Status, Teléfono de la encuesta, Intentos, Fecha, Observación. Sin columnas de cita: se usa "Contactar después" y la hora va en Observación. Sin "Reemplaza a". |
| Telefónica, Entrega | Operadores por cuota (sin "equipos") y carga de 0.1 a 2; reparto por selección aleatoria proporcional dentro de cada cuota, con semilla. Sin sección Revisión. |
| Supervisión | Sección de la campaña telefónica, después de Entrega. Cortes de supervisión en cronograma, siempre con fechas. Qué casos entran lo decide Monitoreo (30 % de las efectivas por operador, mínimo 1, más los sospechosos). Base del supervisor con Responsable, Status, Intentos y Fecha de la supervisión y Status final. |
| Bases y Drive | Material genera el libro de barrido y las bases de supervisión y las sube a Drive; Monitoreo las toma de Material sin conectarlas a mano y solo conecta la plataforma (Kobo). |
| Aulas | Origen de la lista como recorrido Cálculo de muestra, Material, Monitoreo, con huella, cambios y re-sembrado. Fichas reales dibujadas. Sin paquetes por aplicador. |
| Territorial | Hojas reales (ficha de dos caras, zona, ruteo, consolidados) y códigos de resultado reales (1, 4, 6, 7, 8 fijos; 2, 3, 5, 99 editables). |
| Correo | Calendario de envíos como calendario, con los envíos de otros estudios en la misma audiencia; editor con Bloques, Identidad, Personas, Envíos y Revisión; reglas con switches. |
| Correo, lo que hizo Acreditación | Cronograma de envíos del estudio en el formato que se envía al cliente (fases, semanas, días; verde a todos, azul refuerzo a los públicos con menor avance, gris calendario académico), con recordatorios que se agregan y se mueven sin tope fijo; prueba de horario mañana y tarde con semilla; grupo de control con semilla y a quién aplica; exclusiones con motivo y personas en varios públicos con "También figura en"; CSV de importación por público; cada recordatorio sale sin quienes tienen la etiqueta "Respondió". |
| Territorial, lo que hizo Ser Adolescente y ACNUR Acogida | Hoja de ruteo y de consolidados con el mismo recuadro de resultados; la de consolidados se cierra con la firma del supervisor; ficha con encuestador, supervisor de mesa y de campo; juego para imprimir con su LEEME; en cuotas, cada celda es exigible. |
| Traspaso | Igual en los cuatro tipos: qué recibe Monitoreo, cómo le llega, dónde lo lee y su estado, más lo que Monitoreo conecta por su cuenta. |

Pendiente: la variante territorial por cuotas (hoja de conteo por zona) y la aprobación de Gonzalo del prototipo como especificación.
