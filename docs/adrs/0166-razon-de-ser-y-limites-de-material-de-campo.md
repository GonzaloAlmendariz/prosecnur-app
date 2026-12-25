# ADR 0166: Razón de ser y límites de Material de campo

Estado: Propuesto

Implementación: portada, calendario del estudio y enlaces entre módulos. El interior de cada tipo de campaña se
ajusta en sus propios cambios.

Fecha: 2026-12-25

Fecha de decisión: pendiente de la revisión de Gonzalo

Reemplaza: las tarjetas por campaña de la lista ([ADR 0155](0155-material-de-campo-segun-el-prototipo-aprobado.md) §1)
y el diálogo "Rendimiento por envío" de la portada

Extiende: [ADR 0125](0125-material-arma-monitoreo-sigue.md), [ADR 0111](0111-material-de-campo-se-organiza-por-campanas-tipadas.md)
y [ADR 0161](0161-material-de-campo-en-cinco-etapas.md)

## Contexto

Material de campo reunió correos, fichas, hojas de ruta impresas, libros de barrido, supervisión y registros de envío.
Cada pieza se justificaba por separado y ninguna regla decía qué pertenece al módulo. El resultado fue una portada
con tarjetas distintas por tipo, que mostraba avance y rendimiento ya disponibles en Monitoreo y no respondía la
pregunta con que se abre el módulo: qué falta para salir al campo y dónde se resuelve.

Gonzalo pidió el 2026-12-25 un módulo robusto, útil sin repetir funciones de los otros, claro para quien lo usa de
forma ocasional y con una razón para estar en Prosecnur.

Alternativas consideradas:

- **Repartir sus partes entre los otros módulos.** Formularios tomaría los accesos y Monitoreo, el material. Se
  descarta porque cada módulo tendría que conocer la muestra y el código de cada unidad.
- **Dejar solo un editor de documentos.** Se descarta porque Word, Excel y Mailchimp ya lo resuelven. Lo que no
  resuelven es que el material salga de la muestra con el código que Monitoreo reconoce.

## Decisión

### 1. Razón de ser

Material de campo convierte la muestra decidida en trabajo de campo. A cada persona, aula o UMP le da su material, su
acceso, su responsable y su fecha, con el mismo código con que Monitoreo reconoce después la respuesta.

### 2. Condiciones para que una función esté en el módulo

Una función va en Material si cumple las tres:

1. Produce o reparte algo que sale al campo.
2. Necesita la muestra o el código de cada unidad.
3. Se decide antes de atender el caso, o para atender el siguiente: un recordatorio, un reemplazo o un corte de
   supervisión.

### 3. Límites con los otros módulos

| Tema | Módulo que lo decide | Lo que muestra Material |
|---|---|---|
| Quiénes y cuántos: tamaño, selección, titulares y reemplazos | Cálculo de muestra y Hojas de ruta | De dónde vino la muestra y si cambió después del envío, con enlace |
| Preguntas y opciones del cuestionario, y publicación en Kobo | Formularios | El enlace del formulario y el campo que recibe el código |
| Formularios de control | Formularios los edita | A qué campaña se asigna cada uno |
| Correo, ficha, hoja de zona, hoja de conteo, libro de barrido y guion | Material | Es su función |
| Enlace y QR de cada unidad | Material | Es su función |
| Encuestador por UMP y operador por caso | Material | Es su función |
| Aplicador por aula y agenda de citas | Monitoreo, mientras Material no tenga esa asignación (R7 del ADR 0125) | Enlace a Monitoreo |
| Fechas de envío y de cortes de supervisión | Material | Es su función |
| Casos que entran a cada corte de supervisión | Monitoreo | La base del supervisor con esos casos |
| Canales y rondas de cada público | Se editan en Material (ADR 0161 §3) | Es su función |
| Metas, cuotas, avance, ritmo, calidad y equipo | Monitoreo | Una sola cifra por campaña, leída de Monitoreo y con enlace a su vista |
| Rendimiento de los envíos: aperturas, clics y respuestas por envío | Monitoreo, en Control, Correo | Enlace |
| Quién respondió | Monitoreo cuenta | Filtro para elegir a quién va el siguiente envío |

Que el rendimiento de los envíos quede solo en Monitoreo sigue el ADR 0125 ("Material arma, Monitoreo sigue"). No es
una respuesta expresa de Gonzalo.

### 4. Enlaces entre módulos

Un traspaso enlaza a la vista exacta donde se resuelve. Una dirección escrita a mano debe existir en el manifiesto de
navegación.

### 5. Portada

La portada tiene tres partes, en este orden:

1. **Pendientes.** Lo que falta resolver en el estudio, primero lo que venció o dejó de corresponder a su origen, cada
   uno con el botón que lo resuelve. Si a una campaña le falta la muestra, no se listan sus otras piezas. Una fecha
   pasada con una lectura de Mailchimp anterior a esa fecha pide actualizar la lectura, porque el correo pudo salir.
2. **Campañas.** Una tabla con las mismas cinco columnas para todos los tipos: Muestra, Material, Responsable, Fecha y
   Monitoreo. Cada celda enlaza a la pestaña donde se resuelve. Con una o dos campañas la fila se muestra ampliada.
3. **Calendario del estudio.** Los envíos de correo por público y los cierres de los cortes de supervisión.

El motor decide el estado de cada pieza en una sola función (`collection_campaigns_preparacion`) y publica una clave.
La interfaz pone el texto y el enlace. Una pieza que no se pudo leer dice "Sin leer" y no cuenta como resuelta.

## Consecuencias

- Todas las campañas se leen igual, sea cual sea su canal, y lo que falta se ve sin entrar en cada una.
- La portada hace una lectura más al abrir. Para compensarla, las rondas de Mailchimp fuera del plan se calculan una
  vez por lectura y no una vez por campaña.
- Se pierde la miniatura del correo en la lista. Sigue en el editor y en la revisión.
- Una función nueva de Material se evalúa contra la sección 2 antes de construirla. Habrá funciones útiles que queden
  en otro módulo.
- La asignación de aplicadores y la agenda de aulas siguen fuera del módulo, como excepción a la sección 2.

## Cumplimiento

- `api/tests/testthat/test-collection-campaigns-preparacion.R`: estado de las cinco piezas por tipo de campaña.
- `frontend/src/features/recopiladores/campanas/piezasDeCampana.test.ts`: textos, enlaces, orden de los pendientes y
  una sola cifra de campo por campaña.
- `frontend/src/lib/navegacion/enlacesQueLlegan.contract.test.ts`: las direcciones escritas a mano entre Material,
  Monitoreo, Cálculo de muestra y Hojas de ruta existen en el manifiesto.
- La dirección guardada `?panel=rendimiento-por-envio` lleva a Monitoreo, Control, Correo.

## Notas

- Las responsabilidades por módulo se midieron antes en
  [el checklist del 2026-11-02](../qa/checklist-responsabilidades-modulos-2026-11-02.md).
