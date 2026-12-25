# ADR 0170: El material impreso se reparte por persona y la app sabe qué cambió después de imprimir

Estado: Propuesto

Fecha: 2026-12-25

Modifica: [ADR 0161](0161-material-de-campo-en-cinco-etapas.md) (pestañas de aulas en Seguimiento). Mantiene
[ADR 0125](0125-material-arma-monitoreo-sigue.md) (Material arma, Monitoreo sigue) y
[ADR 0133](0133-entregables-un-registro-un-nombre-una-carpeta.md) (descargas).

## Contexto

Al recorrer las campañas territorial y de aulas con los proyectos de prueba aparecieron cuatro problemas:

- Los impresos salían en el orden de la muestra. Quien coordina reparte un juego por persona y lo separaba a mano.
- Un reemplazo puntual territorial era solo un PDF. La app no recordaba la manzana: una segunda petición podía
  repetirla y Monitoreo contaba sus encuestas fuera de la muestra.
- En aulas se generaban siempre las fichas de toda la muestra, con los reemplazos y los adicionales, aunque se
  necesitaran las de un día. El aula impresa era la del momento en que se sembró la lista, no la de la agenda.
- Un aula cambiada o un reemplazo que ya tenía fecha no se notaban en Material: nadie sabía qué ficha volver a imprimir.

## Decisión

### 1. Un juego por persona

- Territorial: "Material por encuestador" en Salida a campo, Paquetes. Cada encuestador recibe un PDF con la relación de
  entrega y, por cada UMP, su ficha, su hoja de ruteo y su hoja de consolidados. Se eligen las piezas, los reemplazos y
  la impresión a doble cara, y la elección se guarda por campaña.
- Aulas: "PDF por aplicador" en Paquetes, con su relación de entrega y sus fichas.
- La relación de entrega lleva las firmas de quien entrega y de quien recibe.

Quién lleva qué no se decide aquí. En la territorial sale de la asignación de la campaña. En aulas sale de la agenda y
el reparto de Monitoreo, que Material solo lee.

### 2. Un reemplazo puntual queda registrado

La manzana entregada se guarda con su titular, su motivo y su fecha en `material_territorial_reemplazos`, y se suma al
leer los reemplazos del envío. La usan la asignación, las hojas, el Excel y Monitoreo. La muestra enviada y su huella no
cambian. Un reemplazo se puede quitar y restaurar.

### 3. En aulas se elige qué se imprime

Paquetes lista las aulas del plan con su lugar en la muestra, su fecha, su aula, su aplicador y si su ficha ya se
generó. Se imprime lo marcado o, sin marcas, lo que muestran los filtros. La ficha lleva el aula de la agenda vigente.

### 4. Lo que hay que volver a imprimir está en Seguimiento

- Aulas: "Fichas por actualizar" es la primera pestaña de Seguimiento. Lista las aulas sin ficha que ya tienen fecha o se agregaron a mano, que
  incluye los reemplazos que entraron, y las fichas que cambiaron por el aula, la plantilla o el enlace.
- Territorial: "Material por encuestador" dice a quién le cambiaron las UMP desde la última vez que se generó su juego.

### 5. Un cambio de equipo se hace en la app

"Pasar a otro encuestador", en Encuestador por zona, mueve las UMP elegidas de una persona a otra y se puede deshacer.
Se suma a la edición del Excel, que sigue disponible para cambios grandes. Después, Paquetes genera "Solo los cambios":
lo que entra a cada persona, con una relación que dice también qué debe devolver.

### 6. Nombres

- "Titular", "Reemplazo 1" y "Adicional" en toda la campaña de aulas y en la ficha impresa. "Reserva" y "banco" dejan de
  usarse para lo mismo. En el motor y en el `.pulso` las claves no cambian.
- "Canales" pasa a "Formulario" y "Vinculación" a "Enlaces por aula". Las direcciones no cambian.

## Compatibilidad

- `material_territorial_por_encuestador` y `material_territorial_reemplazos` son claves nuevas del `.pulso`. Un
  proyecto anterior abre sin ellas. El anonimizador limpia el motivo escrito a mano.
- El aplicador se lee de Monitoreo al generar y no se copia en el estado de Material.

## Consecuencias

- Las capturas de la Sesión 2 y del capítulo 02 del libro cambian en Paquetes, Seguimiento y los nombres de las pestañas.
- Un aula aplicada, reemplazada o con rechazo ya no pide ficha. Que se aplicó lo dice Monitoreo, por el parte de campo o
  por sus respuestas; una visita pasada sin parte ni respuestas sigue en la lista.
