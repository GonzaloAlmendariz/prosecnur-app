# ADR 0161: Material de campo en cinco etapas iguales para todas las campañas

Estado: Aceptado

Fecha: 2026-12-10 (aprobado por Gonzalo el mismo día)

Modifica: [ADR 0155](0155-material-de-campo-segun-el-prototipo-aprobado.md) §1 (secciones por tipo). Mantiene
[ADR 0111](0111-material-de-campo-se-organiza-por-campanas-tipadas.md) (campañas tipadas) y
[ADR 0125](0125-material-arma-monitoreo-sigue.md) (Material arma, Monitoreo sigue).

## Contexto

En la capacitación del 10-12 el módulo resultó el más difícil de enseñar. El recorrido por la app (50 vistas con
los proyectos de prueba multiactor, telefónico, aulas y territorial) mostró que cada canal repartía sus acciones con
su propia lógica:

- En el correo, una misma acción vivía en varias secciones: los contactos en Origen, en el panel Personas del editor
  y en el paso 4 de Envío por Mailchimp; probar en el panel Revisión del editor, en Revisión y en el paso 6; medir en
  Seguimiento, en el Plan del estudio y en Monitoreo.
- La Lista de prueba (Revisión) pedía el remitente que se elige en Entrega.
- "Paquetes" estaba en Revisión en aulas y en Entrega en la territorial; "Status del barrido" en Origen; la
  telefónica no tenía Revisión.
- El Plan del estudio solo sabía de correos y los canales de cada público se declaraban en Monitoreo sin que
  Material lo dijera.

Diagnóstico completo: https://claude.ai/artifact/AZoQaHZWhyAN9Q3ffxtsu9

## Decisión

### 1. Toda campaña tiene las mismas cinco secciones

| Sección | Qué se hace |
|---|---|
| Preparación (`preparacion`) | A quién se llega, con qué material y en qué fechas |
| Revisión (`revision`) | Prueba interna, aprobación del cliente y comprobaciones antes de salir |
| Salida a campo (`salida`) | Lo que pone el operativo en marcha: borradores en Mailchimp, libro del barrido, paquetes, equipo asignado |
| Seguimiento (`seguimiento`) | Lo que Material todavía hace con el campo en marcha: quién respondió, cortes de supervisión, reemplazos |
| Cierre (`cierre`) | Traspaso a Monitoreo con su recibo |

Las pestañas de cada sección dependen del canal:

| Sección | Correo | Telefónica | Aulas | Territorial |
|---|---|---|---|---|
| Preparación | Contactos, Reglas, Editor, Envíos | Casos, Operadores, Status del barrido, Libro de barrido, Guion | Origen de la lista, Cursos-horario, Formulario, Enlaces por aula, Tipos de ficha, Editor | Origen de la muestra o Zonas y cuotas, las hojas, Códigos, Credenciales |
| Revisión | Lista de prueba, Aprobación del cliente | Comprobaciones | Fichas del lote | Material de una UMP |
| Salida a campo | Envío por Mailchimp | Asignación a operadores, Entrega al equipo | Paquetes, Plantillas del equipo | Plan de campo, Paquetes |
| Seguimiento | Quién respondió, Flujo de respuesta, Prueba de horarios, Correo personal | Cortes de supervisión, Base del supervisor | Fichas por actualizar, Aulas fuera de la muestra | Reemplazos puntuales |
| Cierre | Traspaso a Monitoreo | Traspaso a Monitoreo | Traspaso a Monitoreo | Traspaso a Monitoreo |

Una acción tiene un solo lugar. Lo que se repetía se quita de los otros lugares y deja un enlace al suyo.

### 2. Lo que es del estudio no vive dentro de una campaña

La portada del módulo es el Plan del estudio, con las campañas por público. Lo que sirve a todas las campañas se
abre desde ahí:

- Calendario: el cronograma de envíos del estudio y los envíos por ronda.
- Conexiones: Mailchimp (cuenta, audiencia y remitente) se configura una vez por estudio.
- Seguimiento de correos: las mismas cuatro pestañas del Seguimiento de una campaña de correo, para todo el
  estudio. Dentro de una campaña se ven con su barra de etapas; desde la lista, sin ella.

