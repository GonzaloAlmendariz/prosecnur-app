// @vitest-environment happy-dom
/**
 * Presentar, vista del expositor, lectura por láminas e impresión (E7, segunda oleada). Las láminas se
 * dibujan con un marcador propio: aquí se prueba lo que monta cada superficie, no la maqueta. Al final, las
 * mismas superficies con escenas (el escenario, con una fuente de cifras de mentira).
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { resultadoDePrueba } from "../bloques/pruebaDeBloques";
import type { FuenteDeEscenas, UsarCargasDeEscena } from "../escenas/fuente";
import { pasoNuevo } from "../modelo/operacionesDeRecorridos";
import { tableroDePrueba } from "../recorridos/recorridosDePrueba";
import type { Recorrido } from "../modelo/tipos";
import { ImpresionDeLaminas, ESPERA_ANTES_DE_IMPRIMIR_MS } from "./ImpresionDeLaminas";
import { LecturaPorLaminas } from "./LecturaPorLaminas";
import { Presentacion, type OpcionesDeDibujo } from "./Presentacion";

const NOTA = "Recordar el dato de Ate";
const recorrido: Recorrido = {
  id: "r1",
  nombre: "Resumen",
  estilo: "editorial",
  patron: { logo: "ninguno", estudio: false, fecha: false, numero: true, margen: "normal" },
  publicar: true, graficos: [],
  pasos: [
    pasoNuevo("s1", "portada", { titular: "Portada", construir: false }),
    pasoNuevo("s2", "grafico", { titular: "Confianza", construir: true, nota: NOTA, duracion: 4 }),
    pasoNuevo("s3", "cierre", { titular: "Cierre", construir: false }),
  ],
};

/** Una lámina de mentira con tres partes, que dice con qué opciones se dibujó. */
const dibujar = (i: number, o: OpcionesDeDibujo) => (
  <div className="tb-lam-marco" data-mini={o.mini ? "si" : undefined}>
    <div className="tb-lam" data-hasta={o.hasta !== undefined && o.hasta < 5 ? o.hasta : undefined} data-i={i}>
      <h2 data-parte="1">{recorrido.pasos[i].titular}</h2>
      <div data-parte="2">bloque</div>
      <p data-parte="3">texto</p>
    </div>
  </div>
);

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

const boton = (nombre: string) =>
  [...document.querySelectorAll<HTMLButtonElement>("button")].find((b) => (b.getAttribute("aria-label") ?? b.textContent ?? "").includes(nombre));
const lamina = () => document.querySelector<HTMLElement>(".tb-pres-lamina:not(.is-saliendo) .tb-lam");

describe("presentar", () => {
  it("sin nota ni exploración que ofrecer (el visor), no hay vista del expositor ni Explorar el tablero", () => {
    act(() => root.render(<Presentacion recorrido={recorrido} desde={1} movimientoReducido dibujar={dibujar} alSalir={() => undefined} />));
    expect(boton("Vista del expositor")).toBeUndefined();
    expect(boton("Explorar el tablero")).toBeUndefined();
    expect(document.body.textContent).not.toContain(NOTA);
  });

  it("una lámina que construye entra con el titular y el bloque, y avanza parte por parte", () => {
    act(() => root.render(<Presentacion recorrido={recorrido} desde={1} movimientoReducido dibujar={dibujar} alSalir={() => undefined} />));
    expect(lamina()?.dataset.hasta).toBe("2");
    act(() => boton("Lámina siguiente")?.click());
    expect(lamina()?.dataset.i).toBe("1");
    expect(lamina()?.dataset.hasta).toBe("3");
    act(() => boton("Lámina siguiente")?.click());
    expect(lamina()?.dataset.i).toBe("2");
    expect(lamina()?.dataset.hasta).toBeUndefined();
  });

  it("la vista del expositor muestra la nota, la lámina siguiente en miniatura y el reloj", () => {
    const alExpositor = vi.fn();
    act(() =>
      root.render(
        <Presentacion recorrido={recorrido} desde={1} movimientoReducido dibujar={dibujar} alSalir={() => undefined} notaDe={(i) => recorrido.pasos[i].nota} alExpositor={alExpositor} />,
      ),
    );
    act(() => boton("Vista del expositor")?.click());
    expect(alExpositor).toHaveBeenCalledWith(true);
    const aside = document.querySelector(".tb-pres-expositor")!;
    expect(aside.textContent).toContain(NOTA);
    expect(aside.textContent).toContain("2 de 3");
    expect(aside.querySelector("[data-mini='si'] .tb-lam")?.getAttribute("data-i")).toBe("2");
    expect(aside.textContent).toContain("00:00");
    act(() => vi.advanceTimersByTime(3100));
    expect(aside.textContent).toContain("00:03");
  });

  it("la reproducción automática reparte la duración de la lámina entre sus pasos", () => {
    act(() => root.render(<Presentacion recorrido={recorrido} desde={1} movimientoReducido dibujar={dibujar} alSalir={() => undefined} />));
    act(() => boton("Avance automático")?.click());
    expect(boton("Avance automático")?.getAttribute("aria-pressed")).toBe("true");
    // 4 segundos entre dos pasos (el texto y la lámina siguiente): 2 s cada uno.
    act(() => vi.advanceTimersByTime(2100));
    expect(lamina()?.dataset.hasta).toBe("3");
  });

  it("Explorar el tablero lleva la lámina actual a quien monta", () => {
    const alExplorar = vi.fn();
    act(() => root.render(<Presentacion recorrido={recorrido} desde={2} movimientoReducido dibujar={dibujar} alSalir={() => undefined} alExplorar={alExplorar} />));
    act(() => boton("Explorar el tablero")?.click());
    expect(alExplorar).toHaveBeenCalledWith(2);
  });
});

