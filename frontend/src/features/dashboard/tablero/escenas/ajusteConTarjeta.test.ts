// @vitest-environment happy-dom
/**
 * Varios gráficos junto a la tarjeta de diferencias (observación del lead, 2026-11-23): cada gráfico muestra todas sus
 * opciones; antes de dejar una fila fuera se aprieta por escalones, y si alguna queda fuera se dice cuál. Los gráficos
 * del mismo tamaño llevan la misma letra y una dona apretada no pierde su anillo.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import { ajustarBloque, ajustarBloquesDeEscena, dejarFueraLoQueNoCabe, sinRepetirMovimientos } from "./ajuste";
import { ANCHO_DE_LA_TARJETA } from "./lateral";
import { LETRA_MINIMA_CON_LATERAL, repartir, repartirPagina, ZONA, ZOOM_MINIMO, zonaConLateral } from "./reparto";

const caja = (w: number, h: number) => ({ x: 0, y: 0, left: 0, top: 0, right: w, bottom: h, width: w, height: h, toJSON: () => ({}) }) as DOMRect;
const hoja = (archivo: string) => readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), archivo), "utf8");

/** Un bloque cuyo dibujo mide `alto(compacto, zoom)` en un lugar de 400 px. */
function bloque(alto: (compacto: string, zoom: number) => number, min = 1, max = 1): HTMLElement {
  const slot = document.createElement("div");
  slot.className = "tb-esc-bloque";
  slot.dataset.zoomMax = String(max);
  slot.dataset.zoomMin = String(min);
  slot.innerHTML = `<div class="tb-lam-bloque" data-tipo="barras"><article class="tb-bloque"><div class="tb-bloque-cuerpo"></div></article></div>`;
  const lugar = slot.querySelector<HTMLElement>(".tb-lam-bloque") as HTMLElement;
  const articulo = slot.querySelector<HTMLElement>(".tb-bloque") as HTMLElement;
  lugar.getBoundingClientRect = () => caja(600, 400);
  articulo.getBoundingClientRect = () => caja(500, alto(slot.dataset.compacto ?? "", Number(lugar.style.getPropertyValue("--lam-zoom")) || 1));
  return slot;
}

describe("antes de dejar una fila fuera, el bloque se aprieta por escalones", () => {
  const altos: Record<string, number> = { "": 600, si: 480, linea: 390, minimo: 300 };

  it("se queda en el primer escalón con que entra y no deja nada fuera", () => {
    const slot = bloque((c) => altos[c]);
    expect(ajustarBloque(slot)).toEqual({ zoom: 1, lleno: false });
    expect(slot.dataset.compacto).toBe("linea");
  });

  it("solo si ni el último escalón alcanza, el bloque toma su caja y deja filas fuera", () => {
    const slot = bloque(() => 900);
    expect(ajustarBloque(slot)?.lleno).toBe(true);
    expect(slot.dataset.compacto).toBe("minimo");
  });
});

