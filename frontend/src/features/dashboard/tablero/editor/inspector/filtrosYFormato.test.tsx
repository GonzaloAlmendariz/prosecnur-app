// @vitest-environment happy-dom
/**
 * Pestañas Filtros y Formato del inspector (auditoría del editor, E9 y E13), montadas sobre los stores reales con un
 * documento en memoria: los tres niveles de filtros, la forma de cada filtro del lector, el buscador de ajustes,
 * copiar y pegar formato, restablecer y posición y tamaño.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { bloqueDePrueba } from "../../bloques/pruebaDeBloques";
import { useSeleccionStore } from "../../estado/useSeleccionStore";
import { useTableroStore } from "../../estado/useTableroStore";
import { tableroVacio } from "../../modelo/normalizar";
import type { FuenteDelTablero, Tablero, VariableDeFuente } from "../../modelo/tipos";
import Inspector from "./Inspector";
import { usePortapapelesDeFormato } from "./formato/portapapelesDeFormato";
import { abrirPestanaDelInspector, usePestanaDelInspector } from "./usePestanaDelInspector";

vi.mock("../../../../../api/dashboardTablero", async (original) => ({
  ...(await original<typeof import("../../../../../api/dashboardTablero")>()),
  apiTableroGuardar: vi.fn(() => new Promise(() => undefined)),
  apiTableroResolver: vi.fn(() => new Promise(() => undefined)),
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
  usePestanaDelInspector.getState().reiniciar();
  usePortapapelesDeFormato.getState().olvidar();
});

const cat = (codigo: string, etiqueta: string) => ({ codigo, etiqueta, n: 600, menos_del_minimo: false });
const v = (variable: string, etiqueta: string, extra: Partial<VariableDeFuente> = {}): VariableDeFuente => ({
  variable,
  etiqueta,
  tipo: "unica",
  opciones: [
    { codigo: "1", etiqueta: "Sí" },
    { codigo: "2", etiqueta: "No" },
  ],
  sirve_como_corte: true,
  categorias: [cat("1", "Hombre"), cat("2", "Mujer")],
  seccion: null,
  seccion_raiz: null,
  lista: null,
  ordinal: null,
  contexto: null,
  bateria: 1,
  ...extra,
});
const fuente: FuenteDelTablero = {
  base: "Base limpia",
  bases: ["Base limpia"],
  bases_estudio: [],
  por_base: {},
  casos: { cuentan: 1283, con_peso: 1283 },
  ponderado: false,
  avisos: [],
  variables: [v("sexo", "¿Cuál es su sexo?"), v("zona", "¿En qué zona vive?", { categorias: [cat("1", "Norte"), cat("2", "Sur"), cat("3", "Este"), cat("4", "Oeste"), cat("5", "Centro")] }), v("P1", "¿Recuerda los mensajes?")],
};
const barras = { ...bloqueDePrueba("barras", { variables: ["P1"] }, { titulo: "Mensajes" }, "b1"), posicion: { col: 0, fila: 0, ancho: 4, alto: 6 } };
const otra = { ...bloqueDePrueba("barras", { variables: ["sexo"] }, { titulo: "Sexo", orden: "mayor", formato: { decimales: 0 } }, "b2"), posicion: { col: 4, fila: 0, ancho: 4, alto: 6 } };
function documento(): Tablero {
  return {
    ...tableroVacio(),
    cortes: { variables: ["sexo", "zona"], cruzar_dos: false, formas: {} },
    paginas: [{ id: "p1", nombre: "Panorama", icono: "", base_datos: null, filtro: null, bloques: [barras, otra] }],
  };
}
function montar(id: string | null) {
  const doc = documento();
  useTableroStore.setState({ documento: doc, guardado: doc, fuente, carga: "listo", cargaDeFuente: "listo" });
  useSeleccionStore.getState().seleccionar(id);
  act(() => root.render(<Zona />));
}
function Zona() {
  const doc = useTableroStore((s) => s.documento)!;
  const f = useTableroStore((s) => s.fuente);
  return <Inspector tablero={doc} pagina={doc.paginas[0]} fuente={f} />;
}
const doc = () => useTableroStore.getState().documento!;
const bloque = (id: string) => doc().paginas[0].bloques.find((b) => b.id === id)!;
const texto = () => host.textContent ?? "";
const titulos = () => [...host.querySelectorAll(".tablero-insp-sec-tit")].map((t) => t.textContent);
const boton = (nombre: string) => [...host.querySelectorAll<HTMLButtonElement>("button")].find((b) => b.textContent?.trim() === nombre || b.getAttribute("aria-label") === nombre);

describe("pestaña Filtros", () => {
  it("el panel del bloque solo cambia ese bloque (I1): ni la página ni la barra del lector", () => {
    montar("b1");
    act(() => abrirPestanaDelInspector("filtros"));
    expect(titulos()).toEqual(["Este bloque"]);
    expect([...host.querySelectorAll(".tablero-rol-nombre")].map((n) => n.textContent)).toEqual(["Filtro fijo"]);
    expect(texto()).toContain("Responde a los filtros del lector");
    expect(host.querySelector(".tablero-formas"), "la forma de los filtros está en el panel del tablero").toBeNull();
    expect(texto()).not.toContain("Combinar dos filtros");
  });

  it("la pestaña Interacción ya no decide cómo responden los demás bloques", () => {
    montar("b1");
    act(() => abrirPestanaDelInspector("interaccion"));
    expect(titulos()).not.toContain("Clic sobre los demás bloques");
    expect(texto()).not.toContain("No afecta");
  });
});

describe("barra del lector en el panel del tablero (I4)", () => {
  it("cada filtro lleva sus tres formas dibujadas; la de partida sale de cuántas categorías tiene", () => {
    montar(null);
    const grupos = [...host.querySelectorAll<HTMLElement>(".tablero-formas")];
    expect(grupos.map((g) => g.getAttribute("aria-label"))).toEqual(["Forma de Sexo", "Forma de Zona"]);
    const elegida = (g: HTMLElement) => g.querySelector("[role='radio'][aria-checked='true'] .tablero-forma > span")?.textContent;
    expect(grupos.map(elegida)).toEqual(["Segmentado", "Desplegable"]);
    expect(grupos[0].querySelectorAll("svg.tablero-forma-dibujo")).toHaveLength(3);
    const fichas = [...grupos[0].querySelectorAll<HTMLButtonElement>("[role='radio']")].find((b) => b.textContent?.includes("Fichas"));
    act(() => fichas?.click());
    expect(doc().cortes.formas).toEqual({ sexo: "fichas" });
  });

  it("orden, combinar dos, varias opciones y número de casos se deciden aquí", () => {
    montar(null);
    const sw = (rotulo: string) => [...host.querySelectorAll<HTMLButtonElement>("[role='switch']")].find((s) => s.closest(".pulso-switch-field, label, div")?.textContent?.includes(rotulo));
    act(() => sw("Combinar dos filtros")?.click());
    expect(doc().cortes.cruzar_dos).toBe(true);
    act(() => sw("Mostrar el número de casos")?.click());
    expect(doc().mostrar_casos).toBe(true);
    act(() => sw("Varias opciones a la vez")?.click());
    expect(doc().cortes.varias_opciones).toBe(true);
    expect(boton("Subir Sexo")?.disabled).toBe(true);
    act(() => boton("Bajar Sexo")?.click());
    expect(doc().cortes.variables).toEqual(["zona", "sexo"]);
  });

  it("la relación entre bloques vive en el panel de la página", () => {
    montar(null);
    expect(titulos()).toContain("Relación entre bloques");
    const cab = [...host.querySelectorAll<HTMLButtonElement>(".tablero-insp-sec-cab")].find((b) => b.textContent?.includes("Relación entre bloques"));
    act(() => cab?.click());
    const segmentos = [...host.querySelectorAll<HTMLElement>(".tablero-insp-int-fila")];
    expect(segmentos.map((f) => f.querySelector(".tablero-insp-int-nombre")?.textContent)).toEqual(["Sexo"]);
  });
});

describe("pestaña Formato", () => {
  it("Buscar ajuste deja solo las partes que lo nombran, abiertas; sin coincidencias lo dice", () => {
    montar("b1");
    act(() => abrirPestanaDelInspector("formato"));
    expect(titulos()).toEqual(["Estilo", "Textos", "Cifras", "Color por valor", "Posición y tamaño"]);
    const campo = host.querySelector<HTMLInputElement>("input[aria-label='Buscar ajuste']")!;
    const escribir = (t: string) =>
      act(() => {
        const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
        set?.call(campo, t);
        campo.dispatchEvent(new Event("input", { bubbles: true }));
      });
    escribir("ancho");
    expect(titulos()).toEqual(["Posición y tamaño"]);
    expect(texto()).toContain("Columna");
    escribir("nada que se llame asi");
    expect(texto()).toContain("Ningún ajuste coincide con la búsqueda.");
  });

  it("copiar el formato de un bloque y pegarlo en otro conserva el título del destino", () => {
    montar("b2");
    act(() => abrirPestanaDelInspector("formato"));
    expect(boton("Pegar formato")?.disabled, "sin una copia no hay qué pegar").toBe(true);
    act(() => boton("Copiar formato")?.click());
    act(() => useSeleccionStore.getState().seleccionar("b1"));
    act(() => boton("Pegar formato")?.click());
    expect(bloque("b1").aspecto).toMatchObject({ titulo: "Mensajes", orden: "mayor", formato: { decimales: 0 } });
    expect(boton("Pegar formato")?.disabled, "pegado, pegar otra vez no cambia nada").toBe(true);
  });

  it("restablecer cifras vuelve a las de partida; apagado si ya lo están", () => {
    montar("b2");
    act(() => abrirPestanaDelInspector("formato"));
    act(() => boton("Restablecer cifras")?.click());
    expect(bloque("b2").aspecto.orden).toBeUndefined();
    expect(bloque("b2").aspecto.formato).toBeUndefined();
    expect(boton("Restablecer cifras")?.disabled).toBe(true);
    expect(boton("Restablecer textos")?.disabled).toBe(false);
  });
});
