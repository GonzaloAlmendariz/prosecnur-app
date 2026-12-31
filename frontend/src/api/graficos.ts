// graficos.ts — gráficos (PPT/Word) y su configuración.
// Extraído de client.ts (split por dominio, 2026-07). Los consumidores
// importan del barrel ./client; este módulo no cambia el contrato.

import { apiFetch, getSession, handle, headers } from "./core";
import { normalizarAvisosConfig, publicarAvisosConfig } from "./graficosAvisosConfig";
import { normalizeGraficosCategorias, type GraficosCategorias } from "./graficosCategoriasNormalizer";
import { normalizeGraficosConfigBundle } from "./graficosConfigNormalizer";
import type { JobStart } from "./jobs";
import type { RotulosCortosPlan } from "./graficosRotulosPlan";
import type { WordFijado } from "./graficosWordFijado";

export type { WordFijado, WordFijadoValor } from "./graficosWordFijado";
// Diferencias entre grupos (ADR 0128 §5): la regla del estudio y el resultado por lámina viven en su propio módulo.
export * from "./graficosDiferencias";

// ---------- Gráficos (PPT/Word) ----------
//
// El registry backend es ahora un catálogo RICO con copy humano, tipos
// de input por arg, agrupación semántica y choices. La UI construye todo
// el editor dinámicamente a partir de este metadata.
// La fuente de verdad vive en `api/R/graficos_metadata.R`.

// Nombres canónicos de los tipos de slide en prosecnur (en español).
// Reemplaza los nombres viejos en inglés (p_slide_title, p_slide_1, etc.).
// Los 36 tipos de `.SLIDES_META` (api/R/graficos_metadata.R), espejo de api/inst/catalogos/graficos_tipos.json.
// `laminas/selectores/tiposLamina.test.ts` falla si el registro gana o pierde un tipo y este union no lo sigue.
export type SlideType =
  // Estructurales (sin slots de gráfico)
  | "p_slide_portada"
  | "p_slide_indice"
  | "p_slide_seccion"
  | "p_slide_objetivo_icono"
  | "p_slide_texto"
  | "p_slide_tabla_tecnica"
  | "p_slide_top_two_box"
  | "p_slide_redondeo"
  | "p_slide_cierre"
  | "p_slide_estandar"
  // 1 gráfico
  | "p_slide_1_grafico"
  | "p_slide_1_grafico_narrativo"
  | "p_slide_grafico_texto_derecha"
  | "p_slide_grafico_texto_izquierda"
  // Tabla y cifras del informe (fuera del selector hasta tener inspector; los planes que las traen se muestran)
  | "p_slide_resumen_diferencias"
  | "p_slide_hallazgos"
  | "p_slide_cierre_hallazgos"
  // 2 gráficos
  | "p_slide_2_graficos"
  | "p_slide_2_graficos_narrativo"
  | "p_slide_2_graficos_texto_izquierda"
  | "p_slide_2_graficos_texto_derecha"
  | "p_slide_2_graficos_vertical"
  | "p_slide_2_graficos_asimetrico"
  | "p_slide_cifras_y_graficos"
  // 3 gráficos
  | "p_slide_3_graficos_2mas1"
  | "p_slide_3_graficos_1mas2"
  | "p_slide_3_graficos_fila"
  | "p_slide_3_graficos_1arriba"
  // Grid 4
  | "p_slide_4_graficos"
  | "p_slide_resumen_publico"
  // Población
  | "p_slide_3_graficos_poblacion_tira"
  | "p_slide_3_graficos_poblacion_corona"
  | "p_slide_3_graficos_poblacion_cifras"
  | "p_slide_5_graficos_poblacion"
  | "p_slide_6_graficos_poblacion"
  // Población antigua (fuera del selector; los planes que la usan la siguen editando)
  | "p_slide_2_graficos_poblacion"
  | "p_slide_3_graficos_poblacion"
  | "p_slide_4_graficos_poblacion";

export type SlideCategoria =
  | "estructural"
  | "1grafico"
  | "2graficos"
  | "4graficos"
  | "poblacion"
  | "otro";

export type SlideBlueprintKind =
  | "cover"
  | "index"
  | "section"
  | "objective"
  | "text"
  | "technical"
  | "topTwo"
  | "single"
  | "singleNarrative"
  | "splitRight"
  | "splitLeft"
  | "two"
  | "twoNarrative"
  | "twoTextLeft"
  | "twoTextRight"
  | "grid4"
  | "population2"
  | "population4"
  | "population5"
  | "population6"
  // Sentinel exclusivo del frontend para metadata ausente o futura.
  | "neutral";

export type SlideBlueprint = {
  kind: SlideBlueprintKind;
  ppt_layout: string;
  structure_label: string;
};

export type SlideSlotRole = "chart" | "icon" | "unknown";

export type SlideSlotSpec = {
  name: string;
  role: SlideSlotRole;
  label: string;
};

export type GraficadorCategoria =
  | "distribution"
  | "numeric"
  | "comparison"
  | "text"
  | "dimensions"
  | "territory"
  | "other";

export type GraficadorBlueprintKind =
  | "bars-grouped"
  | "bars-categorical"
  | "bars-stacked"
  | "bars-multi-stacked"
  | "pie"
  | "donut"
  | "numeric"
  | "histogram"
  | "boxplot"
  | "mean-range"
  | "bars-diverging"
  | "comparison-dots"
  | "dumbbell"
  | "panorama"
  | "quadrant"
  | "lollipop"
  | "line-series"
  | "radar"
  | "table"
  | "word-cloud"
  | "territory-map"
  | "dimension-heatmap"
  // Sentinel exclusivo del frontend para formas que aún no conoce.
  | "future";

export type GraficadorCapabilityKey =
  | ""
  | "dimensions"
  | "territorial_coverage"
  | "equivalences_exactly_two"
  | "equivalences_temporal"
  | "unknown";

export type GraficadorAuthoringMode = "direct" | "generated" | "unknown";

export type GraficadorDataRequirement =
  | "var_or_vars"
  | "var_cruces_corte"
  | "named_vars"
  | "capability"
  | "unknown";

export type GraficadorRef = {
  graficador: string;
  args: Record<string, unknown>;
};

export type SlidePayload = Record<string, unknown>;

export type Slide = {
  id: string;
  tipo: SlideType;
  payload: SlidePayload;
  /**
   * De dónde salió la diapositiva. `equivalencias` marca las que deriva la
   * matriz (ADR 0063/0064) y es lo que permite regenerar ese bloque sin tocar
   * las que alguien armó a mano. El `id` no sirve para esto: al aplicar, el plan
   * se clona con ids nuevos. Ausente = la puso una persona.
   */
  origen?: string;
};

export type PlanJson = {
  slides: Slide[];
  /** Rótulos cortos del mazo (ADR 0141): opciones (rótulo completo → corto) y, en la clave reservada `preguntas`,
   * `base$var` → corto. Las ediciones del editor conservan este y cualquier otro campo de la raíz del plan. */
  rotulos_cortos?: RotulosCortosPlan;
  /** Preguntas clave del estudio (H14): referencias como las escriben los gráficos (`var` o `base$var`). El motor propone
   * a partir de ellas los hallazgos del resumen ejecutivo. Vacía o ausente, ninguna. */
  preguntas_clave?: string[];
};

