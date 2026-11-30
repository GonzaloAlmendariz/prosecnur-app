# ADR 0152: El informe Word sale por defecto en el formato Original de Pulso

- **Estado**: Aceptado
- **Ratificado**: 2026-11-26 (Gonzalo: "Sí, confírmalas")
- **Ámbito**: Procesamiento › Gráficos, Word del motor (`reporte_word_*.R`) y selector de Documento
- **Fecha**: 2026-11-26
- **Implementación**: commit `603252aea` (formato) y `f135b1681` (figuras de las pautas)
- **Relación**: modifica la decisión de fábrica del documento del recetario ([ADR 0093](0093-el-motor-dibuja-con-formas-nativas.md));
  respeta [ADR 0094](0094-el-word-y-el-estilo-del-cliente-guardan-decisiones.md) (el formato es un default que no se guarda)

## Contexto

En la primera revisión del informe final de un estudio, la coordinación observó que el Word no seguía el formato
de los informes de Pulso: número de capítulo gigante en una página casi en blanco, índice en letra pequeña,
encabezado con el título del estudio y el nombre de la sección, y las pautas de lectura como capítulo aparte. Los
informes consolidados de acreditación más recientes (noviembre de 2026) usan otro formato: logos de la PUCP y de
Pulso PUCP en todas las páginas, capítulos "1. Introducción" en 12 pt sin numeral ni blanco, índice en 11 pt y las
pautas como último apartado de la Metodología.

Gonzalo pidió que ese formato sea el que el motor genere por defecto, con el nombre "Original", y que el formato
anterior quede como opción con el nombre "Moderno".

## Decisión

1. `documento_word.formato` admite `"original"` (por defecto) y `"moderno"`. Un valor distinto responde 400
   `E_BAD_DOCUMENTO_WORD`. El formato es un default y no se guarda en el `.pulso` salvo que se cambie (ADR 0094).
2. **Original**: encabezado sin texto, con los dos logos en la carátula y solo el de Pulso PUCP, a la derecha, desde la página 2; capítulos "N. Título" en Arial 12 negrita 002060, cada
   uno en página nueva sin página de blanco; subtítulos "N.N." y "N.N.N." en 11 pt; índice en 11 pt con
   interlineado amplio; las pautas de lectura como último apartado de la Metodología, titulado "Pautas para la
   lectura del informe".
3. **Moderno**: el documento de antes, sin cambios (verificado por test contra el código anterior).
4. Las figuras de ejemplo de las pautas usan cifras ficticias y fijas, no resultados del estudio, y van centradas
   (título, gráfico, recuadros, leyenda y base sobre el mismo eje).

## Decisiones de contenido

- Si el plan no tiene un capítulo de Metodología, el Word abre uno antes de los resultados y las pautas son su
  apartado.
- Las partes de las pautas van como tercer nivel y entran al índice.
- El recuadro final de las pautas se titula "Resumen de las pautas" en Original.
- Las pautas de los recuadros de diferencias se titulan "Diferencias entre grupos" en Original.

## Consecuencias

- Todos los proyectos exportan Original desde la instalación del paquete. `apertura` y `titulo_corto` guardados
  solo aplican en Moderno.
- El índice de gráficos en Original usa sangría francesa estándar: una columna fija para "Gráfico N° 10:" desplaza
  el número de página cuando Word llena el campo.
- LibreOffice no llena los campos de índice; la verificación del índice exige abrir el Word en Word.

## Enmienda del 2026-11-30: un logo desde la página 2

En la ronda 2 de revisión del informe CCSS 2026 (27-11), la revisora indicó que los dos logos solo van en la carátula y que
las demás páginas llevan solo el de Pulso PUCP, a un lado, como en los informes de Pulso. El motor arma ese encabezado con
`.word_logo_cabecera()` (`reporte_word_portada.R`), que usa el logo de la derecha de la carátula (el del cliente si lo
declaró). Test: `test-reporte-word-formato.R`.
