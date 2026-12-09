// @vitest-environment happy-dom
/**
 * Piezas de la sala de Presentar que acompañan a la escena: la línea de escenas, la narración, el puntero, el cierre del
 * recorrido y los datos de la vista del expositor.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CierreDelRecorrido } from "./CierreDelRecorrido";
import { Expositor } from "./Expositor";
import { LineaDeEscenas, TRAMOS_CON_BOTON } from "./LineaDeEscenas";
import { NarracionDeSala } from "./NarracionDeSala";
import { CLAVE_DE_LA_NARRACION, narracionGuardada, punteroSiguiente } from "./preferenciasDeSala";

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  window.localStorage.clear();
  vi.useRealTimers();
});

const TITULARES = ["Portada", "El estudio en cifras", "", "Ficha técnica"];
const tramos = () => [...host.querySelectorAll<HTMLButtonElement>(".tb-trayecto-tramo")];

describe("línea de escenas", () => {
  it("un tramo por escena: los vistos, el actual y los que faltan; el nombre de cada uno dice número y titular", () => {
    act(() => root.render(<LineaDeEscenas titulares={TITULARES} indice={1} fin={false} llenado={null} alElegir={() => undefined} />));
    expect(tramos().map((t) => t.dataset.estado)).toEqual(["vista", "actual", "falta", "falta"]);
    expect(tramos().map((t) => t.getAttribute("aria-label"))).toEqual(["Escena 1: Portada", "Escena 2: El estudio en cifras", "Escena 3", "Escena 4: Ficha técnica"]);
    expect(tramos()[1].getAttribute("aria-current")).toBe("step");
  });

  it("un clic en un tramo lleva a esa escena", () => {
    const alElegir = vi.fn();
    act(() => root.render(<LineaDeEscenas titulares={TITULARES} indice={0} fin={false} llenado={null} alElegir={alElegir} />));
    act(() => tramos()[3].click());
    expect(alElegir).toHaveBeenCalledWith(3);
  });

  it("con la reproducción automática el tramo actual se llena en lo que dura la escena; sin ella, no se anima", () => {
    act(() => root.render(<LineaDeEscenas titulares={TITULARES} indice={2} fin={false} llenado={8000} alElegir={() => undefined} />));
    const relleno = tramos()[2].querySelector("i");
    expect(relleno?.className).toBe("is-llenando");
    expect(relleno?.style.animationDuration).toBe("8000ms");
    act(() => root.render(<LineaDeEscenas titulares={TITULARES} indice={2} fin={false} llenado={null} alElegir={() => undefined} />));
    expect(tramos()[2].querySelector("i")?.className).toBe("");
  });

  it("al final del recorrido todos los tramos están vistos y ninguno es el actual", () => {
    act(() => root.render(<LineaDeEscenas titulares={TITULARES} indice={3} fin llenado={null} alElegir={() => undefined} />));
    expect(tramos().every((t) => t.dataset.estado === "vista")).toBe(true);
    expect(host.querySelector("[aria-current]")).toBeNull();
  });

  it("con demasiadas escenas para apuntarles, o con una sola, queda la barra que avanza, sin botones", () => {
    const muchas = Array.from({ length: TRAMOS_CON_BOTON + 1 }, (_, i) => `Escena ${i + 1}`);
    act(() => root.render(<LineaDeEscenas titulares={muchas} indice={0} fin={false} llenado={null} alElegir={() => undefined} />));
    expect(tramos()).toHaveLength(0);
    expect(host.querySelector(".tb-pres-progreso > i")).not.toBeNull();
    act(() => root.render(<LineaDeEscenas titulares={["Única"]} indice={0} fin={false} llenado={null} alElegir={() => undefined} />));
    expect(tramos()).toHaveLength(0);
  });
});

describe("narración", () => {
  it("muestra el párrafo de la escena y guarda su lugar cuando la escena no tiene", () => {
    act(() => root.render(<NarracionDeSala texto="  Seis de cada diez conocen la misión.  " clave={2} />));
    expect(host.querySelector(".tb-narra-texto")?.textContent).toBe("Seis de cada diez conocen la misión.");
    act(() => root.render(<NarracionDeSala texto="   " clave={3} />));
    expect(host.querySelector(".tb-narra")).not.toBeNull();
    expect(host.querySelector(".tb-narra")?.hasAttribute("data-vacia")).toBe(true);
    expect(host.querySelector(".tb-narra-texto")).toBeNull();
  });

  it("arranca apagada y solo se prende si quedó guardada", () => {
    expect(narracionGuardada()).toBe(false);
    window.localStorage.setItem(CLAVE_DE_LA_NARRACION, "si");
    expect(narracionGuardada()).toBe(true);
  });
});

describe("puntero", () => {
  it("L pasa del láser al reflector y lo apaga", () => {
    expect(punteroSiguiente("apagado")).toBe("laser");
    expect(punteroSiguiente("laser")).toBe("reflector");
    expect(punteroSiguiente("reflector")).toBe("apagado");
  });
});

describe("cierre del recorrido", () => {
  const montar = (extra: Partial<Parameters<typeof CierreDelRecorrido>[0]> = {}) => {
    const p = { nombre: "Resumen ejecutivo", titulares: TITULARES, unidad: "escena", alIr: vi.fn(), alInicio: vi.fn(), alTerminar: vi.fn(), ...extra };
    act(() => root.render(<CierreDelRecorrido {...p} />));
    return p;
  };
  const boton = (texto: string) => [...host.querySelectorAll("button")].find((b) => b.textContent?.trim() === texto);

  it("dice el nombre y la cuenta, y lista las escenas para volver a cualquiera", () => {
    const p = montar();
    expect(host.querySelector(".tb-cierre-cab > b")?.textContent).toBe("Fin del recorrido");
    expect(host.querySelector(".tb-cierre-cab > span")?.textContent).toBe("Resumen ejecutivo, 4 escenas");
    const filas = [...host.querySelectorAll<HTMLButtonElement>(".tb-cierre-escena")];
    // Una escena sin titular se nombra por su número: la fila nunca queda vacía.
    expect(filas.map((f) => f.textContent)).toEqual(["01Portada", "02El estudio en cifras", "03Escena 3", "04Ficha técnica"]);
    act(() => filas[1].click());
    expect(p.alIr).toHaveBeenCalledWith(1);
  });

  it("Explorar el tablero solo aparece si quien monta lo ofrece (el tablero publicado no)", () => {
    const p = montar();
    expect(boton("Explorar el tablero")).toBeUndefined();
    act(() => boton("Volver al inicio")?.click());
    act(() => boton("Terminar")?.click());
    expect(p.alInicio).toHaveBeenCalledTimes(1);
    expect(p.alTerminar).toHaveBeenCalledTimes(1);
    const alExplorar = vi.fn();
    montar({ alExplorar });
    act(() => boton("Explorar el tablero")?.click());
    expect(alExplorar).toHaveBeenCalledTimes(1);
  });

  it("con una sola escena no lleva lista", () => {
    montar({ titulares: ["Única"] });
    expect(host.querySelector(".tb-cierre-indice")).toBeNull();
    expect(host.querySelector(".tb-cierre-cab > span")?.textContent).toBe("Resumen ejecutivo, 1 escena");
  });
});

describe("vista del expositor", () => {
  it("el tiempo en la escena vuelve a cero al cambiar de escena; el total sigue", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 9, 10, 0, 0));
    const dato = (rotulo: string) => [...host.querySelectorAll(".tb-pres-dato")].find((d) => d.querySelector("span")?.textContent === rotulo)?.querySelector("b")?.textContent;
    act(() => root.render(<Expositor indice={0} total={3} nota="" siguiente={null} unidad="escena" />));
    act(() => vi.advanceTimersByTime(65_000));
    expect(dato("Tiempo")).toBe("01:05");
    expect(dato("En esta escena")).toBe("01:05");
    expect(dato("Hora")).toBe("10:01");
    act(() => root.render(<Expositor indice={1} total={3} nota="" siguiente={null} unidad="escena" />));
    act(() => vi.advanceTimersByTime(5_000));
    expect(dato("Tiempo")).toBe("01:10");
    expect(dato("En esta escena")).toBe("00:05");
    expect(dato("Escena")).toBe("2 de 3");
  });

  it("muestra la narración de la escena solo si tiene párrafo", () => {
    act(() => root.render(<Expositor indice={0} total={2} nota="Abrir con la cifra." siguiente={null} unidad="escena" narracion="Seis de cada diez." />));
    expect(host.querySelector(".tb-expo-narra p")?.textContent).toBe("Seis de cada diez.");
    act(() => root.render(<Expositor indice={0} total={2} nota="Abrir con la cifra." siguiente={null} unidad="escena" />));
    expect(host.querySelector(".tb-expo-narra")).toBeNull();
  });
});
