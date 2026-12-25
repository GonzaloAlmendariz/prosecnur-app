// @vitest-environment happy-dom
/**
 * Guardar la tarjeta de diferencias en una escena y presentarla, montado como en la app (la fuente real con el resolver
 * del arnés y la consulta de diferencias con una respuesta con la forma del motor):
 *
 * - "Guardar como escena" escribe `estado.diferencias` completo y la escena guardada muestra la misma tarjeta sin volver
 *   a pedirla; un gráfico traído queda con su id del documento.
 * - Una ficha de la tarjeta guardada lleva al modo en vivo; "Volver al guion" trae la guardada.
 * - El foco va a la tarjeta al abrirla y vuelve a la opción al cerrarla.
 * - La reproducción automática no cuenta hasta que la tarjeta carga o falla.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { PedidoDeDiferencias, RespuestaDeDiferencias } from "../../../../api/dashboardTableroDiferencias";
import { CASOS, FICHA_VIVA, FUENTE_VIVA, TABLERO_VIVO, crearResolverDelArnes } from "../arnes/vivoDelArnes";
import { useFuenteDeEscenasEnVivo } from "../estado/useCargasEnVivo";
import { olvidarResultados } from "../estado/useResultados";
import { CAUSA_SIN_GUARDAR, olvidarTarjetas } from "../estado/useTarjetasDeEscena";
import { useTableroStore } from "../estado/useTableroStore";
import { useVivoStore } from "../estado/useVivoStore";
import { escenaDelPaso } from "../modelo/operacionesDeEscenas";
import type { DiferenciasDeEscena, Escena, Tablero } from "../modelo/tipos";
import { validarEscena } from "../modelo/validarEscena";
import { Presentacion } from "./Presentacion";

// Monta la sala entera con su fuente real: con la máquina cargada una prueba pasa de los 5 s por defecto, se corta a
// medias y arrastra a las que siguen (rojo de la pausa del 2026-11-25). Con más tiempo termina y no deja nada pendiente.
vi.setConfig({ testTimeout: 30_000 });

const pedidos: PedidoDeDiferencias[] = [];
/** Si está puesta, la consulta espera a que la prueba la resuelva. */
let retener: { soltar: (() => void)[] } | null = null;
let falla = false;
vi.mock("../../../../api/dashboardTableroDiferencias", async (original) => {
  const m = await original<typeof import("../../../../api/dashboardTableroDiferencias")>();
  return {
    ...m,
    apiTableroDiferencias: (p: PedidoDeDiferencias) => {
      pedidos.push(p);
      if (falla) return Promise.reject(new m.ErrorDeDiferencias("E_TABLERO_DIFERENCIAS", "La pregunta no tiene respuestas en el corte.", 400, {}));
      const r = m.normalizarRespuestaDeDiferencias({
        modo: p.por === "total" ? "total" : p.otra ? "otra" : "por", estado: "ninguna", variable: p.variable, codigo: String(p.codigo), etiqueta: "Empleo formal", por: p.por, etiqueta_por: p.por, corte: p.corte ?? [], proteccion: "aviso",
        otra: p.otra ?? null, etiqueta_otra: p.otra ? "Empleo informal" : null,
        total: { valor: 0.474, base: 1283, estado: "publicable" },
        grupos: [{ codigo: "1", etiqueta: `Grupo de ${p.por}`, base: 308, valor: 0.049, estado_celda: "publicable", resto: 0.61, diferencia: -0.561, veredicto: "marcada", direccion: "menor", marca: "▼", motivo: null, motivo_texto: null }],
        partes: [], omitidos: [], nota: ["Nota del motor."], motivo: null, avisos: [],
      });
      return retener ? new Promise<RespuestaDeDiferencias>((ok) => retener?.soltar.push(() => ok(r))) : Promise.resolve(r);
    },
  };
});

// El guardado automático queda en curso: sin motor, su petición fallaba al cabo de la pausa y, en una máquina lenta, la
// tarjeta pasaba a "no se pudo guardar" antes de la comprobación. Cada prueba pone a mano el estado que necesita.
vi.mock("../../../../api/dashboardTablero", async (original) => ({
  ...(await original<typeof import("../../../../api/dashboardTablero")>()),
  apiTableroGuardar: () => new Promise<Tablero>(() => undefined),
}));

