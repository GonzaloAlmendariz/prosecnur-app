// @vitest-environment happy-dom
/**
 * Correcciones de la revisión en la app con un proyecto real (2026-11-23): la llamada queda en la zona de evidencia
 * con la línea más corta, las filas que se quedan cuando no caben todas, los bloques que se cruzan al volar, la
 * cifra que cuenta junto a su barra, la vista general con encendidos legibles y el fundido cruzado.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import type { Escena } from "../modelo/tipos";
import { AREA_DE_LAMINA, distanciaACaja, dentroDelArea, elMasCercano, fueraDelArea, menosTapado } from "../vista/anclas";
import { ordenDeSalida } from "./ajuste";
import { cifraDelTexto, cifrasQueCambiaron, CIFRAS_QUE_ESPERAN, contarHastaElNuevo, textoConCifra, type CambioDeCifra } from "./cifrasQueEsperan";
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
      estado: { filtro: [], resaltada: "3", comparar: null, diferencias: null },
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
    // Con una opción elegida en vivo, ella y la de mayor valor van primero: nunca quedan fuera antes que otra.
    expect(prioridadDeFilas({ escena } as unknown as EscenaResuelta, x, { estado: "listo", resultado } as never, "4")).toEqual(["4", "2", "3", "5", "1"]);
  });

  it("en un ranking de ordenamiento la prioridad sigue el puesto, no la celda de lugar más alta", () => {
    const escena = { estado: { filtro: [], resaltada: null, comparar: null, diferencias: null }, elementos: [] } as unknown as Escena;
    const x = { entrada: { bloque: "b" } } as unknown as EntradaResuelta;
    const celda = (codigo: string, valor: number) => ({ codigo, etiqueta: codigo, segmento_codigo: "6", segmento_etiqueta: "6.º lugar", valor, n: null, denominador: null, estado: "publicable" as const, estado_crudo: null, valor_total: null, diferencia: null });
    // La última opción tiene la celda más alta (47 % la puso en el 6.º lugar): no por eso se queda primero.
    const resultado = { celdas: [celda("salud", 0.02), celda("ambiente", 0.47)], orden: { opciones: [{ codigo: "ambiente", puesto: 2 }, { codigo: "salud", puesto: 1 }] } };
    expect(prioridadDeFilas({ escena } as unknown as EscenaResuelta, x, { estado: "listo", resultado } as never)).toEqual(["salud", "ambiente"]);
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

describe("la cifra cuenta junto a su barra", () => {
  it("solo un cambio de texto en su sitio cuenta, con lo que decía antes; un bloque que se vuelve a dibujar entero no", async () => {
    const raiz = document.createElement("div");
    raiz.innerHTML = `<ol><li><span class="tb-barra-valor">25.0 %</span></li></ol><p class="otro">x</p>`;
    document.body.appendChild(raiz);
    const vistas: CambioDeCifra[] = [];
    const obs = new MutationObserver((ms) => vistas.push(...cifrasQueCambiaron(ms)));
    obs.observe(raiz, { subtree: true, characterData: true, characterDataOldValue: true, childList: true });
    const valor = raiz.querySelector(".tb-barra-valor") as HTMLElement;
    (valor.firstChild as Text).data = "31.2 %";
    (raiz.querySelector(".otro")?.firstChild as Text).data = "y";
    raiz.querySelector("ol")?.appendChild(document.createElement("li"));
    await new Promise((r) => setTimeout(r, 0));
    obs.disconnect();
    expect(vistas.map((c) => [c.nodo.parentElement, c.antes, c.ahora])).toEqual([[valor, "25.0 %", "31.2 %"]]);
    expect(CIFRAS_QUE_ESPERAN).toContain(".tb-barra-valor");
    raiz.remove();
  });

  it("si vuelve la cifra que se estaba viendo, la cuenta hacia la otra se deja: nunca queda una cifra vieja", async () => {
    const raiz = document.createElement("div");
    raiz.innerHTML = `<b class="tb-barra-valor">55.7 %</b>`;
    const nodo = raiz.firstElementChild?.firstChild as Text;
    const registro = (oldValue: string) => ({ type: "characterData", target: nodo, oldValue }) as unknown as MutationRecord;
    // React escribió 55.7 y la cuenta pone el valor de partida, 62.0: esa escritura es suya.
    contarHastaElNuevo({ nodo, antes: "62.0 %", ahora: "55.7 %" }, 10_000);
    expect(nodo.data).toBe("62.0 %");
    expect(cifrasQueCambiaron([registro("55.7 %")])).toEqual([]);
    // React vuelve a escribir 62.0, el texto que ya se ve: es un cambio, y la cuenta hacia 55.7 se deja.
    const [cambio] = cifrasQueCambiaron([registro("62.0 %")]);
    expect(cambio).toEqual({ nodo, antes: "62.0 %", ahora: "62.0 %" });
    contarHastaElNuevo(cambio, 10_000);
    await new Promise((r) => setTimeout(r, 60));
    expect(nodo.data).toBe("62.0 %");
  });

  it("la cifra no desaparece: cuenta del valor anterior al nuevo con sus decimales y termina en el texto exacto", async () => {
    const nodo = document.createTextNode("31.2 %");
    const span = document.createElement("span");
    span.appendChild(nodo);
    contarHastaElNuevo({ nodo, antes: "25.0 %", ahora: "31.2 %" }, 60);
    // Primer cuadro: el valor anterior, nunca vacío.
    expect(nodo.data).toBe("25.0 %");
    await new Promise((r) => setTimeout(r, 30));
    const medio = cifraDelTexto(nodo.data)?.valor ?? 0;
    expect(medio).toBeGreaterThanOrEqual(25);
    expect(medio).toBeLessThanOrEqual(31.2);
    expect(nodo.data).toMatch(/^\d+\.\d %$/);
    await new Promise((r) => setTimeout(r, 120));
    expect(nodo.data).toBe("31.2 %");
    expect(textoConCifra("1,283 casos", 1200.4)).toBe("1,200 casos");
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
  it("en el fundido, la nueva está entera debajo desde el primer cuadro y el fondo de la anterior se desvanece encima, sin cuadro vacío", () => {
    const s = css("escenario.css");
    expect(s).toMatch(/\.tb-esc-capa\.is-saliendo\[data-llegada="fundido"\] \{\s*animation-name: tb-esc-sale-cruzado;/);
    expect(s).toMatch(/@keyframes tb-esc-sale-cruzado \{\s*from \{ opacity: 1; \}\s*to \{ opacity: 0; \}/);
    // Nada de la escena que entra espera a que la anterior termine de salir.
    expect(s).not.toMatch(/\.tb-esc-capa\.is-fundiendo[^{]*\{[^}]*animation/);
  });
  it("la portada centrada centra también la raya, la ceja y los datos; la llamada de sala usa los colores de la lámina", () => {
    const s = css("../vista/laminas.css");
    expect(s).toMatch(/\.tb-lam\[data-alinear="centro"\] \.tb-lam-portada-txt \{\s*align-items: center;/);
    expect(s).toMatch(/\.tb-lam\[data-tb-tema="oscuro"\] \.tb-lam-anot\[data-tipo="llamada"\] \{\s*background: var\(--lam-tinta\);/);
  });
});

