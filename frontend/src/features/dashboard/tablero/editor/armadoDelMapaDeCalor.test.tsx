// @vitest-environment happy-dom
/**
 * El mapa de calor se arma entero desde Diseño: se añade vacío desde Bloques, se le suman preguntas, se elige
 * la pregunta de las columnas en "Comparar por" y la cifra. Cada paso intermedio dice qué falta. Y un bloque
 * nunca muestra como título el nombre interno de su pregunta.
 *
 * Montado sobre los stores reales con un documento en memoria; el guardado no se dispara.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { bloqueDePrueba, contextoDePrueba } from "../bloques/pruebaDeBloques";
import { MapaCalor } from "../bloques/MapaCalor";
import { tituloDelBloque } from "../bloques/BloqueMarco";
import { useSeleccionStore } from "../estado/useSeleccionStore";
import { useTableroStore } from "../estado/useTableroStore";
import { tableroVacio } from "../modelo/normalizar";
import type { Bloque, FuenteDelTablero, Tablero, VariableDeFuente } from "../modelo/tipos";
import Inspector from "./inspector/Inspector";
import { documentoConTipo } from "./inspector/accionesInspector";
import { tiposParaPregunta } from "../modelo/compatibles";

vi.mock("../../../../api/dashboardTablero", async (original) => ({
  ...(await original<typeof import("../../../../api/dashboardTablero")>()),
  apiTableroGuardar: vi.fn(() => new Promise(() => undefined)),
}));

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
  useSeleccionStore.getState().reiniciar();
});

const acuerdo = ["Totalmente en desacuerdo", "En desacuerdo", "De acuerdo", "Totalmente de acuerdo"].map((etiqueta, i) => ({ codigo: String(i + 1), etiqueta }));
const v = (variable: string, etiqueta: string, tipo: VariableDeFuente["tipo"], extra: Partial<VariableDeFuente> = {}): VariableDeFuente => ({
  variable,
  etiqueta,
  tipo,
  opciones: acuerdo,
  sirve_como_corte: false,
  categorias: [],
  seccion: null,
  seccion_raiz: null,
  lista: "acuerdo",
  ordinal: null,
  contexto: null,
  bateria: 1,
  ...extra,
});
const SEXO = "¿Cuál es su sexo?";
const HUYEN = "Las personas refugiadas suelen huir de su país debido a violencia";
const ECONOMIA = "La mayoría de las personas que llegan vienen por razones económicas";
const DISTRITO = "¿En qué distrito vive actualmente?";
const fuente: FuenteDelTablero = {
  base: "Base limpia",
  bases: ["Base limpia"], bases_estudio: [], por_base: {},
  casos: { cuentan: 1283, con_peso: 1283 },
  ponderado: false,
  avisos: [],
  variables: [
    v("E2_sex", SEXO, "unica", { lista: "sexo", opciones: [{ codigo: "1", etiqueta: "Hombre" }, { codigo: "2", etiqueta: "Mujer" }], sirve_como_corte: true, categorias: [{ codigo: "1", etiqueta: "Hombre", n: 642, menos_del_minimo: false }, { codigo: "2", etiqueta: "Mujer", n: 641, menos_del_minimo: false }] }),
    v("M5_district", DISTRITO, "unica", { lista: "distritos", opciones: [{ codigo: "1", etiqueta: "Ate" }, { codigo: "2", etiqueta: "Comas" }] }),
    v("A1_leg", HUYEN, "escala"),
    v("A2_eco", ECONOMIA, "escala"),
  ],
};
const posicion = { col: 0, fila: 0, ancho: 8, alto: 6 };
function preparar(bloque: Bloque) {
  const doc: Tablero = { ...tableroVacio(), paginas: [{ id: "p1", nombre: "Panorama", icono: "", base_datos: null, filtro: null, bloques: [{ ...bloque, posicion }] }] };
  useTableroStore.setState({ documento: doc, guardado: doc, fuente, carga: "listo", cargaDeFuente: "listo", historial: { atras: [], adelante: [] } });
  useSeleccionStore.getState().seleccionar(bloque.id);
}
function Zona() {
  const doc = useTableroStore((s) => s.documento)!;
  const f = useTableroStore((s) => s.fuente);
  return <Inspector tablero={doc} pagina={doc.paginas[0]} fuente={f} />;
}
const elBloque = () => useTableroStore.getState().documento!.paginas[0].bloques[0];
const disparador = (nombre: string) => host.querySelector<HTMLButtonElement>(`button[aria-haspopup='listbox'][aria-label$='${nombre}']`);
function elegir(nombre: string, enunciado: string) {
  act(() => disparador(nombre)?.click());
  const opcion = [...document.querySelectorAll<HTMLElement>("[role='option']")].find((o) => o.textContent?.includes(enunciado));
  expect(opcion, `${nombre}: ${enunciado}`).toBeTruthy();
  act(() => opcion?.click());
}
const casilla = (nombre: string) => host.querySelector<HTMLElement>(`section.tablero-rol[aria-label$='${nombre}']`);
const vacio = (id = "b_calor"): Bloque => ({ ...bloqueDePrueba("mapa_calor", { medida: "cruce", variables: [] }, {}, id), consulta: null });

describe("armar un mapa de calor desde Diseño", () => {
  it("Comparar por se ofrece en el mapa de calor y elegirla lo deja como mapa de calor, con su cifra", () => {
    preparar(bloqueDePrueba("mapa_calor", { medida: "cruce", variables: ["A1_leg", "A2_eco"] }, { codigo: "4" }, "b_calor"));
    act(() => root.render(<Zona />));
    expect(casilla("Comparar por")?.getAttribute("data-estado")).not.toBe("apagada");
    expect(casilla("Comparar por")?.textContent).not.toContain("no compara por otra pregunta");
    elegir("Comparar por", SEXO);
    const b = elBloque();
    expect(b.tipo).toBe("mapa_calor");
    expect(b.consulta).toMatchObject({ medida: "cruce", variables: ["A1_leg", "A2_eco"], cruce: "E2_sex" });
    expect(b.aspecto.codigo).toBe("4");
    // Quitar la comparación no lo convierte en otro tipo.
    elegir("Comparar por", "Sin comparar");
    expect(elBloque()).toMatchObject({ tipo: "mapa_calor", consulta: { cruce: null } });
  });

  it("con el promedio elegido, la pregunta de las columnas conserva el promedio", () => {
    preparar(bloqueDePrueba("mapa_calor", { medida: "promedio", variables: ["A1_leg", "A2_eco"] }, {}, "b_calor"));
    act(() => root.render(<Zona />));
    elegir("Comparar por", SEXO);
    expect(elBloque().consulta).toMatchObject({ medida: "promedio", cruce: "E2_sex" });
  });

  it("el bloque sin pregunta de columnas pide elegirla en Comparar por, aunque el motor rechace la consulta", () => {
    const b = bloqueDePrueba("mapa_calor", { medida: "cruce", variables: ["A1_leg", "A2_eco"] }, { codigo: "4" });
    const rechazo = { estado: "error" as const, mensaje: "Esta cifra no se pudo calcular." };
    act(() => root.render(<MapaCalor bloque={b} carga={rechazo} contexto={{ ...contextoDePrueba(), modo: "editor" }} resaltado={null} />));
    expect(host.textContent).toContain("Mapa sin columnas");
    expect(host.textContent).toContain("Comparar por");
    expect(host.textContent).not.toContain("No se pudieron cargar las cifras");
  });

  it("con preguntas de una opción sin marcar como escala, la galería dice dónde se marcan, con el nombre de cada tipo", () => {
    const tipos = tiposParaPregunta({ tipo: "unica", preguntas: 2, esTerritorial: false, conTerritorio: false });
    expect(tipos.find((t) => t.tipo === "mapa_calor")?.causa).toBe("El mapa de calor compara preguntas de escala; se marcan en Datos, Preguntas");
    expect(tipos.find((t) => t.tipo === "lineas")?.causa).toBe("Las líneas comparan preguntas de escala; se marcan en Datos, Preguntas");
  });

  it("con segmento pero sin cifra elegida, espera sus cifras: parte de la suma favorable o de la primera opción", () => {
    // Desde el 2026-12-08 el bloque no pide la cifra: con sus cifras elige la de partida (`bloques/cifraDePartida.ts`).
    const b = bloqueDePrueba("mapa_calor", { medida: "cruce", variables: ["A1_leg", "A2_eco"], cruce: "E2_sex" });
    act(() => root.render(<MapaCalor bloque={b} carga={{ estado: "cargando" }} contexto={{ ...contextoDePrueba(), modo: "editor" }} resaltado={null} />));
    expect(host.textContent).not.toContain("Mapa sin cifra");
    expect(host.textContent).toContain("Cargando cifras");
  });
});

describe("título de partida de un bloque", () => {
  it("un bloque vacío de varias preguntas toma como título el enunciado de la primera, nunca el nombre interno", () => {
    preparar({ ...vacio("b_tab"), tipo: "tabla" });
    act(() => root.render(<Zona />));
    elegir("Añadir pregunta", DISTRITO);
    const b = elBloque();
    expect(b.consulta?.variables).toEqual(["M5_district"]);
    expect(tituloDelBloque(b, {})).toBe(DISTRITO);
    expect(host.textContent).not.toContain("M5_district");
  });

  it("al sumar la segunda pregunta el título de partida se quita y el bloque se nombra por su tipo", () => {
    preparar(vacio());
    act(() => root.render(<Zona />));
    elegir("Añadir pregunta", HUYEN);
    expect(tituloDelBloque(elBloque(), {})).toBe(HUYEN);
    elegir("Añadir pregunta", ECONOMIA);
    expect(elBloque().aspecto.titulo).toBeUndefined();
    expect(tituloDelBloque(elBloque(), {})).toBe("Mapa de calor");
  });

  it("el título que escribió el analista no se toca al sumar o quitar preguntas", () => {
    preparar(bloqueDePrueba("tabla", { variables: ["A1_leg"] }, { titulo: "Actitudes" }, "b_tab"));
    act(() => root.render(<Zona />));
    elegir("Añadir pregunta", ECONOMIA);
    expect(elBloque().aspecto.titulo).toBe("Actitudes");
  });

  it("quitar preguntas hasta dejar una devuelve el enunciado como título", () => {
    preparar(bloqueDePrueba("tabla", { variables: ["A1_leg", "A2_eco"] }, {}, "b_tab"));
    act(() => root.render(<Zona />));
    act(() => host.querySelector<HTMLButtonElement>(`button[aria-label^='Quitar La mayoría']`)?.click());
    expect(elBloque().consulta?.variables).toEqual(["A1_leg"]);
    expect(tituloDelBloque(elBloque(), {})).toBe(HUYEN);
  });

  it("cambiar a un tipo de una pregunta pone el enunciado; completar uno de varias quita el de partida", () => {
    const calor = bloqueDePrueba("mapa_calor", { medida: "cruce", variables: ["A1_leg", "A2_eco"] }, {}, "b_calor");
    preparar(calor);
    const doc = useTableroStore.getState().documento!;
    const barras = documentoConTipo(doc, calor, "barras", "escala", { A1_leg: HUYEN, A2_eco: ECONOMIA }).paginas[0].bloques[0];
    expect(barras.consulta?.variables).toEqual(["A1_leg"]);
    expect(tituloDelBloque(barras, {})).toBe(HUYEN);
    const escala = bloqueDePrueba("escala", { variables: ["A1_leg", "A2_eco"] }, { titulo: HUYEN }, "b_calor");
    preparar(escala);
    const otra = documentoConTipo(useTableroStore.getState().documento!, escala, "mapa_calor", "escala", { A1_leg: HUYEN, A2_eco: ECONOMIA }).paginas[0].bloques[0];
    expect(tituloDelBloque(otra, {})).toBe("Mapa de calor");
  });
});
