// C40 pintado: la tarjeta de un gráfico lleva la guarda de cada control en TODAS las formas de fila (interruptor,
// número, códigos) y el interruptor sin valor guardado dice lo que el motor dibuja (su default del registro).
// ADR 0135 §8: la guarda vive en el «?» del rótulo (el globo, montado y nombrado por el control), nunca en un párrafo
// visible debajo del control.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { ArgMetadata, GraficadorRef } from "../../../api/graficos";
import {
  AYUDA_BRECHA, AYUDA_CEROS, AYUDA_CORTES, AYUDA_EJE_MIN, AYUDA_LIMITE_SUPERIOR, AYUDA_MIN_N, AYUDA_TIPO_RANGO,
  AVISO_RANGO_CUSTOM,
} from "./argsDatosGrafico";
import { DatosGrafico } from "./DatosGrafico";

const a = (name: string, tipo_input: ArgMetadata["tipo_input"], extra: Partial<ArgMetadata> = {}): ArgMetadata =>
  ({ name, label: name, tipo_input, grupo: "datos", descripcion: "", ...extra });

const REGISTRO: Record<string, { args: ArgMetadata[] }> = {
  p_dumbbell: { args: [a("orden", "choice", { default: "brecha", choices: [{ value: "brecha", label: "Por brecha" }] }),
    a("mostrar_brecha", "bool", { default: true }), a("umbral_brecha_pct", "number"), a("etiqueta_brecha", "string", { default: "pts" })] },
  p_media_rango: { args: [a("decimales_promedio", "number", { default: 1, min: 0, max: 2, step: 1 }),
    a("tipo_rango", "choice", { default: "minmax", choices: [
      { value: "minmax", label: "Mínimo a máximo" }, { value: "iqr", label: "50 % central (P25–P75)" },
      { value: "p10_p90", label: "Percentiles 10 a 90" }, { value: "custom", label: "Percentiles a medida" }] }),
    a("chip_decimales", "number")] },
  p_histograma: { args: [a("limite_superior", "number")] },
  // Ítem 11: un número acotado con pocos pasos se arrastra.
  p_panorama: { args: [a("referencia", "number", { grupo: "valores", default: 60, min: 0, max: 100, step: 5 })] },
  // Ítem 9: tres opciones cortas con su hint, para el segmentado.
  p_barras_categoricas: { args: [a("pista_barras", "choice", { grupo: "estilo", default: "auto", choices: [
    { value: "auto", label: "Automática", hint: "En toda barra de una serie." },
    { value: "siempre", label: "Siempre", hint: "La escala va de 0 a 100%." },
    { value: "nunca", label: "Nunca", hint: "La barra sola, sin pista." }] })] },
  p_barras_apiladas: { args: [a("mostrar_categorias_en_cero", "bool", { default: false })] },
  p_barras_agrupadas: { args: [a("mostrar_ceros", "bool", { default: false }), a("invertir_leyenda", "bool")] },
  p_radar: { args: [a("modo", "choice", { choices: [{ value: "publicos", label: "Públicos" }] }),
    a("eje_min", "number", { default: 0, depende: { arg: "modo", valores: ["publicos"] } })] },
  p_mapa_resultado_distrital: { args: [a("min_n", "number", { default: 1 }), a("cortes", "codigos_list")] },
  p_barras_divergentes: { args: [a("vars", "variables_list"), a("estilo", "choice", { default: "recetario", choices: [{ value: "resumen", label: "Resumen" }] }),
    a("n_negativas", "number", { min: 1, max: 6, step: 1 })] },
};