// Tipos de input que el editor reconoce. Cada `tipo_input` mapea a un
// control UI específico del editor de láminas.
export type ArgTipoInput =
  | "variable"
  | "variable_opt"
  | "variables_list"
  | "string"
  | "textarea"
  | "technical_rows"
  | "number"
  | "bool"
  | "choice"
  | "codigos_list"
  // multiflag: multi-select de tokens con opciones cerradas.
  // El valor es un array de strings (mismos value que en `opciones`).
  // Ej. textos_negrita = c("titulo", "leyenda"). Se renderiza como
  // chips toggleables — ni texto libre ni radio exclusivo.
  | "multiflag"
  // color: picker de color (swatch + hex + popover con paletas del
  // estudio y presets comunes). Acepta hex (#RRGGBB / #RGB) o
  // keywords CSS (white, black, transparent). Se renderiza con
  // <input type="color"> nativo como fallback al popover custom.
  | "color"
  // colores_list: una lista ORDENADA de colores, un picker por ranura. Nace
  // de los focos del Índice, que se declaraban en un campo de texto libre
  // anunciado como «Colores HEX» cuyo placeholder era `88, 90, 96`. El orden
  // importa y las ranuras tienen nombre (`ranuras`), así que el analista ve
  // «Objetivo», «Metodología»… en vez de contar posiciones.
  | "colores_list"
  // iconos_list: lo mismo para íconos. Cada ranura abre el catálogo de
  // Configuración global en vez de pedir que se teclee una ruta SVG/PNG.
  | "iconos_list"
  // categorias_escala: marca las categorías de un indicador (Top 2 Box…) sobre
  // las escalas REALES del estudio, agrupadas por lista y con las bases que la
  // usan. Sustituye al texto libre, donde había que acertar la mayúscula y el
  // código de memoria. El valor sigue siendo la lista plana de etiquetas que
  // el motor empareja.
  | "categorias_escala"
  // orden_categorias: filas reordenables con subir/bajar, como los slides.
  // Sustituye al texto libre donde había que teclear los códigos en orden.
  | "orden_categorias"
  // base_labels: una caja por base del estudio para renombrar las columnas de
  // una tabla comparativa. El valor viaja como texto `clave=Título` por línea
  // —el mismo formato que `titulos_grupo`— pero el analista nunca lo escribe:
  // la aplicación ya sabe cuántas bases hay y cómo se llaman.
  | "base_labels"
  // Comparación entre grupos (graficos_comparacion_opciones.R): un color por público, la clave de un público y títulos
  // antes de una fila (`[{ desde: 1, texto: "…" }]`).
  | "base_colors"
  | "publico"
  | "secciones_filas"
  // series_colors: editor visual de pares serie → color. El valor viaja
  // como objeto nombrado { "Serie": "#RRGGBB" }, sin edición JSON.
  | "series_colors"
  // partes: filas { rotulo, codigos, y?, color? } sobre las respuestas de la
  // pregunta `var` del mismo gráfico (líneas y franja del total de
  // p_lineas_nivel). `y` y `color` no se editan pero se conservan.
  | "partes"
  // hallazgos_capitulos: capítulos { titulo, titular?, cifras: [{ var, fila?, texto, comparacion, … }] } del resumen
  // ejecutivo de «Hallazgos clave» (p_slide_hallazgos). Lo que el editor no maneja (`sumar`, `filtros`…) se conserva.
  | "hallazgos_capitulos"
  // resumen_capitulos: capítulos { titulo, filas: [{ var, fila?, rotulo, … }] } de «Resumen de diferencias»
  // (p_slide_resumen_diferencias). Lo que el editor no maneja (`top2box`, `base_rotulo`…) se conserva.
  | "resumen_capitulos"
  // regla_preguntas: {tipo, n?, umbral?, agregar?, quitar?} con que una lámina de resumen elige sus preguntas
  // (ADR 0135); el conteo en vivo es `apiGraficosConteoRegla` (graficosRegla.ts).
  | "regla_preguntas"
  // universo_categorias: por base {modo: "conteos" | "porcentajes", total?, variable?, categorias: [{codigo, etiqueta,
  // valor}]} de la cobertura por categorías (ADR 0140); las categorías salen de `apiGraficosCategoriasCobertura`.
  | "universo_categorias"
  // cierre_hallazgos: hallazgos {lamina, cifra, texto, cifra_al_escribir?} del cierre (p_slide_cierre_hallazgos,
  // ADR 0135 §6); las cifras de cada lámina son `apiGraficosCifras` (graficosCifras.ts).
  | "cierre_hallazgos"
  | "icono"
  | "overrides"
  | "filtros"
  | "base_config"
  | "meta";

export type ArgGrupo =
  | "datos"
  | "lectura"
  | "valores"
  | "leyenda"
  | "espacio"
  | "diagnostico"
  | "textos"
  | "estilo"
  | "filtro"
  | "semaforo"
  | "canvas"   // dimensiones del canvas interno (canvas_w_*, canvas_h_*,
               // alto_por_categoria…) — concentra ~10 args por preset que
               // antes iban a "avanzado" y lo saturaban.
  | "tabla"    // específico de radar_tabla: todo lo que afecta la tabla
               // derecha (tabla_header_fill, tabla_body_size, …).
  | "word"     // W6: cómo sale el gráfico en el documento Word (multiapiladas).
  | "avanzado";

export type ArgChoice = {
  value: string;
  label: string;
  hint?: string;
};

export type ArgMetadataDependencia = {
  arg: string;
  valores: string[];
};

export type ArgMetadata = {
  name: string;
  label: string;
  tipo_input: ArgTipoInput;
  grupo: ArgGrupo;
  descripcion?: string;
  unidad?: string;
  /** El valor viaja en `args.overrides`, no al nivel del slot.
   *
   *  Los constructores del plan (`p_barras_agrupadas()` y compañía) declaran
   *  sus formals y NO tienen `...`: un arg del graficador guardado al nivel del
   *  slot se cae al construir el elemento y nunca llega al motor. `overrides`
   *  es la puerta declarada para todo lo que no es formal del constructor. */
  via_overrides?: boolean;
  min?: number;
  max?: number;
  step?: number;
  control?: "stepper" | "slider" | string;
  relacionados?: string[];
  efecto?: string;
  choices?: ArgChoice[];
  depende?: ArgMetadataDependencia;
  // Opciones para `multiflag` (multi-select cerrado). Cada entry define
  // un token aceptable. Si el arg es `multiflag` y `opciones` no viene,
  // el UI lo degrada a texto libre como fallback de compat.
  opciones?: ArgChoice[];
  // Valor por defecto documentado en el registry. Puede ser string/number/
  // bool. Usado por el PresetsEditor como placeholder visual.
  default?: unknown;
  // Nombre de cada posición para `colores_list` / `iconos_list`. El valor
  // viaja como lista ordenada, pero el analista no debería tener que contar
  // posiciones para saber cuál es el foco de «Resultados».
  ranuras?: string[];
  // Fuente de la que salen las ranuras cuando NO son fijas. `secciones_indice`
  // = una por sección declarada en el slide, con su título. Los focos de un
  // estudio no son siempre los mismos, así que el registry declara de dónde
  // vienen y no cuáles son.
  ranuras_desde?: "secciones_indice";
  // Placeholder concreto del campo. Sin esto, `codigos_list` muestra siempre
  // «ej. 88, 90, 96», que bajo «Categorías del Top 2 Box» pide lo contrario
  // de lo que el motor espera.
  ejemplo?: string;
};

export type SlideMetadata = {
  // El registry puede adelantarse al union persistible de Slide.tipo.
  name: string;
  render_key: string;
  titulo_humano: string;
  descripcion: string;
  icono_ui: string;
  categoria: SlideCategoria;
  blueprint?: SlideBlueprint;
  // Presencia y ausencia son semánticamente distintas: presente (incluso [])
  // manda; sólo ausente permite compatibilidad con `slots` legacy.
  slot_specs?: SlideSlotSpec[];
  slots: string[];
  guia?: GuiaDeUso;
  /** FALSE: no se ofrece al insertar (p. ej. láminas de población antiguas); los planes que ya la usan la editan. */
  en_selector?: boolean;
  args: ArgMetadata[];
  // args del formals() de la función R que no están en el catálogo curado
  // (el backend los usa con defaults; el frontend normalmente no los expone)
  args_extra: string[];
};

