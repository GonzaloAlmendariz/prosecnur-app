# ADR 0167: Material de campo para quien entra pocas veces, y lo que un estudio toma de otro

Estado: Propuesto

Fecha: 2026-12-25

Extiende el ADR 0113 (copia de la carpeta de secciones y logos entre estudios) y el ADR 0161 (cinco etapas).

## Contexto

Material de campo se abre unas pocas veces por estudio, por personas distintas. El recorrido de sus 45 pestañas mostró
tres causas de que cueste entenderlo:

- El riel solo tenía íconos. Las nueve pestañas de Preparación territorial se distinguían pasando el cursor una por una.
- Una campaña abría siempre en la primera pestaña de Preparación, también con el campo terminado.
- El guion de llamada, el catálogo de status, los códigos de resultado, la ficha y los correos se volvían a escribir
  en cada estudio. Solo las secciones y los logos del correo se podían copiar de otro `.pulso`.

## Decisión

### 1. El riel de Material muestra los nombres

`ContextTabRail` con `showLabels` muestra el nombre junto al ícono desde 1180 px de ancho, en una columna de
`--pulso-rail-named-width`. El nombre pasa a dos líneas y no se corta. Por debajo de ese ancho vuelve el riel de íconos
con su globo. Es la variante de un módulo de uso esporádico: los demás rieles siguen comprimidos (ADR 0038).

### 2. Una campaña se retoma en su etapa

`direccionDeApertura` resuelve la etapa: Seguimiento si Monitoreo ya leyó campo, Cierre si Seguimiento se cerró y, sin
campo, la primera etapa que nadie cerró. Un correo con un envío fechado también abre en Seguimiento. Una campaña recién
creada abre en Preparación.

### 3. "Importar de otro estudio" copia lo que el equipo ya escribió

| Tipo de campaña | Elementos |
| --- | --- |
| Telefónica | Guion y objeciones, catálogo de status, columnas del libro de barrido, textos para el operador |
| Territorial | Códigos de resultado, formato de las hojas, contacto de confirmación |
| Aulas | Ficha de aula |
| Correo | El correo con sus recordatorios, en la campaña del mismo público y ronda o como campaña nueva |
| Estudio | Secciones guardadas y logos |

- Es una copia, sin vínculo entre estudios (ADR 0113). El otro archivo solo se lee.
- Nunca se copian casos, destinatarios, operadores, enlaces de la encuesta, recopiladores ni fechas. Los enlaces
  escritos dentro de un correo se cuentan y se avisan, porque pueden apuntar al otro estudio.
- El diálogo dice qué reemplaza cada elemento. De entrada solo marca lo que no reemplaza nada escrito en este
  estudio; si la campaña usa el contenido de partida, lo dice. El contacto de
  confirmación y los correos se eligen a mano.
- La copia se aplica entera o no se aplica. Se deshace desde el aviso, salvo que algo se haya editado después.
- Un correo que cae en una campaña existente reemplaza textos y asuntos, y conserva el nombre, las fechas y los
  envíos de aquí. Una campaña con un envío exportado o realizado no se ofrece.
- El destino propuesto es la campaña del mismo público y ronda. "Elegir todos" nunca manda un correo a otra ronda.
  El correo de un público no se ofrece para otro público que el estudio también tiene.
- Del libro de barrido viajan el orden, las columnas excluidas y las opciones, sin las columnas que aquí no existen.
- Con dos campañas telefónicas, el mismo diálogo copia de una a otra.
- Se abre desde la lista de campañas o desde la pestaña del elemento, que llega marcado.

### 4. "Ver cómo funciona" en cada campaña

El botón de la barra, con su texto cuando cabe, abre un recorrido de cinco pasos como máximo sobre la pantalla real: etapas, cierre, menú,
importar y pestañas. Se abre solo cuando la persona lo pide y no ejecuta acciones. Los textos están en
`recorridoDeCampana.ts` y la pieza es del kit (`components/recorrido`). La lleva una pantalla con etapas, de uso
esporádico y con efectos en otro módulo; una lista o un formulario claro no la necesitan.

### 5. Un término por concepto y errores sin código

En aulas, la "receta" es la ficha y la "huella" es la versión. `vocabularioDeMaterial.contract.test.ts` busca las variantes
retiradas en todo el módulo. Un error se muestra con `mensajeDeError`: la causa, sin el código del motor; un error interno
conserva su referencia.

## Alternativas descartadas

- **Biblioteca del equipo fuera de los estudios.** Pide un segundo lugar donde guardar, con sus permisos y su versión, y
  lo que se necesita ya está en el estudio anterior.
- **Plantillas de estudio completas.** Arrastran decisiones de la muestra, que son de Cálculo de muestra y Hojas de ruta.

## Consecuencias

- Un elemento nuevo que alguien pueda editar en Material se suma a `collection_traer.R` si sirve en otro estudio.
- Los estudios anteriores al registro de campañas se leen con las mismas migraciones que al abrirlos.
