# ADR 0157: Un grupo que se repite es una tabla de su encuesta, no una base

Estado: Aceptado

Fecha: 2026-12-02

Modifica: ADR 0030, decisión 7 (variables del repeat ocultas como "fantasma" en la madre), decisión 8 en lo que pone
la tabla como chip del selector de bases, y Fase 3 "sin variables fantasma en el picker". El vocabulario "base hija"
pasa a "tabla dependiente". Precisa ADR 0061 para variables del repeat.

## Contexto

ADR 0030 resolvió el grano de un `begin_repeat`: madre ancha (una fila por encuestado) y una tabla larga por repeat
(una fila por instancia), unidas por `_parent_index` → `_index`. Lo metodológico funciona: pesos heredados de la
madre, varianza agrupada por persona, frecuencias por la identidad del roster, cruces que eligen el grano por
variable.

Pero la tabla se guardó en el mismo contenedor que las bases del estudio (`estudio$bases$<repeat>`), y casi toda la
capa de presentación trata ese contenedor como "bases del estudio". Medido el 2026-12-02 en ACNUR PDM Espacios de
Protección (617 encuestados, 868 servicios en `rep_servicios`):

- `n_bases` vale 2 en `/api/estudio`, el estado del sistema, la ficha y el Home: el estudio se presenta como
  multibase.
- Codificación, Validación, Analítica y Gráficos muestran la tabla en el selector de base, como otro público.
- Codificación lista las 14 preguntas del repeat dentro de la base principal (lee el XLSForm completo sin filtrar
  `repeat_depth`) y las busca en la data de la madre, donde no existen: "Esta pregunta no tiene respuestas" y
  `E_CODIF_SUGERIR_VARIABLE_NO_EXISTE`. Quedaron sin codificar dos abiertas con 117 y 77 textos.
- Gráficos rotula "Un informe conjunto (2 bases)"; la ficha técnica dice "2 mediciones detectadas"
  (`analitica_panel.R` toma la tabla como medición); el Tablero exige base predeterminada "porque el estudio tiene 2
  bases".
- Varias comparaciones y apilados recorren todas las entradas de `estudio$bases` sin reconocer el contrato
  relacional y pueden comparar servicios con personas como dos públicos.
- Una madre con tablas no se promueve como base limpia (`limpieza_decision_engine.R:100-109`): toda encuesta con
  repeat se queda sin base limpia vigente.

Un formulario con repeat es una sola encuesta. Multibase significa varias encuestas (públicos, mediciones, hermanas
independientes); un repeat no lo es.

## Decisión

1. **Vocabulario.** Un estudio tiene una o más *bases*; cada base es una encuesta (un formulario y su tabla
   principal) con cero o más *tablas dependientes*, una por `begin_repeat`.
2. **Una sola regla de pertenencia, calculada en R.** Una entrada de `estudio$bases` es tabla dependiente si cumple
   la encuesta a la que pertenece y el grupo que repite (`parent_base` + `repeat_group`), nunca por `source_kind` ni
   por el nombre de la clave. Que sus llaves enlacen (`link_key`, ADR 0030) es otro contrato: una tabla con llaves
   rotas sigue sin ser una encuesta. Vive en un archivo nuevo, `api/R/estudio_tablas_dependientes.R`
   (`estudio_bases_principales()`, `estudio_tabla_dependiente()`, `tabla_de_variable()`). R expone
   `rol: "principal" | "tabla_dependiente"` en el payload de cada base; el frontend solo lee `rol` y se retiran los
   filtros sueltos (`esGrupoRepetido`, `procedenciaDeBase`, `padreDeFuente`, filtros de Carga).
3. **Almacenamiento sin migración.** La tabla sigue en `estudio$bases$<repeat>` con sus llaves y su configuración
   por clave (validación, limpieza, universo, codificación, analítica). El `.pulso` no cambia de esquema.