/** Para qué sirve un gráfico o una lámina (api/R/graficos_guia_uso.R), en palabras que valen para cualquier estudio. */
export type GuiaDeUso = { responde: string; compara: string; /** Solo si el nombre del gráfico no la deja clara. */ medida?: string; no_conviene: string };

export type GraficadorMetadata = {
  name: string;
  titulo_humano: string;
  descripcion: string;
  icono_ui: string;
  categoria?: GraficadorCategoria;
  blueprint?: GraficadorBlueprintKind;
  // "dimensiones" indica que requiere reporte_dimensiones() ejecutado primero
  requisito?: string;
  guia?: GuiaDeUso;
  feature_kind?: string;
  available?: boolean;
  /** FALSE: no se ofrece en el selector de gráficos (p. ej. FODA); los planes que ya lo usan lo conservan. */
  en_selector?: boolean;
  disabled_reason?: string;
  // Contrato machine-readable de disponibilidad y autoría. Son opcionales en
  // el tipo porque un backend legacy puede omitirlos; el normalizador y los
  // consumidores resuelven esa ausencia de forma explícita.
  capability_key?: GraficadorCapabilityKey;
  requirement_label?: string;
  authoring_mode?: GraficadorAuthoringMode;
  data_requirement?: GraficadorDataRequirement;
  preset_key?: string;
  args: ArgMetadata[];
  args_extra: string[];
  /** El gráfico acepta `args.filtros` (panel "Filtrar respuestas"); `filtros` no viaja en `args`. */
  admite_filtros?: boolean;
};

/** Tipo de gráfico retirado (ADR 0137, fase 1): un plan guardado lo conserva y la ranura sale en blanco con aviso. */
export type GraficadorRetirado = {
  name: string;
  titulo_humano: string;
  adr: string;
  /** `graficador` vacío: el reemplazo no es un tipo del registro (las tarjetas de diferencias, el FODA del Dashboard). */
  reemplazo: { texto: string; graficador: string };
};

export type Registry = {
  slides: SlideMetadata[];
  graficadores: GraficadorMetadata[];
  /** Aditivo en GET /api/graficos/registry; el normalizador lo deja en `[]` si no llega. */
  retirados: GraficadorRetirado[];
};

export type VarInfo = {
  name: string;
  label: string;
  tipo: string;
  seccion: string;
  list_name?: string;
  choices?: { name: string; label: string }[];
  scale_signature?: string;
  graphable?: boolean;
  exclusion_reason?: string;
  is_recoded?: boolean;
  raw_parent?: string | null;
  preferred_variable?: string | null;
  covered_by?: string | null;
  integrated_in?: string | null;
  is_preferred?: boolean;
  data_available?: boolean;
  n_non_empty?: number;
  source_kind?: string;
  group_path?: string;
  section_reliable?: boolean;
  status?: string;
  coverage_countable?: boolean;
  /** La pregunta que la habilita según su `relevant` (sólo condiciones simples); un `NULL` de R llega como `{}`. */
  habilitada_por?: { var?: string; codigos?: string[] | string; rotulos?: string[] | string } | null;
};

export async function apiGraficosRegistry(): Promise<unknown> {
  return handle<unknown>(await apiFetch("/api/graficos/registry", { headers: headers() }));
}

// Metadata de los presets globales (p_presets). Cada entrada es un tipo
// (base, barras_apiladas, pie, dim_radar, …) con args curados para el
// PresetsEditor. Complementa a /registry (que cubre slides y graficadores,
// no presets globales).
/** Clasificación de la familia para la pestaña «Cálculos».
 *
 *  La sirve el motor (`graficos_calculos_gobernados.R`) en vez de repetirse
 *  aquí: qué familia rotula porcentajes y cuál puede elegir método es una
 *  decisión del dominio, y con la lista en dos sitios acaban discrepando.
 *  Ausente = la familia no rotula porcentajes de una distribución. */
export type PresetCalculosMeta = {
  familia_porcentaje: boolean;
  /** Las categorías suman 100 %. Solo entonces el reparto significa algo. */
  cierra_100: boolean;
  admite_metodo: boolean;
  /** `decimales`, `decimales_pct` o `valores_decimales` según la familia. */
  campo_decimales: string;
};

export type PresetMetadata = {
  name: string;
  titulo_humano: string;
  descripcion: string;
  icono_ui: string;
  args: ArgMetadata[];
  calculos?: PresetCalculosMeta;
  /** Ajustes del Word que fija el recetario (`normalizeWordFijado`). Ausente = el Word respeta todos los args. */
  word_fijado?: WordFijado[];
};

export type PresetsRegistry = {
  presets: PresetMetadata[];
};

export async function apiGraficosPresetsMetadata() {
  return handle<PresetsRegistry>(
    await apiFetch("/api/graficos/presets-metadata", { headers: headers() })
  );
}

// "Guardar como default" / "Restaurar fábrica" para los presets.
//
// El backend mantiene dos niveles de default:
//   1. factory: `.PRESETS_DEFAULT_PULSO` (hardcoded, del QMD).
//   2. user: lo que el analista guardó con POST /presets-defaults.
// El `apiGraficosConfigGet` inicial usa (2) si existe, sino (1).

export async function apiGraficosPresetsDefaultsGet() {
  return handle<{ ok: true; presets: Record<string, Record<string, unknown>>; es_custom: boolean }>(
    await apiFetch("/api/graficos/presets-defaults", { headers: headers() })
  );
}

export async function apiGraficosPresetsDefaultsSave(presets?: Record<string, Record<string, unknown>>) {
  return handle<{ ok: true; saved_at: string }>(
    await apiFetch("/api/graficos/presets-defaults", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify(presets ? { presets } : {}),
    })
  );
}

export async function apiGraficosPresetsDefaultsReset() {
  return handle<{ ok: true }>(
    await apiFetch("/api/graficos/presets-defaults", {
      method: "DELETE",
      headers: headers(),
    })
  );
}

// Overrides defaults — mismo contrato que presets defaults, pero para
// la lista de overrides reusables que arrancan en cualquier estudio
// nuevo. El shape es un array (no un record) porque los overrides
// tienen id propio y pueden duplicarse por `tipo_preset`.
export type OverrideDefaultEntry = {
  id: string;
  nombre: string;
  tipo_preset: string;
  args: Record<string, unknown>;
};

export async function apiGraficosOverridesDefaultsGet() {
  return handle<{ ok: true; overrides: OverrideDefaultEntry[]; es_custom: boolean }>(
    await apiFetch("/api/graficos/overrides-defaults", { headers: headers() })
  );
}

export async function apiGraficosOverridesDefaultsSave(overrides?: OverrideDefaultEntry[]) {
  return handle<{ ok: true; saved_at: string }>(
    await apiFetch("/api/graficos/overrides-defaults", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify(overrides ? { overrides } : {}),
    })
  );
}

export async function apiGraficosOverridesDefaultsReset() {
  return handle<{ ok: true }>(
    await apiFetch("/api/graficos/overrides-defaults", {
      method: "DELETE",
      headers: headers(),
    })
  );
}

// Templates de plan (planes pre-armados). Lo trae el backend como
// JSON plano; los ids de los slides son placeholders que el frontend
// regenera al aplicar el template para evitar colisiones.
export type TemplateMeta = {
  name: string;
  titulo_humano: string;
  descripcion: string;
  icono_ui: string;
  n_slides: number;
  plan: PlanJson;
};

export async function apiGraficosTemplates() {
  return handle<{ templates: TemplateMeta[] }>(
    await apiFetch("/api/graficos/templates", { headers: headers() })
  );
}

