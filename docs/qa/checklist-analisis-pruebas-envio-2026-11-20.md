# Checklist: análisis del informe de pruebas de envío (2026-11-20)

Tipo: Checklist QA fechado
Estado: En curso
Fecha: 2026-11-20
Autoridad: Evidencia de la ejecución que documenta; no reemplaza contratos ejecutables ni ADR aceptados

Pedido de Gonzalo sobre el PDF de la medición de envíos (Material de campo › Correo › Seguimiento): un análisis más
completo y riguroso, mejor mostrado, sin rótulos simplificadores como "diferencia clara", y general para cualquier
campaña de correo, no solo Acreditación Institucional. Sigue a `checklist-pruebas-ab-correo-2026-11-20.md`. Solo
Gonzalo da este checklist por terminado.

## Decisiones (20/11)

- Se suman los cuatro análisis propuestos: efectos con intervalo, franja horaria combinada, rendimiento por
  recordatorio, y públicos con diferencia mínima detectable.
- La evidencia se expresa con la diferencia en puntos, su intervalo del 95 %, el cambio relativo, el valor p y el
  valor p ajustado por Holm. Sin rótulos verbales; el Método explica cómo se leen.

## Ítems

| # | Indicación | Dónde vive | Estado |
|---|---|---|---|
| 1 | Efectos por recordatorio: diferencia en puntos con IC 95 %, cambio relativo, p y p ajustado por Holm, en un gráfico de efectos con orientación fija (hora más tarde menos hora más temprana) | motor `collection_mail_medicion_analisis.R` + PDF | hecho: `.mmed_efectos` y gráfico de efectos en la portada. Real: solo el R2 tiene p ajustado menor que 0.05 (0.007); R3 y R5 pasan de 0.046 y 0.024 a 0.23 y 0.15 |
| 2 | Franja horaria combinada: mañana, mediodía, tarde y noche comparadas sobre todos los recordatorios, cada recordatorio y público como estrato (diferencia de Mantel-Haenszel), con Holm entre pares de franjas | motor + PDF | hecho: `.mmed_franjas_combinadas`. Real: noche frente a mañana (R3, R4, R5) +0.08 puntos (IC −0.09 a +0.25; p ajustado 0.73); noche frente a mediodía (R2) +0.53 (p ajustado 0.003) |
| 3 | Rendimiento por recordatorio: destinatarios, completas a 24 horas, tasa, completas atribuidas, parte del total y cambio frente al anterior | motor + PDF | hecho: `.mmed_rendimiento`, barras y tabla. Real: tasa a 24 horas de 4.12 % (R1) a 1.20 % (R5); el R1 aportó 29 % de las completas atribuidas |
| 4 | Públicos: efecto por público y par de franjas combinando recordatorios; diferencia mínima detectable de cada comparación (80 % de potencia, 5 % de significación) | motor + PDF | hecho: franjas por público (11 filas en lo real) y diferencia mínima detectable por recordatorio (0.36 a 2.34 puntos) |
| 5 | Sin "diferencia clara" ni "puede ser azar" en el PDF ni en las conclusiones; Método explica IC, p, Holm, Mantel-Haenszel y que las mismas personas aparecen en varios recordatorios | PDF + `.mmed_conclusiones` | hecho en PDF y conclusiones (test que falla si aparecen). La pantalla conserva sus píldoras; ver "Fuera de este checklist" |
| 6 | Que cada porcentaje diga qué es (tasa de completas sobre destinatarios, puntos porcentuales, parte de las completas) | PDF | hecho: la portada define tasa y diferencia bajo el gráfico; tarjetas con "tasa X % mayor"; barras de dirección solo con porcentaje; Método con ejemplo |
| 7 | General para cualquier campaña: nada depende de Acreditación (franjas desde la hora real, públicos desde los datos, rondas desde la configuración) | motor + tests con datos sintéticos | hecho: franjas por hora real, públicos y rondas desde los datos y la configuración; tests con datos sintéticos (tests nuevos de efectos, Holm, Mantel-Haenszel, franjas, rendimiento y diferencia mínima) |
| 8 | Tests del motor nuevo, render real leído entero, verificador y commit | `test-collection-mail-medicion.R` | hecho: tests del motor en verde, renders reales leídos en cada ronda, gates de área y verificador en verde |

## Rondas posteriores pedidas por Gonzalo (20 a 25/11)

| # | Indicación | Estado |
|---|---|---|
| 9 | Diseño editorial: sin cajas de cifras, recuadros, píldoras ni bandas | hecho |
| 10 | Menos texto y gráficos que se lean solos (mancuernas con la hora y su tasa en el mismo color) | hecho |
| 11 | Portada con el contenido del informe y un gráfico de lectura con un caso real; conclusiones al cierre | hecho |
| 12 | Que cada porcentaje se entienda: encabezados "Completaron en 24 horas" y el gráfico de lectura | hecho |
| 13 | Notas en oraciones simples, sin punto y coma ni rótulos que parafrasean | hecho |
| 14 | Recordatorios R6 a R8 y la invitación en el rendimiento; corte en la última lectura | hecho |
| 15 | Que el informe sirva sin pruebas (Rendimiento de los envíos por correo) | hecho, con test |
| 16 | Que la app lea sola la invitación y cada recordatorio nuevo al pulsar Leer envíos y completas | hecho, con test |
| 17 | `.pulso` de correos con la medición configurada, al lado del original | hecho: "Acreditacion_Institucional_2026_correos con medicion de envios.pulso"; falta llenar el nombre en la Ficha del estudio |
| 18 | La pantalla con el mismo criterio del PDF (cifras sin rótulos verbales, "puntos", tablas que caben en 1024) | hecho: verificador en verde el 25/11; también sale la razón de odds de Flujo de respuesta |

El Excel por segmentos que se envía a la DAA es el de Monitoreo › Avance › Salidas, que ya existía; no es parte de
esta medición.