vi.mock("react-router-dom", () => ({ useLocation: () => ({ search: "", pathname: "/graficos" }), useNavigate: () => () => undefined }));
// O7b: la tarjeta lee también los presets y el plan (alcance de cada ajuste) y aplica al tipo.
const ESTADO = { updateSlotArgs: () => undefined, presets: {}, plan: { slides: [] }, aplicarAjusteAlTipo: () => undefined, undo: () => undefined };
vi.mock("../store", () => ({ usePlanStore: (sel: (s: typeof ESTADO) => unknown) => sel(ESTADO), SLIDE_GRAF_SLOTS: {} }));
// H4: las secciones plegables leen su estado del store de la vista; aquí todas arrancan con su defecto.
const UI = { setEditorAmplio: () => undefined, seccionesTarjeta: {}, seccionReciente: null, alternarSeccionTarjeta: () => undefined, abrirSeccionTarjeta: () => undefined };
vi.mock("./laminasStore", () => ({ useLaminasUi: Object.assign((sel: (s: typeof UI) => unknown) => sel(UI), { getState: () => UI }) }));
vi.mock("../useGraficosRegistry", () => ({ useGraficosRegistry: () => ({ graficadoresById: REGISTRO }) }));
vi.mock("../reportScope", () => ({ useGraficosReportScope: () => "active" }));
vi.mock("../../../lib/SessionContext", () => ({ useSession: () => ({ state: { active_base: "b1" } }) }));
vi.mock("../VariablePicker", () => ({ default: () => null }));
vi.mock("./tarjetaGrafico/TwoBoxGrafico", () => ({ TwoBoxGrafico: () => null }));
vi.mock("./tarjetaGrafico/EnElWord", () => ({ EnElWord: () => null }));
vi.mock("./colores/ColoresGrafico", () => ({ ColoresGrafico: () => null }));
// R7-7: sin detalle cargado la tira de lados muestra su silueta; aquí se prueba el respaldo (los tres controles), que es
// lo que queda cuando el motor no publica detalle (LadosEscala.test.tsx prueba la silueta y la tira).
vi.mock("./divergentes/LadosEscala", () => ({ LadosEscala: ({ respaldo }: { respaldo: unknown }) => respaldo }));

const pintar = (graficador: string, args: Record<string, unknown> = {}) => {
  const valor: GraficadorRef = { graficador, args };
  return renderToStaticMarkup(<DatosGrafico slideId="s1" slot="grafico" valor={valor} />);
};
/** La guarda está en el globo del «?» y no en un párrafo de ayuda visible. */
const ayudaDe = (html: string, texto: string) =>
  html.includes(`role="tooltip" class="pulso-f6-ayuda-globo">${texto}</span>`) && !html.includes(`class="pulso-f6-dato-ayuda">${texto}`);