// Perfiles visuales de presentación. No modifican el plan de slides:
// aplican presets PPT, paletas, overrides y reglas de alcance al estado actual.
export type PptStyleProfileMeta = {
  name: string;
  titulo_humano: string;
  descripcion: string;
  icono_ui: string;
  preview_colors: string[];
  presets: Record<string, Record<string, unknown>>;
  paletas?: Record<string, Record<string, string>>;
  overrides_reusables?: OverrideDefaultEntry[];
  scope_rules?: Record<string, unknown>;
};

export async function apiGraficosPptStyleProfiles() {
  return handle<{ style_profiles: PptStyleProfileMeta[] }>(
    await apiFetch("/api/graficos/ppt-style-profiles", { headers: headers() })
  );
}

// Config persistida del plan de gráficos. Patrón idéntico a /analitica/config.
// Autosave debounced 2s vía `useGraficosAutosave`. Export/import como respaldo.
// `avisos` llega una sola vez por sesión (migración de la población antigua): se publica en
// graficosAvisosConfig para que la sonda de arranque no se lo trague antes de que exista la vista de Láminas.
export async function apiGraficosConfigGet(): Promise<{ ok: true; config: unknown; avisos: string[] }> {
  const sid = getSession();
  const r = await handle<{ ok: true; config: unknown; avisos?: unknown }>(
    await apiFetch("/api/graficos/config", { headers: headers() })
  );
  const avisos = normalizarAvisosConfig(r.avisos);
  publicarAvisosConfig(sid, avisos);
  return { ...r, avisos };
}

export async function apiGraficosConfigPut(config: unknown) {
  return handle<{ ok: true; saved_at: string }>(
    await apiFetch("/api/graficos/config", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ config }),
    })
  );
}

export type GraficosConsolidadoDraft = {
  ok: true;
  schema: "graficos_consolidado_draft/v1" | string;
  revision: number;
  config: unknown;
};

export async function apiGraficosConsolidadoDraftGet() {
  return handle<GraficosConsolidadoDraft>(
    await apiFetch("/api/graficos/consolidado/draft", { headers: headers() }),
  );
}

export async function apiGraficosConsolidadoDraftPut(config: unknown, expectedRevision: number) {
  return handle<GraficosConsolidadoDraft>(
    await apiFetch("/api/graficos/consolidado/draft", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ config, expected_revision: expectedRevision }),
    }),
  );
}

export async function apiGraficosConfigExport() {
  return handle<{ ok: true; version: string; exported_at: string; config: unknown }>(
    await apiFetch("/api/graficos/config/export", { headers: headers() })
  );
}

export async function apiGraficosConfigImport(bundle: unknown) {
  return handle<{ ok: true; imported_at: string }>(
    await apiFetch("/api/graficos/config/import", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify(normalizeGraficosConfigBundle(bundle, { includeLegacyAliases: true })),
    })
  );
}

export type GraficosShareMissingVariable = {
  code: string;
  label: string;
};

export type GraficosShareSkippedSlide = {
  slide_id: string;
  slide_title: string;
  tipo: string;
  missing_variables: GraficosShareMissingVariable[];
};

export type GraficosShareAffectedSlide = GraficosShareSkippedSlide;

export type GraficosShareBasePlan = {
  base_name: string;
  base_label?: string;
  action: "replace_graficos_plan" | string;
  selected_default: boolean;
  blocking: boolean;
  current: {
    n_slides: number;
    xlsform?: string;
    data?: string;
  };
  incoming: {
    n_slides_total: number;
    n_slides_applicable: number;
    n_slides_skipped: number;
  };
  impact: {
    variables_expected: number;
    variables_available: number;
    variables_missing: number;
    missing_variables: GraficosShareMissingVariable[];
    skipped_slides: GraficosShareSkippedSlide[];
    affected_slides: GraficosShareAffectedSlide[];
    effects: string[];
  };
  warnings: string[];
};

export type GraficosShareInspectResult = {
  ok: true;
  package_file_id: string;
  filename: string;
  manifest: {
    version: string;
    source_project_name: string;
    source_active_base?: string;
    created_at: string;
    n_slides: number;
    n_assets: number;
  };
  summary: {
    n_bases: number;
    n_compatible: number;
    n_blocking: number;
    n_warnings: number;
  };
  default_selected_bases: string[];
  bases: GraficosShareBasePlan[];
};

export type GraficosShareExportResult = {
  ok: true;
  file_id: string;
  filename: string;
  size: number;
  exported_at: string;
};

export type GraficosShareImportResult = {
  ok: true;
  imported_at: string;
  applied_bases: Array<{
    base_name: string;
    n_slides_applicable: number;
    n_slides_skipped: number;
    missing_variables: GraficosShareMissingVariable[];
    skipped_slides: GraficosShareSkippedSlide[];
    affected_slides: GraficosShareAffectedSlide[];
  }>;
  inspection: GraficosShareInspectResult;
};

export function normalizeShareArray<T = unknown>(value: unknown): T[] {
  return Array.isArray(value) ? value as T[] : [];
}

function normalizeGraficosShareSlideWarnings(value: unknown): GraficosShareAffectedSlide[] {
  return normalizeShareArray<any>(value).map((slide) => ({
    slide_id: String(slide.slide_id ?? ""),
    slide_title: String(slide.slide_title ?? "Slide"),
    tipo: String(slide.tipo ?? ""),
    missing_variables: normalizeShareArray<any>(slide.missing_variables).map((v) => ({
      code: String(v.code ?? ""),
      label: String(v.label ?? v.code ?? ""),
    })),
  }));
}

function normalizeGraficosShareInspect(raw: any): GraficosShareInspectResult {
  const bases = normalizeShareArray<any>(raw.bases).map((base): GraficosShareBasePlan => ({
    base_name: String(base.base_name ?? ""),
    base_label: base.base_label == null ? undefined : String(base.base_label),
    action: String(base.action ?? "replace_graficos_plan"),
    selected_default: Boolean(base.selected_default),
    blocking: Boolean(base.blocking),
    current: {
      n_slides: Number(base.current?.n_slides ?? 0),
      xlsform: base.current?.xlsform == null ? undefined : String(base.current.xlsform),
      data: base.current?.data == null ? undefined : String(base.current.data),
    },
    incoming: {
      n_slides_total: Number(base.incoming?.n_slides_total ?? 0),
      n_slides_applicable: Number(base.incoming?.n_slides_applicable ?? 0),
      n_slides_skipped: Number(base.incoming?.n_slides_skipped ?? 0),
    },
    impact: {
      variables_expected: Number(base.impact?.variables_expected ?? 0),
      variables_available: Number(base.impact?.variables_available ?? 0),
      variables_missing: Number(base.impact?.variables_missing ?? 0),
      missing_variables: normalizeShareArray<any>(base.impact?.missing_variables).map((v) => ({
        code: String(v.code ?? ""),
        label: String(v.label ?? v.code ?? ""),
      })),
      skipped_slides: normalizeGraficosShareSlideWarnings(base.impact?.skipped_slides),
      affected_slides: normalizeGraficosShareSlideWarnings(base.impact?.affected_slides),
      effects: normalizeShareArray<any>(base.impact?.effects).map(String),
    },
    warnings: normalizeShareArray<any>(base.warnings).map(String),
  }));

  return {
    ok: true,
    package_file_id: String(raw.package_file_id ?? ""),
    filename: String(raw.filename ?? ""),
    manifest: {
      version: String(raw.manifest?.version ?? ""),
      source_project_name: String(raw.manifest?.source_project_name ?? ""),
      source_active_base: raw.manifest?.source_active_base == null ? undefined : String(raw.manifest.source_active_base),
      created_at: String(raw.manifest?.created_at ?? ""),
      n_slides: Number(raw.manifest?.n_slides ?? 0),
      n_assets: Number(raw.manifest?.n_assets ?? 0),
    },
    summary: {
      n_bases: Number(raw.summary?.n_bases ?? bases.length),
      n_compatible: Number(raw.summary?.n_compatible ?? bases.filter((b) => !b.blocking).length),
      n_blocking: Number(raw.summary?.n_blocking ?? bases.filter((b) => b.blocking).length),
      n_warnings: Number(raw.summary?.n_warnings ?? 0),
    },
    default_selected_bases: normalizeShareArray<any>(raw.default_selected_bases).map(String),
    bases,
  };
}

