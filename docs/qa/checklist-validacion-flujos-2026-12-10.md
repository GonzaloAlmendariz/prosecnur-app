# Validación de flujos y entregables por módulo: checklist

Autoridad: Pedido de Gonzalo (2026-12-10); sólo él da por terminado un ítem

Tipo: Checklist de trabajo
Estado: Vigente
Fecha: 2026-12-10

Pedido: comprobar en cada módulo que el flujo funcione, se entienda, valide sus entradas, avise bien los errores y dé
resultados correctos, con casos de resultado conocido y casos límite, y revisar los entregables. Monitoreo queda en su
propio frente; en Material de campo no se tocan los archivos del PR 128.

| # | Módulo | Qué se comprobó y cómo | Dónde vive | Estado |
|---|---|---|---|---|
| 1 | Cálculo de muestra | MAS, población chica, respuesta y sobremuestra, tope en el marco, media con CV, meta menor que n, marco vacío, p = 0, e = 5: n y error contra Cochran a mano. Todos cuadran. | `calc_muestra_engine.R` | Hecho |
| 2 | Cálculo de muestra | Piso por estrato sin p por estrato: el error publicado era el de la fórmula global (±5.0) y el real con el reparto efectivo es ±5.13 (calculado a mano). Ahora se mide con el reparto y la memoria de cálculo muestra esa fórmula. | `calc_muestra_engine.R`, `calc_muestra_general_entrega.R`, `test-calc-muestra-general-piso-y-marco.R` | Hecho |
| 3 | Cálculo de muestra | Estratos que suman 10 000 con un marco de 5 000: no había aviso. Ahora se dicen las dos cifras. | `calc_muestra_general_estratificado.R` | Hecho |
| 4 | Cálculo de muestra | Neyman con p por estrato: n = 240 y reparto 150/90, iguales a Cochran 5.26. La regla de una fila con asignación de potencia se rotulaba "Proporcional". | `general/modeloEstratos.ts` | Hecho |
| 5 | Hojas de ruta | Márgenes por distrito (deff 1.5), total estratificado ±4.2, mínimos de 144 y 152 y la suma de 1184: cuadran a mano. | motor de Hojas de ruta | Hecho |
| 6 | Hojas de ruta | La lista de Selección iba por nombre de distrito y la numeración de las hojas por ubigeo: Ate abría con la UMP 8. Ahora sigue la numeración. | `mapa/seleccion/rutas.ts` | Hecho |
| 7 | Hojas de ruta | La tabla por distrito decía "1 por revisar" junto al filtro "Por revisar, 0": contaba una nota (UMP atípica). Ahora la nota sale como "Lista, con nota". | `seleccion/revisionMarco.ts`, `ResumenSeleccion.tsx` | Hecho |
| 8 | Hojas de ruta | Un reemplazo de 2,168 viviendas no se marcaba; solo las titulares. Ahora también, como nota, en Selección y en Material de campo. | `seleccion/revisionMarco.ts` | Hecho |
| 9 | Hojas de ruta | El informe de diseño muestral, si falla, mostraba "! in callr subprocess. Caused by error: !". El error de un job llega ahora con el mensaje de su causa. En la nube no se genera porque falta el paquete `quarto` (comprobado con `requireNamespace`). | `jobs.R` | Hecho |
| 10 | Formularios | 22 formularios rotos a propósito, pasados por el validador del editor y por pyxform 5. Tipo desconocido, cálculo sin fórmula, opción sin código y código repetido en la lista impiden convertir, pero eran aviso o no se veían y el servidor dejaba publicar. Ahora son error en el editor y en el servidor, con los mismos ids. Con `allow_choice_duplicates` el repetido sigue en aviso. | `xlsform_editor_validar_conversion.R`, `parsing/diagnostics.ts`, `parsing/tiposConocidos.ts` | Hecho |
| 11 | Formularios | 29 XLSForm del repo y de los proyectos de prueba pasados por las reglas nuevas: ninguno marcado de más. El XLSForm exportado del proyecto territorial convierte sin errores en pyxform. | | Hecho |
| 12 | Formularios | Una referencia a una variable que no existe es aviso aunque pyxform la rechaza: se dejó así a propósito (`test-xlsform-forms.R`, el parser marca falsos positivos). | | Sin cambio |
| 13 | Procesamiento | Frecuencias del proyecto territorial contra la base codificada, variable por variable (sexo 558 tras los 2 códigos inexistentes, hogar 559 tras el valor imposible, múltiple sobre 560): todas cuadran. | | Hecho |
| 14 | Procesamiento | Letra "b" de Cruces (hogar 5 o más, 18 a 29 frente a 30 a 44): z = 2.86, p = 0.0043, por 6 comparaciones 0.026, minúscula. Cuadra a mano. | | Hecho |
| 15 | Procesamiento | Explorar mostraba dos veces "Edad (años)" (la original y la recodificada). La recodificada lleva ahora "(Recodificada)", como en Frecuencias. | `explorador_view_builders.R` | Hecho |
| 16 | Dashboard | Porcentajes, bases y promedios de la página Perfil contra la base: cuadran (edad 42.2 con 560 casos, hogar 4.0 con 559). | | Hecho |
| 17 | Dashboard | La cifra destacada con título de dos líneas corta su línea de base: la fila es fija por el ADR 0151 y el cuerpo se desplaza. Se deja como está. | `bloques/bloques.css` | Sin cambio |
| 18 | Material de campo | Origen de la campaña territorial: UMP, zona, manzana, encuestas, viviendas y encuestador iguales a la selección de Hojas de ruta. | | Hecho |
| 19 | Material de campo | La ficha de trabajo de campo decía "zona 00100" en la cabecera y la app "zona 001". Ahora usa el mismo rótulo; el código de 5 cifras queda en "Código de zona". Cuota de la hoja (4 y 4, 1-2-2-1-1-1) correcta. | `hojas_ruta_ficha_pdf.R` | Hecho |
| 20 | Gráficos | No se pueden dibujar láminas ni PPT en la nube: hay ggplot2 3.4.4 y el motor pide la 4 (comprobado con `packageVersion`). Las cifras de las láminas salen de la misma analítica verificada en 13 y 14. | | Bloqueado en la nube |
