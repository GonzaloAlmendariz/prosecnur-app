# ADR 0160: Uso del formulario (encuesta, control y registro) y datos vinculados entre formularios

Estado: Aceptado

Fecha: 2026-12-09

Amplía: el uso del formulario que el trabajo de conexión de fuentes en Monitoreo declaró en
`xlsform_forms[[id]]$uso` (`XLSFORM_USOS`, `api/R/xlsform_control_contrato.R`).

## Contexto

Formularios servía para armar la encuesta del estudio. Gonzalo pidió el 2026-12-09 que sirva también para
estandarizar la ingesta de datos de un equipo, y aprobó este alcance: un uso "registro" con lo mínimo para que un
dato se pueda trazar, avisos que eviten nombres de variable que cambian y texto libre donde ya existe una lista, el
libro de códigos sacado del formulario, y un bloque para que el formulario de control de un supervisor muestre dónde
se hizo la encuesta y algunas de sus respuestas. Pidió además que Monitoreo pueda mandar a armar el formulario de
control y recibirlo de vuelta sin pasos sueltos.

## Decisión

1. **El uso se declara en el formulario** y tiene tres valores: `encuesta` (vacío equivale a encuesta), `control`
   y `registro`. Cada uso que no es encuesta tiene un contrato de campos obligatorios por nombre de variable:
   - control: el de su tipo de estudio (`xlsform_contrato_control`);
   - registro: `codigo_unidad` (sobre qué se registra), `fecha_registro` (fecha o `today`/`start`) y `registrador`
     (quién), con `lugar` y `observaciones` opcionales (`xlsform_contrato_registro`).
   Publicar en Kobo se bloquea si el contrato no se cumple (`xlsform_uso_revisar`).
2. **Formulario por uso.** `POST /api/xlsform-editor/forms/por-uso` devuelve el formulario del proyecto con ese uso
   o lo crea desde su contrato. La entrada del editor es `/editor-xlsform?panel=nuevo-control|nuevo-registro`, con
   `volver=<dirección de la app>` opcional; mientras la dirección traiga `volver`, la barra del editor ofrece volver
   al módulo. `volver` solo acepta rutas que empiezan con una barra (nunca otro sitio).
3. **Nombres estables.** Al validar o publicar, el editor compara las variables del borrador con las de la última
   revisión publicada (que ahora guarda `variables`) y avisa si alguna desapareció, sugiriendo el nombre nuevo cuando
   hay un solo cambio. No bloquea.
4. **Datos vinculados.** Un formulario lee las respuestas de otro del mismo proyecto con una fila `xml-external` que
   lleva la columna propia `pulso_formulario` (el id del formulario de origen; no viaja a Kobo). Al publicar, el
   servidor activa el compartir datos del proyecto de origen y enlaza los dos proyectos en Kobo
   (`kobo_api_datos_vinculados.R`). El origen tiene que estar publicado en el mismo servidor; si no, la publicación
   se detiene con `E_FORM_KOBO_FUENTE`.
5. **Libro de códigos.** Sale del formulario, en Excel (hojas Variables y Opciones) y Word (una tabla por sección),
   como entregable de Formularios (`formulario_libro_codigos`, `formulario_libro_codigos_word`).

## Fuera de alcance

Puntaje ponderado y ficha por caso, un tipo de estudio "Registro continuo", equipos y permisos de Kobo, y la
ingesta continua desde Kobo con validación al entrar (necesita su propio ADR).

## Consecuencias

- Monitoreo y Material de campo leen el uso del formulario y no lo vuelven a preguntar.
- Las llamadas de Kobo para compartir y enlazar datos se probaron solo con simulaciones; falta la prueba con una
  cuenta real, igual que el mapa de un `geopoint` de solo lectura en Kobo web.