async function fileToBase64(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const chunkSize = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export async function apiGraficosShareExport() {
  return handle<GraficosShareExportResult>(
    await apiFetch("/api/graficos/share/export", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({}),
    })
  );
}

export async function apiGraficosShareInspect(input: File | { file_id?: string; filename?: string; data_base64?: string }) {
  const payload = typeof File !== "undefined" && input instanceof File
    ? { filename: input.name, data_base64: await fileToBase64(input) }
    : input;
  const raw = await handle<any>(
    await apiFetch("/api/graficos/share/inspect", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify(payload),
    })
  );
  return normalizeGraficosShareInspect(raw);
}

export async function apiGraficosShareImport(packageFileId: string, selectedBases: string[]) {
  const raw = await handle<any>(
    await apiFetch("/api/graficos/share/import", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ package_file_id: packageFileId, selected_bases: selectedBases }),
    })
  );
  return {
    ok: true,
    imported_at: String(raw.imported_at ?? ""),
    applied_bases: normalizeShareArray<any>(raw.applied_bases).map((base) => ({
      base_name: String(base.base_name ?? ""),
      n_slides_applicable: Number(base.n_slides_applicable ?? 0),
      n_slides_skipped: Number(base.n_slides_skipped ?? 0),
      missing_variables: normalizeShareArray<any>(base.missing_variables).map((v) => ({
        code: String(v.code ?? ""),
        label: String(v.label ?? v.code ?? ""),
      })),
      skipped_slides: normalizeGraficosShareSlideWarnings(base.skipped_slides),
      affected_slides: normalizeGraficosShareSlideWarnings(base.affected_slides),
    })),
    inspection: normalizeGraficosShareInspect(raw.inspection ?? {}),
  } as GraficosShareImportResult;
}

// Paletas sugeridas: el backend devuelve las listas de choices del
// instrumento XLSForm para que la UI pre-pueble el editor de paletas con
// los value-labels reales. El analista asigna colores y el store guarda
// `paletas: { list_name: { label: hex } }`.
export type PaletaChoiceItem = { name: string; label: string };
export type PaletaSugeridaEntry = {
  list_name: string;
  /** Identidad de la ESCALA, no del nombre de lista. En multibase cada
   *  instrumento numera sus preguntas por su cuenta, así que un mismo
   *  `list_name` aloja escalas distintas en bases distintas; el backend las
   *  separa y desambigua con un sufijo (`lst_p6`, `lst_p6#2`…). Es la clave de
   *  React y de la selección activa. `list_name` sigue siendo la clave de
   *  GUARDADO: las escalas homónimas tienen etiquetas disjuntas y conviven en
   *  el mismo mapa etiqueta → color. Ausente en backends viejos. */
  escala_id?: string;
  choices: PaletaChoiceItem[];
  /** Bases del estudio donde vive la lista (multibase). Ausente en configs
   *  viejas o proyectos de base única. */
  fuentes?: string[];
  /** Variables del instrumento que usan esta escala, calificadas por base
   *  (`docentes$p4_recod`) cuando el estudio es multibase. Es el puente hacia
   *  el `var` de un gráfico: permite ofrecer SU escala en vez de las 23 del
   *  estudio. Ausente en backends viejos. */
  variables?: string[];
};

export async function apiGraficosPaletasSugeridas() {
  return handle<{ listas: PaletaSugeridaEntry[] }>(
    await apiFetch("/api/graficos/paletas-sugeridas", { headers: headers() })
  );
}

// Upload de ícono PNG. El frontend lee el archivo, lo pasa a base64,
// manda POST con `{nombre, data_base64}`. Respuesta: `{id, file_id, nombre}`.
// El store guarda la referencia en `iconos`; el archivo vive en
// `session/$sid/icons/*.png` y se sirve via `downloadUrl(file_id)`.
export type IconoUploadResponse = {
  ok: true;
  id: string;
  file_id: string;
  nombre: string;
  uploaded_at: string;
};

export async function apiGraficosIconoUpload(nombre: string, dataBase64: string) {
  return handle<IconoUploadResponse>(
    await apiFetch("/api/graficos/icons/upload", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ nombre, data_base64: dataBase64 }),
    })
  );
}

// Preview de UN slide: genera un mini-PPTX de 1 slide usando el mismo
// pipeline que el export completo. El backend intenta rasterizar ese PPTX
// con un renderer headless; si no hay renderer, mantiene el PPTX interno
// como fallback técnico pero la UI no obliga a descargarlo.
// Imagen PNG embebida en el .pptx del preview — una por slot de
// graficador (prosecnur con `usar_canvas=TRUE` renderiza cada slot como
// un PNG dentro del ZIP). El backend las extrae y devuelve inline como
// data-URL para que el frontend las muestre como <img> sin otra request.
export type PreviewImage = {
  filename: string;           // "image1.png", "image2.png", …
  png_base64: string;          // data:image/png;base64,…
  size: number;
};

export type SlideRenderedPreview = {
  png_base64: string;          // data:image/png;base64,… del slide completo
  width: number | null;
  height: number | null;
  renderer: string;            // "soffice+pdftoppm", "soffice+magick", …
};

export type PreviewSlideOptions = {
  preview_quality?: "quick" | "normal";
  include_images?: boolean;
  render_slide_preview?: boolean;
  /** Rasterizar todas las partes «(cont.)», no sólo la primera. */
  preview_partes?: boolean;
  /** K11: devolver las formas de cada parte y las ranuras del estándar (guías del visor, `graficos_preview_formas.R`). */
  preview_formas?: boolean;
  scope?: "consolidated";
};

export type PreviewSlideResponse = {
  ok: true;
  file_id: string;             // id interno del mini-PPTX generado
  /** Nombre público del mini-PPTX (ADR 0133 §3); ausente en backends viejos. */
  filename?: string;
  size: number;
  type: "pptx";
  images: PreviewImage[];      // vacío si el slide no tiene gráficos (ej. portada)
  slide_preview?: SlideRenderedPreview | null;
  /** Partes «(cont.)» que salieron y cómo salió cada una (F6.0b, `graficos_preview_lamina.R`). */
  partes?: PreviewSlidePartes;
  /** Todas las partes rasterizadas cuando se pide `preview_partes`; un hueco llega como objeto sin `indice`. */
  slide_previews?: Array<(SlideRenderedPreview & { indice?: number }) | Record<string, never>>;
  /** Avisos del motor para esta lámina (columna omitida, lámina partida…). */
  avisos?: string[] | string;
  /** K11, sólo con `preview_formas`: las ranuras del estándar del tipo, en pulgadas. Leer con `normalizePreviewFormas`. */
  ranuras_estandar?: unknown;
  /** Por qué no hay imagen (`graficos_preview_reintento.R`); null si la hay. Leer con `normalizeMotivoSinImagen`. */
  motivo_sin_imagen?: unknown;
};

/** Por qué una vista previa salió sin imagen: sin LibreOffice, LibreOffice no terminó a tiempo (ni en el reintento),
 *  falló la conversión o falló el paso del PDF a PNG. */
export type MotivoSinImagen = "renderer_ausente" | "renderer_timeout" | "conversion_fallida" | "raster_fallido";

const MOTIVOS_SIN_IMAGEN: ReadonlySet<string> = new Set(["renderer_ausente", "renderer_timeout", "conversion_fallida", "raster_fallido"]);

