// @vitest-environment happy-dom
/**
 * Tres pendientes del escenario (revisión del 2026-11-23) y el mapa del tablero:
 *
 * 1. "Comparar por" muestra lo que el motor publica: en modo aviso sin `mostrar_casos` las celdas del cruce llegan sin
 *    `n` y con la base de su grupo en `denominador` (paquete real, `escena~e13.json`), y la leyenda la dice siempre;
 *    sin base (paquete anterior) no dice nada. El arnés tiene la forma real.
 * 2. El globo de una llamada no tapa ninguna cifra ni rótulo del gráfico: busca el aire del bloque.
 * 3. En el tablero publicado, un gráfico que el paquete trae pero no con ese filtro dice "Sin datos" con su detalle,
 *    sin título de error.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { ESCENAS_DEL_ARNES, fuenteDelArnes, useCargasDelArnes } from "../arnes/escenasDelArnes";
import type { Resultado } from "../modelo/tipos";
import {
  areaComun,
  candidatosCercanos,
  candidatosDeLlamada,
  candidatosEnElAire,
  dentroDelArea,
  elegirLugarDeLlamada,
  elMasCercano,
  fueraDelArea,
  chocan,
  lugarDeLlamada,
  menosTapado,
  type Caja,
} from "../vista/anclas";
import type { GrupoDeCarga } from "./entradas";
import { Escenario } from "./Escenario";
import type { CargaDeEscena, CargasDeGrupos, FuenteDeEscenas } from "./fuente";
import { planoDePagina } from "./plano";
import { ZONA } from "./reparto";
import { SIN_ESTE_FILTRO } from "./useCargasDeOrigen";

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

const pintar = async (fuente: FuenteDeEscenas, id: string) => {
  const i = ESCENAS_DEL_ARNES.findIndex((e) => e.id === id);
  await act(async () => root.render(<Escenario fuente={fuente} escenas={ESCENAS_DEL_ARNES} indice={i} movimientoReducido quieto />));
};

describe("1. comparar por con la forma real del motor", () => {
  const cruceDelArnes = () => {
    const g: GrupoDeCarga = { clave: "p|c|", pagina: { id: "p", nombre: "", icono: "", base_datos: null, filtro: null, bloques: [{ ...fuenteDelArnes().tablero.paginas[0].bloques[0] }] }, filtro: [], propio: false, comparado: true };
    const carga = useCargasDelArnes([g]).porGrupo[g.clave][g.pagina.bloques[0].id];
    return carga.estado === "listo" ? (carga.resultado as Resultado) : null;
  };

  it("el cruce del arnés llega sin casos por opción y con la base de cada grupo, como el del paquete real", () => {
    const r = cruceDelArnes();
    expect(r?.celdas.length).toBeGreaterThan(0);
    expect(r?.celdas.every((c) => c.n === null && c.denominador !== null)).toBe(true);
  });

  it("la leyenda dice la base de cada grupo sin que nadie la pida; sin base (paquete anterior), no dice nada", async () => {
    const fuente = fuenteDelArnes();
    await pintar(fuente, "comparar");
    const bases = [...host.querySelectorAll(".tb-escala-ley-base")].map((e) => e.textContent ?? "");
    expect(bases.length).toBeGreaterThan(0);
    expect(bases.every((b) => /^\d[\d,]* casos?$/.test(b))).toBe(true);
    const sinBase: FuenteDeEscenas = {
      ...fuente,
      useCargas: (grupos): CargasDeGrupos => {
        const base = useCargasDelArnes(grupos);
        const porGrupo: Record<string, Record<string, CargaDeEscena>> = {};
        for (const [k, v] of Object.entries(base.porGrupo)) {
          porGrupo[k] = Object.fromEntries(
            Object.entries(v).map(([id, c]) => [id, c.estado === "listo" && c.resultado?.cruce ? { ...c, resultado: { ...c.resultado, celdas: c.resultado.celdas.map((x) => ({ ...x, denominador: null })) } } : c]),
          );
        }
        return { ...base, porGrupo };
      },
    };
    await pintar(sinBase, "comparar");
    // Solo el Total dice sus casos: es el gráfico sin comparar, cuya base no cambia.
    const deGrupos = [...host.querySelectorAll(".tb-escala-ley > li:not(.tb-comparado-ley-total)")];
    expect(deGrupos.length).toBeGreaterThan(0);
    expect(deGrupos.some((li) => li.querySelector(".tb-escala-ley-base"))).toBe(false);
    expect(deGrupos.map((li) => li.textContent).join(" ")).not.toMatch(/casos?\b|sin base/);
    // Solo la tabla para el lector de pantalla lo dice.
    expect(host.querySelector(".tb-solo-lector table")?.textContent).toContain("sin base");
  });
});

describe("2. el globo de una llamada no tapa cifras ni rótulos", () => {
  // Geometría de la captura D2 (escena "uno-texto", llamada en la última fila): cinco filas con rótulo, pista y cifra;
  // la columna de la cifra destacada a la derecha.
  const filas = [264, 333, 412, 491, 561];
  const rotulos: Caja[] = filas.map((y) => ({ x: 77, y: y - 9, w: 173, h: 18 }));
  const pistas: Caja[] = filas.map((y) => ({ x: 320, y: y - 8, w: 227, h: 16 }));
  const cifras: Caja[] = filas.map((y) => ({ x: 563, y: y - 9, w: 58, h: 18 }));
  const columna: Caja[] = [
    { x: 824, y: 200, w: 276, h: 90 },
    { x: 824, y: 340, w: 106, h: 20 },
    { x: 824, y: 390, w: 326, h: 50 },
  ];
  const p = { x: 377, y: 561 };
  const w = 285;
  const h = 68;
  const bloque: Caja = { x: 72, y: 230, w: 700, h: 360 };
  const textos = [...rotulos, ...cifras, ...columna];
  const tapaTexto = (c: Caja) => textos.some((t) => areaComun(c, t) > 0);

  it("la colocación anterior (el que menos tapa, todo igual) dejaba el globo sobre una cifra (rojo de la regresión)", () => {
    const fuera: Caja[] = [
      { x: bloque.x + bloque.w - w, y: bloque.y - h - 6, w, h },
      { x: bloque.x + bloque.w - w, y: bloque.y + bloque.h + 6, w, h },
    ];
    const candidatos = [...candidatosCercanos(p.x, p.y, w, h), lugarDeLlamada(p.x, p.y, w, h), ...candidatosDeLlamada(p.x, p.y, w, h), ...fuera];
    const fijos = [...rotulos, ...cifras];
    const malo = (c: Caja) => fueraDelArea(c, ZONA) || fijos.some((o) => chocan(c, o, 2)) || pistas.some((o) => chocan(c, o, 2));
    const antes = elMasCercano(candidatos, p.x, p.y, malo) ?? menosTapado(candidatos.map((c) => dentroDelArea(c, ZONA)), [...fijos, ...pistas], p.x, p.y);
    expect(tapaTexto(antes)).toBe(true);
  });

  it("ahora va al aire del bloque, a la derecha de las cifras, con la línea corta desde el fin de su cifra", () => {
    const candidatos = [
      ...[...candidatosCercanos(p.x, p.y, w, h), lugarDeLlamada(p.x, p.y, w, h), ...candidatosDeLlamada(p.x, p.y, w, h)].map((c) => ({ caja: c, punto: p })),
      ...candidatosEnElAire(p, w, h, { derechaDeCifras: 621, finDeLaCifra: 621, filas: { x: 77, y: 255, w: 544, h: 315 }, bloque }),
    ];
    const elegido = elegirLugarDeLlamada(candidatos, textos, pistas, ZONA);
    expect(tapaTexto(elegido.caja)).toBe(false);
    expect(pistas.some((t) => areaComun(elegido.caja, t) > 0)).toBe(false);
    expect(fueraDelArea(elegido.caja, ZONA)).toBe(false);
    expect(elegido.punto).toEqual({ x: 627, y: 561 });
  });

  it("sin aire libre, prefiere tapar una marca antes que una cifra", () => {
    const candidatos = [
      { caja: { x: 540, y: 552, w: 100, h: 20 }, punto: p },
      { caja: { x: 330, y: 552, w: 100, h: 20 }, punto: p },
    ];
    const elegido = elegirLugarDeLlamada(candidatos, cifras, pistas, ZONA);
    expect(elegido.caja.x).toBe(330);
  });
});

describe("3. el tablero publicado sin ese filtro", () => {
  it("la carga es 'no publicado' por el filtro, no un error", () => {
    expect(SIN_ESTE_FILTRO).toEqual({ estado: "no_publicado", causa: "filtro" });
  });

  it("el bloque dice 'Sin datos' con el detalle 'No disponible con este filtro', sin título de error", async () => {
    const fuente: FuenteDeEscenas = {
      ...fuenteDelArnes(),
      useCargas: (grupos): CargasDeGrupos => ({
        porGrupo: Object.fromEntries(grupos.map((g) => [g.clave, Object.fromEntries(g.pagina.bloques.map((b) => [b.id, SIN_ESTE_FILTRO]))])),
        calculando: false,
      }),
    };
    await pintar(fuente, "dos_lado");
    const vacios = [...host.querySelectorAll(".tb-esc-bloque.is-vacio")];
    expect(vacios.length).toBe(2);
    for (const v of vacios) {
      expect(v.textContent).toContain("Sin datos");
      expect(v.textContent).toContain("No disponible con este filtro");
      expect(v.querySelector("[role='alert'], .tb-estado-error")).toBeNull();
    }
  });
});

describe("mapa del tablero", () => {
  it("un rectángulo por bloque en su lugar de la rejilla; los de la escena encendidos y el principal lleno", () => {
    const pagina = fuenteDelArnes().tablero.paginas[0];
    const plano = planoDePagina(pagina, new Set(["b_barras", "b_dona"]), "b_barras");
    expect(plano.celdas).toHaveLength(pagina.bloques.length);
    const barras = plano.celdas.find((c) => c.id === "b_barras");
    expect(barras).toMatchObject({ x: 0, y: 0, w: 50, encendido: true, principal: true });
    expect(plano.celdas.find((c) => c.id === "b_dona")).toMatchObject({ encendido: true, principal: false });
    expect(plano.celdas.filter((c) => c.encendido)).toHaveLength(2);
    expect(plano.proporcion).toBeGreaterThan(0);
  });
});
