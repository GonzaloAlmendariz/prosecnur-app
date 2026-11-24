// @vitest-environment happy-dom
/**
 * El escenario dibuja cada escena completa del fixture compartido (`documento-v1-completo.json`):
 * cada composición con sus N bloques, cada clase con su maqueta, cada tipo de elemento, "comparar
 * por" en un bloque comparable y en uno que no, el gráfico propio, lo que el origen no trae, y el
 * fundido con el movimiento reducido. Las cifras salen de una fuente de mentira que cuenta qué se le
 * pidió: el escenario no calcula ninguna.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { resultadoDePrueba } from "../bloques/pruebaDeBloques";
import { ENTRADAS_POR_COMPOSICION } from "../modelo/composiciones";
import { formatoPorcentaje } from "../modelo/formato";
import type { Escena } from "../modelo/tipos";
import { tableroDePrueba } from "../recorridos/recorridosDePrueba";
import { escenasDelRecorrido, type GrupoDeCarga } from "./entradas";
import { Escenario } from "./Escenario";
import type { CargaDeEscena, CargasDeGrupos, FuenteDeEscenas, UsarCargasDeEscena } from "./fuente";

const t = tableroDePrueba();
const recorrido = t.recorridos[0];
const escenas = escenasDelRecorrido(t, recorrido);
const indiceDe = (id: string) => escenas.findIndex((e) => e.id === id);

const RESULTADO = resultadoDePrueba("frecuencia", 1283, [
  ["1", "Nada", 0.1, 128, "publicable"],
  ["2", "Poco", 0.2, 257, "publicable"],
  ["3", "Algo", 0.3, 385, "publicable"],
  ["4", "Mucho", 0.25, 321, "publicable"],
  ["5", "Totalmente", 0.15, 192, "publicable"],
]);

let pedidos: GrupoDeCarga[][] = [];
/** Fuente de mentira: todo bloque listo con el mismo resultado; los grupos propios o comparados, como diga `legibles`. */
function fuenteDePrueba(legibles: (g: GrupoDeCarga) => boolean = () => true): FuenteDeEscenas {
  const useCargas: UsarCargasDeEscena = (grupos): CargasDeGrupos => {
    pedidos.push([...grupos]);
    const porGrupo: Record<string, Record<string, CargaDeEscena>> = {};
    for (const g of grupos) porGrupo[g.clave] = Object.fromEntries(g.pagina.bloques.map((b) => [b.id, legibles(g) ? { estado: "listo", resultado: RESULTADO } : { estado: "no_publicado" }]));
    return { porGrupo, calculando: false };
  };
  return {
    tablero: t,
    recorrido,
    estudio: { casos: 1283, ambito: "6 distritos", periodo: null },
    ficha: { estado: "listo", resultado: null },
    useCargas,
    categorias: { M5_district: { sjl: "San Juan de Lurigancho" }, E2_sex: { "1": "Hombre", "2": "Mujer" } },
  };
}

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  pedidos = [];
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

const pintar = (indice: number, fuente = fuenteDePrueba(), extra: { movimientoReducido?: boolean; lista?: Escena[] } = {}) =>
  act(() => root.render(<Escenario fuente={fuente} escenas={extra.lista ?? escenas} indice={indice} movimientoReducido={extra.movimientoReducido ?? false} />));
const bloques = () => [...host.querySelectorAll<HTMLElement>(".tb-esc-capa:not(.is-saliendo) .tb-esc-bloque")];