/** Motivo tipado o null. auto_unbox puede mandarlo como arreglo de un elemento; un valor desconocido no se inventa. */
export function normalizeMotivoSinImagen(v: unknown): MotivoSinImagen | null {
  const x = Array.isArray(v) && v.length === 1 ? v[0] : v;
  return typeof x === "string" && MOTIVOS_SIN_IMAGEN.has(x) ? (x as MotivoSinImagen) : null;
}

export type PreviewSlideParte = {
  indice: number;
  titulo: string;
  /** «marco»: el gráfico se dibuja aparte (nube de palabras, serie de 3+ mediciones) y la lámina lleva título y pie del recetario. */
  estado: "nativa" | "estructura" | "ruta_anterior" | "sin_grafico" | "marco";
  continuacion: boolean;
  /** K11, sólo con `preview_formas`: las formas de la parte leídas del PPTX. Leer con `normalizePreviewFormas`. */
  formas?: unknown;
};

export type PreviewSlidePartes = { n: number; partes: PreviewSlideParte[]; truncado?: boolean };

/** Rol de una forma de la lámina, como lo deriva `.pf_rol` (graficos_preview_formas.R). */
export type RolFormaPreview =
  | "titulo" | "antetitulo" | "grafico" | "cifra" | "texto" | "leyenda" | "base" | "pie" | "icono" | "otro";

const ROLES_FORMA_PREVIEW: ReadonlySet<string> = new Set([
  "titulo", "antetitulo", "grafico", "cifra", "texto", "leyenda", "base", "pie", "icono", "otro",
]);

/** Una forma de la lámina (K11). Medidas en pulgadas; `null` es «no se pudo leer o medir», nunca un cero. */
export type PreviewForma = {
  nombre: string;
  rol: RolFormaPreview;
  x: number | null;
  y: number | null;
  w: number | null;
  h: number | null;
  ptMin: number | null;
  ptMax: number | null;
  lineas: number | null;
  /** `null`: la medición no es confiable (ver `.pf_recortado`). */
  recortado: boolean | null;
  /** Nombre del grupo que la contiene; `null` en primer nivel. */
  grupo: string | null;
  /**
   * Cuerpo en pt que pide el recetario para esta forma. El backend AÚN NO lo envía (contrato pendiente
   * `partes[].formas[].pt_estandar`); mientras falte es `null` y la capa Tipografía no compara.
   */
  ptEstandar: number | null;
};

/** Una ranura del estándar del tipo de lámina (`/api/graficos/estandar`), en pulgadas. */
export type PreviewRanuraEstandar = { rol: string; x: number; y: number; w: number; h: number };

export type PreviewFormas = {
  /** ¿La respuesta trajo formas? `false` = no se pidieron o el backend no las conoce (no es «lámina vacía»). */
  disponible: boolean;
  /** Formas por índice de parte (1-based). */
  porParte: Record<number, PreviewForma[]>;
  ranuras: PreviewRanuraEstandar[];
};

const objetoPlano = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
/** El serializador unboxed de R: una lista de un elemento puede llegar como objeto suelto; una vacía, como `{}`. */
const listaDeObjetos = (v: unknown): Record<string, unknown>[] => {
  if (Array.isArray(v)) return v.filter(objetoPlano);
  return objetoPlano(v) && Object.keys(v).length > 0 ? [v] : [];
};
const numeroONulo = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const textoONulo = (v: unknown): string | null => (typeof v === "string" && v.trim() !== "" ? v : null);

function normalizePreviewForma(f: Record<string, unknown>): PreviewForma {
  const rol = typeof f.rol === "string" && ROLES_FORMA_PREVIEW.has(f.rol) ? (f.rol as RolFormaPreview) : "otro";
  return {
    nombre: typeof f.nombre === "string" ? f.nombre : "",
    rol,
    x: numeroONulo(f.x),
    y: numeroONulo(f.y),
    w: numeroONulo(f.w),
    h: numeroONulo(f.h),
    ptMin: numeroONulo(f.pt_min),
    ptMax: numeroONulo(f.pt_max),
    lineas: numeroONulo(f.lineas),
    recortado: typeof f.recortado === "boolean" ? f.recortado : null,
    grupo: textoONulo(f.grupo),
    ptEstandar: numeroONulo(f.pt_estandar),
  };
}

/** Formas y ranuras del estándar de una vista previa pedida con `preview_formas` (K11; patrón `normalizeGraficosShareInspect`). */
export function normalizePreviewFormas(raw: unknown): PreviewFormas {
  const r = objetoPlano(raw) ? raw : {};
  const partes = listaDeObjetos(objetoPlano(r.partes) ? r.partes.partes : undefined);
  const porParte: Record<number, PreviewForma[]> = {};
  let disponible = false;
  partes.forEach((p, i) => {
    if (!("formas" in p)) return;
    disponible = true;
    const indice = typeof p.indice === "number" && Number.isInteger(p.indice) && p.indice > 0 ? p.indice : i + 1;
    porParte[indice] = listaDeObjetos(p.formas).map(normalizePreviewForma);
  });
  const ranuras: PreviewRanuraEstandar[] = [];
  for (const q of listaDeObjetos(r.ranuras_estandar)) {
    const [x, y, w, h] = [q.x, q.y, q.w, q.h].map(numeroONulo);
    if (x === null || y === null || w === null || h === null || w <= 0 || h <= 0) continue;
    ranuras.push({ rol: typeof q.rol === "string" ? q.rol : "", x, y, w, h });
  }
  return { disponible: disponible || "ranuras_estandar" in r, porParte, ranuras };
}

export type GraficosPreviewRendererStatus = {
  ok: true;
  available: boolean;
  renderer: string | null;
  platform: string | null;
  desktop_automation: boolean;
  message: string;
  renderers: Array<{
    id: string;
    available: boolean;
    configured: boolean;
    command?: string | null;
    script?: string | null;
    module?: string | null;
  }>;
};

export type GraficosSlideLayoutPlaceholder = {
  key: string;
  payload_key?: string | null;
  label?: string | null;
  role?: "chart" | "text" | "note" | "icon" | "shape" | string;
  type?: string | null;
  type_idx?: number | null;
  hidden?: boolean;
  rect: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
};

export type GraficosSlideLayoutPreview = {
  ok: true;
  tipo: string;
  contract?: string | null;
  layout?: string | null;
  aspectRatio: number;
  source?: "template" | "reference_local" | string;
  reason?: string | null;
  placeholders: GraficosSlideLayoutPlaceholder[];
};

export type GraficosSlideLayoutPreviewOptions = {
  profile_id?: string;
  template_id?: string;
};

export type GraficosSlideLayoutRect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type GraficosSlideLayoutRegion = {
  key: string;
  payload_key: string;
  role: string;
  visible: boolean;
  rect: GraficosSlideLayoutRect;
  geometry_source: string;
};

export type GraficosSlideLayoutMatrixSlide = {
  tipo: string;
  render_key: string;
  layout: string;
  regions: GraficosSlideLayoutRegion[];
  diagnostics: string[];
};

export type GraficosSlideLayoutMatrix = {
  schema: "graficos.slide_layout_matrix/v2";
  contract_version: 2;
  template: {
    id: string;
    fingerprint: string;
    identity_source: "template_id" | "profile_id" | "default";
  };
  canvas: {
    width: number;
    height: number;
    aspect_ratio: number;
  };
  slides: GraficosSlideLayoutMatrixSlide[];
};

export type GraficosSlideLayoutMatrixOptions = {
  profile_id?: string;
  template_id?: string;
  scope?: "active" | "consolidated";
};