describe("lectura por láminas", () => {
  it("dibuja todas las láminas con su número y Explorar el tablero en cada una", () => {
    const alExplorar = vi.fn();
    act(() => root.render(<LecturaPorLaminas recorrido={recorrido} dibujar={(i) => dibujar(i, {})} alExplorar={alExplorar} />));
    expect(host.querySelectorAll(".tb-lectura-rec-item")).toHaveLength(3);
    expect(host.textContent).toContain("Lámina 3 de 3");
    act(() => host.querySelectorAll<HTMLButtonElement>(".tb-lectura-rec-explorar")[1].click());
    expect(alExplorar).toHaveBeenCalledWith(1);
  });
});

describe("impresión", () => {
  it("una página por lámina, sin la interfaz, y el diálogo se abre solo cuando todas tienen sus cifras", () => {
    const imprimir = vi.fn();
    const alTerminar = vi.fn();
    const pintar = (lista: boolean) =>
      act(() => root.render(<ImpresionDeLaminas total={3} dibujar={(i) => dibujar(i, {})} lista={lista} alTerminar={alTerminar} imprimir={imprimir} />));
    pintar(false);
    expect(document.querySelectorAll(".tb-impresion .tb-impresion-pagina")).toHaveLength(3);
    expect(document.body.classList.contains("tb-imprimiendo")).toBe(true);
    act(() => vi.advanceTimersByTime(ESPERA_ANTES_DE_IMPRIMIR_MS * 2));
    expect(imprimir).not.toHaveBeenCalled();
    pintar(true);
    act(() => vi.advanceTimersByTime(ESPERA_ANTES_DE_IMPRIMIR_MS + 10));
    expect(imprimir).toHaveBeenCalledTimes(1);
    act(() => window.dispatchEvent(new Event("afterprint")));
    expect(alTerminar).toHaveBeenCalled();
  });
});

// --- Escenas (ADR 0151, recorridos por escenas): las mismas superficies con el escenario --------------

const tEsc = tableroDePrueba();
const recEsc = { ...tEsc.recorridos[0], pasos: tEsc.recorridos[0].pasos.slice(0, 6) };
const RES = resultadoDePrueba("frecuencia", 1283, [
  ["1", "Nada", 0.4, 513, "publicable"],
  ["2", "Mucho", 0.6, 770, "publicable"],
]);
function fuenteEsc(calculando = false): FuenteDeEscenas {
  const useCargas: UsarCargasDeEscena = (grupos) => ({
    porGrupo: Object.fromEntries(grupos.map((g) => [g.clave, Object.fromEntries(g.pagina.bloques.map((b) => [b.id, calculando ? { estado: "cargando" as const } : { estado: "listo" as const, resultado: RES }]))])),
    calculando,
  });
  return { tablero: tEsc, recorrido: recEsc, estudio: { casos: 1283, ambito: null, periodo: null }, ficha: { estado: "listo", resultado: null }, useCargas };
}
const escenaVisible = () => document.querySelector(".tb-pres-lamina.is-escena > .tb-esc-marco")?.getAttribute("data-escena");

