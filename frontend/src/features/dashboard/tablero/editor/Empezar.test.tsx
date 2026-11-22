// @vitest-environment happy-dom
/** Empezar con plantillas completas (etapa E4): tarjetas con miniatura y resumen, solo las que el motor arma. */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "../../../../api/core";
import type { ClavePlantilla, ListaDePlantillas, PlantillaArmada } from "../../../../api/dashboardTablero";
import { tableroVacio } from "../modelo/normalizar";
import type { Bloque, FuenteDelTablero } from "../modelo/tipos";
import { Empezar, type EleccionDeEmpezar } from "./Empezar";

const bloque = (id: string, fila: number): Bloque => ({
  id, tipo: "barras", posicion: { col: 0, fila, ancho: 6, alto: 4 }, consulta: null, aspecto: {}, interaccion: {}, animacion: {},
});

const ARMADOS: Record<string, PlantillaArmada> = {
  panorama: {
    documento: { ...tableroVacio(), paginas: [
      { id: "p1", nombre: "Panorama", icono: "", filtro: null, bloques: [bloque("a", 0), bloque("b", 4)] },
      { id: "p2", nombre: "Detalle", icono: "", filtro: null, bloques: [bloque("c", 0)] },
    ] },
    avisos: [],
  },
  preguntas: {
    documento: { ...tableroVacio(), paginas: [
      { id: "s1", nombre: "Sección 1", icono: "", filtro: null, bloques: [bloque("d", 0)] },
      { id: "s2", nombre: "Sección 2", icono: "", filtro: null, bloques: [bloque("e", 0)] },
    ] },
    avisos: [],
  },
  comparaciones: { documento: { ...tableroVacio(), paginas: [{ id: "c1", nombre: "Comparaciones", icono: "", filtro: null, bloques: [bloque("f", 0)] }] }, avisos: [] },
  perfil: { documento: { ...tableroVacio(), paginas: [{ id: "f1", nombre: "Perfil", icono: "", filtro: null, bloques: [bloque("g", 0)] }] }, avisos: [] },
  blanco: { documento: { ...tableroVacio(), paginas: [{ id: "p1", nombre: "Página 1", icono: "", filtro: null, bloques: [] }] }, avisos: [] },
};

const fuente: FuenteDelTablero = { base: "principal", bases: ["principal"], casos: { cuentan: 172, con_peso: 172 }, ponderado: false, variables: [], avisos: [] };
const pedirArmado = vi.fn(async (clave: ClavePlantilla) => ARMADOS[clave]);
const sinRuta = vi.fn(async (): Promise<ListaDePlantillas> => {
  throw new ApiError("E_NOT_FOUND", "Unknown API route");
});
const LISTA_E4: ListaDePlantillas = {
  plantillas: [
    { clave: "panorama", nombre: "Panorama", descripcion: "", paginas: 1, bloques: 6 },
    { clave: "preguntas", nombre: "Preguntas", descripcion: "", paginas: 7, bloques: 16 },
    { clave: "comparaciones", nombre: "Comparaciones", descripcion: "", paginas: 1, bloques: 12 },
    { clave: "perfil", nombre: "Perfil de la muestra", descripcion: "", paginas: 1, bloques: 9 },
    { clave: "blanco", nombre: "En blanco", descripcion: "", paginas: 1, bloques: 0 },
  ],
  avisos: [],
};

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  pedirArmado.mockClear();
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

async function pintar(
  onElegir: (e: EleccionDeEmpezar, paraArmar: ClavePlantilla[]) => void = () => {},
  pedirLista: () => Promise<ListaDePlantillas> = sinRuta,
) {
  await act(async () => {
    root.render(
      <Empezar
        fuente={fuente}
        cargandoFuente={false}
        errorDeFuente={null}
        sinBase={false}
        onPrepararBase={() => {}}
        creando={null}
        errorAlCrear={null}
        onElegir={onElegir}
        pedirArmado={pedirArmado}
        pedirLista={pedirLista}
      />,
    );
  });
}

const tarjetas = () => [...host.querySelectorAll<HTMLElement>(".tablero-empezar-plantilla")];

describe("Empezar", () => {
  it("sin la ruta de la lista (404) sigue con Panorama y En blanco, con su resumen de páginas y bloques", async () => {
    await pintar();
    expect(pedirArmado.mock.calls.map((c) => c[0])).toEqual(["panorama", "blanco"]);
    const textos = tarjetas().map((t) => t.textContent);
    expect(textos).toEqual(["Panorama2 páginas, 3 bloques", "En blanco1 página, sin bloques"]);
    // Con una sola plantilla con contenido no hay armado automático.
    expect(host.textContent).not.toContain("Armar automáticamente");
  });

  it("dibuja la primera página como miniatura y las páginas chicas debajo", async () => {
    await pintar();
    const [panorama, blanco] = tarjetas();
    expect(panorama.querySelectorAll('.tablero-empezar-plantilla-miniatura .tablero-mini-bloque')).toHaveLength(2);
    expect(panorama.querySelectorAll('.tablero-mini-pagina[data-tamano="chica"]')).toHaveLength(2);
    expect(blanco.querySelector(".tablero-mini-pagina--vacia")).not.toBeNull();
    expect(panorama.querySelector(".tablero-empezar-plantilla-miniatura")?.getAttribute("aria-hidden")).toBe("true");
  });

  it("la tarjeta tiene un solo botón con el nombre de la plantilla", async () => {
    const onElegir = vi.fn();
    await pintar(onElegir);
    const botones = tarjetas()[0].querySelectorAll("button");
    expect(botones).toHaveLength(1);
    expect(botones[0].textContent).toBe("Panorama");
    act(() => botones[0].click());
    expect(onElegir).toHaveBeenCalledWith("panorama", []);
  });

  it("con la lista del motor muestra las cinco, con páginas y bloques de la lista, y el armado automático", async () => {
    const onElegir = vi.fn();
    await pintar(onElegir, async () => LISTA_E4);
    expect(tarjetas().map((t) => t.querySelector("button")?.textContent)).toEqual([
      "Armar automáticamente", "Panorama", "Preguntas", "Comparaciones", "Perfil de la muestra", "En blanco",
    ]);
    const textos = tarjetas().map((t) => t.querySelector(".tablero-empezar-plantilla-detalle")?.textContent);
    expect(textos).toEqual([
      "10 páginas, 43 bloques", "1 página, 6 bloques", "7 páginas, 16 bloques", "1 página, 12 bloques", "1 página, 9 bloques", "1 página, sin bloques",
    ]);
    // Panorama y En blanco ya se pidieron mientras llegaba la lista: no se vuelven a pedir.
    expect(pedirArmado.mock.calls.map((c) => c[0]).sort()).toEqual(["blanco", "comparaciones", "panorama", "perfil", "preguntas"]);
    act(() => tarjetas()[0].querySelector("button")?.click());
    expect(onElegir).toHaveBeenCalledWith("automatico", ["panorama", "preguntas", "comparaciones", "perfil"]);
  });

  it("una plantilla que el motor no lista no tiene tarjeta", async () => {
    await pintar(undefined, async () => ({ ...LISTA_E4, plantillas: LISTA_E4.plantillas.filter((p) => p.clave !== "perfil") }));
    expect(host.textContent).not.toContain("Perfil de la muestra");
    expect(host.textContent).toContain("Comparaciones");
  });
});