const BASE: Tablero = { ...TABLERO_VIVO, cortes: { ...TABLERO_VIVO.cortes, variables: ["E_dist", "E_sex", "E_niv"] } };
const D: DiferenciasDeEscena = { bloque: "b_lab", lado: null, variable: "L_sit", codigo: "1", por: "E_niv", otra: null };
/** El tablero con la tarjeta guardada en la escena `id`. */
function conTarjetaEn(id: string, d: DiferenciasDeEscena = D): Tablero {
  const r = BASE.recorridos[0];
  const pasos = r.pasos.map((p) => (p.id === id && p.escena ? { ...p, escena: { ...p.escena, elementos: [], apoyo: "", estado: { ...p.escena.estado, diferencias: d } } } : p));
  return { ...BASE, recorridos: [{ ...r, pasos }] };
}
const indiceDe = (t: Tablero, id: string) => t.recorridos[0].pasos.findIndex((p) => p.id === id);
const iLaboral = indiceDe(BASE, "s-laboral");

const resolver = crearResolverDelArnes(() => BASE, 0);
const rotulo = (v: string) => v;
let guardado: Tablero = BASE;
let salio = -1;

function EnLaApp({ desde }: { desde: number }) {
  const documento = useTableroStore((s) => s.documento) ?? guardado;
  const fuente = useFuenteDeEscenasEnVivo({ tablero: documento, guardado, recorrido: documento.recorridos[0], estudio: { casos: CASOS, ambito: null, periodo: null }, ficha: FICHA_VIVA, rotulo, resolver });
  return fuente ? <Presentacion recorrido={documento.recorridos[0]} desde={desde} movimientoReducido escenas={fuente} alSalir={(i) => (salio = i)} /> : null;
}

let host: HTMLDivElement;
let root: Root;
const esperar = async (ms = 20) => act(async () => new Promise((r) => setTimeout(r, ms)));
const asentar = async () => {
  for (let i = 0; i < 8; i += 1) await esperar(15);
};
const tecla = async (key: string, destino: EventTarget = document.activeElement ?? document.body) => {
  await act(async () => {
    destino.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  });
  await asentar();
};
const capa = () => document.querySelector(".tb-pres-lamina .tb-esc-capa:not(.is-saliendo)") as HTMLElement;
const tarjeta = () => capa().querySelector<HTMLElement>(".tb-esc-lateral .tb-tarj");
const marca = (bloque: string, codigo: string) => capa().querySelector<HTMLElement>(`[data-esc-clave$="~${bloque}"] [data-ancla="${codigo}"][data-marca="si"], [data-esc-clave$="~${bloque}"] [data-ancla="${codigo}"] [data-marca="si"]`);
const abrirMenu = async (bloque: string, codigo: string) => {
  const m = marca(bloque, codigo);
  if (!m) throw new Error(`sin marca ${bloque}/${codigo}`);
  m.focus();
  await tecla("Enter", m);
  return m;
};
const item = (texto: string) => [...document.querySelectorAll<HTMLElement>(".tb-menu [data-nav]")].find((b) => b.querySelector(".tb-menu-txt")?.textContent === texto);
const elegir = async (texto: string) => {
  const x = item(texto);
  if (!x) throw new Error(`sin acción ${texto}`);
  await act(async () => x.click());
  await asentar();
};
const ficha = (texto: string) => [...(tarjeta()?.querySelectorAll<HTMLElement>(".tb-tarj-ficha") ?? [])].find((b) => b.textContent === texto);
const boton = (texto: string) => [...document.querySelectorAll<HTMLButtonElement>(".tb-pres-ctl button")].find((b) => (b.getAttribute("aria-label") ?? b.textContent ?? "").includes(texto));
const pulsar = async (el: HTMLElement | null | undefined) => {
  if (!el) throw new Error("sin control");
  await act(async () => el.click());
  await asentar();
};
const fuera = () => [...document.querySelectorAll<HTMLButtonElement>(".tb-pres-ctl button")].some((b) => b.textContent === "Volver a la escena");
const cuenta = () => document.querySelector(".tb-pres-cuenta")?.textContent;
const guardarEscena = async () => pulsar(boton("Guardar como escena"));
const ultimoPaso = (i: number): Escena => {
  const t = useTableroStore.getState().documento as Tablero;
  return escenaDelPaso(t, t.recorridos[0], t.recorridos[0].pasos[i]);
};

const montar = async (t: Tablero, desde: number) => {
  guardado = t;
  useTableroStore.setState({ carga: "listo", documento: t, guardado: t, fuente: FUENTE_VIVA, estadoDeGuardado: "guardado" });
  await act(async () => root.render(<EnLaApp desde={desde} />));
  await asentar();
};

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  olvidarResultados();
  olvidarTarjetas();
  pedidos.length = 0;
  retener = null;
  falla = false;
  salio = -1;
  useVivoStore.getState().reiniciar();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

