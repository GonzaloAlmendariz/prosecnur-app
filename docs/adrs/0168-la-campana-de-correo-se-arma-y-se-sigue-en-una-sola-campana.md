# ADR 0168: La campaña de correo se arma y se sigue dentro de ella, y lo que compara campañas queda en el estudio

- Estado: propuesta, pendiente de la revisión de Gonzalo
- Fecha: 2026-12-25
- Relacionados: 0110 (la app no envía), 0112 (contactos), 0155, 0161 (cinco etapas). Cambia de 0161 la fila de
  Seguimiento del correo y la frase "Dentro de una campaña se ven con su barra de etapas".

## Contexto

Al recorrer una campaña de correo de principio a fin se repetía el mismo problema: la pantalla de una campaña hablaba de
otra cosa.

- Seguimiento de una campaña mostraba las cifras y la tabla de todas las campañas del estudio.
- El traspaso del Cierre contaba los contactos y los envíos de todas.
- El calendario mostraba los envíos, pero su fecha solo se cambiaba en un panel del editor.
- La salida de una campaña enviada pedía volver a subir los contactos.
- "A cuántos llega" se calculaba en tres lugares y daba tres cifras.
- El rendimiento de cada envío estaba en Seguimiento y en Monitoreo. En la misma campaña, "Abrieron" decía 809 en uno y
  653 en el otro, porque solo Monitoreo quita las aperturas automáticas de Apple.

## Decisión

1. **Una campaña muestra lo suyo.** Seguimiento tiene una pestaña, "Quién respondió", con las cifras de esa campaña, su
   lectura y el momento del siguiente envío. El Cierre dice qué recibe Monitoreo de ella.
2. **Lo que compara campañas es del estudio.** Flujo de respuesta, Prueba de horarios y Correo personal quedan en
   "Seguimiento de correos", que se abre desde la portada. Una dirección que los pide con `campana` la suelta y abre la
   vista del estudio.
3. **El rendimiento por envío se ve solo en Monitoreo**, en Control › Correo. Se retira "Embudo por envío" de Material y
   queda un enlace.
4. **Los envíos se arman en Preparación › Envíos**: fecha, nombre, asunto, orden y recordatorios, con un plan de fechas
   para toda la campaña. El editor queda para el contenido del correo. Los dos usan los mismos envíos guardados.
5. **Una sola cuenta de destinatarios.** De las filas de la lista a quienes reciben hay una función en el motor
   (`collection_mail_cuenta.R`), y la usan Contactos, Reglas, Envíos y Salida. Cada fila tiene un solo motivo, así que la
   suma de los motivos es la lista importada.
6. **"No contactar" es una marca del estudio**, con su motivo, y vale para todas las campañas y rondas. Se puede quitar.
7. **Un envío está enviado cuando Mailchimp o el registro de la campaña lo dicen.** Con todos enviados la salida se da
   por hecha y no vuelve a pedir pasos anteriores.

## Consecuencias

- Una campaña queda con una pestaña en Seguimiento y pierde el acceso directo a tres vistas que casi siempre se usan una
  vez por estudio. Se llega a ellas por el enlace al pie de "Quién respondió".
- Los puntos 1 a 3 son un criterio de trabajo, no un pedido expreso. Para revertirlos basta devolver las pestañas a
  `PESTANAS_DEL_CORREO_POR_SECCION`; el embudo se recupera del historial.
- El correo de un contacto no se corrige en la ficha: es la llave que une la lista con Mailchimp y con las marcas. Se
  corrige en la lista y se vuelve a importar.
- El plan de fechas evita fines de semana y las fechas del calendario académico cargado. No conoce los feriados
  nacionales.

## Cumplimiento

- `redirecciones.test.ts`: las direcciones de antes llegan a su vista de hoy.
- `navegacion.test.ts`: la campaña solo tiene "Quién respondió" en Seguimiento.
- `modeloRespuestas.test.ts` y `filasDelTraspasoCorreo.test.ts`: las cifras son de la campaña y sin lectura no hay ceros.
- `modeloRuta.test.ts`: una campaña enviada queda hecha aunque la lista cambie después.
- `test-mail-mailchimp-ruta.R`: el estado se lee con borradores y Mailchimp sin conectar.
