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
import { GRUPOS_DEL_PANEL, useRecorridosStore } from "../estado/useRecorridosStore";
import { useTableroStore } from "../estado/useTableroStore";
import type { Escena, Tablero } from "../modelo/tipos";
import { escenaNueva, quitarEscena } from "./accionesDeEscenas";
import { ProveedorDeArmado } from "./armado";
import { ProveedorDeRecorridos } from "./contextoDeRecorridos";
import { EditorRecorrido, type EditorRecorridoProps } from "./EditorRecorrido";
import { detalleDeEscena } from "./resumenDelRecorrido";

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
function montar(propias: Partial<EditorRecorridoProps> = {}) {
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
            sinHerramientas
            {...propias}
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
    expect(grupos).toEqual(["Encuadre", "Reparto", "Texto", "Elementos", "Estado", "Movimiento", "Nota del expositor"]);
    // El número ya va en la pestaña del panel: la cabecera dice el titular y lo que muestra la escena.
    const cab = host.querySelector(".tablero-arm-panel-cab");
    expect(cab?.textContent).toContain("Dos lado a lado");
    expect(cab?.textContent).not.toMatch(/Escena \d/);
  });

  it("Reparto ofrece los de dos gráficos, nombrados por su forma y sin Comparación (R7); deshacer vuelve al de antes", () => {
    montar();
    const nombres = [...host.querySelectorAll(".tablero-arm-esquemas .tablero-arm-opcion")].map((x) => x.textContent);
    expect(nombres).toEqual(["Dos lado a lado", "Dos en columna", "Uno grande y uno chico", "Página completa"]);
    act(() => boton("Dos en columna").click());
    expect(escenaActual().composicion).toBe("dos-sobre");
    act(() => useTableroStore.getState().deshacer());
    expect(escenaActual().composicion).toBe("dos-lado");
  });

  it("Dos lado a lado: cada gráfico ofrece su filtro, que parte en el de la escena", () => {
    montar();
    const filas = [...host.querySelectorAll(".tablero-arm-par")];
    expect(filas).toHaveLength(2);
    expect(filas.map((f) => f.querySelector("label")?.textContent)).toEqual(["Izquierda", "Derecha"]);
    expect(escenaActual().encuadre.bloques.map((x) => x.filtro)).toEqual([[], []]);
  });

  it("Encuadre: pulsar un bloque de la miniatura lo suma a la escena y recompone a tres", () => {
    montar();
    const plano = host.querySelector(".tablero-arm-plano");
    const apagado = [...(plano?.querySelectorAll<HTMLButtonElement>('button[role="switch"][aria-checked="false"]') ?? [])][0];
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
    const interruptor = [...host.querySelectorAll<HTMLButtonElement>('[role="switch"]')].find((x) => !x.closest(".tablero-arm-plano"));
    expect(interruptor).toBeDefined();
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
    const id = escenaNueva(DOC.recorridos[0].id, "dos_lado", () => "Escena nueva", { tipo: "clase", clase: "texto" });
    const pasos = documento().recorridos[0].pasos;
    expect(pasos.length).toBe(n + 1);
    expect(pasos[pasos.findIndex((p) => p.id === "dos_lado") + 1].id).toBe(id);
    quitarEscena(DOC.recorridos[0].id, id as string, 5);
    expect(documento().recorridos[0].pasos.length).toBe(n);
    useTableroStore.getState().deshacer();
    expect(documento().recorridos[0].pasos.some((p) => p.id === id)).toBe(true);
  });

  it("guion: cada tarjeta lleva el titular y, debajo, lo que la escena tiene", () => {
    montar();
    const escenas = escenasDelRecorrido(documento(), documento().recorridos[0]);
    const tarjetas = [...host.querySelectorAll(".tablero-arm-guion-item")];
    expect(tarjetas.map((x) => x.querySelector(".tablero-arm-guion-texto small")?.textContent)).toEqual(escenas.map(detalleDeEscena));
    expect(tarjetas.every((x) => (x.querySelector(".tablero-arm-guion-texto b")?.textContent ?? "").length > 0)).toBe(true);
  });

  it("guion: las flechas eligen la escena vecina y Alt con una flecha mueve la elegida; en los extremos no hacen nada", () => {
    const alElegir = vi.fn();
    const alMover = vi.fn();
    montar({ alElegir, alMover });
    const ids = documento().recorridos[0].pasos.map((x) => x.id);
    const i = ids.indexOf(foco);
    const botones = [...host.querySelectorAll<HTMLButtonElement>(".tablero-arm-guion-boton")];
    const teclear = (en: HTMLElement, key: string, altKey = false) => act(() => void en.dispatchEvent(new KeyboardEvent("keydown", { key, altKey, bubbles: true, cancelable: true })));
    teclear(botones[i], "ArrowDown");
    expect(alElegir).toHaveBeenLastCalledWith(ids[i + 1]);
    teclear(botones[i], "ArrowUp", true);
    expect(alMover).toHaveBeenLastCalledWith(ids[i], i - 1);
    teclear(botones[i], "End");
    expect(alElegir).toHaveBeenLastCalledWith(ids[ids.length - 1]);
    alElegir.mockClear();
    alMover.mockClear();
    teclear(botones[0], "ArrowUp");
    teclear(botones[0], "ArrowUp", true);
    teclear(botones[ids.length - 1], "ArrowDown");
    expect(alElegir).not.toHaveBeenCalled();
    expect(alMover).not.toHaveBeenCalled();
  });

  it("guion: una sola tarjeta entra en el orden de Tab, la de la escena elegida", () => {
    montar();
    const ids = documento().recorridos[0].pasos.map((x) => x.id);
    const botones = [...host.querySelectorAll<HTMLButtonElement>(".tablero-arm-guion-boton")];
    expect(botones.map((b) => b.tabIndex)).toEqual(ids.map((id) => (id === foco ? 0 : -1)));
  });

  it("guion: duplicar y borrar de una tarjeta actúan sobre esa escena, y los de la cabecera sobre la elegida", () => {
    const alDuplicar = vi.fn();
    const alBorrar = vi.fn();
    montar({ alDuplicar, alBorrar });
    const ids = documento().recorridos[0].pasos.map((x) => x.id);
    const otra = ids.findIndex((id) => id !== foco);
    act(() => boton(`Duplicar la escena ${otra + 1}`).click());
    expect(alDuplicar).toHaveBeenLastCalledWith(ids[otra]);
    act(() => boton(`Borrar la escena ${otra + 1}`).click());
    expect(alBorrar).toHaveBeenLastCalledWith(ids[otra]);
    act(() => boton("Duplicar la escena").click());
    expect(alDuplicar).toHaveBeenLastCalledWith(foco);
  });

  it("Presentar parte de la primera escena y su menú ofrece el inicio, esta escena y la vista del expositor", () => {
    const alPresentar = vi.fn();
    montar({ alPresentar });
    act(() => boton("Presentar").click());
    expect(alPresentar).toHaveBeenLastCalledWith("inicio");
    act(() => boton("Opciones para presentar").click());
    const opciones = [...document.querySelectorAll<HTMLButtonElement>('[role="menu"] [role="menuitem"]')];
    expect(opciones.map((x) => x.textContent?.replace(/ \(\d+\)$/, ""))).toEqual(["Desde el inicio", "Desde esta escena", "Con vista del expositor"]);
    expect(opciones[1].textContent).toMatch(/^Desde esta escena \(\d+\)$/);
    act(() => opciones[2].click());
    expect(alPresentar).toHaveBeenLastCalledWith("expositor");
    expect(document.querySelector('[role="menu"]')).toBeNull();
    act(() => boton("Opciones para presentar").click());
    act(() => document.querySelector<HTMLButtonElement>('[role="menu"] [role="menuitem"]')?.click());
    expect(alPresentar).toHaveBeenLastCalledWith("inicio");
  });

  it("pie del escenario: dice en qué escena se está y sus flechas pasan a la vecina; en la primera no hay anterior ni entrada que ver", () => {
    const alElegir = vi.fn();
    montar({ alElegir });
    const ids = documento().recorridos[0].pasos.map((x) => x.id);
    const i = ids.indexOf(foco);
    expect(host.querySelector(".tablero-arm-pie-cuenta")?.textContent).toBe(`Escena ${i + 1} de ${ids.length}`);
    act(() => boton("Escena siguiente").click());
    expect(alElegir).toHaveBeenLastCalledWith(ids[i + 1]);
    act(() => boton("Escena anterior").click());
    expect(alElegir).toHaveBeenLastCalledWith(ids[i - 1]);
    expect(boton("Ver la entrada").getAttribute("aria-disabled")).toBeNull();
    foco = ids[0];
    montar({ alElegir });
    expect(boton("Escena anterior").disabled).toBe(true);
    expect(boton("Ver la entrada").getAttribute("aria-disabled")).toBe("true");
  });

  it("panel: un grupo plegado dice su resumen y el botón de la cabecera pliega y despliega todos", () => {
    montar();
    act(() => boton("Plegar los grupos").click());
    // El botón pliega los grupos de la escena; los del formato del recorrido no son suyos.
    const deLaEscena = () => GRUPOS_DEL_PANEL.map((g) => useRecorridosStore.getState().gruposAbiertos[g]);
    expect(deLaEscena().some(Boolean)).toBe(false);
    const resumenes = Object.fromEntries([...host.querySelectorAll(".tablero-arm-grupo")].map((g) => [g.getAttribute("data-grupo"), g.querySelector(".tablero-insp-sec-res")?.textContent ?? null]));
    expect(resumenes.composicion).toBe("Dos lado a lado");
    expect(resumenes.texto).toBe(escenaActual().titular.trim() || "Sin titular");
    expect(resumenes.nota).toBe(escenaActual().nota.trim() ? "Con nota" : "Sin nota");
    expect(Object.values(resumenes).every((x) => typeof x === "string" && x.length > 0)).toBe(true);
    act(() => boton("Desplegar los grupos").click());
    expect(deLaEscena().every(Boolean)).toBe(true);
  });

  it("formato: el panel de la derecha pasa a Formato, mirar un estilo lo dibuja sin guardarlo y elegirlo lo guarda", () => {
    montar();
    act(() => boton("Formato").click());
    expect(host.querySelector('[aria-label="Formato del recorrido"]')).not.toBeNull();
    expect([...host.querySelectorAll(".tablero-arm-panel .tablero-insp-sec-tit")].map((x) => x.textContent)).toEqual(["Forma", "Créditos de la portada", "Estilo", "Paleta", "Patrón de escena", "Revisión del guion"]);
    const marco = () => host.querySelector(".tablero-arm-escenario .tb-esc-marco")?.getAttribute("data-estilo") ?? host.querySelector(".tablero-arm-escenario [data-estilo]")?.getAttribute("data-estilo");
    expect(marco()).toBe("editorial");
    const sala = host.querySelector<HTMLInputElement>('.tablero-rec-formato-radio[value="sala"]');
    if (!sala) throw new Error("falta el estilo de sala");
    act(() => sala.closest("label")?.dispatchEvent(new PointerEvent("pointerover", { bubbles: true })));
    act(() => sala.focus());
    expect(marco()).toBe("sala");
    expect(host.querySelector(".tablero-arm-formato-estado")?.textContent).toBe("Vista previaClásica, Oscuro de sala, paleta Del tablero");
    expect(documento().recorridos[0].estilo).toBe("editorial");
    act(() => sala.click());
    expect(documento().recorridos[0].estilo).toBe("sala");
    // Una paleta, igual: se mira en el escenario y se guarda al elegirla.
    const verde = host.querySelector<HTMLInputElement>('.tablero-rec-paleta input[value="verde"]');
    if (!verde) throw new Error("falta la paleta verde");
    act(() => verde.focus());
    expect(host.querySelector(".tablero-arm-escenario [data-paleta]")?.getAttribute("data-paleta")).toBe("verde");
    expect(documento().recorridos[0].paleta).toBeUndefined();
    act(() => verde.click());
    expect(documento().recorridos[0].paleta).toBe("verde");
    // Y una forma: la portada se recompone en el escenario sin guardarla, y se guarda al elegirla.
    const indice = host.querySelector<HTMLInputElement>('.tablero-rec-forma input[value="indice"]');
    if (!indice) throw new Error("falta la forma índice");
    act(() => indice.focus());
    expect(host.querySelector(".tablero-arm-escenario [data-forma]")?.getAttribute("data-forma")).toBe("indice");
    expect(documento().recorridos[0].forma).toBeUndefined();
    act(() => indice.click());
    expect(documento().recorridos[0].forma).toBe("indice");
    act(() => host.querySelector<HTMLButtonElement>(".tablero-arm-panel-seg > button")?.click());
    expect(host.querySelector(".tablero-arm-panel .tablero-insp-sec-tit")?.textContent).toBe("Encuadre");
  });

  it("formato: si el puntero sale antes de que corra la transición, la vista previa pendiente no queda puesta", () => {
    const pendientes: (() => void)[] = [];
    Object.defineProperty(document, "startViewTransition", {
      configurable: true,
      value: (f: () => void) => {
        pendientes.push(f);
        return {};
      },
    });
    try {
      montar();
      act(() => boton("Formato").click());
      const marco = () => host.querySelector(".tablero-arm-escenario [data-estilo]")?.getAttribute("data-estilo");
      const sala = host.querySelector<HTMLInputElement>('.tablero-rec-formato-radio[value="sala"]');
      if (!sala) throw new Error("falta el estilo de sala");
      act(() => sala.closest("label")?.dispatchEvent(new PointerEvent("pointerover", { bubbles: true })));
      act(() => sala.closest("fieldset")?.dispatchEvent(new PointerEvent("pointerout", { bubbles: true, relatedTarget: document.body })));
      expect(pendientes.length).toBeGreaterThan(0);
      act(() => pendientes.splice(0).forEach((f) => f()));
      expect(marco()).toBe("editorial");
    } finally {
      Reflect.deleteProperty(document, "startViewTransition");
    }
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
