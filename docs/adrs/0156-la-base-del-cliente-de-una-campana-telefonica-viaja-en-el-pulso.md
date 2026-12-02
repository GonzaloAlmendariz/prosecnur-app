# ADR 0156: La base del cliente de una campaña telefónica viaja en el `.pulso`

Estado: Aceptado (Gonzalo, 2026-12-01: "Guardarla en el .pulso")

Implementación: pendiente (etapa 3 de `docs/qa/checklist-material-de-campo-construccion-2026-12-01.md`).

Fecha: 2026-12-01

Modifica: [ADR 0125](0125-material-arma-monitoreo-sigue.md) §A2 en lo que toca a dónde viven los nombres y
teléfonos del listado. Sigue el precedente del [ADR 0112](0112-los-contactos-de-una-campana-de-correo-viajan-en-el-pulso.md)
(contactos de correo). Extiende el [ADR 0155](0155-material-de-campo-segun-el-prototipo-aprobado.md) §4.

## Contexto

El prototipo aprobado (ADR 0155) pone en Telefónica › Origen › Casos la base del cliente: se descarga un formato en
Excel con las columnas que pide el barrido, el cliente lo llena fuera de la app y se sube. De ahí salen los casos que
se llaman, y cada ronda tiene su propia base ("PDM CBI RONDA 4").

Hasta hoy la regla era que Material no guarda datos personales del listado (`collection_campaigns_telefonica.R`):
los nombres y teléfonos se pegaban a mano en el Sheets del barrido. Para construir la vista del prototipo se le
preguntó a Gonzalo entre tres opciones (leer el Excel solo para generar el libro sin guardarlo, guardarlo en el
`.pulso`, o seguir pegando a mano) y eligió guardarlo en el `.pulso`.

## Decisión

### 1. Persistencia

- La base del cliente de cada campaña telefónica se guarda en el `.pulso` como un insumo más, en
  `files/base_cliente/<campaign_id>/<ronda>.rds`, con su entrada en `manifest.json` marcada
  `sensitivity: personal_data`. No va en `state.rds`.
- Lo que se guarda: las filas leídas del Excel (llave, origen muestra o respaldo, nombre, teléfonos, estratos y las
  columnas extra del cliente), el nombre y la huella del archivo de origen, la fecha de lectura y el mapeo de
  columnas. En `state.rds` solo va la metadata sin datos personales: conteos, columnas, huella, fecha y ronda.
- Al abrir el proyecto se restaura en la sesión. Guardar sigue siendo explícito (`project_dirty`).
- Se borra solo con la acción explícita "Quitar la base del cliente" de esa ronda.

### 2. Formato y lectura

- "Descargar formato" entrega un Excel con las columnas que pide la configuración del barrido: llave, origen
  (muestra o respaldo), nombre, teléfono 1 a N y los estratos declarados.
- "Subir Excel llenado" lee el archivo, empareja las columnas por nombre (nunca por posición) y revisa los números:
  filas leídas, de muestra y de respaldo, llaves repetidas o vacías, teléfonos vacíos o mal formados, valores de
  estrato fuera de lo esperado. Lo que no se puede leer se dice con su causa; ninguna fila se descarta en silencio.

### 3. Qué sale de la base

- El libro de barrido y la base de barrido se arman con estos casos cuando la campaña tiene base del cliente; si no la
  tiene, con la selección de Cálculo de muestra, como hoy.
- Al libro que ven los operadores van, de los datos personales, **solo nombre y teléfonos** (ADR 0125 §A2 se
  mantiene): las columnas extra marcadas sensibles no se copian al Sheets.
- El reparto por cuota (etapa 5) usa los casos de muestra de la base del cliente cuando existe.

### 4. Rondas

- Una campaña telefónica puede tener rondas. Cada ronda tiene su base del cliente y su libro; la ronda nueva copia los
  status, los operadores y las columnas (ADR 0155 §4), no la base.

### 5. Resguardos

- El anonimizador (`api/scripts/pulso_anonimizar.R`) vacía `files/base_cliente/` y el gate de PII de los proyectos de
  referencia lo verifica.
- Al guardar un proyecto con base del cliente, la barra lo dice en una línea, igual que con los contactos de correo.
- El modo público no expone ninguna ruta de la base del cliente.
- La vista previa de filas en la pantalla muestra unas pocas filas para revisar la lectura; la vista previa del
  proyecto, el `manifest.json` del ZIP y los logs no llevan nombres ni teléfonos. Las capturas de QA usan bases
  sintéticas.

## Consecuencias

- Quien recibe el `.pulso` recibe los nombres y teléfonos del listado. Compartir el proyecto pasa a ser compartir datos
  personales; por eso el aviso al guardar y la acción de quitar.
- El `.pulso` crece con la base (tope de lectura por ronda a definir en la implementación, con el de contactos de
  correo como referencia: 10 MB y 50.000 filas).
- La frase "Material NO guarda datos personales del listado" de `collection_campaigns_telefonica.R` se reemplaza por
  esta regla. Las pruebas que exijan "ningún teléfono en el `.pulso`" pasan a exigir que estén **solo** en
  `files/base_cliente/`.
