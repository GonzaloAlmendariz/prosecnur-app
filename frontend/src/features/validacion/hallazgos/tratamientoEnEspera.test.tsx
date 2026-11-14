// @vitest-environment happy-dom
// H11 de la QA de la segunda pasada: la cifra pulsada mientras se leen los
// casos del hallazgo se ignoraba sin aviso. Ahora espera a la Decisión, se
// aplica a ese hallazgo y se descarta si se cambia de hallazgo.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test } from "vitest";

import { lineaDeEspera, tratamientoQueEspera } from "./atajosDeHallazgos";
import { DecisionEnCarga } from "./EstadosDeHallazgos";
import { useTratamientoEnEspera } from "./useTratamientoEnEspera";

type Opcion = { clave: string; deshabilitada?: string };
const OPCIONES: Opcion[] = [{ clave: "dejar" }, { clave: "ficha" }, { clave: "asignar", deshabilitada: "No aplica" }];

describe("la cifra en espera, en piezas puras", () => {
  test("se aplica al hallazgo para el que se pulsó, si la opción existe y se puede elegir", () => {
    expect(tratamientoQueEspera({ hallazgo: "R1", indice: 1 }, "R1", OPCIONES)?.clave).toBe("ficha");
    expect(tratamientoQueEspera({ hallazgo: "R1", indice: 1 }, "R2", OPCIONES)).toBeNull();
    expect(tratamientoQueEspera({ hallazgo: "R1", indice: 2 }, "R1", OPCIONES)).toBeNull();
    expect(tratamientoQueEspera(null, "R1", OPCIONES)).toBeNull();
  });

  test("la línea dice qué tratamiento se elegirá", () => {
    expect(lineaDeEspera(1)).toBe("Se elegirá el tratamiento 2 al cargar los casos.");
  });
});

let host: HTMLDivElement;
let root: Root;
let esperar: (indice: number) => void = () => undefined;
let espera: { hallazgo: string; indice: number } | null = null;
const elegidas: string[] = [];

function Sonda({ hallazgo, listo, opciones }: { hallazgo: string | null; listo: boolean; opciones: readonly Opcion[] }) {
  const r = useTratamientoEnEspera(hallazgo, listo, opciones, (o) => elegidas.push(o.clave));
  esperar = r.esperar;
  espera = r.espera;
  return null;
}

beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  elegidas.length = 0;
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe("useTratamientoEnEspera", () => {
  test("la tecla 2 durante la carga elige el segundo tratamiento al cargar, una sola vez", () => {
    act(() => root.render(<Sonda hallazgo="R1" listo={false} opciones={[]} />));
    act(() => esperar(1));
    expect(espera).toEqual({ hallazgo: "R1", indice: 1 });
    expect(elegidas).toEqual([]);
    act(() => root.render(<Sonda hallazgo="R1" listo opciones={OPCIONES} />));
    expect(elegidas).toEqual(["ficha"]);
    expect(espera).toBeNull();
    act(() => root.render(<Sonda hallazgo="R1" listo opciones={[...OPCIONES]} />));
    expect(elegidas).toEqual(["ficha"]);
  });

  test("cambiar de hallazgo antes de que carguen los casos la descarta", () => {
    act(() => root.render(<Sonda hallazgo="R1" listo={false} opciones={[]} />));
    act(() => esperar(1));
    act(() => root.render(<Sonda hallazgo="R2" listo={false} opciones={[]} />));
    expect(espera).toBeNull();
    act(() => root.render(<Sonda hallazgo="R2" listo opciones={OPCIONES} />));
    expect(elegidas).toEqual([]);
  });

  test("la Decisión en carga dice qué se elegirá, en una región que se anuncia", () => {
    act(() => root.render(<DecisionEnCarga cifraEnEspera={1} />));
    const linea = host.querySelector(".pulso-hz-cifra-espera");
    expect(linea?.getAttribute("role")).toBe("status");
    expect(linea?.textContent).toBe("Se elegirá el tratamiento 2 al cargar los casos.");
    act(() => root.render(<DecisionEnCarga />));
    expect(host.querySelector(".pulso-hz-cifra-espera")?.textContent).toBe("");
  });
});
