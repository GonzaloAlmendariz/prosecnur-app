# Procesamiento y Gráficos: pasada de profundidad (2026-12-09)

Recorrido del capítulo 03 de la guía de uso sobre la app real (práctica de la Sesión 3, scripts de captura del generador) y arreglos de lo que aparece. Un ítem por hallazgo; se marca cuando está hecho y verificado.

| # | Hallazgo | Dónde vive | Estado |
|---|---|---|---|
| H1 | (P30 del checklist del 08-12) Una calculada guardada en otra sesión decía "Sin cuenta" en Carga > Variables y su ficha no traía la distribución | `api/R/base_variables_servicio.R` (`.base_variables_resumenes`, GET `/api/carga/base-variables` publica `resumenes`), `frontend/src/api/baseVariables.ts`, `useVariablesBase.ts` | Hecho: el resumen se deriva de la data y de la regla, así que no se guarda en el `.pulso`: se recalcula al leer. Test R de persistencia (reabrir el `.pulso` da la misma cuenta) y vitest del reductor |
| H2 | Carga > Variables: en la ficha, "Etiqueta en el informe" quedaba pegado a su valor | `carga/pestanas/variables/variables.css` (`.pulso-variables-dl dt`) | Hecho |
| H3 | Validación > Nueva regla, respuesta fuera de lista: "Sexo tiene un valor fuera de la lista permitida (10 valores)" con 3 opciones; contaba los códigos especiales 90 y 94 a 99 | `validacion/customRuleNarrative.ts` (`fuera_catalogo`) | Hecho: "no está entre sus 3 valores permitidos ni es un código especial" |
| H4 | Validación > selector de pregunta: el código y la etiqueta se leían pegados ("sexoSexo") y el punto del tipo no se veía | `validacion/reglas/campos/buscadorDePregunta.css` (la regla del kit volvía caja de texto al primer hijo del disparador) | Hecho |
| H5 | Validación > Cierre: tras cerrar, la banda seguía diciendo "casos quedarían en la base limpia" hasta cambiar de sección | `validacion/cierre/useCierre.ts` avisa `pulso:estudio-cambio`; `procesamiento/banda/BandaDeProcesamiento.tsx` lo escucha | Hecho |
| H6 | Validación > Cierre: la tarjeta se titulaba "Lista para análisis" aun con la base sin cerrar | `validacion/cierre/ListaParaAnalisis.tsx` | Hecho: "Condiciones para el análisis" |
| H7 | Validación > Cierre: con la base cerrada no había paso siguiente (Revisión sí lleva a Validación) | `validacion/cierre/ListaParaAnalisis.tsx` | Hecho: "Ir a Codificación" cuando el sello está en verde |
| H8 | Codificación > Preguntas: la nota del estado se cortaba ("6 respuestas sin ...") | `codificacion/preguntas/preguntas.css` | Hecho: dos renglones antes de cortar |
| H9 | Codificación > rangos de una numérica: no se veía cuántos casos caen en cada valor ni qué valores quedan sin rango | `codificacion/codificar/distribucionDeRangos.ts`, `DistribucionDeRangos.tsx`, `IntegerCodificador.tsx` | Hecho: gráfico "Casos por valor", una barra por valor coloreada por su rango y rayada si no cae en ninguno (hasta 120 valores) |
| H10 | Codificación > lista de preguntas: una abierta recién codificada seguía diciendo "Por definir" | `codificacion/codificar/ListaDePreguntas.tsx` | Hecho: cuenta con el avance de la sesión |
| H11 | Analítica > Categorías: las listas de una sola pregunta se titulaban con el `list_name` | `analitica/panes/ordenCategoriasModel.ts`, `categorias/PanelDeListas.tsx` | Hecho: título = etiqueta de la pregunta; el código queda chico al lado |
| H12 | Analítica > Indicadores: la definición del puntaje repetía la raíz común de cada ítem de batería | `analitica/indicadores/modeloDeIndicadores.ts` (`nombresDeBateria`) | Hecho |
| H13 | Analítica > Indicadores: "Uso" decía "2 citas en láminas" sin llevar a ellas (pedido del hilo del Dashboard) | `modeloDeIndicadores.ts` (`usosConDestino`), `FichaDeIndicador.tsx` | Hecho: enlaces a Gráficos > Láminas y al Dashboard |
| H14 | Analítica > Tablas: el grupo de numéricas se rotulaba "Del formulario" y el de las demás preguntas también | `tablas/NumericasDelArchivo.tsx`, `tablas/preguntasModelo.ts` | Hecho: "Sugeridas" y "Más variables de la base" |
| H15 | Estado del estudio: con todo Procesamiento listo no había paso al Dashboard | `procesamiento/estado/PanelQueSigue.tsx`, `EstadoDelEstudioPage.tsx`, `project/ProjectModulesContext.tsx` (`useProjectModulesOpcional`) | Hecho: "Ir al Dashboard" cuando el módulo está en el proyecto |
| H16 | Gráficos > Láminas en pantalla táctil: el asa de arrastre tapaba el texto de la miniatura de respaldo | `graficos/laminas/ordenLaminas.css` | Hecho |
