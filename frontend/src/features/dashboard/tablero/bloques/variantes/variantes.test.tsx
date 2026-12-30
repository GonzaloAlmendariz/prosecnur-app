// @vitest-environment happy-dom
/**
 * Histograma y variantes de los bloques (enmienda del ADR 0151): el histograma dibuja una columna por tramo con su
 * porcentaje y dice "n (p %)" al lector; cada variante se guarda en `aspecto.variante`, se lee solo en su tipo y se ofrece
 * en la galería junto a su tipo, sin entrar en la clave de cifras.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { parteDeBloque } from "../../estado/claveDeCifras";
import { CATALOGO } from "../../modelo/catalogo";
import { tiposParaPregunta, adaptarAlTipo } from "../../modelo/compatibles";
import { normalizarTablero } from "../../modelo/normalizar";
import { conVariante, varianteDelBloque } from "../../modelo/varianteDeBloque";
import { galeriaDeTipos } from "../../editor/galeria/modeloGaleria";
import { consultaConTramos } from "../../editor/inspector/TramosDelHistograma";
import { componenteDe } from "../registro";
import { bloqueDePrueba, contextoDePrueba, resultadoDePrueba } from "../pruebaDeBloques";

const EDAD = resultadoDePrueba("tramos", 400, [
  ["t1", "16 a 17", 0.1, 40, "publicable"],
  ["t2", "18 a 19", 0.35, 140, "publicable"],
  ["t3", "20 a 21", 0.3, 120, "publicable"],
  ["t4", "22 a 23", 0.25, 100, "publicable"],
]);
const SEXO = resultadoDePrueba("frecuencia", 1000, [
  ["1", "Hombre", 0.45, 450, "publicable"],
  ["2", "Mujer", 0.55, 550, "publicable"],
]);

let host: HTMLDivElement;
let raiz: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.append(host);
  raiz = createRoot(host);
});
afterEach(() => {
  act(() => raiz.unmount());
  host.remove();
});

describe("histograma", () => {
  it("una columna por tramo, en su orden, con el porcentaje y n (p %) para el lector", () => {
    const b = bloqueDePrueba("histograma", { medida: "tramos", variables: ["A4"] });
    const C = componenteDe("histograma");
    act(() => raiz.render(<C bloque={b} carga={{ estado: "listo", resultado: EDAD }} contexto={contextoDePrueba()} resaltado={null} />));
    const columnas = [...host.querySelectorAll(".tb-columnas.is-histograma > .tb-columna")];
    expect(columnas).toHaveLength(4);
    expect(columnas.map((c) => c.querySelector(".tb-columna-rot")?.firstChild?.textContent)).toEqual(["16 a 17", "18 a 19", "20 a 21", "22 a 23"]);
    const llano = (t: string | null | undefined) => (t ?? "").replace(/\s/g, " ");
    expect(columnas.map((c) => llano(c.querySelector(".tb-columna-valor")?.textContent))).toEqual(["10.0 %", "35.0 %", "30.0 %", "25.0 %"]);
    expect(llano(columnas[1].querySelector(".tb-solo-lector")?.textContent)).toBe(": 140 (35.0 %)");
    // La más alta llena el dibujo.
    expect((columnas[1] as HTMLElement).style.getPropertyValue("--tb-alto")).toBe("1.0000");
  });

  it("se ofrece para una numérica y nace con la medida tramos; el criterio entra en la consulta", () => {
    expect(tiposParaPregunta({ tipo: "numerica", preguntas: 1, esTerritorial: false }).filter((t) => t.causa === null).map((t) => t.tipo)).toEqual(["cifra", "histograma"]);
    const cifra = bloqueDePrueba("cifra", { medida: "media", variables: ["A4"] });
    const h = adaptarAlTipo(cifra, "histograma", "numerica");
    expect(h.consulta?.medida).toBe("tramos");
    expect(CATALOGO.histograma.acepta).toEqual(["numerica"]);
    const c = h.consulta!;
    expect(consultaConTramos(c, "sturges").tramos).toBeUndefined();
    expect(consultaConTramos(c, "freedman").tramos).toEqual({ criterio: "freedman" });
    expect(consultaConTramos(c, "amplitud", 3).tramos).toEqual({ criterio: "amplitud", ancho: 3 });
  });
});

describe("variantes", () => {
  it("se guardan en aspecto.variante, solo en su tipo, y no cambian la clave de cifras", () => {
    const dona = bloqueDePrueba("dona");
    expect(varianteDelBloque({ ...dona, aspecto: conVariante(dona.aspecto, "dona", "torta") })).toBe("torta");
    expect(conVariante({ variante: "torta" }, "dona", null)).toEqual({});
    // Una variante de otro tipo se lee como la forma de partida.
    expect(varianteDelBloque({ tipo: "barras", aspecto: { variante: "torta" } })).toBeNull();
    const doc = normalizarTablero({ paginas: [{ id: "p1", nombre: "Uno", bloques: [{ ...dona, aspecto: {} }] }] });
    const conTorta = normalizarTablero({ paginas: [{ id: "p1", nombre: "Uno", bloques: [{ ...dona, aspecto: { variante: "torta" } }] }] });
    const clave = (t: typeof doc) => parteDeBloque(t, t.paginas[0], t.paginas[0].bloques[0], null);
    expect(clave(conTorta)).toBe(clave(doc));
    // Los tramos sí deciden cifras: cambian la clave.
    const h = bloqueDePrueba("histograma", { medida: "tramos", variables: ["A4"] });
    const sinTramos = normalizarTablero({ paginas: [{ id: "p1", nombre: "Uno", bloques: [h] }] });
    const conTramos = normalizarTablero({ paginas: [{ id: "p1", nombre: "Uno", bloques: [{ ...h, consulta: { ...h.consulta, tramos: { criterio: "amplitud", ancho: 2 } } }] }] });
    expect(clave(conTramos)).not.toBe(clave(sinTramos));
  });

  it("la galería ofrece cada variante junto a su tipo y marca la elegida", () => {
    const perfil = { tipo: "unica" as const, preguntas: 1, esTerritorial: false, conTerritorio: false };
    const barras = bloqueDePrueba("barras", {}, { variante: "lollipop" });
    const g = galeriaDeTipos({ bloque: barras, perfil, opciones: 2, conVista: () => true });
    const nombres = g.disponibles.map((o) => o.nombre);
    expect(nombres.slice(0, 3)).toEqual(["Barras", "Columnas", "Líneas y círculos"]);
    expect(g.disponibles.find((o) => o.estado === "elegida")?.variante).toBe("lollipop");
    expect(g.disponibles.find((o) => o.tipo === "barras" && !o.variante)?.estado).toBe("disponible");
    // Las barras divergentes son solo para escalas: con una pregunta de una opción no aparecen.
    expect([...g.disponibles, ...g.noDisponibles].some((o) => o.variante === "divergente")).toBe(false);
    const escala = galeriaDeTipos({ bloque: bloqueDePrueba("escala"), perfil: { ...perfil, tipo: "escala" }, opciones: 5, conVista: () => true });
    expect(escala.disponibles.some((o) => o.variante === "divergente")).toBe(true);
  });

  it("la torta no lleva hueco ni cifra al centro, y el lollipop lleva su punta", () => {
    const D = componenteDe("dona");
    act(() => raiz.render(<D bloque={bloqueDePrueba("dona", {}, { variante: "torta" })} carga={{ estado: "listo", resultado: SEXO }} contexto={contextoDePrueba()} resaltado={null} />));
    expect(host.querySelector(".tb-dona.is-torta")).not.toBeNull();
    expect(host.querySelector(".tb-dona-centro")).toBeNull();
    const B = componenteDe("barras");
    act(() => raiz.render(<B bloque={bloqueDePrueba("barras", {}, { variante: "lollipop" })} carga={{ estado: "listo", resultado: SEXO }} contexto={contextoDePrueba()} resaltado={null} />));
    expect(host.querySelectorAll(".tb-barra-punta")).toHaveLength(2);
    act(() => raiz.render(<B bloque={bloqueDePrueba("barras", {}, { variante: "columnas" })} carga={{ estado: "listo", resultado: SEXO }} contexto={contextoDePrueba()} resaltado={null} />));
    expect(host.querySelectorAll(".tb-columnas:not(.is-histograma) > .tb-columna")).toHaveLength(2);
  });
});