4. **Contar para mostrar no es contar para guardar.** `n_bases` conserva su sentido actual (entradas almacenadas),
   porque decide dónde se guarda la configuración (`.analitica_config_es_por_base`, `.analitica_base_unica`), los
   nombres de entregables (ADR 0133) y los límites de carga. Se agregan `n_bases_principales` y `tablas_dependientes`
   al payload de `/api/estudio`, al estado del sistema y al manifiesto. Toda superficie (selector, Home, ficha, modo
   de informe, Tablero, modo público) usa `n_bases_principales` y `rol`.
5. **Toda iteración analítica sobre bases pasa por `estudio_bases_principales()`.** Comparar bases, significancia
   entre bases, mancuernas, tarjetas y radar entre públicos, base integrada y unificada, emparejado de ADR 0099,
   armonizada, panel de la ficha técnica, reporte comparativo y PPT por base. Se hace cumplir con un test que
   recorre los consumidores, no con una lista cerrada.
6. **Base activa.** Una tabla dependiente nunca es base activa. Al abrir un `.pulso` con `active_base = <tabla>` se
   lee como su `parent_base` en memoria, sin marcar el proyecto como modificado. `POST /api/estudio/active-base` y
   `/codif-source` con una tabla responden 200 con `active = <madre>`. Un `?base=<tabla>` explícito se acepta como
   clave interna, emitida solo por el resolvedor. Antes de esto, `.codif_with_base_active` pasa a `source=`
   explícito. Sin base elegida, la activa es la primera encuesta. La lectura de una tabla elegida como su encuesta
   entra en la fase 4: hasta que Analítica, Gráficos y el Tablero resuelvan sus preguntas por variable, elegir la
   tabla es el camino para analizarlas. Codificación ya no lo necesita: sus pedidos usan una tabla de trabajo con
   alcance de pedido y la base activa no cambia.
7. **Las preguntas del repeat se trabajan desde su encuesta.** En Validación, Codificación, Analítica, Gráficos y
   Tablero aparecen dentro de la base principal, en su lugar del formulario, marcadas como de la tabla. Cada lectura
   y cada edición se dirige a la clave de la tabla con `tabla_de_variable()`. Los jobs `callr` reciben la clave ya
   resuelta.
8. **Configuración en la clave de la tabla.** La codificación, las etiquetas y la limpieza de una variable del
   repeat se guardan en la clave de la tabla aunque se editen desde la encuesta. Así no cambian
   `.codif_apply_complete`, `.codif_all_required_bases_applied` ni `plantilla_codigos_file_id`, y los proyectos que
   ya codificaron con la tabla elegida siguen leyéndose. "Codificación aplicada" se evalúa por encuesta.
9. **Grano y denominador.** La unidad por defecto de una pregunta del repeat es el registro de la tabla (servicio),
   porque la pregunta se hizo por servicio. Rótulo mínimo de toda cifra: "Base: 868 servicios (617 encuestados)";
   con filtro o `relevant`, la base son los registros aplicables ("Base: 412 servicios con respuesta (298
   encuestados)"). El peso es el de la persona copiado a cada registro, y se dice. La "Base: 617" de una sección no
   se hereda a las preguntas de la tabla. Siguen de ADR 0030: varianza agrupada por persona, mínimo de 8 personas
   para letras, sin recalibrar pesos sobre registros.
10. **Lecturas por persona.** Son legítimas si declaran su base y se calculan con una fila por persona: "% de
    encuestados con al menos un servicio con trato malo", "servicios por encuestado". Son errores: dividir registros
    entre personas, rotular un porcentaje de servicios como "% de encuestados", sumar o promediar porcentajes por
    servicio, sumar `n_personas` de cada servicio como total. Por ahora la app no las calcula (punto 14).
11. **Depuración en cascada.** Excluir un caso de la madre excluye sus registros por `link_key` (modelo de
    `.cuf_prepare_tree`, `carga_universe_filter.R:409`). Depurar un registro no toca la pregunta de la madre que lo
    generó (`services`); la diferencia queda como hallazgo de `repeat_length`. Registros sin madre y madres que
    declaran servicios sin registros se cuentan y se avisan. Con esta regla, una madre con tablas sí se promueve
    como base limpia: madre y tablas juntas.
