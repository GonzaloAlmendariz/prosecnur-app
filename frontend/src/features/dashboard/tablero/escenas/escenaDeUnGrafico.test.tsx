// @vitest-environment happy-dom
/**
 * Escena de un gráfico como el prototipo aprobado (vuelta 2 de la paridad, puntos 1 y 2):
 * - R17: "Gráfico y texto" sin nada para su columna (ni cifra, ni apoyo, ni cita, ni imagen) se dibuja a todo el ancho;
 *   con apoyo o cifra, la columna va a la derecha.
 * - La pregunta va sobre el gráfico también cuando la escena tiene uno solo, salvo que el titular ya la diga.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { tituloDelBloque } from "../bloques/BloqueMarco";
import { resultadoDePrueba } from "../bloques/pruebaDeBloques";
import { rotulosDelBloque } from "../modelo/bases";
import type { Escena } from "../modelo/tipos";
import { tableroDePrueba } from "../recorridos/recorridosDePrueba";
import { escenasDelRecorrido } from "./entradas";
import { Escenario } from "./Escenario";
import { mismoTexto, piezasEnLaColumna } from "./EscenaDibujada";
import type { CargaDeEscena, CargasDeGrupos, FuenteDeEscenas, UsarCargasDeEscena } from "./fuente";

const t = tableroDePrueba();
const recorrido = t.recorridos[0];
const escenas = escenasDelRecorrido(t, recorrido);
/** Una escena de varios gráficos del fixture, para sacar de ella una de un gráfico. */
const base = escenas.find((e) => e.composicion !== null && e.composicion !== "pagina" && e.composicion !== "comparacion" && e.encuadre.bloques.length >= 1) as Escena;
const primero = base.encuadre.bloques[0];
const bloque = t.paginas.flatMap((p) => p.bloques.map((b) => ({ p, b }))).find((x) => x.b.id === primero.bloque);
const nombre = bloque ? tituloDelBloque(bloque.b, rotulosDelBloque(t, bloque.p, bloque.b)) : "";

const RESULTADO = resultadoDePrueba("frecuencia", 1283, [
  ["1", "Nada", 0.1, 128, "publicable"],
  ["2", "Poco", 0.3, 385, "publicable"],
  ["3", "Mucho", 0.6, 770, "publicable"],
]);

function fuente(): FuenteDeEscenas {
  const useCargas: UsarCargasDeEscena = (grupos): CargasDeGrupos => {
    const porGrupo: Record<string, Record<string, CargaDeEscena>> = {};
    for (const g of grupos) porGrupo[g.clave] = Object.fromEntries(g.pagina.bloques.map((b) => [b.id, { estado: "listo", resultado: RESULTADO }]));
    return { porGrupo, calculando: false };
  };
  return { tablero: t, recorrido, estudio: { casos: 1283, ambito: null, periodo: null }, ficha: { estado: "listo", resultado: null }, useCargas, categorias: {} };
}

/** La escena del fixture con un solo gráfico, en la composición y con lo que se le pida. */
const unGrafico = (cambios: Partial<Escena>): Escena => ({
  ...base,
  id: "e_un_grafico",
  composicion: "uno-texto",
  titular: "Lo que se ve en el gráfico",
  apoyo: "",
  elementos: [],
  ...cambios,
  encuadre: { ...base.encuadre, bloques: [primero] },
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

const pintar = (e: Escena) => act(() => root.render(<Escenario fuente={fuente()} escenas={[e]} indice={0} movimientoReducido quieto />));
const escena = () => host.querySelector<HTMLElement>(".tb-esc-capa:not(.is-saliendo) .tb-esc");
const slot = () => host.querySelector<HTMLElement>(".tb-esc-capa:not(.is-saliendo) .tb-esc-bloque");

describe("R17: un gráfico con texto sin nada para su columna", () => {
  it("centinela: el fixture da un bloque con nombre", () => {
    expect(nombre).not.toBe("");
  });

  it("sin apoyo, cifra, cita ni imagen se dibuja a todo el ancho y sin columna", () => {
    pintar(unGrafico({}));
    expect(escena()?.getAttribute("data-composicion")).toBe("uno-ancho");
    expect(host.querySelector(".tb-esc-columna")).toBeNull();
    // A todo el ancho: el 80 % de la zona, centrado (prototipo, "Gráfico a todo el ancho").
    expect(parseFloat(slot()?.style.width ?? "0")).toBeCloseTo(1136 * 0.8, 0);
    expect(parseFloat(slot()?.style.left ?? "0")).toBeCloseTo(72 + 1136 * 0.1, 0);
  });

  it("con texto de apoyo, la columna va a la derecha del gráfico", () => {
    pintar(unGrafico({ apoyo: "Uno de cada cuatro trabaja en el sector informal." }));
    expect(escena()?.getAttribute("data-composicion")).toBe("uno-texto");
    const columna = host.querySelector<HTMLElement>(".tb-esc-columna");
    expect(columna?.textContent).toContain("Uno de cada cuatro");
    expect(parseFloat(columna?.style.left ?? "0")).toBeGreaterThan(parseFloat(slot()?.style.left ?? "0") + parseFloat(slot()?.style.width ?? "0"));
  });

  it("cuenta lo que iría a la columna: cifras y citas que no piden la franja, el apoyo y las imágenes sin caja", () => {
    const r = { escena: unGrafico({}), entradas: [], restoDePagina: [], cifras: [] } as unknown as Parameters<typeof piezasEnLaColumna>[0];
    expect(piezasEnLaColumna(r, "", false)).toBe(0);
    expect(piezasEnLaColumna(r, "Apoyo", false)).toBe(1);
    const conCita = { ...r, escena: unGrafico({ elementos: [{ id: "c", tipo: "cita", texto: "", autor: "", lugar: "texto" }] }) } as typeof r;
    // Una cita vacía no se dibuja fuera del editor: no cuenta; al editar, sí.
    expect(piezasEnLaColumna(conCita, "", false)).toBe(0);
    expect(piezasEnLaColumna(conCita, "", true)).toBe(1);
    const enFranja = { ...r, escena: unGrafico({ elementos: [{ id: "c", tipo: "cita", texto: "Dicho", autor: "", lugar: "franja" }] }) } as typeof r;
    expect(piezasEnLaColumna(enFranja, "", false)).toBe(0);
  });
});

describe("la pregunta sobre el gráfico", () => {
  it("una escena de un gráfico escribe su pregunta encima, como el prototipo", () => {
    pintar(unGrafico({ composicion: "uno-ancho" }));
    expect(host.querySelector(".tb-esc-bloque .tb-esc-rot")?.textContent).toBe(nombre);
  });

  it("no la repite si el titular ya la dice", () => {
    pintar(unGrafico({ composicion: "uno-ancho", titular: `${nombre}.` }));
    expect(host.querySelector(".tb-esc-bloque .tb-esc-rot")).toBeNull();
  });

  it("mismoTexto compara sin mayúsculas, espacios ni signos de los extremos", () => {
    expect(mismoTexto("¿Cuál es su sexo?", "cuál es su   sexo")).toBe(true);
    expect(mismoTexto("Sexo", "Sexo y edad")).toBe(false);
  });
});
