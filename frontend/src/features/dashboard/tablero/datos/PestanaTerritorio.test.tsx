// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ErrorDeTerritorio } from "../../../../api/dashboardTablero";
import { useTableroStore } from "../estado/useTableroStore";
import { tableroVacio } from "../modelo/normalizar";
import type { FuenteDelTablero, Tablero, VariableDeFuente } from "../modelo/tipos";
import { causaDelMapa, PestanaTerritorio } from "./PestanaTerritorio";

const geo = vi.hoisted(() => vi.fn());
vi.mock("../../../../api/dashboardTablero", async (original) => ({
  ...(await original<typeof import("../../../../api/dashboardTablero")>()),
  apiTableroGeo: geo,
  apiTableroGuardar: vi.fn(() => new Promise(() => undefined)),
}));

const distrito: VariableDeFuente = {
  variable: "dist", etiqueta: "¿En qué distrito vive?", tipo: "unica", sirve_como_corte: true, categorias: [], seccion: null, seccion_raiz: null,
  lista: "d", ordinal: null, contexto: null, bateria: 1,
  opciones: [{ codigo: "ate", etiqueta: "Ate" }, { codigo: "sjl", etiqueta: "San Juan de Lurigancho" }],
};
const fuente: FuenteDelTablero = { base: "b", bases: ["b"], bases_estudio: [], por_base: {}, casos: { cuentan: 10, con_peso: 10 }, ponderado: false, avisos: [], variables: [distrito] };

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  geo.mockReset();
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

function poner(t: Tablero) {
  useTableroStore.setState({ documento: t, guardado: t, carga: "listo", estadoDeGuardado: "guardado", historial: { atras: [], adelante: [] } });
}
async function pintar() {
  await act(async () => root.render(<PestanaTerritorio tablero={useTableroStore.getState().documento!} fuente={fuente} />));
}

describe("Datos > Territorio", () => {
  it("sin pregunta territorial dice que no hay mapa y no pide nada al motor", async () => {
    poner({ ...tableroVacio(), revision: 1 });
    await pintar();
    expect(host.textContent).toContain("Sin pregunta territorial");
    expect(geo).not.toHaveBeenCalled();
    // El nivel del mapa no se ofrece apagado: aparece cuando hay pregunta. El vacío es una línea, no un bloque alto.
    expect(host.querySelector('[aria-label="Nivel del mapa"]')).toBeNull();
    expect(host.querySelector(".pulso-empty-state")).toBeNull();
  });

  it("muestra qué opción tiene área y cuál no, con su causa, y guarda un código completo", async () => {
    poner({ ...tableroVacio(), revision: 1, territorio: { default: { variable: "dist", nivel: "distrito", ambitos: [{ codigo: "ate", ubigeo: "150103" }] } } });
    geo.mockResolvedValue({
      nivel: "distrito", procedencia: { fuente: "IMP", licencia: "Sin licencia anotada" }, vista: null, avisos: [],
      areas: [{ ubigeo: "150103", nombre: "ATE", estudio: true, codigo: "ate", contorno: "limite", centro: null, anillos: [] }, { ubigeo: "150132", nombre: "SAN JUAN DE LURIGANCHO", estudio: false, codigo: null, contorno: "limite", centro: null, anillos: [] }],
      territorio: { variable: "dist", nivel: "distrito", emparejadas: [{ codigo: "ate", etiqueta: "Ate", ubigeo: "150103" }], sin_area: [{ codigo: "sjl", etiqueta: "San Juan de Lurigancho", ubigeo: null, motivo: "sin_ubigeo" }] },
    });
    await pintar();
    expect(host.textContent).toContain("1 de 2 con área");
    expect(host.textContent).toContain("Área: Ate");
    expect(host.textContent).not.toContain("ATE");
    expect(host.querySelector("datalist option")?.textContent).toBe("San Juan de Lurigancho");
    expect(host.textContent).toContain("Sin área: falta su código");
    expect(host.querySelectorAll("datalist option")).toHaveLength(1);
    const campo = host.querySelector<HTMLInputElement>("input[aria-label='Código del área de San Juan de Lurigancho']")!;
    const escribir = (v: string) => act(() => {
      const fijar = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
      fijar?.call(campo, v);
      campo.dispatchEvent(new Event("input", { bubbles: true }));
    });
    escribir("1501");
    expect(host.textContent).toContain("El código tiene 6 dígitos en distrito");
    expect(useTableroStore.getState().documento?.territorio.default?.ambitos).toHaveLength(1);
    escribir("150132");
    expect(useTableroStore.getState().documento?.territorio.default?.ambitos).toEqual([{ codigo: "ate", ubigeo: "150103" }, { codigo: "sjl", ubigeo: "150132" }]);
  });

  it("al escribir los códigos el aviso del mapa anterior se va mientras se guarda y se vuelve a leer (QA de cierre, defecto 2)", async () => {
    // Recién declarada la pregunta: ninguna opción tiene código y el motor no arma el mapa.
    poner({ ...tableroVacio(), revision: 1, territorio: { default: { variable: "dist", nivel: "distrito", ambitos: [] } } });
    geo.mockRejectedValue(new ErrorDeTerritorio("Ninguna categoría de 'dist' tiene un área que dibujar", "sin_cartografia", { motivo: "sin_cartografia", variable: "dist", ubigeos: [] }));
    await pintar();
    expect(host.textContent).toContain("No se puede armar el mapa.");
    expect(host.textContent).toContain("Ninguna opción de la pregunta territorial tiene su código de área.");
    expect(host.textContent).not.toContain("cartografía disponible");
    const campo = (nombre: string) => host.querySelector<HTMLInputElement>(`input[aria-label='Código del área de ${nombre}']`)!;
    const escribir = (nombre: string, v: string) => act(() => {
      const fijar = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
      fijar?.call(campo(nombre), v);
      campo(nombre).dispatchEvent(new Event("input", { bubbles: true }));
    });
    escribir("Ate", "150103");
    escribir("San Juan de Lurigancho", "150132");
    // El guardado no ha vuelto (el simulacro nunca responde): el aviso de antes ya no vale para lo escrito.
    await pintar();
    expect(host.textContent).toContain("2 de 2 con área");
    expect(host.textContent).not.toContain("No se puede armar el mapa.");
    expect(host.textContent).toContain("Calculando");
  });

  it("dice por qué el motor no puede armar el mapa", () => {
    expect(causaDelMapa(new ErrorDeTerritorio("x", "ubigeo", { ubigeos: ["999999"] }))).toBe("Estos códigos no están en el catálogo del INEI para el nivel elegido: 999999.");
    expect(causaDelMapa(new ErrorDeTerritorio("x", "sin_cartografia", {}))).toBe("Ninguna opción tiene contorno en la cartografía disponible para este nivel.");
  });
});
