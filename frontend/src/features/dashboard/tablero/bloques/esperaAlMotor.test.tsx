// @vitest-environment happy-dom
/**
 * Lo que la app deja listo para el motor (revisión metodológica del 2026-11-24), contra la forma esperada y tolerante
 * a que la clave no venga:
 * - M2: el aviso de dos bases de la consulta por grupo trae `base_analitica` y `base_cruces`; el gráfico escribe las
 *   dos, como ya hace con `grupos_sobre_otra_base`. El código del aviso todavía no está fijado: vale cualquiera que
 *   traiga los dos números.
 * - M4: un área con `estado: "excluida"` (su columna la excluyó Cruces) no es "Sin casos": se nombra "Excluida de los
 *   cruces"; y el aviso `columnas_excluidas` tiene su nota.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { CargaDeBloque, ContextoDeBloque } from "../modelo/contratoVista";
import type { GeoDelTablero } from "../modelo/geo";
import { normalizarResultado } from "../modelo/normalizar";
import type { Aviso, Resultado } from "../modelo/tipos";
import { AreasOrdenadas } from "./AreasOrdenadas";
import { notaDeAviso, TEXTO_AREA_EXCLUIDA } from "./causas";
import { Mapa } from "./Mapa";
import { parametroDeFiltroDeLaFuente } from "./comparado/porPartes";

describe("M9: los grupos contados con el filtro, cuando la ruta lo reciba", () => {
  it("el parámetro de consulta, y nada sin filtro", () => {
    expect(decodeURIComponent(parametroDeFiltroDeLaFuente([{ variable: "E2_sex", codigo: "2" }]))).toBe('filtro=[{"variable":"E2_sex","codigo":"2"}]');
    expect(parametroDeFiltroDeLaFuente([])).toBe("");
  });
});
import { bloqueDePrueba, contextoDePrueba } from "./pruebaDeBloques";

const aviso = (a: Partial<Aviso>): Aviso => ({ codigo: "", mensaje: "", etiquetas: [], codigos: [], casos: null, ...a });

describe("M2: el aviso de dos bases de la consulta por grupo", () => {
  it("el normalizador conserva los dos números", () => {
    const r = normalizarResultado({ medida: "media", variables: ["E1_age"], cruce: null, corte: [], ponderado: false, escala: "media", orden_filas: "cuestionario", proporciones_suman_uno: null, base: 640, celdas: [], avisos: [{ codigo: "base_de_cruces_distinta", mensaje: "", base_analitica: 640, base_cruces: 538 }] });
    expect(r?.avisos[0]).toMatchObject({ base_analitica: 640, base_cruces: 538 });
  });

  it("escribe las dos bases en llano, con el código del motor y sin su mensaje", () => {
    const motor = aviso({ codigo: "base_de_cruces_distinta", mensaje: "La base analítica tiene 640 casos y la de Cruces 538.", base_analitica: 640, base_cruces: 538 });
    expect(notaDeAviso(motor)).toBe("640 casos; en los grupos de un cruce, 538");
    expect(notaDeAviso(aviso({ codigo: "otro_nombre", base_analitica: 1281, base_cruces: 1071 }))).toBe("1,281 casos; en los grupos de un cruce, 1,071");
  });

  it("sin los números, nada", () => {
    expect(notaDeAviso(aviso({ codigo: "base_de_cruces_distinta" }))).toBeNull();
  });
});

describe("M4: columnas excluidas en Cruces", () => {
  it("el aviso tiene su nota, con las categorías por su rótulo", () => {
    expect(notaDeAviso(aviso({ codigo: "columnas_excluidas", etiquetas: ["San Juan de Miraflores"], codigos: ["sjm"] }))).toBe("San Juan de Miraflores: excluida de los cruces.");
    expect(notaDeAviso(aviso({ codigo: "columnas_excluidas", etiquetas: ["A", "B"] }))).toBe("A y B: excluidas de los cruces.");
    expect(notaDeAviso(aviso({ codigo: "columnas_excluidas", codigos: ["sjm"] }))).toBe("Hay categorías excluidas de los cruces.");
  });

  it("el normalizador lee el estado excluida del área y la cuenta de áreas excluidas", () => {
    expect(resultado.territorio?.areas.find((a) => a.codigo === "sjm")?.estado).toBe("excluida");
    expect(resultado.territorio?.cuentas?.areas_excluidas).toBe(1);
  });
});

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
});

const cuadro = (x: number, y: number) => [x, y, x + 0.05, y, x + 0.05, y + 0.05, x, y + 0.05];
const geo: GeoDelTablero = {
  nivel: "distrito",
  procedencia: null,
  vista: [-77.2, -12.2, -76.8, -11.9],
  areas: [
    { ubigeo: "150135", nombre: "SAN MARTIN DE PORRES", estudio: true, codigo: "smp", contorno: "limite", centro: [-77.07, -11.97], anillos: [cuadro(-77.1, -12.0)] },
    { ubigeo: "150133", nombre: "SAN JUAN DE MIRAFLORES", estudio: true, codigo: "sjm", contorno: "limite", centro: [-76.97, -12.15], anillos: [cuadro(-77.0, -12.17)] },
  ],
  territorio: null,
  avisos: [],
};
const resultado = normalizarResultado({
  medida: "cruce", variables: ["E1_age"], cruce: "M5_district", corte: [], ponderado: false, escala: "proporcion", orden_filas: "cruces_cuestionario",
  proporciones_suman_uno: null, base: 446, celdas: [],
  avisos: [{ codigo: "columnas_excluidas", mensaje: "", etiquetas: ["San Juan de Miraflores"], codigos: ["sjm"] }],
  territorio: {
    variable: "M5_district", nivel: "distrito", cifra: { tipo: "codigo", codigo: "1" },
    areas: [
      { codigo: "smp", etiqueta: "San Martín de Porres", ubigeo: "150135", valor: 0.17568, n: 39, base: 222, estado: "publicable", base_pequena: false, centro: null },
      { codigo: "sjm", etiqueta: "San Juan de Miraflores", ubigeo: "150133", valor: null, n: null, base: null, estado: "excluida", base_pequena: false, centro: null, orden: 6 },
    ],
    sin_area: [],
    cuentas: { opciones: 2, opciones_en_mapa: 2, opciones_fuera: 0, areas_territorio: 2, areas_dibujadas: 2, areas_con_casos: 1, areas_con_cifra: 1, areas_base_pequena: 0, areas_excluidas: 1 },
  },
}) as Resultado;
const ctx = (): ContextoDeBloque => ({ ...contextoDePrueba([], { E1_age: "Edad" }), geo });
const pintar = (C: typeof Mapa, tipo: "mapa_resultado" | "areas") =>
  act(() => root.render(<C bloque={bloqueDePrueba(tipo, { variables: ["E1_age"] }, { titulo: "Edad", codigo: "1" })} carga={{ estado: "listo", resultado } as CargaDeBloque} contexto={ctx()} resaltado={null} />));

describe("M4: el área excluida se nombra así, nunca Sin casos", () => {
  it("en el mapa", () => {
    pintar(Mapa, "mapa_resultado");
    const sjm = host.querySelector<SVGPathElement>('path[aria-label^="San Juan de Miraflores"]');
    expect(sjm?.getAttribute("aria-label")).toBe(`San Juan de Miraflores: ${TEXTO_AREA_EXCLUIDA}`);
    expect(host.textContent).not.toContain("Sin casos");
    expect(host.textContent).toContain(TEXTO_AREA_EXCLUIDA);
  });

  it("en las áreas ordenadas", () => {
    pintar(AreasOrdenadas, "areas");
    expect(host.textContent).toContain(TEXTO_AREA_EXCLUIDA);
    expect(host.textContent).not.toContain("Sin casos");
  });
});
