// @vitest-environment happy-dom
/**
 * Correcciones de la revisión en la app con un proyecto real (2026-11-23): la llamada queda en la zona de evidencia
 * con la línea más corta, las filas que se quedan cuando no caben todas, los bloques que se cruzan al volar, la
 * cifra que espera a su barra, la vista general con encendidos legibles y el fundido en dos tiempos.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import type { Escena } from "../modelo/tipos";
import { AREA_DE_LAMINA, distanciaACaja, dentroDelArea, elMasCercano, fueraDelArea, menosTapado } from "../vista/anclas";
import { ordenDeSalida } from "./ajuste";
import { cifrasQueCambiaron, CIFRAS_QUE_ESPERAN } from "./cifrasQueEsperan";
import { prioridadDeFilas } from "./EscenaDibujada";
import type { EntradaResuelta, EscenaResuelta } from "./entradas";
import { repartirPagina, ZONA } from "./reparto";
import { seCruzan } from "./vuelo";

const aqui = path.dirname(fileURLToPath(import.meta.url));

describe("llamada: dentro de su área y con la línea más corta", () => {
  it("de los lugares libres elige el más cercano al dato; un lugar fuera del área no vale", () => {
    const area = ZONA;
    const malo = (c: { x: number; y: number; w: number; h: number }) => fueraDelArea(c, area);
    const sobreElTitular = { x: 300, y: 120, w: 200, h: 50 };
    const lejos = { x: 300, y: 260, w: 200, h: 50 };
    const cerca = { x: 300, y: 400, w: 200, h: 50 };
    expect(malo(sobreElTitular)).toBe(true);
    expect(elMasCercano([sobreElTitular, lejos, cerca], 280, 470, malo)).toEqual(cerca);
    expect(distanciaACaja(cerca, 280, 470)).toBeLessThan(distanciaACaja(lejos, 280, 470));
    expect(elMasCercano([sobreElTitular], 280, 470, malo)).toBeNull();
  });

  it("si ningún lugar queda libre, el que menos tapa las cifras, no el primero de la lista", () => {
    const cifra = { x: 560, y: 480, w: 60, h: 24 };
    const encima = { x: 430, y: 430, w: 280, h: 70 };
    const alLado = { x: 640, y: 420, w: 280, h: 70 };
    expect(menosTapado([encima, alLado], [cifra], 380, 560)).toEqual(alLado);
  });

  it("una caja que sale del área vuelve adentro sin cambiar de tamaño; sin área, la de la lámina", () => {
    const c = dentroDelArea({ x: 10, y: 100, w: 200, h: 50 }, ZONA);
    expect(c).toEqual({ x: ZONA.x, y: ZONA.y, w: 200, h: 50 });
    expect(fueraDelArea({ x: 50, y: 30, w: 10, h: 10 }, AREA_DE_LAMINA)).toBe(false);
  });
});

describe("filas que se quedan cuando no caben todas", () => {
  const filas = (codigos: (string | null)[]) =>
    codigos.map((c) => {
      const li = document.createElement("li");
      if (c !== null) li.dataset.ancla = c;
      return li;
    });

  it("salen primero las de menor prioridad; las señaladas y las de mayor valor se quedan", () => {
    const f = filas(["1", "2", "3", "4", "5"]);
    // Prioridad: la 5 señalada por la escena, después por valor publicado 4, 3, 2, 1.
    const salida = ordenDeSalida(f, ["5", "4", "3", "2", "1"]).map((x) => x.dataset.ancla);
    expect(salida).toEqual(["1", "2", "3", "4", "5"]);
    // Sin prioridad (una tabla), salen desde abajo.
    expect(ordenDeSalida(f, []).map((x) => x.dataset.ancla)).toEqual(["5", "4", "3", "2", "1"]);
    // Una fila sin código sale antes que las que tienen uno fuera de la lista.
    expect(ordenDeSalida(filas(["1", null, "2"]), ["2"]).map((x) => x.dataset.ancla ?? "sin")).toEqual(["sin", "1", "2"]);
  });

  it("la prioridad de un bloque: opción resaltada, cifra destacada y anotación primero; después el valor publicado, sin calcular", () => {
    const escena = {
      estado: { filtro: [], resaltada: "3", comparar: null },
      elementos: [
        { id: "a", tipo: "anotacion", bloque: "b", lado: null, estilo: "llamada", ancla: "5", ancla_fin: null, texto: "", dx: 0, dy: 0 },
        { id: "c", tipo: "cifra", bloque: "b", lado: null, codigo: "1", item: null, vista: "numero", texto: "", lugar: null },
      ],
    } as unknown as Escena;
    const x = { entrada: { bloque: "b" } } as unknown as EntradaResuelta;
    const celda = (codigo: string, valor: number) => ({ codigo, etiqueta: codigo, segmento_codigo: null, segmento_etiqueta: null, valor, n: null, denominador: null, estado: "publicable" as const, estado_crudo: null, valor_total: null, diferencia: null });
    const resultado = { celdas: [celda("1", 0.1), celda("2", 0.4), celda("3", 0.05), celda("4", 0.3), celda("5", 0.15)] };
    const p = prioridadDeFilas({ escena } as unknown as EscenaResuelta, x, { estado: "listo", resultado } as never);
    expect(p).toEqual(["3", "5", "1", "2", "4"]);
  });
});

describe("bloques que se cruzan al volar", () => {
  it("dos bloques que cambian de lado se cruzan; dos que se mueven sin pisarse, no", () => {
    const izq = { x: 72, y: 196, w: 544, h: 436 };
    const der = { x: 664, y: 196, w: 544, h: 436 };
    expect([...seCruzan(new Map([["a", { desde: izq, hasta: der }], ["b", { desde: der, hasta: izq }]]))].sort()).toEqual(["a", "b"]);
    const arriba = { x: 72, y: 196, w: 1136, h: 200 };
    const abajo = { x: 72, y: 430, w: 1136, h: 200 };
    expect(seCruzan(new Map([["a", { desde: arriba, hasta: { ...arriba, w: 600 } }], ["b", { desde: abajo, hasta: { ...abajo, w: 600 } }]])).size).toBe(0);
  });
});

describe("la cifra espera a su barra", () => {
  it("solo un cambio de texto en su sitio cuenta; un bloque que se vuelve a dibujar entero no espera", async () => {
    const raiz = document.createElement("div");
    raiz.innerHTML = `<ol><li><span class="tb-barra-valor">25.0 %</span></li></ol><p class="otro">x</p>`;
    document.body.appendChild(raiz);
    const vistas: Element[] = [];
    const obs = new MutationObserver((ms) => vistas.push(...cifrasQueCambiaron(ms)));
    obs.observe(raiz, { subtree: true, characterData: true, childList: true });
    const valor = raiz.querySelector(".tb-barra-valor") as HTMLElement;
    (valor.firstChild as Text).data = "31.2 %";
    (raiz.querySelector(".otro")?.firstChild as Text).data = "y";
    raiz.querySelector("ol")?.appendChild(document.createElement("li"));
    await new Promise((r) => setTimeout(r, 0));
    obs.disconnect();
    expect(vistas).toEqual([valor]);
    expect(CIFRAS_QUE_ESPERAN).toContain(".tb-barra-valor");
    raiz.remove();
  });
});

describe("vista general con encendidos legibles", () => {
  it("con la rejilla real de la página Panorama (25 filas, 2 encendidos) los encendidos son legibles y cada atenuado muestra su nombre", () => {
    // Posiciones de `escenas.pulso`, página Panorama; la escena 10 enciende barras_1 y barras_3.
    const rejilla: [string, number, number, number, number][] = [
      ["casos", 0, 0, 4, 2], ["barras_1", 0, 2, 6, 4], ["barras_2", 6, 0, 6, 4], ["barras_3", 0, 6, 6, 4], ["barras_4", 6, 4, 6, 4],
      ["barras_5", 0, 10, 6, 4], ["b_barras", 0, 14, 6, 5], ["b_dona", 6, 8, 6, 5], ["b_escala", 0, 19, 12, 6],
    ];
    const r = repartirPagina(rejilla.map(([k, col, fila, ancho, alto]) => ({ clave: k, posicion: { col, fila, ancho, alto }, encendido: k === "barras_1" || k === "barras_3" })));
    const h = (k: string) => r.bloques.find((b) => b.clave === k)?.h ?? 0;
    expect(h("barras_1")).toBeGreaterThan(120);
    expect(h("barras_3")).toBeGreaterThan(120);
    for (const k of ["casos", "barras_5", "b_barras", "b_escala"]) expect(h(k), k).toBeGreaterThanOrEqual(25);
    expect(Math.max(...r.bloques.map((b) => b.y + b.h))).toBeGreaterThan(ZONA.y + ZONA.h - 10);
  });
});

describe("hojas", () => {
  const css = (f: string) => readFileSync(path.join(aqui, f), "utf8");
  it("el fundido va en dos tiempos: sale la anterior y después entra la nueva", () => {
    const s = css("escenario.css");
    expect(s).toMatch(/@keyframes tb-esc-sale-primero[\s\S]*45%, 100% \{ opacity: 0; \}/);
    expect(s).toMatch(/@keyframes tb-esc-entra-despues[\s\S]*0%, 50% \{ opacity: 0; \}/);
  });
  it("la portada centrada centra también la raya, la ceja y los datos; la llamada de sala usa los colores de la lámina", () => {
    const s = css("../vista/laminas.css");
    expect(s).toMatch(/\.tb-lam\[data-alinear="centro"\] \.tb-lam-portada-txt \{\s*align-items: center;/);
    expect(s).toMatch(/\.tb-lam\[data-estilo="sala"\] \.tb-lam-anot\[data-tipo="llamada"\] \{\s*background: var\(--lam-tinta\);/);
  });
});