describe("cada composición", () => {
  it.each(escenas.filter((e) => e.composicion !== null && e.composicion !== "pagina").map((e) => [e.id, e] as const))("%s dibuja sus bloques en el marco constante", (_id, e) => {
    pintar(indiceDe(e.id));
    const n = ENTRADAS_POR_COMPOSICION[e.composicion as keyof typeof ENTRADAS_POR_COMPOSICION] ?? e.encuadre.bloques.length;
    expect(bloques()).toHaveLength(n);
    const esc = host.querySelector(".tb-esc-capa:not(.is-saliendo) .tb-esc");
    expect(esc?.getAttribute("data-composicion")).toBe(e.composicion);
    // Marco constante: cabecera, pie y número de escena.
    expect(esc?.querySelector(".tb-esc-cab")).not.toBeNull();
    expect(esc?.querySelector(".tb-esc-pie .tb-lam-num")?.textContent).toContain(String(indiceDe(e.id) + 1).padStart(2, "0"));
    // La base del pie es la que publica el motor, sin sumar nada.
    expect(esc?.querySelector(".tb-esc-base")?.textContent).toBe("Base: 1,283 casos.");
    // Cada bloque cabe en la zona de evidencia.
    for (const b of bloques()) {
      const x = parseFloat(b.style.left);
      const w = parseFloat(b.style.width);
      expect(x).toBeGreaterThanOrEqual(72);
      expect(x + w).toBeLessThanOrEqual(1208.5);
    }
  });

  it("una sola base para todos los bloques va en el pie de la escena: el pie de cada bloque guarda aparte su base y sus demás notas", () => {
    pintar(indiceDe("e_dos_principal"));
    const esc = host.querySelector(".tb-esc-capa .tb-esc");
    expect(esc?.hasAttribute("data-base-comun")).toBe(true);
    const pies = [...host.querySelectorAll<HTMLElement>(".tb-esc-bloque .tb-bloque-pie")];
    expect(pies.length).toBeGreaterThan(0);
    for (const p of pies) {
      expect(p.dataset.base).toBe("Base: 1,283 casos.");
      expect(p.dataset.resto).toBeDefined();
    }
    // Cada bloque tiene su escala mayor y la menor legible: el ajuste los hace crecer hasta llenar su lugar.
    for (const b of bloques()) expect(Number(b.dataset.zoomMax)).toBeGreaterThanOrEqual(Number(b.dataset.zoomMin));
  });

  it("la vista general de la página dibuja todos sus bloques y atenúa los que la escena no lista", () => {
    const e = escenas[indiceDe("e_pagina")];
    pintar(indiceDe("e_pagina"));
    const pagina = t.paginas.find((p) => p.id === e.encuadre.pagina);
    expect(bloques()).toHaveLength(pagina?.bloques.length ?? -1);
    expect(bloques().filter((b) => b.hasAttribute("data-tenue")).length).toBe((pagina?.bloques.length ?? 0) - e.encuadre.bloques.length);
  });

  it("en una escena de varios bloques cada uno lleva su rótulo; en la comparación del mismo bloque, el de su lado", () => {
    pintar(indiceDe("e_dos_principal"));
    expect(host.querySelectorAll(".tb-esc-capa:not(.is-saliendo) .tb-esc-rot")).toHaveLength(2);
    act(() => root.unmount());
    root = createRoot(host);
    pintar(indiceDe("e_comparacion_filtros"));
    const rotulos = [...host.querySelectorAll(".tb-esc-rot")].map((x) => x.textContent);
    expect(rotulos).toHaveLength(2);
    expect(rotulos.join("|")).not.toBe("");
  });
});

describe("cada clase", () => {
  it.each(escenas.filter((e) => e.clase !== null).map((e) => [e.clase, e] as const))("%s se dibuja con su maqueta dentro del marco", (clase, e) => {
    pintar(indiceDe(e.id));
    const lam = host.querySelector(".tb-esc-capa .tb-lam");
    expect(lam?.getAttribute("data-maqueta")).toBe(clase);
    expect(bloques()).toHaveLength(0);
  });
});

