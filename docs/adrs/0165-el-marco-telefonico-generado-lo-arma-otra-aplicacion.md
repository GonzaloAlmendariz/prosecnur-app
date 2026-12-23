# ADR 0165: El marco telefónico generado lo arma otra aplicación y Prosecnur lleva las llamadas

Estado: Aceptado (Gonzalo, 2026-12-23: "Frontera aprobada")

Implementación: No iniciada (la otra aplicación todavía no existe; en Prosecnur queda abierto el punto 5)

Fecha: 2026-12-23

Extiende: [ADR 0125](0125-material-arma-monitoreo-sigue.md) (Material arma, Monitoreo sigue) y
[ADR 0156](0156-la-base-del-cliente-de-una-campana-telefonica-viaja-en-el-pulso.md) (la base del cliente de una
campaña telefónica).

## Contexto

Las campañas telefónicas de Prosecnur parten de una lista: la base del cliente (ADR 0156) o la selección de Cálculo
de muestra. Cada caso es una persona conocida, con su llave y sus teléfonos. Material de campo arma el libro de
barrido, los operadores, el guion y la asignación; Monitoreo sigue los status, las cuotas, el avance y la supervisión
(ADR 0125).

Falta el caso en que no hay lista: una encuesta telefónica a población general. Ahí el marco se genera. Se parte de
las series de numeración móvil que el MTC asigna a cada operador, se completan los dígitos al azar, se verifica qué
líneas existen y se llama a una selección aleatoria. Ese trabajo tiene datos y ritmos que Prosecnur no tiene:

- El historial de un número y de una serie sirve a todos los estudios: qué series rinden y qué números ya se usaron.
  Un `.pulso` guarda un solo estudio.
- El volumen es otro. La metodología de encuestas telefónicas del IEP de 2020 reporta cerca de 10 % de líneas activas
  entre los números generados y cerca de 4 % de encuestas efectivas sobre las activas. Con esas tasas, una muestra de
  1,200 pide generar y verificar unos 300,000 números.
- Verificar líneas es un intercambio con un proveedor externo, ajeno al flujo de un estudio.

Gonzalo decidió que el marco generado sea una aplicación aparte, con una condición en los dos sentidos: que no repita
lo que Prosecnur ya hace y que Prosecnur no haga lo que es de ella.

## Decisión

### 1. De quién es cada cosa

| Tema | La otra aplicación | Prosecnur |
|---|---|---|
| Series de numeración y peso de cada operador | Sí | No |
| Generar números y no repetirlos entre estudios | Sí | No |
| Cuántos números hacen falta para alcanzar la muestra | Sí | No |
| Tamaño de la muestra (encuestas efectivas) | No | Sí, en Cálculo de muestra |
| Verificar que la línea existe | Sí | No |
| Historial de cada número y de cada serie entre estudios | Sí | No |
| Reponer números cuando se acaban | Sí, con un lote nuevo | No, lo pide |
| Cifras del marco para la ficha técnica | Sí | Las recibe |
| Cuestionario, guion, operadores y asignación | No | Sí |
| Status de cada llamada, cuotas, avance y supervisión | No | Sí |
| Procesamiento, ponderación y entregables | No | Sí |

### 2. Lo que Prosecnur no hace

Cuando un estudio usa un marco generado, Prosecnur no genera números telefónicos, no calcula cuántos hacen falta, no
verifica líneas, no repone números por su cuenta y no guarda números de un estudio para usarlos en otro.

El mecanismo de muestra y respaldo (ADR 0156) queda para las listas. Con un marco generado la campaña va sin respaldo:
la reposición es un lote nuevo de la otra aplicación.

### 3. Lo que la otra aplicación no hace

No tiene cuestionario, guion, operadores ni asignación. No lleva el status de las llamadas durante el campo, las
cuotas, el avance ni la supervisión. No procesa ni pondera respuestas.

### 4. De la otra aplicación a Prosecnur: el lote

Un lote es un archivo que entra por la base de casos de la campaña telefónica, con la lectura que ya existe
(`collection_telefonica_base_cliente_columnas.R`):

- la llave es el identificador que la otra aplicación le da a cada número;
- "Teléfono 1" es el número;
- el operador va como estrato;
- no trae Nombre, que no es obligatorio, ni Origen, que solo se pide cuando la campaña usa respaldo.

El lote trae solo líneas verificadas. Las cifras del marco (números generados, verificados, activos y entregados) las
informa la otra aplicación y Prosecnur no las recalcula.

### 5. Lote adicional a mitad de campo: abierto

Prosecnur no tiene hoy un camino para sumar un lote a una ronda en curso. Se comprobó en el código:

- subir un archivo reemplaza la base de la ronda: `collection_telefonica_base_cliente_subir` escribe siempre el mismo
  archivo de la ronda;
- el libro de barrido no reescribe una pestaña que ya existe (`collection_barrido_sheets.R`, "Sembrar es sólo crear lo
  que falta");
- una ronda nueva cierra la anterior (`collection_telefonica_rondas_nueva`), y en un marco generado los lotes se
  llaman a la vez.

Se decide antes del primer estudio con marco generado.

### 6. De Prosecnur a la otra aplicación: el cierre de cada número

Al cerrar el campo, Prosecnur entrega por cada llave el status final del barrido y la fecha de la última llamada. No
viajan respuestas de la encuesta ni otro dato del caso.

Los status del barrido son de cada campaña, así que Prosecnur no adopta un vocabulario fijo por esto: la otra
aplicación traduce cada status a sus categorías (efectiva, rechazo, no contesta, línea inexistente, fuera de filtro).

Es una exportación nueva, en archivo propio. Se construye cuando la otra aplicación exista y ahí se decide en qué
sección vive.

## Consecuencias

- Prosecnur no carga con un dominio de otra escala y con datos que cruzan estudios. A cambio hay dos aplicaciones que
  mantener y un traspaso en cada sentido.
- La llave del lote es el único vínculo entre las dos. Si se pierde o se reescribe en el Sheets del barrido, el cierre
  no se puede devolver y la otra aplicación se queda sin sus tasas.
- La base de casos lee hasta 50,000 filas por ronda (`.MTBC_MAX_FILAS`). Con las tasas del contexto, 1,200 efectivas
  piden unas 30,000 líneas activas, que caben. Una muestra mayor o un estudio con pregunta filtro puede pasar el tope,
  y subirlo es una decisión aparte.
- Un teléfono es un dato personal aunque no tenga nombre. El lote entra con el trato del ADR 0156: fuera de
  `state.rds`, marcado como dato personal en el manifiesto y vaciado por el anonimizador.
- El punto 5 queda sin resolver y bloquea el primer estudio con marco generado.

## Cumplimiento

- Ningún archivo de `api/R/` ni de `frontend/src/` genera números telefónicos a partir de series de numeración ni
  guarda números entre proyectos. Hoy no existe ninguno; un cambio que lo agregue contradice este ADR.
- Cuando se fije el formato del lote, `test-collection-telefonica-base-cliente.R` suma el caso de un lote sin Nombre
  ni Origen, con el operador como estrato.
- La exportación del cierre nace con su test de contrato: solo llave, status y fecha.

## Notas

- [ADR 0125](0125-material-arma-monitoreo-sigue.md) §4 y §A2: las tres bases del telefónico y el barrido.
- [ADR 0155](0155-material-de-campo-segun-el-prototipo-aprobado.md) §4: rondas de la campaña telefónica.
- [ADR 0156](0156-la-base-del-cliente-de-una-campana-telefonica-viaja-en-el-pulso.md): persistencia, formato y
  resguardos de la base de casos.