describe("guardar la tarjeta de diferencias", () => {
  it("escribe estado.diferencias completo y la escena guardada muestra la misma tarjeta sin volver a pedirla", async () => {
    await montar(BASE, iLaboral);
    await abrirMenu("b_lab", "1");
    await elegir("Nivel educativo");
    const enVivo = tarjeta()?.querySelector(".tb-tarj-filas")?.textContent;
    const antes = pedidos.length;
    await guardarEscena();
    expect(ultimoPaso(iLaboral + 1).estado.diferencias).toEqual(D);
    // Sin columna de texto que dejar vacía al quitar la tarjeta en Armar.
    expect(ultimoPaso(iLaboral + 1)).toMatchObject({ elementos: [], apoyo: "", composicion: "uno-ancho" });
    expect(cuenta()).toBe(`${iLaboral + 2} de ${BASE.recorridos[0].pasos.length + 1}`);
    expect(fuera()).toBe(false);
    expect(tarjeta()?.querySelector(".tb-tarj-filas")?.textContent).toBe(enVivo);
    expect(pedidos.length).toBe(antes);
  });

  it("guarda el grupo y la otra respuesta con que se ve", async () => {
    await montar(BASE, iLaboral);
    await abrirMenu("b_lab", "1");
    await elegir("Con otra respuesta");
    await elegir("Empleo informal");
    await pulsar(ficha("Sexo"));
    await guardarEscena();
    expect(ultimoPaso(iLaboral + 1).estado.diferencias).toEqual({ ...D, por: "E_sex", otra: "2" });
    const t = useTableroStore.getState().documento as Tablero;
    expect(validarEscena(ultimoPaso(iLaboral + 1), t, t.recorridos[0])).toBeNull();
  });

  it("con el gráfico traído, la tarjeta apunta al id que el gráfico toma en el documento y espera a que se guarde", async () => {
    await montar(BASE, iLaboral);
    await abrirMenu("b_lab", "1");
    await elegir("Traer un gráfico");
    await pulsar(document.querySelectorAll<HTMLElement>(".tb-menu [data-nav]")[1]);
    const traido = capa().querySelector<HTMLElement>('[data-esc-clave^="u~envivo_"]');
    const suMarca = traido?.querySelector<HTMLElement>('[data-marca="si"][tabindex]');
    if (!suMarca) throw new Error("sin marca en el traído");
    suMarca.focus();
    await tecla("Enter", suMarca);
    const grupo = document.querySelector<HTMLElement>(".tb-menu .tb-menu-ficha[data-nav], .tb-menu [data-nav]");
    await pulsar(grupo);
    expect(tarjeta()).not.toBeNull();
    await guardarEscena();
    const t = useTableroStore.getState().documento as Tablero;
    const propio = t.recorridos[0].graficos.at(-1);
    expect(ultimoPaso(iLaboral + 1).estado.diferencias?.bloque).toBe(propio?.id);
    // El motor todavía no tiene ese gráfico: la tarjeta espera y no pide nada con un id que no existe.
    expect(pedidos.some((p) => p.bloque === propio?.id)).toBe(false);
    expect(tarjeta()?.textContent).toContain("Calculando");
    await act(async () => useTableroStore.setState({ estadoDeGuardado: "error" }));
    expect(tarjeta()?.textContent).toContain(CAUSA_SIN_GUARDAR);
    // Guardado el documento, se pide por su id.
    guardado = t;
    await act(async () => useTableroStore.setState({ estadoDeGuardado: "guardado", guardado: t, documento: { ...t } }));
    await asentar();
    expect(pedidos.at(-1)?.bloque).toBe(propio?.id);
  });
});