describe("si algo queda fuera, lo que queda respira", () => {
  /** Un bloque de seis filas en un cuerpo de 100 px: cada fila mide `alto(escalón)` y el aire suma 10 px por em. */
  function conFilas(alto: (compacto: string) => number): HTMLElement {
    const slot = bloque(() => 900);
    const cuerpo = slot.querySelector<HTMLElement>(".tb-bloque-cuerpo") as HTMLElement;
    cuerpo.innerHTML = `<div class="tb-barras">${"<div class='tb-barra'></div>".repeat(6)}</div>`;
    cuerpo.getBoundingClientRect = () => caja(500, 100);
    Object.defineProperty(cuerpo, "offsetHeight", { get: () => 100 });
    const filas = [...cuerpo.querySelectorAll<HTMLElement>(".tb-barra")];
    const paso = () => alto(slot.dataset.compacto ?? "") + 10 * (parseFloat(slot.style.getPropertyValue("--esc-aire-compacto")) || 0);
    for (const f of filas) {
      f.getBoundingClientRect = () => {
        const vistas = filas.filter((x) => x.dataset.fuera !== "si");
        const fondo = (vistas.indexOf(f) + 1) * paso();
        return { ...caja(500, 10), bottom: fondo } as DOMRect;
      };
    }
    return slot;
  }
  const fuera = (slot: HTMLElement) => Number(slot.querySelector<HTMLElement>("[data-quedan]")?.dataset.quedan ?? 0);

  it("de los escalones que dejan menos filas fuera, el más holgado", () => {
    // Caben 78 px con la nota: a 22 px entran 3, a 19 px entran 4 y a 18 px, también 4.
    const slot = conFilas((c) => ({ si: 22, linea: 19, minimo: 18 })[c] ?? 30);
    expect(ajustarBloque(slot)?.lleno).toBe(true);
    expect(fuera(slot)).toBe(2);
    expect(slot.dataset.compacto).toBe("linea");
  });

  it("y el alto que sobra se reparte entre las filas que quedan, sin dejar otra fuera", () => {
    // A 17.3 px entran 4 filas (69 de 78): el primer aire posible (0.54 em, 5.4 px por fila) ya dejaría otra fuera.
    const slot = conFilas((c) => (c ? 17.3 : 30));
    ajustarBloque(slot);
    expect(fuera(slot)).toBe(2);
    expect(slot.style.getPropertyValue("--esc-aire-compacto")).toBe("");
    // A 17 px entran 4 (68 de 78): sobran 10 px, que se reparten.
    const conLugar = conFilas((c) => (c === "minimo" ? 17 : 22));
    ajustarBloque(conLugar);
    expect(conLugar.dataset.compacto).toBe("minimo");
    expect(fuera(conLugar)).toBe(2);
    expect(parseFloat(conLugar.style.getPropertyValue("--esc-aire-compacto"))).toBeGreaterThanOrEqual(0.24);
  });
});

describe("medir no mueve lo que ya estaba quieto", () => {
  it("una barra que vuelve a crecer por haberse escondido al medir queda en su estado final; la que ya se movía sigue", () => {
    const slot = document.createElement("div");
    const quieta = document.createElement("i");
    const enCurso = document.createElement("i");
    slot.append(quieta, enCurso);
    const terminadas: Element[] = [];
    const sinFin = document.createElement("i");
    const anim = (target: Element) => ({ effect: { target, getComputedTiming: () => ({ endTime: target === sinFin ? Infinity : 420 }) }, finish: () => terminadas.push(target) }) as unknown as Animation;
    let trasMedir = false;
    slot.getAnimations = () => (trasMedir ? [anim(quieta), anim(enCurso), anim(sinFin)] : [anim(enCurso)]);
    expect(sinRepetirMovimientos(slot, () => ((trasMedir = true), 7))).toBe(7);
    expect(terminadas).toEqual([quieta]);
  });

  it("una entrada que se canceló al esconder su fila no se revive en pausa: sigue la que la reemplaza, desde donde iba", () => {
    const slot = document.createElement("div");
    const barra = slot.appendChild(document.createElement("i"));
    const entrada = (iba: number) => ({ playState: "running", currentTime: iba, animationName: "pulso-mov-llena", effect: { target: barra, getComputedTiming: () => ({ endTime: 420 }) }, finish: () => undefined });
    const cancelada = entrada(120);
    const nueva = entrada(0);
    let vivas = [cancelada];
    slot.getAnimations = () => vivas as unknown as Animation[];
    sinRepetirMovimientos(slot, () => {
      expect(cancelada.currentTime).toBeCloseTo(420, 1);
      Object.assign(cancelada, { playState: "idle", currentTime: null });
      vivas = [nueva];
    });
    expect(cancelada.currentTime).toBeNull();
    expect(nueva.currentTime).toBe(120);
  });
});