12. **Codificar y aplicar.** Se reutiliza el soporte existente del flujo híbrido (`codif_detector_repeat`,
    `lector_codif_repeat`, `escribir_plantilla_familias_repeat`) en vez de abrir un tercer camino. Las `_recod` se
    escriben en la tabla y se cruzan por `_index`, nunca por posición; la tabla conserva `_index`, `_parent_index` y
    `_submission__id`. En una select_multiple del repeat, variable tokenizada y dummies se mantienen sincronizadas.
    Los no aplicables por `relevant` sobre `current_code` quedan como no aplicable, no como "sin codificar": el
    avance de `srv_temas_other` se mide sobre 117 textos, no sobre 868 registros. Volver a cargar la madre no debe
    borrar las `_recod` de la tabla.
13. **Entrega.** La base de una encuesta con repeat se entrega como libro relacional (hoja principal y una hoja por
    tabla, con llaves). No se agrega una versión ancha salvo pedido del cliente.

14. **Decisiones de producto (Gonzalo, 2026-12-02).**
    - Una pregunta del repeat se muestra por defecto abierta por cada servicio (identidad del roster), como ya
      salen las frecuencias de la tabla.
    - Por ahora solo se calculan cifras por registro; el indicador por persona (punto 10) queda para una unidad
      propia.
    - La base se entrega solo como libro relacional.
    - Excluir un encuestado en la limpieza excluye sus servicios (punto 11).

## Consecuencias

- ACNUR PDM pasa a verse como una encuesta: sin selector de base, sin "informe conjunto", con las abiertas del
  repeat codificables donde el analista las busca, y con base limpia promovible.
- ADR 0030 se conserva en llaves, grano, pesos, clustering y frecuencias por roster.
- Riesgo: cada motor que hoy recibe "la base activa" necesita el ruteo por variable. Se mitiga con el resolvedor
  único y tests de contrato por sección.
- Riesgo: configuración guardada en la clave de la tabla queda huérfana si el repeat se renombra o se reimporta;
  debe fallar o avisar.
- Repeats anidados siguen fuera (límite de ADR 0030).

## Cumplimiento

Fases, cada una commiteable con su gate:

1. **Contrato R**: archivo `estudio_tablas_dependientes.R`, `rol` en el payload, `n_bases_principales` en
   `/api/estudio`, estado y manifiesto, normalización de `active_base`, `.codif_with_base_active` con `source=`.
   Gate: `make gate-area AREA=estudio` con un test madre + repeat que hoy da rojo.
2. **Presentación**: selectores, Home, ficha, modo de informe y Tablero leen `rol` y `n_bases_principales`. Gate:
   `make gate-front AREA=procesamiento`, contratos y capturas en la matriz de viewports.
3. **Codificación con resolvedor**: lista, textos, sugerir, guardar y aplicar desde la encuesta. Gate: sobre
   `acnur_pdm`, `srv_temas_other` lista sus textos desde la base principal, `sugerencias-seccion` responde, las
   `_recod` quedan en la tabla con llaves intactas y el libro relacional se exporta.
4. **Validación, limpieza en cascada, Analítica, Gráficos y Tablero** por variable, más el test que recorre los
   consumidores del punto 5. Gate por área y `revisor-metodologico` sobre denominadores y rótulos, con test del peor
   caso por celda (servicio × sexo de menor n) y de cardinalidad por persona (registros = servicios marcados).
5. **Entrega**: libro relacional, nombres de entregables y modo público por `rol`. Gate: render real del
   entregable y `verificador`.

Regla de verde por conformidad: cada test se entrega con el caso que lo pone rojo sobre el código actual. Al
aceptarse, ADR 0030 y `docs/adrs/README.md` anotan "Modificado por 0157".

## Notas

Relacionado: ADR 0030 (grupos repeat), ADR 0017 (base panel), ADR 0061 (config de analítica por base), ADR 0099
(fuentes emparejadas por pregunta), ADR 0133 (entregables, un nombre).
Revisado por revisor-metodologico y guardian-contratos antes de aceptarse.