describe("capa de presentación", () => {
  it("cifra destacada (número y pictograma), cita, imagen, forma y anotación", () => {
    const base = escenas[indiceDe("e_uno_texto")];
    const conTodo: Escena = {
      ...base,
      apoyo: "Texto de apoyo",
      elementos: [
        ...base.elementos,
        { id: "x_pic", tipo: "cifra", bloque: "b_confianza", lado: null, codigo: "3", item: null, vista: "pictograma", texto: "Algo de confianza", lugar: "texto" },
        { id: "x_cita", tipo: "cita", texto: "De noche ya no salimos.", autor: "Vecina", lugar: "franja" },
        { id: "x_forma", tipo: "forma", figura: "flecha", color: "acento", caja: { x: 0.3, y: 0.4, ancho: 0.1, alto: 0.02 } },
        { id: "x_elipse", tipo: "forma", figura: "elipse", color: "tenue", caja: { x: 0.5, y: 0.5, ancho: 0.1, alto: 0.1 } },
      ],
    };
    const lista = escenas.map((e) => (e.id === base.id ? conTodo : e));
    pintar(indiceDe(base.id), fuenteDePrueba(), { lista });
    const esc = host.querySelector(".tb-esc-capa .tb-esc") as HTMLElement;
    expect(esc.querySelector(".tb-esc-columna .tb-esc-cifra")).not.toBeNull();
    const picto = esc.querySelector(".tb-esc-picto");
    expect(picto?.querySelectorAll(".tb-esc-picto-rejilla > i.is-lleno")).toHaveLength(30);
    expect(picto?.textContent).toContain(formatoPorcentaje(0.3, 1));
    expect(esc.querySelector(".tb-esc-franja .tb-esc-cita")?.textContent).toContain("De noche ya no salimos.");
    expect(esc.querySelector(".tb-esc-columna .tb-esc-apoyo")?.textContent).toBe("Texto de apoyo");
    expect(esc.querySelector("[data-figura='flecha'] path")).not.toBeNull();
    expect(esc.querySelector("[data-figura='elipse'] ellipse")).not.toBeNull();
    expect(esc.querySelector(".tb-lam-anots")).not.toBeNull();
    expect(esc.querySelector(".tb-esc-bloque[data-clave='a']")).not.toBeNull();
  });

  it("la imagen de la capa libre va en su caja del área segura", () => {
    const base = escenas[indiceDe("e_uno_ancho")];
    const logo = t.identidad.logos[0]?.id ?? "f_logo1";
    const lista = escenas.map((e) => (e.id === base.id ? { ...base, elementos: [{ id: "x_img", tipo: "imagen" as const, imagen: logo, alt: "Logo del estudio", caja: { x: 0.5, y: 0.1, ancho: 0.2, alto: 0.1 } }] } : e));
    const fuente = { ...fuenteDePrueba(), imagenes: { [logo]: "data:image/png;base64,AAAA" } };
    pintar(indiceDe(base.id), fuente, { lista });
    const img = host.querySelector<HTMLImageElement>(".tb-esc-libre-img");
    expect(img?.alt).toBe("Logo del estudio");
    expect(parseFloat(img?.style.left ?? "0")).toBeCloseTo(72 + 0.5 * 1136);
  });

  it("la opción resaltada se marca en todos los bloques que la tienen", () => {
    pintar(indiceDe("e_uno_texto"));
    const esc = host.querySelector(".tb-esc-capa .tb-esc");
    expect(esc?.hasAttribute("data-enfasis-activo")).toBe(true);
    expect(esc?.querySelector(".tb-esc-bloque[data-con-enfasis]")).not.toBeNull();
  });
});

describe("estado: comparar", () => {
  it("un bloque comparable se dibuja partido por la pregunta; uno que no, sin comparar y lo dice", () => {
    const base = escenas[indiceDe("e_dos_lado")];
    pintar(indiceDe("e_dos_lado"));
    // La dona por pocos grupos va en donas (tanda 2 del diseño de comparar): mientras no se dibujen, se compara con el
    // respaldo de antes de la tanda 1 (barras pegadas), sin nota; las barras se dibujan comparadas.
    expect(bloques().map((b) => b.querySelector(".tb-lam-bloque")?.getAttribute("data-tipo"))).toEqual(["cruce", "cruce"]);
    expect(bloques()[0].querySelector(".tb-esc-nota")).toBeNull();
    expect(bloques().map((b) => b.getAttribute("data-forma-comparada") !== null)).toEqual([true, true]);
    expect(host.querySelector(".tb-esc-ficha")?.textContent).toMatch(/^Comparado por: /);
    act(() => root.unmount());
    root = createRoot(host);
    const mixta: Escena = { ...base, encuadre: { ...base.encuadre, bloques: [base.encuadre.bloques[0], { bloque: "b_cifras", lado: null, filtro: [], forma: null, item: null, tramo: null }] } };
    pintar(indiceDe("e_dos_lado"), fuenteDePrueba(), { lista: escenas.map((e) => (e.id === base.id ? mixta : e)) });
    const [comparado, sin] = bloques();
    expect(comparado.querySelector(".tb-lam-bloque")?.getAttribute("data-tipo")).toBe("cruce");
    expect(sin.querySelector(".tb-lam-bloque")?.getAttribute("data-tipo")).toBe("fila_cifras");
    expect(sin.querySelector(".tb-esc-nota")?.textContent).toBe("Sin comparar: esta medida no se parte por grupos.");
  });
});