export async function apiGraficosPreviewSlide(
  slide: Slide,
  config?: unknown,
  options?: PreviewSlideOptions,
  request?: { signal?: AbortSignal }
) {
  return handle<PreviewSlideResponse>(
    await apiFetch("/api/graficos/preview-slide", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ slide, config, ...options }),
      signal: request?.signal,
    })
  );
}

export async function apiGraficosPreviewRenderer() {
  return handle<GraficosPreviewRendererStatus>(
    await apiFetch("/api/graficos/preview-renderer", {
      headers: headers(),
    })
  );
}

export async function apiGraficosSlideLayoutPreview(
  tipo: string,
  options: GraficosSlideLayoutPreviewOptions = {},
) {
  const params = new URLSearchParams({ tipo });
  if (options.profile_id) params.set("profile_id", options.profile_id);
  if (options.template_id) params.set("template_id", options.template_id);
  return handle<GraficosSlideLayoutPreview>(
    await apiFetch(`/api/graficos/slide-layout-preview?${params.toString()}`, {
      headers: headers(),
    })
  );
}

export async function apiGraficosSlideLayoutMatrix(
  options: GraficosSlideLayoutMatrixOptions = {},
) {
  const params = new URLSearchParams();
  if (options.profile_id) params.set("profile_id", options.profile_id);
  if (options.template_id) params.set("template_id", options.template_id);
  if (options.scope) params.set("scope", options.scope);
  const query = params.size > 0 ? `?${params.toString()}` : "";
  return handle<GraficosSlideLayoutMatrix>(
    await apiFetch(`/api/graficos/slide-layout-matrix${query}`, {
      headers: headers(),
    }),
  );
}

// Respuesta del endpoint de variables: agrupada por fuente (multi-base).
// Cuando hay una sola base, `multi` es false y el frontend puede mostrar
// los pickers sin dropdown de fuente.
export type VariablesBySource = {
  sources: { name: string; source_kind?: string; variables: VarInfo[] }[];
  multi: boolean;
  active_base?: string | null;
  processing_mode?: string | null;
};

export type { AvisoCategorias, CategoriaGrafico, GraficosCategorias } from "./graficosCategoriasNormalizer";

/**
 * Categorías de una pregunta para el orden por gráfico (D8): código, etiqueta, frecuencia, el orden de cada modo y sus
 * avisos. Con `graficador`, el backend avisa además si el orden no aplica a ese gráfico (escalas, contrato §7).
 */
export async function apiGraficosCategorias(
  variable: string,
  scope: "active" | "consolidated" = "active",
  graficador?: string,
  /** Los filtros de la lámina (JSON): las cifras de cada categoría salen sobre la misma base que la lámina. */
  filtros?: string,
): Promise<GraficosCategorias> {
  const params = new URLSearchParams({ var: variable });
  if (scope === "consolidated") params.set("scope", "consolidado");
  if (graficador) params.set("graficador", graficador);
  if (filtros) params.set("filtros", filtros);
  const raw = await handle<unknown>(await apiFetch(`/api/graficos/categorias?${params.toString()}`, { headers: headers() }));
  return normalizeGraficosCategorias(raw);
}

export async function apiGraficosVariables(scope: "active" | "consolidated" = "active") {
  const query = scope === "consolidated" ? "?scope=consolidado" : "";
  return handle<VariablesBySource>(
    await apiFetch(`/api/graficos/variables${query}`, { headers: headers() })
  );
}

export type GraficosCoverageStatus =
  | "cubierta"
  | "sin_usar"
  | "no_graficable"
  | "cubierta_por_recodificada"
  | "integrada_en_otra_variable"
  | "excluida_intencionalmente"
  | "vacía"
  | string;

export type GraficosCoverageVariable = VarInfo & {
  status: GraficosCoverageStatus;
  coverage_countable?: boolean;
};

export type GraficosCoverageSource = {
  name: string;
  source_kind?: string;
  variables: GraficosCoverageVariable[];
};

export type GraficosCoverageSummary = {
  total_variables: number;
  graphable_variables: number;
  included_graphable: number;
  unused_graphable: number;
  not_graphable: number;
  empty: number;
  covered_by_recod: number;
  integrated: number;
  excluded_intentionally: number;
  included_refs: number;
};

export type GraficosCoverageResponse = {
  ok: true;
  summary: GraficosCoverageSummary;
  sources: GraficosCoverageSource[];
  warnings: string[];
};

export type GraficosReportTechnicalRow = {
  criterio: string;
  detalle: string;
};

export type GraficosReportDerivedVariable = {
  name: string;
  label: string;
  origin: string;
  source?: string;
};

export type GraficosReportInputs = {
  period: string;
  period_source: string;
  technical_rows: GraficosReportTechnicalRow[];
  derived_variables: GraficosReportDerivedVariable[];
  profile: {
    available: boolean;
    sex_variable?: string;
    age_variable?: string;
  };
  map_included: boolean;
  comparison_mode: string;
};

export type GraficosSuggestedPlanResponse = {
  ok: true;
  plan: PlanJson;
  profile_id?: string;
  template_id?: string;
  acnur_mode?: "general" | "territorial" | string;
  report_scope?: string;
  meta?: Record<string, unknown>;
  report_inputs?: GraficosReportInputs;
  coverage: GraficosCoverageResponse;
  warnings: string[];
  /** Qué generó esta propuesta (`auto`, `consolidado`, perfil). ADR 0103: la matriz ya no arma láminas. */
  fuente?: string;
  /** B42/G-18: lo que el plan propone para las láminas de «Otros». Se propone; nunca cambia el interruptor sin avisar. */
  auto_otros_slides?: boolean;
  bases_incluidas?: string[];
  bases_excluidas?: GraficosPlanBaseExcluida[];
  cobertura_reducida?: GraficosPlanCoberturaReducida[];
  avisos_equivalencias?: GraficosAvisoEquivalencias[];
};

/** ADR 0096: aviso de la siembra/propuesta del compartido desde la matriz. */
export type GraficosAvisoEquivalencias = {
  code: "sin_matriz" | "matriz_no_disponible" | "bases_excluidas" | "cobertura_reducida" | "escala_incompatible" | string;
  message: string;
};

export type GraficosPlanBaseExcluida = {
  base: string;
  actor: string;
  motivo: "release_no_aprobada" | "release_desfasada" | "sin_fuente" | string;
};

export type GraficosPlanCoberturaReducida = { etiqueta: string; declaradas: number; incluidas: number };

function esRegistroApi(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

const textoApi = (value: unknown): string => (value == null ? "" : String(value));
const numeroApi = (value: unknown): number => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};
/** jsonlite serializa un escalar de longitud 1 sin corchetes: se acepta escalar o arreglo. */
const arregloApi = (value: unknown): unknown[] => (Array.isArray(value) ? value : value == null ? [] : [value]);

/** Avisos `{code, message}` de la matriz; descarta los que llegan sin mensaje. */
export function normalizeGraficosAvisosEquivalencias(value: unknown): GraficosAvisoEquivalencias[] {
  return arregloApi(value)
    .filter(esRegistroApi)
    .map((a) => ({ code: textoApi(a.code), message: textoApi(a.message) }))
    .filter((a) => a.message !== "");
}

/** Normalizador defensivo de la propuesta (patrón `normalizeGraficosShareInspect`): sólo toca los campos de ADR 0096. */
export function normalizeGraficosSuggestedPlan(raw: unknown): GraficosSuggestedPlanResponse {
  const r = (esRegistroApi(raw) ? raw : {}) as GraficosSuggestedPlanResponse & Record<string, unknown>;
  const out: GraficosSuggestedPlanResponse = { ...r, warnings: arregloApi(r.warnings).map(textoApi) };
  if (r.bases_incluidas !== undefined) out.bases_incluidas = arregloApi(r.bases_incluidas).map(textoApi);
  if (r.bases_excluidas !== undefined) {
    out.bases_excluidas = arregloApi(r.bases_excluidas).filter(esRegistroApi).map((b) => ({
      base: textoApi(b.base), actor: textoApi(b.actor), motivo: textoApi(b.motivo),
    }));
  }
  if (r.cobertura_reducida !== undefined) {
    out.cobertura_reducida = arregloApi(r.cobertura_reducida).filter(esRegistroApi).map((c) => ({
      etiqueta: textoApi(c.etiqueta), declaradas: numeroApi(c.declaradas), incluidas: numeroApi(c.incluidas),
    }));
  }
  if (r.avisos_equivalencias !== undefined) out.avisos_equivalencias = normalizeGraficosAvisosEquivalencias(r.avisos_equivalencias);
  return out;
}

