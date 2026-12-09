# ADR 0155: Material de campo según el prototipo aprobado

Estado: Aceptado (Gonzalo aprobó el prototipo como especificación del módulo, 2026-12-01)

Implementación: pendiente. El plan está en `docs/qa/checklist-material-de-campo-construccion-2026-12-01.md`.

Fecha: 2026-12-01

Extiende: [ADR 0125](0125-material-arma-monitoreo-sigue.md) (Material arma, Monitoreo sigue) y
[ADR 0111](0111-material-de-campo-se-organiza-por-campanas-tipadas.md) (campañas tipadas).

## Contexto

Después del campo de DCI, Gonzalo pidió rediseñar a fondo Material de campo: "todo lo que ahora te digo que hagas tú,
en principio debería hacerlo la app". El prototipo se armó en un loop de 16 tandas, con sus comentarios en el
artefacto. El material real con que se contrastó fue:

- el barrido y la supervisión de ACNUR PDM y PDM CBI (ronda 4);
- las hojas de Ser Adolescente;
- las fichas de ACNUR Acogida;
- el cronograma y los envíos de Acreditación Institucional.

Prototipo aprobado: https://claude.ai/artifact/81P24UktKqUYTuqw4ZUEGN (versión 42). Hay una copia local fuera del
repo en `Documents/Pulso/04_Herramientas/prosecnur/artefactos/rediseno-material-de-campo-2026-12-01/`. Las
decisiones de detalle están en `docs/qa/diseno-modulo-correo-campanas-2026-12-01.md`.

## Decisión

### 1. Navegación

- Las secciones van en la barra superior y las pestañas en la barra lateral de íconos, según el contrato v3.
- No hay barra de módulo con Campañas y Audiencia: la audiencia de Mailchimp es una pestaña de Entrega en correo.
- Cada tipo tiene sus secciones:

| Tipo | Secciones |
|---|---|
| Correo | Origen, Material, Revisión, Entrega |
| Aulas | Origen, Accesos, Material, Revisión, Entrega |
| Telefónica | Origen, Material, Entrega, Supervisión |
| Territorial (UMP o cuotas) | Origen, Material, Revisión, Entrega |

- La lista de campañas agrupa por estudio. "Nueva campaña" ofrece los cuatro tipos. Supervisión no es un tipo.

### 2. La supervisión es parte de la campaña telefónica

- Supervisión es una sección de la campaña telefónica y va después de Entrega. La usan los estudios telefónicos y la
  campaña telefónica de Acreditación.
- Material define los cortes de supervisión con sus fechas, siempre fechados. No se llaman "Ronda N".
- Qué casos entran en cada corte lo decide Monitoreo, como en el ADR 0125 §4: el 30 % de las efectivas de cada
  operador, mínimo 1, más los sospechosos y los marcados por el analista. Cada caso llega a Material con su motivo.
- La base del supervisor lleva las columnas reales:
  - ¿Entra en supervisión?;
  - las preguntas que se vuelven a hacer;
  - Responsable, Status, Intentos, Fecha y Observaciones de la supervisión;
  - Status final.
- La base del supervisor puede ir dentro del libro de la ronda (PDM CBI) o en un libro aparte (PDM).
- Decisión de Gonzalo (2026-12-09): Monitoreo manda los cortes, con sus casos aleatorios y los fijos (marcados), y
  Material los toma de insumo para armar la base del supervisor y entregarla en el Sheets que indique el analista.
  Un lote de Monitoreo que no responde a un corte de Material es un corte más de la campaña (id `lote-<lote_id>`,
  con las fechas del lote). Las campañas de supervisión por lote del ADR 0125 A3 ya no se crean
  (`E_COLLECTION_SUPERVISION_RETIRADA`); las de antes se siguen abriendo y su lote aparece en la telefónica.

### 3. Material genera las bases y las sube a Drive; Monitoreo las toma de Material

- El libro de barrido y las bases de supervisión los genera Material y los sube a la carpeta del estudio en Drive.
- Monitoreo los toma de Material sin conectarlos a mano. Por su cuenta solo conecta la plataforma de respuestas
  (Kobo o SurveyMonkey).
- El traspaso se ve igual en los cuatro tipos: qué recibe Monitoreo, cómo le llega, dónde lo lee y en qué estado
  está.

### 4. El libro de barrido es el que usa el operador

- Hojas, en este orden:
  - Barrido;
  - Información: fecha de campo, enlace de la encuesta, más información, definición de cada status y speech de
    WhatsApp;
  - Incidencias: código, detalle, encargado y fecha.
- Sin metas ni indicadores de avance: son de Monitoreo.
- El operador llena Status, Intentos, Fecha y Observación. Responsable lo pone la asignación. "Teléfono de la
  encuesta" es opcional.
- Los status por defecto son los 14 del barrido de ACNUR PDM, con su clase y su definición. No hay columna de cita:
  se usa "Contactar después" y la hora va en Observación.
- La asignación es por cuota: cada cuota tiene sus operadores, con una carga de 0.1 a 2. La selección es aleatoria
  dentro de la cuota y tiene semilla.
- Una campaña telefónica puede tener rondas. Cada ronda tiene su base del cliente y su libro, y la ronda nueva copia
  los status, los operadores y las columnas.

### 5. Correo

- Material arma el cronograma de envíos del estudio en el formato que se envía al cliente: fases, semanas y días.
  - Un envío va a todos los que no responden o solo a los públicos con menor avance.
  - Los recordatorios no tienen tope fijo.
  - Lleva el calendario académico como referencia.
- Antes de cada recordatorio se actualiza quién respondió, que lo calcula Monitoreo, y el borrador sale sin la
  etiqueta "Respondió". La app prepara el borrador y se envía desde Mailchimp.
- Reglas de destinatarios:
  - siempre reciben;
  - grupo de control con semilla;
  - prueba de horario de mañana y tarde con semilla;
  - exclusiones con motivo;
  - personas en varios públicos, con "También figura en".
- El avance por público y los reportes de seguimiento son de Monitoreo.
- El editor de correos (HTML) se queda como está. Gonzalo, 01.12: "ya funciona bastante bien, no modifiquemos cosas
  que ya funcionan a la perfección". El rediseño no lo toca.

### 6. Territorial y aulas

- Territorial:
  - La hoja de ruteo y la de consolidados usan el mismo catálogo de códigos de resultado. La de consolidados se
    cierra con la firma del supervisor.
  - La ficha por UMP lleva encuestador, supervisor de mesa y supervisor de campo, que se asignan en el Plan de
    campo. Monitoreo lee de ahí al responsable de cada UMP.
  - El juego para imprimir sale con su LEEME.
  - En cuotas hay una hoja de conteo por zona y cada celda es exigible.
- Aulas: el origen de la lista muestra la huella de Cálculo de muestra, los cambios y el re-sembrado. No hay paquetes
  por aplicador: la asignación de aplicadores (R7 del ADR 0125) sigue pendiente.

## Consecuencias

- Hay que construir el prototipo entero; las piezas nuevas esperan a que esté.
- Cambia el contrato con Monitoreo en tres puntos:
  - Monitoreo deja de pedir la conexión manual del Sheets del barrido;
  - lee los cortes y las bases de supervisión desde Material;
  - lee del Plan de campo al responsable por UMP.
- Fuera de este ADR quedan el dimensionamiento de envíos (cobertura y meta por público), que está en el límite con
  Cálculo de muestra, y la asignación de aplicadores de aulas.