describe("DatosGrafico · C40", () => {
  it("interruptor: la guarda se lee y, sin guardar, el estado es el default del registro", () => {
    const html = pintar("p_dumbbell");
    expect(ayudaDe(html, AYUDA_BRECHA)).toBe(true);
    expect(html).toMatch(/role="switch"[^>]*aria-checked="true"/);
    expect(pintar("p_dumbbell", { mostrar_brecha: false })).toMatch(/role="switch"[^>]*aria-checked="false"/);
    expect(html).not.toContain("umbral_brecha_pct");
  });
  it("texto: la unidad de la brecha con «pts» sólo mientras la brecha está encendida", () => {
    expect(pintar("p_dumbbell")).toContain('placeholder="pts"');
    expect(pintar("p_dumbbell", { mostrar_brecha: false })).not.toContain('placeholder="pts"');
  });
  it("media y rango: el select muestra «Mínimo a máximo» sin guardar y los decimales con su tope del registro", () => {
    const html = pintar("p_media_rango");
    // G4 (hallazgo 18): el select del kit (combobox de Radix) muestra la elegida en su disparador; nada de <select> nativo.
    expect(html).toMatch(/role="combobox"[^>]*class="pulso-select-trigger pulso-select-trigger--sm pulso-f6-dato-select"[\s\S]*?<span[^>]*>Mínimo a máximo<\/span>/);
    // Radix deja un <select> oculto para formularios (aria-hidden); ninguno visible.
    expect(html).not.toMatch(/<select(?![^>]*aria-hidden="true")/);
    expect(ayudaDe(html, AYUDA_TIPO_RANGO)).toBe(true);
    // Decimales de la media: botones 0, 1 y 2 (tope del registro), con el 1 por defecto marcado (pasada final 2026-10-15).
    const botones = [...html.matchAll(/role="radio"[^>]*aria-checked="(true|false)"[^>]*>(?:<span[^>]*>)?([^<]+)</g)].map((m) => `${m[2]}:${m[1]}`);
    expect(botones).toEqual(expect.arrayContaining(["0:false", "1:true", "2:false"]));
    expect(botones).not.toContain("3:false");
    expect(pintar("p_media_rango", { tipo_rango: "iqr" })).toMatch(/role="combobox"[\s\S]*?50 % central \(P25–P75\)/);
  });
  it("media y rango (6a): «custom» no se ofrece; guardado, se ve como actual con su aviso enlazado al select", () => {
    expect(pintar("p_media_rango")).not.toContain('value="custom"');
    expect(pintar("p_media_rango")).not.toContain(AVISO_RANGO_CUSTOM);
    const html = pintar("p_media_rango", { tipo_rango: "custom" });
    expect(html).toMatch(/role="combobox"[\s\S]*?Percentiles a medida/);
    const aviso = html.match(/<span id="([^"]+)" class="pulso-f6-dato-ayuda" role="note">([^<]+)<\/span>/);
    expect(aviso?.[2]).toBe(AVISO_RANGO_CUSTOM);
    expect(html).toMatch(new RegExp(`<button[^>]*role="combobox"[^>]*aria-describedby="[^"]*${aviso?.[1] ?? "x"}"`));
  });
  it("histograma: límite superior vacío = «Sin tope», con la guarda del «+»", () => {
    const html = pintar("p_histograma");
    expect(html).toContain('placeholder="Sin tope"');
    expect(ayudaDe(html, AYUDA_LIMITE_SUPERIOR)).toBe(true);
  });
  it("apiladas: categorías en 0 % con la guarda de 90–99", () => {
    expect(ayudaDe(pintar("p_barras_apiladas"), AYUDA_CEROS)).toBe(true);
  });
  it("mostrar_ceros lleva la guarda de 90–99 y un retirado guardado no aparece", () => {
    const html = pintar("p_barras_agrupadas", { invertir_leyenda: true });
    expect(ayudaDe(html, AYUDA_CEROS)).toBe(true);
    expect(html).not.toMatch(/invertir_leyenda|Invertir leyenda/);
  });
  it("número: el piso del radar entre públicos con su aviso, enlazado al control", () => {
    const html = pintar("p_radar", { modo: "publicos" });
    expect(ayudaDe(html, AYUDA_EJE_MIN)).toBe(true);
    const id = /<input id="([^"]+)" type="number"[^>]*aria-describedby="([^"]+)"/.exec(html);
    expect(id?.[2]).toBe(`${id?.[1]}-ayuda`);
    // El control nombra el globo del «?»: el lector anuncia la guarda aunque esté cerrado.
    expect(html).toContain(`<span id="${id?.[1]}-ayuda" role="tooltip" class="pulso-f6-ayuda-globo">${AYUDA_EJE_MIN}</span>`);
  });
  it("mapa distrital: casos mínimos y cortes con su guarda y el default del motor como placeholder", () => {
    const html = pintar("p_mapa_resultado_distrital");
    expect(ayudaDe(html, AYUDA_MIN_N)).toBe(true);
    expect(ayudaDe(html, AYUDA_CORTES)).toBe(true);
    // Un campo por corte con el default del motor en cada uno (pasada final 2026-10-15: nada de comas).
    expect([...html.matchAll(/aria-label="Corte (\d)"[^>]*placeholder="(\d+)"/g)].map((m) => m[2])).toEqual(["55", "65", "75"]);
  });
  it("escala de resumen con base$*: «Públicos» con una ficha por público para ordenar y quitar, no un selector por pregunta", () => {
    const html = pintar("p_barras_divergentes", { estilo: "resumen", vars: ["docentes$*", "estudiantes$*", "administrativos$*"] });
    expect(html).toContain('aria-label="Públicos del gráfico"');
    expect(html).toContain("Mover Docentes después");
    expect(html).toContain("Quitar Administrativos");
  });
  it("divergentes: sin guardar, los niveles del lado negativo quedan vacíos (el motor parte la escala por la mitad)", () => {
    const html = pintar("p_barras_divergentes", { estilo: "resumen", vars: ["docentes$*"] });
    const campo = /<input id="[^"]+" type="text"[^>]*>/.exec(html)?.[0] ?? "";
    expect(campo).toContain('placeholder="La mitad"');
    expect(campo).toContain('value=""');
  });

  it("ítem 9: tres opciones cortas van en segmentado y el hint de la elegida va al «?»", () => {
    const html = pintar("p_barras_categoricas", { pista_barras: "nunca" });
    expect(html).toContain(`role="radiogroup"`);
    // GI4: los grupos van a la vista; se cuentan los radios desde el primer grupo.
    const sinIndice = html.slice(html.indexOf('data-seccion-tarjeta="datos"'));
    const radios = [...sinIndice.matchAll(/role="radio"[^>]*aria-checked="(true|false)"[^>]*>(?:<span[^>]*>)?([^<]+)</g)].map((m) => `${m[2]}:${m[1]}`);
    expect(radios).toEqual(["Automática:false", "Siempre:false", "Nunca:true"]);
    expect(html).not.toContain('role="combobox"');
    expect(html).toContain("Nunca: la barra sola, sin pista.");
    // Cuatro opciones siguen en desplegable (el del kit).
    expect(pintar("p_media_rango")).toContain('role="combobox"');
  });

  it("ítem 11: la referencia del panorama (0 a 100, paso 5) es un slider con su valor escrito al lado", () => {
    const html = pintar("p_panorama");
    expect(html).toMatch(/<input id="[^"]+" type="range"[^>]*min="0" max="100"[^>]*value="60"/);
    expect(html).toMatch(/class="pulso-f6-input pulso-f6-regla-numero" value="60"/);
    expect(html).toContain("pulso-f6-numdesl");
    expect(pintar("p_panorama", { referencia: 75 })).toMatch(/type="range"[^>]*value="75"/);
  });
});

