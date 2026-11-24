// @vitest-environment happy-dom
/**
 * La tarjeta de diferencias guardada en una escena, dibujada por el escenario: la misma columna y el mismo reparto que
 * la abierta en vivo, sin la capa de presentación, con la opción marcada, y la escena no está lista hasta que llega.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EVENTO_DE_AJUSTE } from "../vista/Anotaciones";
import { CASOS, ESCENAS_VIVAS, FICHA_VIVA, TABLERO_VIVO } from "../arnes/vivoDelArnes";
import type { CargaDeTarjeta, TarjetaDibujable, TarjetaParaDibujar } from "../modelo/tarjetaDeDiferencias";
import { normalizarTarjetaPublicada } from "../modelo/tarjetaGuardada";
import type { Escena } from "../modelo/tipos";
import { resolverEscena } from "./entradas";
import { Escenario, escenaLista, type EscenarioProps } from "./Escenario";
import type { CargasDeGrupos, FuenteDeEscenas } from "./fuente";
import { ANCHO_DE_LA_TARJETA, CLAVE_DE_LA_TARJETA } from "./lateral";

const TARJETA = normalizarTarjetaPublicada({
  modo: "por", estado: "ninguna", variable: "L_sit", codigo: "1", etiqueta: "Empleo formal", por: "E_dist", etiqueta_por: "Distrito", proteccion: "aviso",
  total: { valor: 0.474, base: 1283, estado: "publicable" },
  grupos: [{ codigo: "1", etiqueta: "Villa Aurora", base: 248, valor: 0.56, estado_celda: "publicable" }],
  lineas: ["Ninguna diferencia entre grupos es significativa."],
}) as TarjetaDibujable;
const D = { bloque: "b_lab", lado: null, variable: "L_sit", codigo: "1", por: "E_dist", otra: null };
const guion = ESCENAS_VIVAS.find((e) => e.id === "s-laboral") as Escena;
const guardada: Escena = { ...guion, estado: { ...guion.estado, diferencias: D } };

const paraDibujar = (carga: CargaDeTarjeta, tarjeta: TarjetaDibujable | null): TarjetaParaDibujar => ({
  tarjeta,
  carga,
  fichas: { grupos: [{ por: "E_dist", texto: "Distrito", causa: null }, { por: "E_sex", texto: "Sexo", causa: null }], elegida: "E_dist", otras: [], otra: null },
  opcion: { etiqueta: "Empleo formal", pregunta: "Situación laboral" },
});

const SIN_CARGAS: CargasDeGrupos = { porGrupo: {}, calculando: false };
/** Todo con su carga lista y sin cifras: aquí importa el reparto. */
const cargasListas = (e: Escena): CargasDeGrupos => {
  const r = resolverEscena(TABLERO_VIVO, TABLERO_VIVO.recorridos[0], e);
  return { calculando: false, porGrupo: Object.fromEntries(r.grupos.map((g) => [g.clave, Object.fromEntries(g.pagina.bloques.map((b) => [b.id, { estado: "listo" as const, resultado: null }]))])) };
};
const CARGAS = cargasListas(guion);
const fuente = (t: TarjetaParaDibujar | null): FuenteDeEscenas => ({
  tablero: TABLERO_VIVO,
  recorrido: TABLERO_VIVO.recorridos[0],
  estudio: { casos: CASOS, ambito: null, periodo: null },
  ficha: FICHA_VIVA,
  useCargas: () => CARGAS,
  useTarjeta: (e) => (e.estado.diferencias ? t : null),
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

const dibujar = (p: Partial<EscenarioProps> & { fuente: FuenteDeEscenas; escena: Escena }) => {
  const { escena, ...resto } = p;
  act(() => root.render(<Escenario escenas={[escena]} indice={0} movimientoReducido quieto {...resto} />));
};
const cajas = () => [...host.querySelectorAll<HTMLElement>(".tb-esc-capa:not(.is-saliendo) [data-esc-clave]")].map((el) => [el.dataset.escClave, el.style.left, el.style.top, el.style.width, el.style.height]);

describe("la tarjeta guardada en el escenario", () => {
  it("ocupa la columna lateral con el mismo reparto que la abierta en vivo, con uno, dos, tres y cuatro gráficos", () => {
    const entrada = (bloque: string) => ({ bloque, lado: null, filtro: [], forma: null, item: null, tramo: null });
    const casos: [Escena["composicion"], string[]][] = [
      ["uno-texto", ["b_lab"]],
      ["dos-sobre", ["b_lab", "b_viv"]],
      ["tres-fila", ["b_lab", "b_viv", "b_seg"]],
      ["cuatro-principal", ["b_lab", "b_viv", "b_seg", "b_vec"]],
    ];
    for (const [composicion, bloques] of casos) {
      const e: Escena = { ...guion, composicion, elementos: [], apoyo: "", encuadre: { ...guion.encuadre, bloques: bloques.map(entrada), principal: null } };
      dibujar({ fuente: fuente(paraDibujar({ estado: "listo" }, TARJETA)), escena: { ...e, estado: { ...e.estado, diferencias: D } } });
      const conGuardada = cajas();
      expect(conGuardada).toHaveLength(bloques.length + 1);
      dibujar({ fuente: fuente(null), escena: e, lateral: { clave: CLAVE_DE_LA_TARJETA, ancho: ANCHO_DE_LA_TARJETA, nodo: <article /> } });
      expect(cajas()).toEqual(conGuardada);
    }
  });

  it("retira la columna de texto, la cifra destacada y las anotaciones, y marca la opción en su gráfico", () => {
    dibujar({ fuente: fuente(null), escena: guardada });
    expect(host.querySelector(".tb-esc-columna, .tb-esc-franja")).not.toBeNull();
    dibujar({ fuente: fuente(paraDibujar({ estado: "listo" }, TARJETA)), escena: guardada });
    expect(host.querySelector(".tb-esc-columna, .tb-esc-franja, [data-elemento]")).toBeNull();
    expect(host.querySelector(".tb-esc-lateral .tb-tarj")?.textContent).toContain("Villa Aurora");
  });

  it("sin acciones, las fichas son texto marcado: ni botón, ni foco, ni papel de botón, y no hay con qué cerrarla", () => {
    dibujar({ fuente: fuente(paraDibujar({ estado: "listo" }, TARJETA)), escena: guardada });
    const fichas = [...host.querySelectorAll<HTMLElement>(".tb-tarj-ficha")];
    expect(fichas.map((f) => f.textContent)).toEqual(["Con el total", "Distrito", "Sexo"]);
    for (const f of fichas) {
      expect(f.tagName).toBe("SPAN");
      expect(f.hasAttribute("tabindex")).toBe(false);
      expect(f.getAttribute("role")).toBeNull();
    }
    expect(fichas.map((f) => f.hasAttribute("data-pulsada"))).toEqual([false, true, false]);
    expect(host.querySelector(".tb-tarj button, .tb-tarj select, .tb-tarj a")).toBeNull();
  });

  it("con acciones (Presentar), una ficha y cerrar avisan a quien monta", () => {
    const hechos: unknown[] = [];
    dibujar({ fuente: fuente(paraDibujar({ estado: "listo" }, TARJETA)), escena: guardada, accionesDeTarjeta: { alFicha: (por, otra) => hechos.push([por, otra]), alCerrar: () => hechos.push("cerrar") } });
    const boton = (t: string) => [...host.querySelectorAll<HTMLButtonElement>(".tb-tarj button")].find((b) => b.textContent === t);
    act(() => boton("Distrito")?.click());
    act(() => boton("Sexo")?.click());
    act(() => host.querySelector<HTMLButtonElement>(".tb-tarj-cerrar")?.click());
    expect(hechos).toEqual([["E_sex", null], "cerrar"]);
  });

  it("con otra respuesta, la ficha del grupo elegido sigue marcada y cambiar de grupo la conserva", () => {
    const t = paraDibujar({ estado: "listo" }, TARJETA);
    const conOtra: TarjetaParaDibujar = { ...t, fichas: { ...t.fichas, otra: "2", otras: [{ codigo: "2", etiqueta: "Empleo informal" }] } };
    const hechos: unknown[] = [];
    dibujar({ fuente: fuente(conOtra), escena: guardada, accionesDeTarjeta: { alFicha: (por, otra) => hechos.push([por, otra]), alCerrar: () => undefined } });
    const ficha = (x: string) => [...host.querySelectorAll<HTMLButtonElement>(".tb-tarj-ficha")].find((b) => b.textContent === x);
    expect(ficha("Distrito")?.getAttribute("aria-pressed")).toBe("true");
    act(() => ficha("Sexo")?.click());
    act(() => ficha("Con el total")?.click());
    expect(hechos).toEqual([["E_sex", "2"], ["total", null]]);
  });

  it("la escena no está lista hasta que la tarjeta cargue o falle (21.7, test 17)", () => {
    const listos: boolean[] = [];
    const alListo = (l: boolean) => listos.push(l);
    dibujar({ fuente: fuente(paraDibujar({ estado: "cargando" }, null)), escena: guardada, alListo });
    expect(listos.at(-1)).toBe(false);
    expect(host.querySelector(".tb-tarj")?.textContent).toContain("Calculando");
    dibujar({ fuente: fuente(paraDibujar({ estado: "error", causa: "La pregunta no tiene respuestas." }, null)), escena: guardada, alListo });
    expect(listos.at(-1)).toBe(true);
    expect(host.querySelector(".tb-tarj")?.textContent).toContain("La pregunta no tiene respuestas.");
    const r = resolverEscena(TABLERO_VIVO, TABLERO_VIVO.recorridos[0], { ...guion, clase: "portada" });
    expect(escenaLista(r, SIN_CARGAS, FICHA_VIVA, { estado: "cargando" })).toBe(false);
    expect(escenaLista(r, SIN_CARGAS, FICHA_VIVA, { estado: "no_publicada" })).toBe(true);
  });

  it("sin archivo o con otro filtro, la tarjeta lo dice y no muestra cifras", () => {
    dibujar({ fuente: fuente(paraDibujar({ estado: "no_publicada" }, null)), escena: guardada });
    expect(host.querySelector(".tb-tarj-cuerpo")?.textContent).toBe("El tablero publicado no trae la tarjeta de diferencias de esta escena.");
    dibujar({ fuente: fuente(paraDibujar({ estado: "no_publicada", causa: "filtro" }, null)), escena: guardada });
    expect(host.querySelector(".tb-tarj-cuerpo")?.textContent).toBe("No disponible con este filtro");
    expect(host.querySelector(".tb-tarj")?.textContent).not.toMatch(/\d/);
  });
});

describe("el ajuste de la escena", () => {
  it("las cifras que llegan en pleno vuelo se ajustan al aterrizar", async () => {
    vi.useFakeTimers();
    let volando = true;
    const previo = Object.getOwnPropertyDescriptor(Element.prototype, "getAnimations");
    Object.defineProperty(Element.prototype, "getAnimations", { configurable: true, value: () => (volando ? [{ playState: "running", cancel: () => undefined, finished: Promise.resolve() }] : []) });
    try {
      dibujar({ fuente: fuente(paraDibujar({ estado: "cargando" }, null)), escena: guardada });
      const ajustes: number[] = [];
      host.querySelector(".tb-esc")?.addEventListener(EVENTO_DE_AJUSTE, () => ajustes.push(1));
      // Llega la tarjeta con los bloques todavía volando: no se ajusta en ese momento.
      dibujar({ fuente: fuente(paraDibujar({ estado: "listo" }, TARJETA)), escena: guardada });
      expect(ajustes).toHaveLength(0);
      await act(async () => vi.advanceTimersByTime(560));
      expect(ajustes).toHaveLength(0);
      volando = false;
      await act(async () => vi.advanceTimersByTime(200));
      expect(ajustes).toHaveLength(1);
    } finally {
      vi.useRealTimers();
      if (previo) Object.defineProperty(Element.prototype, "getAnimations", previo);
      else delete (Element.prototype as Partial<Element>).getAnimations;
    }
  });

  it("una miniatura dentro de un botón parte sus nombres largos: el marco no hereda el texto del botón", () => {
    const hoja = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "escenario.css"), "utf8");
    const marco = /\.tb-esc-marco \{([^}]*)\}/.exec(hoja)?.[1] ?? "";
    expect(marco).toMatch(/white-space: normal;/);
    expect(marco).toMatch(/letter-spacing: normal;/);
  });
});