describe("presentar escenas", () => {
  it("dibuja cada escena con el escenario y avanza escena por escena, sin construir clic a clic", () => {
    act(() => root.render(<Presentacion recorrido={recEsc} desde={2} movimientoReducido escenas={fuenteEsc()} alSalir={() => undefined} />));
    expect(escenaVisible()).toBe(recEsc.pasos[2].id);
    expect(document.querySelectorAll(".tb-pres-lamina")).toHaveLength(1);
    expect(document.querySelector(".tb-pres-lamina .tb-esc-bloque")).not.toBeNull();
    act(() => boton("Escena siguiente")?.click());
    expect(escenaVisible()).toBe(recEsc.pasos[3].id);
    expect(boton("Lámina siguiente")).toBeUndefined();
    expect(document.querySelector(".tb-pres-anuncio")?.textContent).toMatch(/^Escena 4 de 6/);
  });

  it("la vista del expositor muestra la escena siguiente en un escenario quieto y habla de escenas", () => {
    act(() =>
      root.render(<Presentacion recorrido={recEsc} desde={0} movimientoReducido escenas={fuenteEsc()} alSalir={() => undefined} notaDe={(i) => recEsc.pasos[i].nota} expositor />),
    );
    const aside = document.querySelector(".tb-pres-expositor")!;
    expect(aside.querySelector(".tb-pres-sig-caja .tb-esc-marco")?.getAttribute("data-escena")).toBe(recEsc.pasos[1].id);
    expect(aside.querySelector(".tb-pres-sig-caja .tb-esc-marco")?.getAttribute("aria-hidden")).toBe("true");
    expect(aside.textContent).toContain("Escena");
  });
});

describe("lectura por escenas", () => {
  it("el texto avanza junto a un escenario fijo; la primera es la cabecera del informe y las demás llevan su número", () => {
    const alExplorar = vi.fn();
    act(() => root.render(<LecturaPorLaminas recorrido={recEsc} escenas={fuenteEsc()} movimientoReducido alExplorar={alExplorar} />));
    expect(host.querySelectorAll(".tb-lectura-rec-item")).toHaveLength(6);
    expect(host.querySelector(".tb-leer-fijo .tb-esc-marco")?.getAttribute("data-escena")).toBe(recEsc.pasos[0].id);
    expect(host.textContent).toContain("Escena 1 de 6");
    const cabecera = host.querySelector(".tb-lectura-rec-item.is-activo.tb-leer-cabecera");
    expect(cabecera?.querySelector(".tb-leer-ceja")?.textContent).toBe(recEsc.nombre);
    expect(cabecera?.querySelector("h2")).not.toBeNull();
    expect(host.querySelectorAll(".tb-leer-num")[0]?.textContent).toBe("02");
    act(() => host.querySelectorAll<HTMLButtonElement>(".tb-lectura-rec-explorar")[2].click());
    expect(alExplorar).toHaveBeenCalledWith(2);
  });
});

describe("impresión de escenas", () => {
  it("una página por escena; el diálogo se abre solo cuando todas tienen sus cifras", () => {
    const imprimir = vi.fn();
    act(() => root.render(<ImpresionDeLaminas total={6} escenas={fuenteEsc(true)} alTerminar={() => undefined} imprimir={imprimir} />));
    expect(document.querySelectorAll(".tb-impresion .tb-impresion-pagina > .tb-esc-marco")).toHaveLength(6);
    act(() => vi.advanceTimersByTime(ESPERA_ANTES_DE_IMPRIMIR_MS * 2));
    expect(imprimir).not.toHaveBeenCalled();
    act(() => root.render(<ImpresionDeLaminas total={6} escenas={fuenteEsc(false)} alTerminar={() => undefined} imprimir={imprimir} />));
    act(() => vi.advanceTimersByTime(ESPERA_ANTES_DE_IMPRIMIR_MS + 10));
    expect(imprimir).toHaveBeenCalledTimes(1);
  });
});

describe("impresión de escenas: anotaciones colocadas antes del diálogo", () => {
  it("el último ajuste avisa a las anotaciones al menos 100 ms antes de abrir el diálogo", () => {
    const imprimir = vi.fn();
    act(() => root.render(<ImpresionDeLaminas total={6} escenas={fuenteEsc(false)} alTerminar={() => undefined} imprimir={imprimir} />));
    const avisos: number[] = [];
    document.querySelectorAll(".tb-impresion .tb-esc").forEach((e) => e.addEventListener("tb-lam-ajustada", () => avisos.push(Date.now())));
    const t0 = Date.now();
    act(() => vi.advanceTimersByTime(ESPERA_ANTES_DE_IMPRIMIR_MS - 100));
    expect(avisos.length).toBeGreaterThan(0);
    expect(imprimir).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(110));
    expect(imprimir).toHaveBeenCalledTimes(1);
    expect(Math.max(...avisos) - t0).toBeLessThanOrEqual(ESPERA_ANTES_DE_IMPRIMIR_MS - 100);
  });
});