describe("gráficos propios y origen de las cifras", () => {
  it("un gráfico propio se pide aparte y se dibuja como cualquier bloque", () => {
    pintar(indiceDe("e_propio"));
    expect(pedidos.at(-1)?.some((g) => g.propio && g.pagina.bloques.some((b) => b.id === "g_trabajo"))).toBe(true);
    expect(bloques()[0].querySelector(".tb-lam-bloque")?.getAttribute("data-tipo")).toBe("barras");
  });

  it("lo que el origen no trae (el tablero publicado con un gráfico propio) lo dice en su lugar, sin romper la escena", () => {
    pintar(indiceDe("e_dos_sobre"), fuenteDePrueba((g) => !g.propio));
    const [propio, pagina] = bloques();
    expect(propio.classList.contains("is-vacio")).toBe(true);
    expect(propio.textContent).toContain("El tablero publicado no trae las cifras de este gráfico.");
    expect(pagina.classList.contains("is-vacio")).toBe(false);
  });
});

describe("movimiento", () => {
  it("con movimiento reducido el cambio de escena es un fundido: la escena anterior se desvanece encima y se retira", () => {
    vi.useFakeTimers();
    const fuente = fuenteDePrueba();
    pintar(indiceDe("e_dos_principal"), fuente, { movimientoReducido: true });
    pintar(indiceDe("e_tres_principal"), fuente, { movimientoReducido: true });
    const salida = host.querySelector(".tb-esc-capa.is-saliendo");
    expect(salida?.getAttribute("data-llegada")).toBe("fundido");
    expect(salida?.querySelector(".tb-esc")?.getAttribute("data-escena")).toBe("e_dos_principal");
    act(() => vi.advanceTimersByTime(600));
    expect(host.querySelector(".tb-esc-capa.is-saliendo")).toBeNull();
  });

  it("dentro de la página, viaje: los bloques que siguen no se ven en la capa que sale (vuelan en la de abajo)", () => {
    vi.useFakeTimers();
    const fuente = fuenteDePrueba();
    pintar(indiceDe("e_dos_principal"), fuente);
    pintar(indiceDe("e_tres_principal"), fuente);
    const salida = host.querySelector(".tb-esc-capa.is-saliendo");
    expect(salida?.getAttribute("data-llegada")).toBe("viaje");
    const ocultos = [...(salida?.querySelectorAll<HTMLElement>(".tb-esc-bloque[data-oculto]") ?? [])].map((b) => b.dataset.escClave);
    expect(ocultos.sort()).toEqual(["u~b_confianza", "u~b_sexo"]);
    // Los que siguen conservan su nodo en la capa de abajo: el mismo elemento viaja.
    expect(host.querySelector(".tb-esc-capa:not(.is-saliendo)")?.classList.contains("is-llegando")).toBe(true);
  });

  it("una escena con clase llega con fundido", () => {
    vi.useFakeTimers();
    const fuente = fuenteDePrueba();
    pintar(indiceDe("e_comparacion_bloques"), fuente);
    pintar(indiceDe("e_texto"), fuente);
    expect(host.querySelector(".tb-esc-capa.is-saliendo")?.getAttribute("data-llegada")).toBe("fundido");
  });
});
