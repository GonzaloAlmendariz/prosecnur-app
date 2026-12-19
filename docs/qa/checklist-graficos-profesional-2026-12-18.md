# Checklist: Gráficos y su PPT a la altura de los informes finales (2026-12-18)

Tipo: Checklist vivo
Estado: En curso
Fecha: 2026-12-18
Autoridad: pedido de Gonzalo del 2026-12-18: filtros con varias respuestas a la vez (más de una región), botones más elegantes, mejor dinamismo, orden de mayor a menor salvo escalas, y el PPT al nivel de los informes finales de Pulso PUCP.

Método: el plan sugerido del proyecto sintético de la demo de Procesamiento se renderiza con el motor antes y después
de cada cambio y se lee lámina por lámina contra los informes finales de Arte (53 láminas) y Contabilidad (73 láminas)
de 2026. La interfaz se recorre con el mismo proyecto a 1440x1000.

| # | Ítem | Dónde vive | Estado |
|---|------|-----------|--------|
| 1 | El botón "Filtrar respuestas" no aparecía nunca en el inspector: `filtros` no viaja en `args` del registro y el inspector lo buscaba ahí. El registro marca `admite_filtros`. | `graficos_metadata.R`, `DatosGrafico.tsx`, `metadataSanitizers.ts` | Hecho |
| 2 | Filtrar por varias respuestas a la vez ("Región: Lima o Cusco"): tarjeta por condición, pregunta con el selector del kit, "Es alguna de / No es ninguna de" y las respuestas como fichas con su n. Números y textos se escriben. Arriba, las condiciones en una frase y la base que queda. Reemplaza al "Motor de filtros", que pedía códigos separados por comas. | `laminas/filtros/` | Hecho |
| 3 | La opción múltiple no se ofrece como filtro: la celda guarda varias respuestas juntas y la igualdad no las separa. | `modeloFiltros.ts` | Hecho (anotado como límite) |
| 4 | Portada como la de los finales: "Informe de resultados", "Por encargo de" el cliente de la Ficha y el mes del informe ("Diciembre, 2026"). El periodo de campo sigue en la ficha técnica. Sin cliente no se escribe encargo. | `graficos_plan_informe_pulso.R` | Hecho |
| 5 | Índice detrás de la portada (antes iba detrás de la ficha técnica). | `graficos_plan_informe_pulso.R` | Hecho |
| 6 | Objetivo del estudio en su lámina (panel azul con la diana) cuando la Ficha lo declara; con varias bases, cada público como actor. | `graficos_plan_informe_pulso.R` | Hecho |
| 7 | Contraportada con el logo y el contacto de PULSO PUCP al final del informe. | `graficos_plan_coverage.R` | Hecho |
| 8 | Preguntas de perfil y de temas (Sexo, Grupo de edad, Ciclo, Horas, cambios a la carrera) en barras por categoría, como el perfil de los finales; la barra al 100 % queda para la escala de opinión con Top Two Box. El orden lo pone la regla de Gráficos: de mayor a menor, las ordinales en el orden del formulario. | `graficos_plan_coverage.R` | Hecho |
| 9 | Títulos de contenido en mayúsculas como en los finales. | motor de láminas | Decidido (Gonzalo, 18-12): depende del estudio. El plan sugerido sigue titulando por pregunta en tipo oración; quien arma el informe cambia el título por lámina. Antes: los finales titulan por tema ("BIENESTAR UNIVERSITARIO") y el plan titula por pregunta; en mayúsculas una pregunta larga se lee peor. Se decide junto con títulos por tema. |
| 10 | Sí / No en barra al 100 % en lugar de torta, como los finales. | `graficos_plan_coverage.R` | Decidido (Gonzalo, 18-12): depende del estudio. El plan sugerido conserva la torta para dos opciones y la lámina se cambia a barra desde el selector de gráfico. Antes: cambiaba una decisión previa del plan sugerido (torta para dos opciones); se consulta antes. |

Capturas: carpeta del proyecto `graficos-profesional-2026-12-18/` (antes y después del PPT y del panel de filtros).