describe("la tarjeta guardada en Presentar", () => {
  it("se ve dentro del guion, con su opción marcada, y se pide con el bloque y el corte de la escena", async () => {
    await montar(conTarjetaEn("s-puerto"), indiceDe(BASE, "s-puerto"));
    expect(fuera()).toBe(false);
    expect(tarjeta()?.textContent).toContain("Grupo de E_niv");
    expect(pedidos).toEqual([{ variable: "L_sit", codigo: "1", por: "E_niv", otra: null, corte: [{ variable: "E_dist", codigo: "3" }], bloque: "b_lab" }]);
  });

  it("una ficha lleva al modo en vivo con ese grupo y Volver al guion trae la guardada", async () => {
    await montar(conTarjetaEn("s-laboral"), iLaboral);
    retener = { soltar: [] };
    await pulsar(ficha("Sexo"));
    expect(fuera()).toBe(true);
    // Mientras llega la nueva, la guardada queda a la vista: la tarjeta no se vacía.
    expect(tarjeta()?.textContent).toContain("Grupo de E_niv");
    expect(tarjeta()?.getAttribute("aria-busy")).toBe("true");
    const soltar = retener.soltar;
    retener = null;
    await act(async () => soltar.forEach((f) => f()));
    await asentar();
    expect(tarjeta()?.textContent).toContain("Grupo de E_sex");
    expect(ficha("Sexo")?.getAttribute("aria-pressed")).toBe("true");
    const antes = pedidos.length;
    await pulsar(boton("Volver a la escena"));
    expect(fuera()).toBe(false);
    expect(tarjeta()?.textContent).toContain("Grupo de E_niv");
    expect(pedidos.length).toBe(antes);
  });

  it("cerrarla es fuera del guion: el gráfico vuelve a su sitio y Volver al guion la trae; Esc la trae y después termina", async () => {
    await montar(conTarjetaEn("s-laboral"), iLaboral);
    await pulsar(tarjeta()?.querySelector<HTMLElement>(".tb-tarj-cerrar"));
    expect(tarjeta()).toBeNull();
    expect(fuera()).toBe(true);
    await tecla("Escape", document.body);
    expect(tarjeta()?.textContent).toContain("Grupo de E_niv");
    expect(salio).toBe(-1);
    await esperar(720);
    await tecla("Escape", document.body);
    expect(salio).toBe(iLaboral);
  });

  it("filtrar en vivo vuelve a pedirla con el filtro; comparar por una pregunta la retira (D1)", async () => {
    const t = conTarjetaEn("s-vivienda");
    await montar(t, indiceDe(BASE, "s-vivienda"));
    await act(async () => {
      useVivoStore.getState().proponer("s-vivienda", { filtro: [{ variable: "E_dist", codigo: "1" }], comparar: null, traidos: [] });
    });
    await asentar();
    expect(pedidos.at(-1)?.corte).toEqual([{ variable: "E_dist", codigo: "1" }]);
    expect(tarjeta()).not.toBeNull();
    await act(async () => {
      useVivoStore.getState().proponer("s-vivienda", { filtro: [], comparar: "E_niv", traidos: [] });
    });
    await asentar();
    expect(tarjeta()).toBeNull();
  });

  it("lo que falla dice su causa y no deja la escena esperando", async () => {
    falla = true;
    await montar(conTarjetaEn("s-laboral"), iLaboral);
    expect(tarjeta()?.textContent).toContain("La pregunta no tiene respuestas en el corte.");
  });
});

describe("foco de la tarjeta", () => {
  it("al abrirla va a la ficha del grupo elegido y al cerrarla vuelve a la opción", async () => {
    await montar(BASE, iLaboral);
    const m = await abrirMenu("b_lab", "1");
    await elegir("Nivel educativo");
    expect(document.activeElement).toBe(ficha("Nivel educativo"));
    await pulsar(tarjeta()?.querySelector<HTMLElement>(".tb-tarj-cerrar"));
    expect(document.activeElement).toBe(m);
  });

  it("en la guardada, cerrarla lleva el foco a la opción comparada en su gráfico", async () => {
    await montar(conTarjetaEn("s-laboral"), iLaboral);
    await pulsar(tarjeta()?.querySelector<HTMLElement>(".tb-tarj-cerrar"));
    expect(document.activeElement).not.toBe(document.body);
    expect(document.activeElement?.closest("[data-ancla]")?.getAttribute("data-ancla")).toBe("1");
  });
});

describe("reproducción automática", () => {
  it("no cuenta hasta que la tarjeta llega", async () => {
    const t = conTarjetaEn("s-laboral");
    const r = t.recorridos[0];
    const pasos = r.pasos.map((p) => (p.id === "s-laboral" && p.escena ? { ...p, duracion: 1, escena: { ...p.escena, movimiento: { ...p.escena.movimiento, segundos: 1 } } } : p));
    retener = { soltar: [] };
    await montar({ ...t, recorridos: [{ ...r, pasos }] }, iLaboral);
    await tecla("a", document.body);
    await esperar(1500);
    expect(cuenta()).toBe(`${iLaboral + 1} de ${pasos.length}`);
    expect(document.querySelector(".tb-pres-auto")).toBeNull();
    const soltar = retener.soltar;
    retener = null;
    await act(async () => soltar.forEach((f) => f()));
    await esperar(400);
    expect(cuenta()).toBe(`${iLaboral + 1} de ${pasos.length}`);
    await esperar(1400);
    expect(cuenta()).toBe(`${iLaboral + 2} de ${pasos.length}`);
  });
});
