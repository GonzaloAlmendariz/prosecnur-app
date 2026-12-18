// @vitest-environment happy-dom
/**
 * Menú de una opción y tarjeta de diferencias en Presentar, montados como en la app (la fuente de escenas real con el
 * resolver del arnés; la tarjeta con una respuesta real del motor como fixture):
 *
 * - El clic (o Intro) en una opción abre su menú: ya no filtra. Filtrar es una acción del menú y sigue pidiendo solo lo
 *   que cambia.
 * - Teclado del menú: flechas, lista con la flecha a la derecha y vuelta con la izquierda.
 * - Esc por capas: el menú, después la tarjeta, después el guion y recién después termina; el foco vuelve a la opción.
 * - Con la tarjeta abierta la escena se reacomoda (columna a la derecha) y "Guardar como escena" la guarda.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { PedidoResolver } from "../../../../api/dashboardTablero";
import type { PedidoDeDiferencias } from "../../../../api/dashboardTableroDiferencias";
import { CASOS, FICHA_VIVA, FUENTE_VIVA, TABLERO_VIVO, crearResolverDelArnes } from "../arnes/vivoDelArnes";
import { useFuenteDeEscenasEnVivo } from "../estado/useCargasEnVivo";
import { olvidarResultados } from "../estado/useResultados";
import { useTableroStore } from "../estado/useTableroStore";
import { useVivoStore } from "../estado/useVivoStore";
import { escenasDelRecorrido } from "../escenas/entradas";
import type { RespuestaResolver, Tablero } from "../modelo/tipos";
import { Presentacion } from "./Presentacion";

const pedidosDeDiferencias: PedidoDeDiferencias[] = [];
vi.mock("../../../../api/dashboardTableroDiferencias", async (original) => {
  const m = await original<typeof import("../../../../api/dashboardTableroDiferencias")>();
  return {
    ...m,
    apiTableroDiferencias: (p: PedidoDeDiferencias) => {
      pedidosDeDiferencias.push(p);
      return Promise.resolve(
        m.normalizarRespuestaDeDiferencias({
          modo: "por", estado: "con_marcas", variable: p.variable, codigo: String(p.codigo), etiqueta: "Empleo formal", por: p.por, etiqueta_por: "Nivel educativo", corte: [], proteccion: "aviso",
          total: { valor: 0.474, base: 1283, estado: "publicable" },
          grupos: [
            { codigo: "1", etiqueta: "Primaria o menos", base: 308, valor: 0.049, estado_celda: "publicable", resto: 0.61, diferencia: -0.561, veredicto: "marcada", direccion: "menor", marca: "▼", motivo: null, motivo_texto: null },
            { codigo: "3", etiqueta: "Superior", base: 387, valor: 0.868, estado_celda: "publicable", resto: 0.303, diferencia: 0.565, veredicto: "marcada", direccion: "mayor", marca: "▲", motivo: null, motivo_texto: null },
          ],
          partes: [], omitidos: [], nota: ["▲▼  Mayor o menor que el resto de los grupos: diferencia significativa y de al menos 10 puntos. Prueba z, p < 0.05 con corrección de Bonferroni."], motivo: null, avisos: [],
        }),
      );
    },
  };
});

// El tablero del arnés con nivel educativo y sexo declarados como cortes (los que ofrece "Comparar por").
const TABLERO: Tablero = { ...TABLERO_VIVO, cortes: { ...TABLERO_VIVO.cortes, variables: ["E_dist", "E_sex", "E_niv"] } };
const recorrido = TABLERO.recorridos[0];
const escenas = escenasDelRecorrido(TABLERO, recorrido);
const iLaboral = escenas.findIndex((e) => e.id === "s-laboral");
const iVivienda = escenas.findIndex((e) => e.id === "s-vivienda");
const delArnes = crearResolverDelArnes(() => TABLERO, 0);
let salio = -1;
let pedidos: PedidoResolver[] = [];
const resolver = (p: PedidoResolver): Promise<RespuestaResolver> => {
  pedidos.push(p);
  return delArnes(p);
};

function EnLaApp({ desde }: { desde: number }) {
  const documento = useTableroStore((s) => s.documento) ?? TABLERO;
  const fuente = useFuenteDeEscenasEnVivo({
    tablero: documento,
    guardado: TABLERO,
    recorrido: documento.recorridos[0],
    estudio: { casos: CASOS, ambito: null, periodo: null },
    ficha: FICHA_VIVA,
    rotulo: (v) => v,
    enunciados: Object.fromEntries(FUENTE_VIVA.variables.map((v) => [v.variable, v.etiqueta])),
    resolver,
  });
  return fuente ? <Presentacion recorrido={documento.recorridos[0]} desde={desde} movimientoReducido escenas={fuente} alSalir={(i) => (salio = i)} /> : null;
}

let host: HTMLDivElement;
let root: Root;
const esperar = async (ms = 20) => act(async () => new Promise((r) => setTimeout(r, ms)));
const asentar = async () => {
  for (let i = 0; i < 8; i += 1) await esperar(15);
};
const tecla = async (key: string, destino: EventTarget = document.activeElement ?? document.body, extra: KeyboardEventInit = {}) => {
  await act(async () => {
    destino.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...extra }));
  });
  await asentar();
};
const capa = () => document.querySelector(".tb-pres-lamina .tb-esc-capa:not(.is-saliendo)") as HTMLElement;
/** La marca de la opción `codigo` en el bloque `bloque` (rótulo, barra y cifra de una fila de barras). */
const marca = (bloque: string, codigo: string) => capa().querySelector<HTMLElement>(`[data-esc-clave$="~${bloque}"] [data-ancla="${codigo}"][data-marca="si"], [data-esc-clave$="~${bloque}"] [data-ancla="${codigo}"] [data-marca="si"]`);
const abrirMenu = async (bloque: string, codigo: string) => {
  const m = marca(bloque, codigo);
  if (!m) throw new Error(`sin marca ${bloque}/${codigo}`);
  m.focus();
  await tecla("Enter", m);
  return m;
};
const menu = () => document.querySelector<HTMLElement>(".tb-menu[role='menu']");
const item = (texto: string) => [...document.querySelectorAll<HTMLElement>(".tb-menu [data-nav]")].find((b) => b.querySelector(".tb-menu-txt")?.textContent === texto);
const fuera = () => [...document.querySelectorAll<HTMLButtonElement>(".tb-pres-ctl button")].some((b) => b.textContent === "Volver a la escena");

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  olvidarResultados();
  salio = -1;
  pedidos = [];
  pedidosDeDiferencias.length = 0;
  useVivoStore.getState().reiniciar();
  useTableroStore.setState({ carga: "listo", documento: TABLERO, guardado: TABLERO, fuente: FUENTE_VIVA, estadoDeGuardado: "guardado" });
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe("el clic en una opción abre su menú", () => {
  it("Intro sobre una opción abre el menú con el foco dentro; no filtra ni pide nada al motor", async () => {
    await act(async () => root.render(<EnLaApp desde={iLaboral} />));
    await asentar();
    const antes = pedidos.length;
    const m = await abrirMenu("b_lab", "1");
    expect(m.getAttribute("aria-haspopup")).toBe("menu");
    expect(menu()?.getAttribute("aria-label")).toBe("Empleo formal");
    expect(menu()?.contains(document.activeElement)).toBe(true);
    expect(pedidos.length).toBe(antes);
    expect(fuera()).toBe(false);
  });

  it("el menú pide el foco ya colocado: un navegador no da el foco a algo oculto", async () => {
    await act(async () => root.render(<EnLaApp desde={iLaboral} />));
    await asentar();
    const ocultos: boolean[] = [];
    const enfocar = vi.spyOn(HTMLElement.prototype, "focus").mockImplementation(function (this: HTMLElement) {
      const m = this.closest<HTMLElement>(".tb-menu");
      if (m) ocultos.push(m.style.visibility === "hidden");
    });
    try {
      await abrirMenu("b_lab", "1");
      expect(ocultos.length).toBeGreaterThan(0);
      expect(ocultos).not.toContain(true);
    } finally {
      enfocar.mockRestore();
    }
  });

  it("filtrar es una acción del menú y sigue pidiendo solo lo que cambia", async () => {
    await act(async () => root.render(<EnLaApp desde={iVivienda} />));
    await asentar();
    await abrirMenu("b_lab", "1");
    const antes = pedidos.length;
    await act(async () => item("Filtrar los demás gráficos")?.click());
    await asentar();
    const ids = pedidos.slice(antes).flatMap((p) => [...(p.bloques ?? []), ...Object.keys(p.consultas ?? {})]);
    expect(ids).toContain("b_viv");
    expect(ids).not.toContain("b_lab");
    expect(menu()).toBeNull();
    expect(fuera()).toBe(true);
  });

  it("teclado del menú: las flechas recorren las acciones, la derecha abre una lista y la izquierda vuelve", async () => {
    await act(async () => root.render(<EnLaApp desde={iLaboral} />));
    await asentar();
    await abrirMenu("b_lab", "1");
    const primero = document.activeElement;
    await tecla("ArrowDown");
    expect(document.activeElement).not.toBe(primero);
    item("Ver la base")?.focus();
    await tecla("ArrowRight");
    expect(menu()?.textContent).toContain("Base del gráfico");
    await tecla("ArrowLeft");
    expect(item("Ver la base")).toBeDefined();
    expect(salio).toBe(-1);
  });
});

