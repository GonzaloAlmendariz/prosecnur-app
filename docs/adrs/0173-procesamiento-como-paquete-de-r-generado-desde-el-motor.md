# ADR 0173: Procesamiento como paquete de R generado desde el motor

Estado: Propuesto (Gonzalo aprobó el alcance el 2026-12-30 y falta su revisión del PR)

Implementacion: Hecha

Fecha: 2026-12-30

Fecha de decision: 2026-12-30 (alcance)

Reemplaza: ninguno

Extiende: ninguno

## Contexto

Hay personas que trabajan en R y quieren hacer con sus datos lo que hace Procesamiento, sin descargar la aplicación. El motor ya
está en R, pero no sirve como paquete: `prosecnurapp` reúne toda la aplicación, sus funciones dependen de una sesión y de rutas
de Plumber, y sus nombres y argumentos responden a la historia de cada módulo.

Se consideraron tres caminos:

- Publicar `prosecnurapp`. Obliga a instalar toda la aplicación y expone miles de funciones internas.
- Escribir un paquete aparte. Serían dos motores, y con el tiempo dos cifras para la misma pregunta.
- Generar el paquete desde el motor, con una capa pública propia. Es el que se elige.

## Decision

### 1. Una sola fuente

`packaging/paquete-r/generar.R` lee `api/R`, toma las funciones que usa la capa pública con todas las que ellas necesitan y las
copia sin cambios. Se sustituyen solo tres cosas: el nombre del paquete, la búsqueda de funciones en el entorno global y el
nombre de la institución en los pies de página. El paquete generado no se versiona.

### 2. Capa pública

Está en `packaging/paquete-r/R/pq-*.R`. Todas las funciones siguen la misma forma:

- `estudio` es el primer argumento y lo que se devuelve. No hay sesión ni estado oculto.
- La primera palabra dice el resultado: `tabla_`, `grafico_`, `exportar_`, `regla_`, `indicador_`. Solo `exportar_` escribe archivos.
- Un argumento significa lo mismo en todas: `variables`, `cruces`, `codigos`, `cuando`, `motivo`.
- Las condiciones y las fórmulas se escriben como en R. Una opción se indica por su código o por su etiqueta.
- Un cambio en los datos exige `motivo` y queda registrado.
- Lo que no se puede hacer se dice con un error que nombra el argumento y la alternativa.

### 3. Diccionario

`pq-90-diccionario.R` describe cada función y cada argumento una sola vez. De ahí salen la ayuda de R y `diccionario()`. El
generador se detiene si una función o un argumento no está descrito.

### 4. Gráficos

Los gráficos de la aplicación son composiciones para una lámina de PowerPoint y fuera de ella pierden rótulos. El paquete dibuja
los suyos en ggplot2, seis tipos, con las cifras de sus propias tablas y los colores de la aplicación. Se pueden modificar con `+`.

### 5. Lo que queda en la aplicación

Kobo, SurveyMonkey y Monitoreo, los informes completos en PowerPoint y Word, los tableros, el informe de metodología, la matriz
de indicadores, la aprobación y el archivo `.pulso`. Deshacer y el script de réplica no hacen falta: el paso anterior es otro
objeto y el script es el que escribe la persona.

### 6. Publicación

Cada release adjunta `prosecnur_<versión>.tar.gz`, con la versión de la aplicación. No se publica en CRAN por ahora: exige código
sin tildes y una política de versiones propia.

## Consecuencias

- La misma pregunta da la misma cifra en la aplicación y en el paquete, porque la calcula la misma función.
- Un cambio del motor puede romper el paquete. Lo detecta su propio trabajo del CI, que suma tiempo a los PR de `api/R`.
- El paquete lleva cerca de 2,200 funciones internas y 4 MB. No se exportan.
- Una función nueva de Procesamiento no aparece sola en el paquete: hay que darle su función pública y su lugar en el diccionario.
- La configuración que la aplicación toma de la Ficha del estudio se declara aquí a mano, como el tipo de muestra con
  `declarar_muestra()`, que decide la prueba de las diferencias.

## Cumplimiento

- `.github/workflows/paquete-r.yml` genera el paquete, lo instala y corre `R CMD check` en Windows, Mac y Linux.
- `tests/testthat/test-cifras.R` compara frecuencias, cruces, indicadores y pesos con un cálculo directo sobre los datos.
- `tests/testthat/test-diccionario.R` exige que cada argumento esté descrito y mantenga su lugar.
- `tests/testthat/test-guia.R` ejecuta el recorrido completo de la guía.
- La capa pública no redefine funciones del motor: el generador se detiene si ocurre.

## Notas

Generar y comprobar en local:

```bash
Rscript packaging/paquete-r/generar.R build/paquete-r/prosecnur
R CMD build build/paquete-r/prosecnur
R CMD check --no-manual prosecnur_*.tar.gz
```
