// @vitest-environment happy-dom
/**
 * El arnés de escenas cubre lo que promete (las once composiciones, cada clase, cada elemento, comparar y los dos
 * estados sin datos) y cada escena se dibuja. El medidor detecta lo que dice detectar: se prueba con cajas puestas
 * a mano, porque happy-dom no calcula layout.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { Escenario } from "../escenas/Escenario";
import { CLASES_ESCENA, COMPOSICIONES, ELEMENTOS_ESCENA, VISTAS_CIFRA } from "../modelo/composiciones";
import { ESCENAS_DEL_ARNES, fuenteDelArnes } from "./escenasDelArnes";
import { medirEscena } from "./medirEscenas";

describe("cobertura del arnés de escenas", () => {
  it("las once composiciones, cada clase, cada elemento, comparar y los dos estados sin datos", () => {
    const composiciones = new Set(ESCENAS_DEL_ARNES.map((e) => e.composicion).filter(Boolean));
    for (const c of COMPOSICIONES) expect(composiciones.has(c), c).toBe(true);
    const clases = new Set(ESCENAS_DEL_ARNES.map((e) => e.clase).filter(Boolean));
    for (const c of CLASES_ESCENA) expect(clases.has(c), c).toBe(true);
    const elementos = new Set(ESCENAS_DEL_ARNES.flatMap((e) => e.elementos.map((el) => el.tipo)));
    for (const t of ELEMENTOS_ESCENA) expect(elementos.has(t), t).toBe(true);
    const vistas = new Set(ESCENAS_DEL_ARNES.flatMap((e) => e.elementos.flatMap((el) => (el.tipo === "cifra" ? [el.vista] : []))));
    for (const v of VISTAS_CIFRA) expect(vistas.has(v), v).toBe(true);
    expect(ESCENAS_DEL_ARNES.some((e) => e.estado.comparar !== null)).toBe(true);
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

describe("cada escena del arnés se dibuja", () => {
  const fuente = fuenteDelArnes();
  it.each(ESCENAS_DEL_ARNES.map((e, i) => [e.id, i] as const))("%s", (id, i) => {
    act(() => root.render(<Escenario fuente={fuente} escenas={ESCENAS_DEL_ARNES} indice={i} movimientoReducido quieto />));
    const marco = host.querySelector(".tb-esc-marco");
    expect(marco?.getAttribute("data-escena")).toBe(id);
    const texto = marco?.textContent ?? "";
    if (id === "sin_datos") expect(texto).toContain("El tablero publicado no trae las cifras de este gráfico.");
    else if (id === "no_encontrado") expect(texto).toContain("Bloque no encontrado");
    else expect(texto).not.toContain("Bloque no encontrado");
    if (id === "dona_siete") {
      // La dona de 7 opciones se ve en barras y la nota de la escena dice por qué; la de 5 sigue siendo dona y no la lleva.
      const tipos = [...host.querySelectorAll(".tb-esc-bloque .tb-lam-bloque > .tb-bloque")].map((b) => b.getAttribute("data-tipo"));
      expect(tipos).toEqual(["barras", "dona"]);
      expect([...host.querySelectorAll(".tb-esc-nota")].map((n) => n.textContent)).toEqual(["Se muestra en barras: hasta 5 opciones en una dona."]);
    }
    if (id === "comparar") {
      const tipos = [...host.querySelectorAll(".tb-esc-bloque .tb-lam-bloque")].map((b) => b.getAttribute("data-tipo"));
      expect(tipos).toEqual(["cruce", "mapa_calor"]);
      expect(texto).toContain("Sin comparar");
    }
  });
});

describe("medidor de escenas", () => {
  /** Una escena con cajas puestas a mano (en píxeles de pantalla, escala 1). */
  function escenaConCajas(cajas: Record<string, [number, number, number, number]>): HTMLElement {
    const esc = document.createElement("div");
    esc.className = "tb-esc";
    Object.defineProperty(esc, "offsetWidth", { value: 1280 });
    const poner = (el: HTMLElement, [x, y, w, h]: [number, number, number, number]) =>
      Object.defineProperty(el, "getBoundingClientRect", { value: () => ({ left: x, top: y, width: w, height: h, right: x + w, bottom: y + h, x, y, toJSON: () => ({}) }) });
    poner(esc, [0, 0, 1280, 720]);
    for (const [clave, c] of Object.entries(cajas)) {
      const s = document.createElement("div");
      s.className = "tb-esc-bloque";
      s.dataset.escClave = clave;
      poner(s, c);
      esc.appendChild(s);
    }
    document.body.appendChild(esc);
    return esc;
  }

  it("dos bloques que se pisan y uno fuera de la zona se reportan; un reparto limpio no", () => {
    const mala = escenaConCajas({ "u~a": [72, 196, 600, 400], "u~b": [600, 196, 600, 400], "u~c": [72, 640, 200, 60] });
    const codigos = medirEscena(mala).hallazgos.map((h) => h.codigo);
    expect(codigos).toContain("pisa_vecino");
    expect(codigos).toContain("fuera_de_zona");
    mala.remove();
    const buena = escenaConCajas({ "u~a": [72, 196, 544, 436], "u~b": [664, 196, 544, 436] });
    expect(medirEscena(buena).hallazgos).toEqual([]);
    buena.remove();
  });
});