describe("tarjeta de diferencias y Esc por capas", () => {
  it("Comparar por abre la tarjeta: la escena se reacomoda, se pide al motor y se puede guardar", async () => {
    await act(async () => root.render(<EnLaApp desde={iLaboral} />));
    await asentar();
    await abrirMenu("b_lab", "1");
    await act(async () => item("Nivel educativo")?.click());
    await asentar();
    expect(pedidosDeDiferencias.at(-1)).toMatchObject({ variable: "L_sit", codigo: "1", por: "E_niv", bloque: "b_lab" });
    const tarjeta = capa().querySelector(".tb-esc-lateral .tb-tarj[role='region']");
    expect(tarjeta?.textContent).toContain("Diferencias por nivel educativo");
    expect(tarjeta?.querySelectorAll("[role='img']")).toHaveLength(2);
    expect([...(tarjeta?.querySelectorAll("[role='img']") ?? [])].map((m) => m.getAttribute("aria-label"))).toEqual(["Menor que el resto", "Mayor que el resto"]);
    // El gráfico deja la columna de texto y toma el ancho que queda, a la izquierda de la tarjeta.
    const slot = capa().querySelector<HTMLElement>('[data-esc-clave$="~b_lab"]');
    const lateral = capa().querySelector<HTMLElement>(".tb-esc-lateral");
    expect(parseFloat(slot?.style.left ?? "0") + parseFloat(slot?.style.width ?? "0")).toBeLessThan(parseFloat(lateral?.style.left ?? "0"));
    expect(capa().querySelector(".tb-esc-columna")).toBeNull();
    const guardar = [...document.querySelectorAll<HTMLButtonElement>(".tb-pres-ctl button")].find((b) => b.getAttribute("aria-label") === "Guardar como escena");
    expect(guardar?.disabled).toBe(false);
  });

  it("cambiar el grupo en la tarjeta pide al motor sin recomponer la escena", async () => {
    await act(async () => root.render(<EnLaApp desde={iLaboral} />));
    await asentar();
    await abrirMenu("b_lab", "1");
    await act(async () => item("Nivel educativo")?.click());
    await asentar();
    const id = capa().querySelector(".tb-esc")?.getAttribute("data-escena");
    const sexo = [...capa().querySelectorAll<HTMLButtonElement>(".tb-tarj-ficha")].find((b) => b.textContent === "Sexo");
    await act(async () => sexo?.click());
    await asentar();
    expect(pedidosDeDiferencias.at(-1)?.por).toBe("E_sex");
    expect(capa().querySelector(".tb-esc")?.getAttribute("data-escena")).toBe(id);
  });

  it("Esc: primero el menú (el foco vuelve a la opción), después la tarjeta, después el guion y recién después termina", async () => {
    await act(async () => root.render(<EnLaApp desde={iLaboral} />));
    await asentar();
    await abrirMenu("b_lab", "1");
    await act(async () => item("Nivel educativo")?.click());
    await asentar();
    // Con la tarjeta abierta, otra vez el menú.
    const m = await abrirMenu("b_lab", "2");
    await tecla("Escape");
    expect(menu()).toBeNull();
    expect(document.activeElement).toBe(m);
    expect(capa().querySelector(".tb-tarj")).not.toBeNull();
    await tecla("Escape", document.body);
    expect(capa().querySelector(".tb-tarj")).toBeNull();
    expect(salio).toBe(-1);
    // La tarjeta era lo único en vivo: Esc ya vuelve a la escena del guion y el siguiente termina.
    expect(fuera()).toBe(false);
    await esperar(720);
    await tecla("Escape", document.body);
    expect(salio).toBe(iLaboral);
  });

  it("un toque fuera del menú lo cierra y no avanza la escena", async () => {
    await act(async () => root.render(<EnLaApp desde={iLaboral} />));
    await asentar();
    await abrirMenu("b_lab", "1");
    const titular = capa().querySelector(".tb-esc-titular") as HTMLElement;
    await act(async () => {
      titular.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    });
    await act(async () => {
      titular.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    });
    await asentar();
    expect(menu()).toBeNull();
    expect(document.querySelector(".tb-pres-cuenta")?.textContent).toBe(`${iLaboral + 1} de ${escenas.length}`);
  });

  it("con el menú abierto las flechas no mueven la presentación", async () => {
    await act(async () => root.render(<EnLaApp desde={iLaboral} />));
    await asentar();
    await abrirMenu("b_lab", "1");
    await tecla("ArrowRight", document.body);
    expect(document.querySelector(".tb-pres-cuenta")?.textContent).toBe(`${iLaboral + 1} de ${escenas.length}`);
  });

  it("el buscador suma Cerrar la tarjeta de diferencias y deja guardarla", async () => {
    await act(async () => root.render(<EnLaApp desde={iLaboral} />));
    await asentar();
    await abrirMenu("b_lab", "1");
    await act(async () => item("Nivel educativo")?.click());
    await asentar();
    await tecla("p", document.body);
    const ops = [...document.querySelectorAll(".tb-vivo-op")].map((o) => o.textContent ?? "");
    expect(ops.some((t) => t.startsWith("Cerrar la tarjeta de diferencias"))).toBe(true);
    expect(ops.find((t) => t.startsWith("Guardar como escena"))).toBe("Guardar como escena");
  });
});