describe("el alto que sobra y la letra de siempre", () => {
  it("un bloque apretado reparte entre sus filas los píxeles que sobran, hasta donde entra", () => {
    // Apretado en "linea" mide 300 más 180 px por cada em de aire entre filas: a 0.54 mide 397 y a 0.58, 404 (el lugar da 400).
    const slot: HTMLElement = bloque((c) => (c === "linea" || c === "minimo" ? 300 + 180 * (parseFloat(slot?.style.getPropertyValue("--esc-aire-compacto") || "0.5") || 0.5) : 600));
    expect(ajustarBloque(slot)?.lleno).toBe(false);
    expect(slot.style.getPropertyValue("--esc-aire-compacto")).toBe("0.54em");
  });

  it("el ancho del lugar no baja la letra de la de siempre: solo el alto (con opciones que no entrarían)", () => {
    const slot = bloque(() => 100, 0.92, 1.4);
    Object.defineProperty(slot, "clientWidth", { get: () => 380 });
    expect(ajustarBloque(slot)?.zoom).toBe(0.92);
    slot.dataset.zoomPreferido = String(ZOOM_MINIMO);
    expect(ajustarBloque(slot)?.zoom).toBe(ZOOM_MINIMO);
  });

  it("en la vista general con la tarjeta, los bloques encendidos ganan alto a los atenuados", () => {
    const bloques = [
      { clave: "a", posicion: { col: 0, fila: 0, ancho: 12, alto: 1 }, encendido: false },
      { clave: "b", posicion: { col: 0, fila: 1, ancho: 12, alto: 2 }, encendido: true },
      { clave: "c", posicion: { col: 0, fila: 3, ancho: 12, alto: 1 }, encendido: false },
    ];
    const alto = (z: typeof ZONA) => repartirPagina(bloques, z).bloques.find((b) => b.clave === "b")?.h ?? 0;
    expect(alto(zonaConLateral(ANCHO_DE_LA_TARJETA).zona)).toBeGreaterThan(alto(ZONA) + 10);
  });
});

describe("una opción que queda fuera se nombra", () => {
  it("el pie dice cuántas y cuáles, con su rótulo sin la base; la de mayor prioridad se queda", () => {
    const cuerpo = document.createElement("div");
    cuerpo.className = "tb-bloque-cuerpo";
    cuerpo.innerHTML = `<ol class="tb-barras">${["Sí", "No", "No sabe"].map((t, i) => `<li class="tb-barra" data-ancla="${i + 1}"><span class="tb-barra-rot">${t}<span class="tb-barra-base">120</span></span></li>`).join("")}</ol>`;
    const filas = [...cuerpo.querySelectorAll<HTMLElement>("li")];
    Object.defineProperty(cuerpo, "offsetHeight", { get: () => 100 });
    cuerpo.getBoundingClientRect = () => caja(300, 100);
    // Cada fila visible baja 60 px: cabe una sola (con los 22 px de la nota).
    for (const f of filas) f.getBoundingClientRect = () => caja(300, 60 * (filas.filter((x) => x.dataset.fuera !== "si").indexOf(f) + 1));
    dejarFueraLoQueNoCabe(cuerpo, ["2", "1", "3"]);
    expect(filas.filter((f) => f.dataset.fuera !== "si").map((f) => f.dataset.ancla)).toEqual(["2"]);
    expect(cuerpo.dataset.quedan).toBe("2");
    expect(cuerpo.dataset.cuales).toBe(": Sí, No sabe");
  });

  it("la hoja lo escribe al pie del gráfico", () => {
    expect(hoja("../vista/laminas.css")).toContain('content: "y " attr(data-quedan) " más" attr(data-cuales);');
  });
});

