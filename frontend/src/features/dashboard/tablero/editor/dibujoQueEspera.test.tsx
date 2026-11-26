// @vitest-environment happy-dom
/**
 * QA de la metamorfosis en la app (D2 y D7): mientras llegan las cifras de otra pregunta, la celda de Diseño sigue con el
 * dibujo anterior (sin esqueleto) y lo dice ocupada; el aviso de límite de esa celda, que ya habla del bloque nuevo, se
 * guarda hasta que llegan, y también la reserva de su lugar al pie (QA de cierre del 2026-11-26).
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";

import { bloqueDePrueba, resultadoDePrueba } from "../bloques/pruebaDeBloques";
import type { CargaDeBloque } from "../modelo/contratoVista";
import type { Bloque } from "../modelo/tipos";
import { useDibujoQueEspera, useMarcoDelDibujo } from "./BloqueEditable";
import { CapaDePantalla } from "./zoom/CapaDePantalla";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let raiz: Root | null = null;
afterEach(() => {
  act(() => raiz?.unmount());
  raiz = null;
  document.body.innerHTML = "";
});

const resultado = resultadoDePrueba("frecuencia", 100, [["1", "Hombre", 0.5, 50, "publicable"], ["2", "Mujer", 0.5, 50, "publicable"]]);
const sexo = bloqueDePrueba("dona", { variables: ["sexo"] });
const laboral = bloqueDePrueba("dona", { variables: ["laboral"] });

function Celda({ bloque, carga }: { bloque: Bloque; carga: CargaDeBloque }) {
  const nodo = { current: null };
  const d = useDibujoQueEspera(bloque, carga, nodo);
  return <div className="celda" data-variable={d.bloque.consulta?.variables[0]} data-carga={d.carga.estado} data-esperando={d.esperando ? "" : undefined} />;
}

function montar(bloque: Bloque, carga: CargaDeBloque): HTMLElement {
  const host = document.createElement("div");
  document.body.appendChild(host);
  raiz = createRoot(host);
  act(() => raiz?.render(<Celda bloque={bloque} carga={carga} />));
  return host;
}
const pintar = (bloque: Bloque, carga: CargaDeBloque) => act(() => raiz?.render(<Celda bloque={bloque} carga={carga} />));
const celda = (host: HTMLElement) => host.querySelector<HTMLElement>(".celda");

describe("la celda de Diseño mientras llegan las cifras de otra pregunta", () => {
  it("sigue con el dibujo anterior y sus cifras, sin esqueleto, y al llegar dibuja el nuevo", () => {
    const host = montar(sexo, { estado: "listo", resultado });
    pintar(laboral, { estado: "cargando" });
    expect(celda(host)?.dataset).toMatchObject({ variable: "sexo", carga: "listo" });
    expect(celda(host)?.hasAttribute("data-esperando")).toBe(true);
    pintar(laboral, { estado: "listo", resultado });
    expect(celda(host)?.dataset.variable).toBe("laboral");
    expect(celda(host)?.hasAttribute("data-esperando")).toBe(false);
  });
  it("la primera vez no hay dibujo anterior: espera con el suyo", () => {
    const host = montar(sexo, { estado: "cargando" });
    expect(celda(host)?.dataset).toMatchObject({ variable: "sexo", carga: "cargando" });
    expect(celda(host)?.hasAttribute("data-esperando")).toBe(false);
  });
  it("un error no se tapa con el dibujo anterior", () => {
    const host = montar(sexo, { estado: "listo", resultado });
    pintar(laboral, { estado: "error", mensaje: "falló" });
    expect(celda(host)?.dataset).toMatchObject({ variable: "laboral", carga: "error" });
  });
});

describe("el aviso de límite de una celda que espera", () => {
  const aviso = { id: "b1", avisoId: "tablero-limite-b1", rect: { left: 0, top: 0, width: 300, height: 200 }, texto: "La dona necesita más espacio.", alternativa: null };
  function lienzo(esperando: boolean): HTMLElement {
    const host = document.createElement("div");
    host.innerHTML = `<div class="tablero-celda" data-bloque="b1"${esperando ? " data-esperando" : ""}></div>`;
    document.body.appendChild(host);
    const capa = document.createElement("div");
    host.appendChild(capa);
    raiz = createRoot(capa);
    return host;
  }
  const dibujar = () => act(() => raiz?.render(<CapaDePantalla escala={1} pasos={{ col: 80, fila: 40, separacion: 16 }} gesto={null} avisos={[aviso]} alPasar={() => undefined} />));
  it("se guarda mientras la celda muestra el dibujo anterior", () => {
    const host = lienzo(true);
    dibujar();
    expect(host.querySelector<HTMLElement>(".tablero-aviso-limite")?.hidden).toBe(true);
  });
  it("se ve con el dibujo del bloque", () => {
    const host = lienzo(false);
    dibujar();
    expect(host.querySelector<HTMLElement>(".tablero-aviso-limite")?.hidden).toBe(false);
  });
});

describe("la reserva del aviso de límite en una celda que espera", () => {
  /** Una celda con la reserva (`data-fuera-de-limite`) que decide `useMarcoDelDibujo`. */
  function Marco({ fuera, bloque, carga }: { fuera: boolean; bloque: Bloque; carga: CargaDeBloque }) {
    const d = useDibujoQueEspera(bloque, carga, { current: null });
    const reserva = useMarcoDelDibujo(fuera, d.esperando);
    return <div className="celda" data-variable={d.bloque.consulta?.variables[0]} data-fuera-de-limite={reserva ? "" : undefined} />;
  }
  const marcar = (fuera: boolean, bloque: Bloque, carga: CargaDeBloque) => act(() => raiz?.render(<Marco fuera={fuera} bloque={bloque} carga={carga} />));

  it("es la del dibujo que muestra: el anterior no se aprieta con la del bloque nuevo, que entra con su dibujo", () => {
    // De 6 opciones (barras, sin aviso) a una dona que no cabe: la reserva del aviso apretaba las barras que esperaban.
    const host = document.createElement("div");
    document.body.appendChild(host);
    raiz = createRoot(host);
    marcar(false, laboral, { estado: "listo", resultado });
    marcar(true, sexo, { estado: "cargando" });
    expect(celda(host)?.dataset.variable).toBe("laboral");
    expect(celda(host)?.hasAttribute("data-fuera-de-limite")).toBe(false);
    marcar(true, sexo, { estado: "listo", resultado });
    expect(celda(host)?.dataset.variable).toBe("sexo");
    expect(celda(host)?.hasAttribute("data-fuera-de-limite")).toBe(true);
  });

  it("sin espera, sigue al bloque", () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    raiz = createRoot(host);
    marcar(false, sexo, { estado: "listo", resultado });
    marcar(true, sexo, { estado: "listo", resultado });
    expect(celda(host)?.hasAttribute("data-fuera-de-limite")).toBe(true);
  });
});
