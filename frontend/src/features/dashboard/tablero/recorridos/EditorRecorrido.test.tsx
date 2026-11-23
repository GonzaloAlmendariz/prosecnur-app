// @vitest-environment happy-dom
/**
 * La vista de armado montada con el recorrido del arnés (cifras sintéticas, sin backend): el panel tiene sus siete
 * grupos en orden, el guion una miniatura por escena, y cada control escribe en la escena con el historial del
 * tablero (deshacer vuelve atrás). Lo que el motor rechazaría de una escena llegada del documento se avisa.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { contextoDelArmado, fuenteDelArmado, RECORRIDO_DEL_ARMADO, TABLERO_DEL_ARMADO, variablesDelArmado } from "../arnes/armadoDelArnes";
import { escenasDelRecorrido } from "../escenas/entradas";
import { useRecorridosStore } from "../estado/useRecorridosStore";
import { useTableroStore } from "../estado/useTableroStore";
import type { Escena, Tablero } from "../modelo/tipos";
import { escenaNueva, quitarEscena } from "./accionesDeEscenas";
import { ProveedorDeArmado } from "./armado";
import { ProveedorDeRecorridos } from "./contextoDeRecorridos";
import { EditorRecorrido } from "./EditorRecorrido";

vi.mock("../../../../api/dashboardTablero", async (original) => ({
  ...(await original<typeof import("../../../../api/dashboardTablero")>()),
  apiTableroGuardar: vi.fn(() => new Promise(() => undefined)),
}));

const DOC: Tablero = { ...TABLERO_DEL_ARMADO, recorridos: [RECORRIDO_DEL_ARMADO] };
const VARIABLES = variablesDelArmado(DOC);

let host: HTMLDivElement;
let root: Root;
let foco = "dos_lado";

function documento(): Tablero {
  return useTableroStore.getState().documento as Tablero;
}
function escenaActual(id = foco): Escena {
  const t = documento();
  return escenasDelRecorrido(t, t.recorridos[0]).find((e) => e.id === id) as Escena;
}
function montar() {
  const t = documento();
  const recorrido = t.recorridos[0];
  const paso = recorrido.pasos.find((p) => p.id === foco) ?? recorrido.pasos[0];
  const fuente = fuenteDelArmado(t, recorrido);
  act(() =>
    root.render(
      <MemoryRouter>
        <ProveedorDeRecorridos valor={contextoDelArmado(t, fuente, VARIABLES)}>
          <EditorRecorrido
            recorrido={recorrido}
            paso={paso}
            fuente={fuente}
            conPestanas={false}
            alElegir={(id) => {
              foco = id;
            }}
            alMover={() => undefined}
            alDuplicar={() => undefined}
            alBorrar={() => undefined}
            alNueva={() => undefined}
            alPresentar={() => undefined}
            alExplorar={() => undefined}
            sinHerramientas
          />
        </ProveedorDeRecorridos>
      </MemoryRouter>,
    ),
  );
}
const boton = (texto: string): HTMLButtonElement => {
  const b = [...host.querySelectorAll<HTMLButtonElement>("button")].find((x) => x.textContent?.trim() === texto || x.getAttribute("aria-label") === texto);
  if (!b) throw new Error(`no encontré el botón "${texto}"`);
  return b;
};

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  useTableroStore.setState({ documento: DOC, guardado: DOC, carga: "listo", estadoDeGuardado: "guardado" });
  useRecorridosStore.getState().reiniciar();
  foco = "dos_lado";
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe("vista de armado", () => {
  it("tres zonas: guion con una miniatura por escena, escenario y panel con sus siete grupos en orden", () => {
    montar();
    expect(host.querySelectorAll(".tablero-arm-guion-item").length).toBe(DOC.recorridos[0].pasos.length);
    expect(host.querySelector('[aria-current="true"]')?.getAttribute("aria-label")).toMatch(/^Escena \d+: /);
    expect(host.querySelector(".tablero-arm-escenario .tb-esc-marco")).not.toBeNull();
    const grupos = [...host.querySelectorAll(".tablero-arm-panel .tablero-insp-sec-tit")].map((x) => x.textContent);
    expect(grupos).toEqual(["Encuadre", "Composición", "Texto", "Elementos", "Estado", "Movimiento", "Nota del expositor"]);
    expect(host.querySelector(".tablero-arm-panel-cab strong")?.textContent).toBe("Lado a lado");
  });

  it("Composición ofrece las de dos bloques y escribe la elegida; deshacer vuelve a la de antes", () => {
    montar();
    const nombres = [...host.querySelectorAll(".tablero-arm-esquemas .tablero-arm-opcion")].map((x) => x.textContent);
    expect(nombres).toEqual(["Lado a lado", "Uno sobre otro", "Principal y secundario", "Comparación", "Vista general de la página"]);
    act(() => boton("Uno sobre otro").click());
    expect(escenaActual().composicion).toBe("dos-sobre");
    act(() => useTableroStore.getState().deshacer());
    expect(escenaActual().composicion).toBe("dos-lado");
  });

  it("Comparación con dos gráficos distintos parte sin filtro por lado", () => {
    montar();
    expect(new Set(escenaActual().encuadre.bloques.map((x) => x.bloque)).size).toBe(2);
    act(() => boton("Comparación").click());
    const e = escenaActual();
    expect(e.composicion).toBe("comparacion");
    expect(e.encuadre.bloques.map((x) => x.filtro)).toEqual([[], []]);
  });

  it("Encuadre: pulsar un bloque de la miniatura lo suma a la escena y recompone a tres", () => {
    montar();
    const plano = host.querySelector(".tablero-arm-plano");
    const apagado = [...(plano?.querySelectorAll<HTMLButtonElement>('button[aria-pressed="false"]') ?? [])][0];
    act(() => apagado.click());
    expect(escenaActual().encuadre.bloques.length).toBe(3);
    expect(escenaActual().composicion).toBe("tres-principal");
  });

  it("Texto: el titular se dibuja mientras se escribe y se guarda al salir, en un paso de deshacer", () => {
    montar();
    const campo = host.querySelector<HTMLTextAreaElement>('textarea[data-campo="titular"]');
    expect(campo).not.toBeNull();
    act(() => useRecorridosStore.getState().escribirBorrador({ paso: foco, campo: "titular", texto: "Titular nuevo" }));
    expect(host.querySelector(".tablero-arm-escenario .tb-esc-titular")?.textContent).toBe("Titular nuevo");
    expect(escenaActual().titular).not.toBe("Titular nuevo");
    act(() => campo?.dispatchEvent(new FocusEvent("focusout", { bubbles: true })));
    expect(escenaActual().titular).toBe("Titular nuevo");
    expect(useRecorridosStore.getState().borrador).toBeNull();
  });

  it("Elementos: añadir una cita la suma a la escena y la elige", () => {
    montar();
    const antes = escenaActual().elementos.length;
    act(() => boton("Cita").click());
    expect(escenaActual().elementos.length).toBe(antes + 1);
    expect(useRecorridosStore.getState().eleccion).toMatchObject({ tipo: "elemento" });
  });

  it("Movimiento: la llegada y la entrada por partes con el Switch del kit", () => {
    useRecorridosStore.getState().alternarGrupo("movimiento", true);
    montar();
    act(() => boton("Fundido").click());
    expect(escenaActual().movimiento.llegada).toBe("fundido");
    const interruptor = host.querySelector<HTMLButtonElement>('[role="switch"]');
    expect(interruptor).not.toBeNull();
    act(() => interruptor?.click());
    expect(escenaActual().movimiento.por_partes).toBe(false);
  });

  it("una escena que el motor rechazaría (un bloque que ya no está) lo avisa con su causa", () => {
    foco = "no_encontrado";
    montar();
    expect(host.querySelector(".tablero-arm-avisos")?.textContent).toContain("Un gráfico de la escena ya no está en su página");
  });

  it("guion: escena nueva después de la elegida y borrar con deshacer", () => {
    const n = documento().recorridos[0].pasos.length;
    const id = escenaNueva(DOC.recorridos[0].id, "dos_lado", () => "Escena nueva");
    const pasos = documento().recorridos[0].pasos;
    expect(pasos.length).toBe(n + 1);
    expect(pasos[pasos.findIndex((p) => p.id === "dos_lado") + 1].id).toBe(id);
    quitarEscena(DOC.recorridos[0].id, id as string, 5);
    expect(documento().recorridos[0].pasos.length).toBe(n);
    useTableroStore.getState().deshacer();
    expect(documento().recorridos[0].pasos.some((p) => p.id === id)).toBe(true);
  });

  it("sin documento, sin recorrido o con la escena ya borrada no revienta: espera sin dibujar", () => {
    const t = documento();
    const recorrido = t.recorridos[0];
    const fuente = fuenteDelArmado(t, recorrido);
    const borrado = { ...recorrido.pasos[0], id: "ya-no-esta" };
    for (const props of [
      { fuente: undefined, recorrido, paso: recorrido.pasos[0] },
      { fuente, recorrido: null, paso: recorrido.pasos[0] },
      { fuente, recorrido, paso: null },
      { fuente, recorrido, paso: borrado },
    ]) {
      act(() =>
        root.render(
          <ProveedorDeArmado {...props}>
            <p className="hijo">dentro</p>
          </ProveedorDeArmado>,
        ),
      );
      expect(host.querySelector(".hijo")).toBeNull();
    }
  });
});
