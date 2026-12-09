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
    // El área tiene el nombre de la opción: la fila no lo repite (auditoría estética D2).
    expect(host.textContent).toContain("AteCon área");
    expect(host.textContent).not.toContain("Área: Ate");
    expect(host.textContent).not.toContain("ATE");
    expect(host.querySelector("datalist option")?.textContent).toBe("San Juan de Lurigancho");
    expect(host.textContent).toContain("Falta el código de ubigeo de esta opción");
    expect(host.textContent).not.toContain("Sin área: falta su código");
    // El campo vacío muestra un ejemplo del nivel, no ceros.
    expect(host.querySelector<HTMLInputElement>("input[aria-label='Código del área de San Juan de Lurigancho']")?.placeholder).toBe("Ej. 150101");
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
    // El aviso habla de las que faltan, no de "ninguna" (prueba con un estudio real, 2026-11-26).
    expect(host.textContent).toContain("2 opciones sin área: Ate y San Juan de Lurigancho");
    expect(host.textContent).not.toContain("Ninguna");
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
    expect(host.textContent).not.toContain("opciones sin área");
    expect(host.textContent).toContain("Calculando");
  });

  it("propone el código de cada departamento por su nombre; se usa con un clic y el extranjero queda sin área sin bloquear el resto", async () => {
    const nacimiento: VariableDeFuente = {
      ...distrito, variable: "nac", etiqueta: "Lugar de nacimiento", lista: "lugar_nacimiento",
      opciones: [{ codigo: "1", etiqueta: "Amazonas" }, { codigo: "2", etiqueta: "Áncash" }, { codigo: "7", etiqueta: "Callao" }, { codigo: "15", etiqueta: "Lima" }, { codigo: "99", etiqueta: "En el extranjero" }],
    };
    const conNacimiento: FuenteDelTablero = { ...fuente, variables: [nacimiento] };
    poner({ ...tableroVacio(), revision: 1, territorio: { default: { variable: "nac", nivel: "departamento", ambitos: [] } } });
    const sugeridas = [{ codigo: "1", ubigeo: "01", nombre: "AMAZONAS" }, { codigo: "2", ubigeo: "02", nombre: "ANCASH" }, { codigo: "7", ubigeo: "07", nombre: "CALLAO" }, { codigo: "15", ubigeo: "15", nombre: "LIMA" }];
    geo.mockRejectedValue(new ErrorDeTerritorio("Ninguna categoría", "sin_cartografia", { motivo: "sin_cartografia", variable: "nac", ubigeos: [], sugeridas }));
    await act(async () => root.render(<PestanaTerritorio tablero={useTableroStore.getState().documento!} fuente={conNacimiento} />));
    expect(host.textContent).toContain("0 de 5 con área");
    expect(host.textContent).toContain("5 opciones sin área: Amazonas, Áncash, Callao y 2 más");
    expect(host.textContent).not.toContain("Ninguna");
    // Lima ya trae como código su ubigeo (15): se usa sin pedirlo. Las demás dicen su propuesta y esperan la confirmación.
    expect(useTableroStore.getState().documento?.territorio.default?.ambitos).toEqual([{ codigo: "15", ubigeo: "15" }]);
    expect(host.textContent).toContain("Código sugerido: 07");
    const usar = [...host.querySelectorAll("button")].find((b) => b.textContent?.includes("Usar los códigos sugeridos"));
    expect(usar).toBeDefined();
    await act(async () => usar!.click());
    const ambitos = useTableroStore.getState().documento?.territorio.default?.ambitos ?? [];
    expect([...ambitos].sort((a, b) => a.ubigeo.localeCompare(b.ubigeo))).toEqual([
      { codigo: "1", ubigeo: "01" }, { codigo: "2", ubigeo: "02" }, { codigo: "7", ubigeo: "07" }, { codigo: "15", ubigeo: "15" },
    ]);
    // Con lo guardado el motor arma el mapa: el aviso nombra la que falta.
    const guardado = useTableroStore.getState().documento!;
    geo.mockResolvedValue({
      nivel: "departamento", procedencia: null, vista: null, avisos: [{ codigo: "categorias_sin_area", mensaje: "x" }],
      areas: [{ ubigeo: "15", nombre: "Lima", estudio: true, codigo: "15", contorno: "limite", centro: null, anillos: [] }],
      territorio: {
        variable: "nac", nivel: "departamento", sugeridas: [],
        emparejadas: sugeridas.map((x) => ({ codigo: x.codigo, etiqueta: null, ubigeo: x.ubigeo })),
        sin_area: [{ codigo: "99", etiqueta: "En el extranjero", ubigeo: null, motivo: "sin_ubigeo" }],
      },
    });
    useTableroStore.setState({ guardado });
    await act(async () => root.render(<PestanaTerritorio tablero={guardado} fuente={conNacimiento} />));
    await act(async () => undefined);
    expect(host.textContent).toContain("4 de 5 con área");
    expect(host.textContent).toContain("1 opción sin área: En el extranjero");
    expect([...host.querySelectorAll("button")].some((b) => b.textContent?.includes("Usar los códigos sugeridos"))).toBe(false);
  });

  it("una lista de regiones parte en departamento y el área se nombra con el rótulo de la opción, con tildes", async () => {
    const region: VariableDeFuente = {
      ...distrito, variable: "region", etiqueta: "Región de procedencia", lista: "region",
      territorial: { nivel: "departamento", coinciden: 3, opciones: 3 },
      opciones: [{ codigo: "04", etiqueta: "Arequipa" }, { codigo: "03", etiqueta: "Apurímac" }, { codigo: "12", etiqueta: "Junín" }],
    };
    const conRegion: FuenteDelTablero = { ...fuente, variables: [region] };
    poner({ ...tableroVacio(), revision: 1 });
    geo.mockReturnValue(new Promise(() => undefined));
    await act(async () => root.render(<PestanaTerritorio tablero={useTableroStore.getState().documento!} fuente={conRegion} />));
    // Elegir la pregunta declara el territorio con el nivel que reconocen sus nombres, no por sus 3 opciones (distrito).
    const disparador = host.querySelector<HTMLButtonElement>("button[aria-label='Pregunta territorial']")!;
    await act(async () => disparador.click());
    const opcion = [...document.querySelectorAll<HTMLElement>("[role='option']")].find((f) => f.textContent?.includes("Región"));
    expect(opcion).toBeDefined();
    await act(async () => opcion!.click());
    expect(useTableroStore.getState().documento?.territorio.default).toMatchObject({ variable: "region", nivel: "departamento" });
    // Con el mapa leído, el área de Apurímac se reconoce por el rótulo del instrumento y no se escribe "Apurimac".
    poner({ ...tableroVacio(), revision: 1, territorio: { default: { variable: "region", nivel: "departamento", ambitos: [{ codigo: "03", ubigeo: "03" }, { codigo: "12", ubigeo: "12" }] } } });
    geo.mockResolvedValue({
      nivel: "departamento", procedencia: null, vista: null, avisos: [],
      areas: [{ ubigeo: "03", nombre: "APURIMAC", estudio: true, codigo: "03", contorno: "limite", centro: null, anillos: [] }, { ubigeo: "12", nombre: "JUNIN", estudio: true, codigo: "12", contorno: "limite", centro: null, anillos: [] }],
      territorio: { variable: "region", nivel: "departamento", sugeridas: [], emparejadas: [{ codigo: "03", etiqueta: "Apurímac", ubigeo: "03" }, { codigo: "12", etiqueta: "Junín", ubigeo: "12" }], sin_area: [] },
    });
    await act(async () => root.render(<PestanaTerritorio tablero={useTableroStore.getState().documento!} fuente={conRegion} />));
    await act(async () => undefined);
    expect(host.textContent).toContain("ApurímacCon área");
    expect(host.textContent).toContain("JunínCon área");
    expect(host.textContent).not.toContain("Apurimac");
  });

  it("dice por qué el motor no puede armar el mapa", () => {
    expect(causaDelMapa(new ErrorDeTerritorio("x", "ubigeo", { ubigeos: ["999999"] }))).toBe("Estos códigos no están en el catálogo del INEI para el nivel elegido: 999999.");
    expect(causaDelMapa(new ErrorDeTerritorio("x", "sin_cartografia", {}))).toBe("Ninguna opción tiene contorno en la cartografía disponible para este nivel.");
  });
});