export async function apiGraficosPlanCoverage(
  plan: PlanJson,
  config?: unknown,
  scope: "active" | "consolidated" = "active",
) {
  return handle<GraficosCoverageResponse>(
    await apiFetch("/api/graficos/plan/coverage", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({
        plan,
        config,
        ...(scope === "consolidated" ? { scope: "consolidado" } : {}),
      }),
    })
  );
}

/**
 * Propuesta de plan. ADR 0096: en el informe compartido (`scope = "consolidated"`) se pide con `scope: "consolidado"`
 * en la RAÍZ del cuerpo (igual que `/plan/coverage`); en la base activa el campo se omite.
 */
export async function apiGraficosPlanSugerido(
  config?: unknown,
  scope: "active" | "consolidated" = "active",
) {
  const raw = await handle<unknown>(
    await apiFetch("/api/graficos/plan/sugerido", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({
        config,
        ...(scope === "consolidated" ? { scope: "consolidado" } : {}),
      }),
    })
  );
  return normalizeGraficosSuggestedPlan(raw);
}

export type GraficosValidacion = { ok: boolean; errors: string[]; warnings: string[]; n_slides: number };

/** Mensajes de texto de una lista de R: un solo mensaje llega como texto y una lista vacía como `{}`. */
const mensajesApi = (value: unknown): string[] =>
  arregloApi(value).filter((x) => x != null && typeof x !== "object").map(String).filter(Boolean);

/** Respuesta de `/api/graficos/validar`: un aviso único llegaba como texto y la página reventaba en `.filter`. */
export function normalizeGraficosValidacion(raw: unknown): GraficosValidacion {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return {
    ok: Boolean(arregloApi(r.ok)[0]),
    errors: mensajesApi(r.errors),
    warnings: mensajesApi(r.warnings),
    n_slides: Number(arregloApi(r.n_slides)[0] ?? 0) || 0,
  };
}

export async function apiGraficosValidar(plan: PlanJson): Promise<GraficosValidacion> {
  const raw = await handle<unknown>(
    await apiFetch("/api/graficos/validar", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ plan }),
    })
  );
  return normalizeGraficosValidacion(raw);
}

/** Cuerpo del export del informe; `edicion` (G13) viaja solo si viene: el mismo plan sobre los datos de esa edición. */
function cuerpoExportInforme(plan: PlanJson, presets?: Record<string, unknown>, w_presets?: Record<string, unknown>, config?: unknown, edicion?: string) {
  return JSON.stringify(edicion ? { plan, presets, w_presets, config, edicion } : { plan, presets, w_presets, config });
}

export async function apiGraficosPpt(plan: PlanJson, presets?: Record<string, unknown>, w_presets?: Record<string, unknown>, config?: unknown, edicion?: string) {
  return handle<JobStart>(
    await apiFetch("/api/graficos/ppt", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: cuerpoExportInforme(plan, presets, w_presets, config, edicion),
    })
  );
}

export async function apiGraficosWord(plan: PlanJson, presets?: Record<string, unknown>, w_presets?: Record<string, unknown>, config?: unknown, edicion?: string) {
  return handle<JobStart>(
    await apiFetch("/api/graficos/word", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: cuerpoExportInforme(plan, presets, w_presets, config, edicion),
    })
  );
}

/** Exporta el PPT de TODAS las bases de un proyecto multi-base en un solo ZIP.
    Usa la config ya guardada por base (no el `plan` que esté abierto en el
    editor); requiere >= 2 bases con datos. */
export async function apiGraficosPptAll() {
  return handle<JobStart>(
    await apiFetch("/api/graficos/ppt-all", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      // El proxy de Vite reenvia POST con Content-Type JSON pero sin body
      // (Content-Length: 0 explicito) de forma distinta a una request
      // directa sin ese header — Plumber responde 400 antes de llegar al
      // handler. Un body explicito evita esa ambiguedad.
      body: JSON.stringify({}),
    })
  );
}

export type GraficosConsolidadoPreflight = {
  ok: true;
  schema: "graficos_consolidado/v1" | string;
  ready: boolean;
  blockers: Array<{
    code: string;
    message: string;
    bases?: string[];
    refs?: string[];
    requirements?: Array<{
      base: string;
      actor: string;
      status: string;
      ready: boolean;
      blockers: Array<{ code: string; message: string }>;
    }>;
  }>;
  source_order: string[];
  releases: Array<{
    base: string;
    actor: string;
    release_id: string;
    input_fingerprint: string;
    n_rows: number;
    weighting_sha256: string;
  }>;
  input_fingerprint: string;
  plan_sha256: string;
  n_slides: number;
  n_comparison_slides: number;
  warnings: string[];
  /** Solo con `includePlan`: el plan sugerido que respalda `n_slides`. */
  plan?: { slides: unknown[] };
  /** ADR 0096: de dónde sale la siembra y con qué revisión de la matriz. */
  equivalencias?: GraficosConsolidadoEquivalencias;
};

export type GraficosConsolidadoEquivalencias = {
  declarada: boolean;
  /** `r2:…` cuando la siembra trae láminas de la matriz; vacía si no. */
  revision: string;
  origen_plan: "derivado" | "autorado" | string;
  contiene_equivalencias: boolean;
  n_diapositivas: number;
  avisos: GraficosAvisoEquivalencias[];
};

export function normalizeGraficosConsolidadoEquivalencias(value: unknown): GraficosConsolidadoEquivalencias | undefined {
  if (!esRegistroApi(value)) return undefined;
  return {
    declarada: value.declarada === true,
    revision: textoApi(value.revision),
    origen_plan: textoApi(value.origen_plan) || "derivado",
    contiene_equivalencias: value.contiene_equivalencias === true,
    n_diapositivas: numeroApi(value.n_diapositivas),
    avisos: normalizeGraficosAvisosEquivalencias(value.avisos),
  };
}

/**
 * Un único PPTX que compone todas las bases hermanas aprobadas.
 *
 * `includePlan` trae además el plan sugerido que el backend ya armó para
 * contar `n_slides`. Es opt-in porque pesa ~48 KB contra los ~4 KB de los
 * contadores: el menú del conjunto se abre muchas veces y no lo necesita; el
 * editor compartido sí, para sembrar sus diapositivas sin recalcular nada.
 */
export async function apiGraficosConsolidadoPreflight(
  options: { includePlan?: boolean } = {},
) {
  const query = options.includePlan ? "?include_plan=1" : "";
  const result = await handle<GraficosConsolidadoPreflight>(
    await apiFetch(`/api/graficos/consolidado/preflight${query}`, { headers: headers() }),
  );
  const equivalencias = normalizeGraficosConsolidadoEquivalencias((result as { equivalencias?: unknown }).equivalencias);
  return equivalencias ? { ...result, equivalencias } : { ...result, equivalencias: undefined };
}

export async function apiGraficosPptConsolidado(
  presets?: Record<string, unknown>,
  expectedRevision?: number,
) {
  return handle<JobStart>(
    await apiFetch("/api/graficos/consolidado/ppt", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ presets, expected_revision: expectedRevision }),
    }),
  );
}
