// @vitest-environment happy-dom
// La lámina nueva o duplicada entra con el gesto común de lo recién agregado (data-recien-agregado) en la Vista general,
// la Estructura y la tira. Mata: animar el informe entero al cargarlo, al hidratar otra base o al reordenar, y no marcar
// la copia recién hecha.
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./miniaturas/useMiniaturasLote", () => ({
  useMiniaturasLote: () => ({ entradas: {}, avance: null, reintentar: () => undefined }),
}));

import type { Slide, SlideType } from "../../../api/graficos";
import { usePlanStore, type GraficosConfig } from "../store";
import { TarjetaLamina, type ManejadoresTarjeta } from "../vistaGeneral/TarjetaLamina";
import type { TarjetaVistaGeneral } from "../vistaGeneral/modeloVistaGeneral";
import { EstructuraInforme } from "./EstructuraInforme";
import { construirEstructura } from "./modeloEstructura";
import { TiraMiniaturas } from "./TiraMiniaturas";
import { useLaminasRecienAgregadas } from "./useLaminasRecienAgregadas";

const s = (id: string, tipo: SlideType = "p_slide_1_grafico", titulo = id): Slide => ({ id, tipo, payload: { titulo } });
const base = [s("a", "p_slide_portada", "Estudio"), s("d", "p_slide_seccion", "Perfil"), s("e")];

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => { act(() => root.unmount()); host.remove(); });

const hidratar = (slides: Slide[]) => usePlanStore.getState().hydrate({
  version: 4, plan: { slides }, presets: {}, w_presets: {}, selected_slide_id: null, paletas: {}, iconos: [], overrides_reusables: [], debug_ph: {},
} as unknown as GraficosConfig);

const marcadas = () => [...host.querySelectorAll("[data-recien-agregado]")];

function Sonda() {
  const ids = usePlanStore((st) => st.plan.slides.map((x) => x.id).join("|"));
  const recientes = useLaminasRecienAgregadas(ids ? ids.split("|") : []);
  return createElement("output", null, [...recientes].join(","));
}

describe("qué cuenta como recién agregada", () => {
  it("la que se agrega, no las que llegan al cargar ni al hidratar otra base", () => {
    act(() => { usePlanStore.setState({ plan: { slides: [] } }); });
    act(() => root.render(createElement(Sonda)));
    // Hidratar un plan corto tras montar (la carga del proyecto) no marca nada.
    act(() => hidratar(base));
    expect(host.textContent).toBe("");
    act(() => { usePlanStore.getState().loadPlan({ slides: [...base, s("nueva")] }); });
    expect(host.textContent).toBe("nueva");
    // Otra base con una lámina más que la anterior: tampoco.
    act(() => hidratar([...base, s("nueva"), s("otra")]));
    expect(host.textContent).toBe("");
  });
});

describe("las tres superficies llevan la marca", () => {
  const nada = () => undefined;
  const manejadores: ManejadoresTarjeta = {
    onClic: nada, onAbrir: nada, onTecla: nada, onArrastrar: nada, onSobre: nada, onSoltar: nada, onFinArrastre: nada, onFoco: nada,
  };
  const tarjeta = {
    lamina: { id: "l1", posicion: 4, titulo: "Satisfacción", tipo: "p_slide_1_grafico", tipoLabel: "Un gráfico", ranuras: 1, ranurasLlenas: 0 },
    rol: "lamina", numero: null, graficos: [],
  } as unknown as TarjetaVistaGeneral;
  const pintar = (reciente: boolean) => renderToStaticMarkup(createElement(TarjetaLamina, {
    tarjeta, estado: undefined, fuera: false, slide: undefined, nombresGraficos: [], seleccionada: false,
    itinerante: true, arrastrada: false, soltar: null, reciente, manejadores,
  }));

  it("Vista general: solo la tarjeta recién agregada", () => {
    expect(pintar(true)).toMatch(/<li[^>]*data-recien-agregado=""/);
    expect(pintar(false)).not.toContain("data-recien-agregado");
  });

  it("Estructura: al montar ninguna; al duplicar, solo la copia", () => {
    const props = { onCerrar: nada, posicionActiva: 1, onSeleccionar: nada, validacion: {} };
    act(() => root.render(createElement(EstructuraInforme, { ...props, estructura: construirEstructura(base) })));
    expect(marcadas()).toHaveLength(0);
    act(() => root.render(createElement(EstructuraInforme, { ...props, estructura: construirEstructura([...base.slice(0, 3), s("e2", "p_slide_1_grafico", "e")]) })));
    expect(marcadas().map((n) => n.getAttribute("data-foco-lamina"))).toEqual(["4"]);
    expect(marcadas()[0]?.classList.contains("pulso-f6-lamina")).toBe(true);
  });

  it("Estructura: reordenar no marca", () => {
    const props = { onCerrar: nada, posicionActiva: 1, onSeleccionar: nada, validacion: {} };
    const conCopia = [...base, s("e2", "p_slide_1_grafico", "e")];
    act(() => root.render(createElement(EstructuraInforme, { ...props, estructura: construirEstructura(conCopia) })));
    act(() => root.render(createElement(EstructuraInforme, { ...props, estructura: construirEstructura([base[0]!, base[1]!, conCopia[3]!, base[2]!]) })));
    expect(marcadas()).toHaveLength(0);
  });

  it("tira: al montar ninguna; la nueva sí", () => {
    act(() => root.render(createElement(TiraMiniaturas, { estructura: construirEstructura(base), posicionActiva: 1, onIr: nada })));
    expect(marcadas()).toHaveLength(0);
    act(() => root.render(createElement(TiraMiniaturas, { estructura: construirEstructura([...base, s("f")]), posicionActiva: 1, onIr: nada })));
    expect(marcadas().map((n) => n.getAttribute("data-miniatura"))).toEqual(["4"]);
    expect(marcadas()[0]?.classList.contains("pulso-f6-miniatura")).toBe(true);
  });
});