describe("DatosGrafico · grupos fijos (GI4, 19-12)", () => {
  it("Datos, Forma, Detalle de la forma y Lo heredado van a la vista, en ese orden, sin pestañas", () => {
    const html = pintar("p_media_rango");
    const grupos = [...html.matchAll(/data-seccion-tarjeta="([a-z-]+)"/g)].map((m) => m[1]);
    expect(grupos).toEqual(["datos", "forma", "detalle", "mas-ajustes", "heredado"]);
    expect(html).not.toContain('role="tab"');
    expect(html).not.toContain('role="tabpanel"');
    const titulos = [...html.matchAll(/<h4 class="pulso-f6-grupo-titulo pulso-f6-grupo-titulo-fijo"[^>]*>([^<]+)</g)].map((m) => m[1]);
    expect(titulos).toEqual(["Datos", "Forma", "Detalle de la forma", "Lo heredado"]);
    // Sólo «Más ajustes» se pliega.
    expect(html.match(/class="pulso-f6-grupo-boton"/g)).toHaveLength(1);
  });
  it("Forma junta sus Agregados bajo su propio título", () => {
    const html = pintar("p_barras_apiladas");
    expect(html).toContain('data-qa="agregados"');
    expect(html).toMatch(/<h5 class="pulso-f6-agregados-titulo"[^>]*>Agregados</);
  });
  it("\"Pregunta clave del estudio\" sigue en Datos: la propuesta de resumen manda a marcarla ahí", () => {
    const html = pintar("p_barras_apiladas", { var: "p1" });
    const datos = html.slice(html.indexOf('data-seccion-tarjeta="datos"'), html.indexOf('data-seccion-tarjeta="forma"'));
    expect(datos).toContain("Pregunta clave del estudio");
  });
});