### 3. Los canales de cada público se ven en Material

En un estudio multiactor el Plan del estudio muestra, por público, los canales por ronda que declara el Modelo de
Monitoreo y se edita desde Material. El dato sigue donde está (`monitoreo_profile$units[[i]]$canales`): cambia
quién lo edita, no dónde se guarda. Monitoreo (Insumos, Públicos) muestra los canales en solo lectura con el enlace
"Cambiar en Material de campo" (`/material-campo?panel=canales-publicos&foco=<id del público>`). Los canales ya
guardados se conservan tal cual. "Nueva campaña" dice por qué ofrece solo los canales declarados y dónde se
agregan.

### 3b. Cada ronda de correo es su campaña

Decisión de Gonzalo (2026-12-10): un público puede ir por correo, luego por teléfono y después otra vez por correo,
una o varias veces. Cada ronda declarada abre su campaña, también las de correo: la campaña de correo guarda su
`relacion` (público y ronda) y se enlaza con la de la ronda anterior (`viene_de`), de cualquier canal. Un correo
anterior a esta decisión, sin ronda guardada, se toma como la primera ronda de correo de su público. "Quién
respondió" de una ronda de correo cuenta también a quien respondió en una ronda anterior del público: por la marca
de los correos anteriores y por los casos que Monitoreo cuenta para el avance, cruzados por las llaves del universo.
Si una de esas fuentes no se puede leer, la sincronización sigue y lo avisa en su resumen. Importar un correo
existente desde "Nueva campaña" conserva la ronda elegida. Duplicar un correo no hereda la ronda: la copia es un
borrador de trabajo y no ocupa la ronda de su original.

### 4. Compatibilidad

- Las direcciones de antes (`seccion=origen|material|entrega|accesos|supervision` y sus pestañas) se leen como alias
  y llevan a la pestaña de hoy; nunca se escriben.
- Las secciones cerradas que guardó un `.pulso` viejo con las claves anteriores cuentan para la sección nueva que
  las contiene cuando todas las que caen en ella estaban cerradas.
- Decisión de Gonzalo (2026-12-11): las supervisiones por lote son cortes dentro de la campaña telefónica, en
  Seguimiento › Cortes de supervisión. Las campañas de supervisión por lote del ADR 0125 A3 dejan de ser campañas
  aparte: no salen en la lista ni entre las archivadas, y el modo `supervision` sale del manifiesto. Una dirección
  de antes (`campana=supervision.<lote>` o `modo=supervision`) abre el corte de su lote (`foco=lote-<lote_id>`) en la
  telefónica de la que viene. Si esa supervisión ya había construido su Sheets, ese documento figura como la base del
  corte mientras el corte no tenga una propia, y Monitoreo prefiere la del corte cuando hay las dos.
- Decisión de Gonzalo (2026-12-11): la supervisión telefónica del multiactor sigue el mismo flujo de rondas y cortes
  que el telefónico, por público. Cada ronda sale de las efectivas de UN público con canal telefónico (solo las
  respuestas de una fuente telefónica; las del correo no se vuelven a llamar) y queda atada a la campaña telefónica
  de ese público en Material cuando hay una sola. Las rondas numeran entre todos los públicos, porque la pestaña
  "Ronda N" de la hoja de supervisión es una por número. Material es opcional: con bases armadas a mano, la ronda se
  lee de la hoja de supervisión conectada en Monitoreo › Insumos › Fuentes. La Ronda 1 sin guardar de antes se
  muestra por público y "Guardar tal cual" guarda solo los casos de ese público.

## Consecuencias

- Quien aprende un canal sabe dónde está lo mismo en los otros.
- La Sesión 2 y el capítulo 02 del libro se reescriben sobre las cinco etapas.
- Los tests de navegación de cada canal se rehacen sobre las secciones nuevas y conservan los alias.