describe("gráficos del mismo tamaño junto a la tarjeta", () => {
  const letra = (s: HTMLElement) => s.querySelector<HTMLElement>(".tb-lam-bloque")?.style.getPropertyValue("--lam-zoom");
  function escena(conTarjeta: boolean) {
    const raiz = document.createElement("div");
    if (conTarjeta) raiz.setAttribute("data-lateral", "3");
    const chico = bloque((_c, z) => 300 * z, 0.9, 2);
    const grande = bloque((_c, z) => 200 * z, 0.9, 2);
    const principal = bloque(() => 100, 0.9, 2);
    for (const [s, w] of [[chico, 300], [grande, 300], [principal, 500]] as const) {
      Object.defineProperty(s, "offsetWidth", { get: () => w });
      Object.defineProperty(s, "offsetHeight", { get: () => 200 });
      raiz.append(s);
    }
    ajustarBloquesDeEscena(raiz);
    return { chico: letra(chico), grande: letra(grande), principal: letra(principal) };
  }

  it("llevan la misma letra, la menor de las dos; el de otro tamaño conserva la suya", () => {
    const l = escena(true);
    expect(l.grande).toBe(l.chico);
    expect(Number(l.chico)).toBeLessThan(2);
    expect(l.principal).toBe("2");
  });

  it("sin la tarjeta también: misma letra para los gráficos de filas del mismo tamaño (prototipo, mismo rango)", () => {
    const l = escena(false);
    expect(l.grande).toBe(l.chico);
    expect(l.principal).toBe("2");
  });

  it("con varios gráficos la letra menor es la del prototipo (12); con uno, la de siempre", () => {
    const con = (n: number, lateral: number) => repartir({ composicion: n === 1 ? "uno-ancho" : "cuatro-rejilla", claves: Array.from({ length: n }, (_, i) => `b${i}`), division: null, conFranja: false, lateral }).bloques[0].zoomMin;
    expect(con(4, ANCHO_DE_LA_TARJETA) * 13).toBeCloseTo(LETRA_MINIMA_CON_LATERAL, 0);
    expect(con(1, ANCHO_DE_LA_TARJETA)).toBe(ZOOM_MINIMO);
    expect(con(4, 0)).toBe(ZOOM_MINIMO);
  });
});

describe("una dona apretada", () => {
  it("va con su leyenda al lado y su anillo nunca queda sin alto", () => {
    const css = hoja("escenario.css");
    // La regla vale para el lugar y para la copia del dibujo al comparar (`copiaDeLaPartida.ts`).
    expect(css).toMatch(/:is\(\.tb-esc-bloque, \.tb-partida-copia\)\[data-compacto\] \.tb-dona \{\s*grid-template-columns: minmax\(5em, 38%\) minmax\(0, 1fr\);/);
    // Va después de la regla del bloque lleno (misma especificidad), que dejaba el marco en cero.
    const compacto = css.indexOf(':is(.tb-esc-bloque, .tb-partida-copia)[data-compacto] .tb-dona-marco {\n  min-height: 5em;');
    const lleno = css.indexOf(':is(.tb-esc-bloque, .tb-partida-copia)[data-ajuste="lleno"] .tb-dona-marco');
    expect(lleno).toBeGreaterThan(-1);
    expect(compacto).toBeGreaterThan(lleno);
  });
});

describe("la leyenda de la dona junto a la tarjeta", () => {
  it("un nombre que no cabe se corta con puntos suspensivos (una línea que puede partir la palabra), no a media palabra", () => {
    const css = hoja("escenario.css");
    expect(css).toMatch(/\.tb-esc\[data-lateral\] \.tb-dona-ley > li > \.tb-dona-ley-rot \{\s*overflow-wrap: anywhere;/);
    expect(css).toMatch(/\.tb-esc\[data-lateral="4"\] \.tb-dona-ley > li > \.tb-dona-ley-rot,[^{]*\{\s*-webkit-line-clamp: 1;/);
    // El nombre entero está en el título de la fila.
    expect(hoja("../bloques/Dona.tsx")).toContain('className="tb-dona-ley-rot" title={c.etiqueta || undefined}');
  });
});

describe("la opción elegida", () => {
  it("no se atenúa cuando el puntero queda sobre la lista, donde estaba el menú", () => {
    expect(hoja("../bloques/bloques.css")).toContain(".tb-barras:hover .tb-barra:not(:hover):not(.is-resaltado) { opacity: 0.5; }");
  });
});
