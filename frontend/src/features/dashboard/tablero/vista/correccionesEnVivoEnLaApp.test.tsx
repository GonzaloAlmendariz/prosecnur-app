// @vitest-environment happy-dom
/**
 * Correcciones de "responder en vivo" tras usarlo en la app con un proyecto real (revisión del 2026-11-23), montado
 * como en la app: la fuente de escenas real con el resolver del arnés.
 *
 * - La rejilla de escenas: Intro y Espacio sobre una miniatura saltan a esa escena y cierran la rejilla; mientras la
 *   rejilla, el mapa del tablero o el buscador están abiertos, las teclas de la presentación no actúan.
 * - Esc por capas: cierra lo abierto (buscador, rejilla, mapa, pregunta de guardar), después deshace un paso y recién
 *   después termina (si no acaba de atenderse otra Esc). Lo decide el estado vigente al pulsar, no el último dibujo (la carrera de la revisión).
 * - Mientras se espera una respuesta, los gráficos que esperan lo dicen y la barra no se aparta.
 * - Un error del motor sin causa conocida dice qué pasó y que la escena sigue como estaba.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { PedidoResolver } from "../../../../api/dashboardTablero";
import { CASOS, FICHA_VIVA, FUENTE_VIVA, TABLERO_VIVO, crearResolverDelArnes } from "../arnes/vivoDelArnes";
import { useFuenteDeEscenasEnVivo } from "../estado/useCargasEnVivo";
import { olvidarResultados } from "../estado/useResultados";
import { useTableroStore } from "../estado/useTableroStore";
import { useVivoStore } from "../estado/useVivoStore";
import { escenasDelRecorrido } from "../escenas/entradas";
import { SIN_VIVO } from "../modelo/consultasEnVivo";
import type { RespuestaResolver } from "../modelo/tipos";
import type { AccionDelBuscador } from "./accionesDelBuscador";
import { BuscadorEnVivo } from "./BuscadorEnVivo";
import { etiquetasQueCaben, Presentacion, vigilarLaBarra } from "./Presentacion";

// Monta la sala entera con su fuente real: con la máquina cargada una prueba pasa de los 5 s por defecto, se corta a
// medias y arrastra a las que siguen (rojo de la pausa del 2026-11-25). Con más tiempo termina y no deja nada pendiente.
vi.setConfig({ testTimeout: 30_000 });

const recorrido = TABLERO_VIVO.recorridos[0];
const escenas = escenasDelRecorrido(TABLERO_VIVO, recorrido);
const iLaboral = escenas.findIndex((e) => e.id === "s-laboral");
const delArnes = crearResolverDelArnes(() => TABLERO_VIVO, 0);
let salio = -1;
let pedidos: PedidoResolver[] = [];
/** El resolver de la prueba: cuenta los pedidos, puede quedarse esperando o fallar como el motor. */
let modo: "normal" | "espera" | "falla" = "normal";
let soltar: (() => void)[] = [];
const resolver = (p: PedidoResolver): Promise<RespuestaResolver> => {
  pedidos.push(p);
  if (modo === "falla") return Promise.reject(Object.assign(new Error("fallo simulado"), { code: "E_INTERNAL" }));
  if (modo === "espera") return new Promise((ok) => soltar.push(() => void delArnes(p).then(ok)));
  return delArnes(p);
};

function EnLaApp({ desde }: { desde: number }) {
  const documento = useTableroStore((s) => s.documento) ?? TABLERO_VIVO;
  const rec = documento.recorridos[0];
  const fuente = useFuenteDeEscenasEnVivo({
    tablero: documento,
    guardado: TABLERO_VIVO,
    recorrido: rec,
    estudio: { casos: CASOS, ambito: null, periodo: null },
    ficha: FICHA_VIVA,
    rotulo: (v) => v,
    enunciados: Object.fromEntries(FUENTE_VIVA.variables.map((v) => [v.variable, v.etiqueta])),
    resolver,
  });
  return fuente ? <Presentacion recorrido={rec} desde={desde} movimientoReducido escenas={fuente} alSalir={(i) => (salio = i)} /> : null;
}

let host: HTMLDivElement;
let root: Root;
const esperar = async (ms = 20) => {
  await act(async () => new Promise((r) => setTimeout(r, ms)));
};
const asentar = async () => {
  for (let i = 0; i < 8; i += 1) await esperar(15);
};
const pulsar = (key: string, destino: EventTarget = document.activeElement ?? document.body): KeyboardEvent => {
  const e = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
  destino.dispatchEvent(e);
  return e;
};
const tecla = async (key: string, destino?: EventTarget) => {
  await act(async () => {
    pulsar(key, destino);
  });
  await asentar();
};
const boton = (nombre: string) => [...document.querySelectorAll<HTMLButtonElement>(".tb-pres-ctl button")].find((b) => (b.getAttribute("aria-label") ?? b.textContent ?? "").trim() === nombre);
const cuenta = () => document.querySelector(".tb-pres-cuenta")?.textContent;
const fuera = () => [...document.querySelectorAll<HTMLButtonElement>(".tb-pres-ctl button")].some((b) => b.textContent === "Volver a la escena");

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  olvidarResultados();
  salio = -1;
  pedidos = [];
  modo = "normal";
  soltar = [];
  useVivoStore.getState().reiniciar();
  useTableroStore.setState({ carga: "listo", documento: TABLERO_VIVO, guardado: TABLERO_VIVO, fuente: FUENTE_VIVA, estadoDeGuardado: "guardado" });
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe("rejilla de escenas con el teclado", () => {
  it("Intro sobre la miniatura enfocada salta a esa escena y cierra la rejilla", async () => {
    await act(async () => root.render(<EnLaApp desde={0} />));
    await asentar();
    await tecla("g", document.body);
    const items = [...document.querySelectorAll<HTMLButtonElement>(".tb-pres-rejilla-escena")];
    items[iLaboral].focus();
    await tecla("Enter", items[iLaboral]);
    expect(document.querySelector(".tb-pres-rejilla")).toBeNull();
    expect(cuenta()).toBe(`${iLaboral + 1} de ${escenas.length}`);
  });

  it("Espacio sobre la miniatura enfocada también salta a ella; no avanza una escena", async () => {
    await act(async () => root.render(<EnLaApp desde={0} />));
    await asentar();
    await tecla("g", document.body);
    const items = [...document.querySelectorAll<HTMLButtonElement>(".tb-pres-rejilla-escena")];
    items[2].focus();
    await tecla(" ", items[2]);
    expect(document.querySelector(".tb-pres-rejilla")).toBeNull();
    expect(cuenta()).toBe(`3 de ${escenas.length}`);
  });

  it("con la rejilla abierta, las flechas no mueven la presentación y Fin no salta a la última", async () => {
    await act(async () => root.render(<EnLaApp desde={1} />));
    await asentar();
    await tecla("g", document.body);
    await tecla("End", document.body);
    await tecla("ArrowRight", document.body);
    expect(cuenta()).toBe(`2 de ${escenas.length}`);
    expect(document.querySelector(".tb-pres-rejilla")).not.toBeNull();
  });

  it("con el mapa del tablero abierto, las flechas no mueven la presentación", async () => {
    await act(async () => root.render(<EnLaApp desde={1} />));
    await asentar();
    await tecla("m", document.body);
    await tecla("ArrowRight", document.body);
    expect(cuenta()).toBe(`2 de ${escenas.length}`);
  });
});

describe("Esc por capas", () => {
  it("con el mapa abierto, Esc cierra el mapa y la presentación sigue", async () => {
    await act(async () => root.render(<EnLaApp desde={iLaboral} />));
    await asentar();
    await tecla("m", document.body);
    expect(document.querySelector(".tb-pres-lamina .tb-esc-plano")).not.toBeNull();
    await tecla("Escape", document.body);
    expect(salio).toBe(-1);
    expect(document.querySelector(".tb-pres-lamina .tb-esc-plano")).toBeNull();
    await esperar(720);
    await tecla("Escape", document.body);
    expect(salio).toBe(iLaboral);
  });

  it("con un filtro en vivo y el mapa abierto: primero el mapa, después el guion, después termina", async () => {
    await act(async () => root.render(<EnLaApp desde={iLaboral} />));
    await asentar();
    useVivoStore.getState().proponer("s-laboral", { filtro: [{ variable: "E_sex", codigo: "2" }], comparar: null, traidos: [] });
    await asentar();
    await tecla("m", document.body);
    await tecla("Escape", document.body);
    expect(fuera()).toBe(true);
    expect(document.querySelector(".tb-pres-lamina .tb-esc-plano")).toBeNull();
    await tecla("Escape", document.body);
    expect(fuera()).toBe(false);
    expect(salio).toBe(-1);
    await esperar(720);
    await tecla("Escape", document.body);
    expect(salio).toBe(iLaboral);
  });

  it("Esc pulsado en el mismo instante en que se elige una respuesta (antes de volver a dibujar) vuelve al guion, no termina", async () => {
    await act(async () => root.render(<EnLaApp desde={iLaboral} />));
    await asentar();
    useVivoStore.getState().proponer("s-laboral", { filtro: [{ variable: "E_sex", codigo: "2" }], comparar: null, traidos: [] });
    await asentar();
    // La respuesta pasa a la vista y, sin dejar a React volver a dibujar, se pulsa Esc dos veces seguidas.
    modo = "espera";
    useVivoStore.getState().proponer("s-laboral", { filtro: [{ variable: "E_sex", codigo: "1" }], comparar: null, traidos: [] });
    const e = pulsar("Escape", document.body);
    expect(e.defaultPrevented).toBe(true);
    expect(salio).toBe(-1);
    await asentar();
    soltar.forEach((f) => f());
    await asentar();
    expect(salio).toBe(-1);
  });

  it("con los atajos abiertos, Esc los cierra antes de terminar", async () => {
    await act(async () => root.render(<EnLaApp desde={1} />));
    await asentar();
    await tecla("?", document.body);
    expect(document.querySelector<HTMLElement>("#tb-pres-atajos")?.hidden).toBe(false);
    await tecla("Escape", document.body);
    expect(salio).toBe(-1);
    expect(document.querySelector<HTMLElement>("#tb-pres-atajos")?.hidden).toBe(true);
  });
});

describe("señal de espera y errores", () => {
  it("mientras se espera la respuesta, los gráficos que esperan lo dicen y la barra no se aparta", async () => {
    await act(async () => root.render(<EnLaApp desde={iLaboral} />));
    await asentar();
    modo = "espera";
    await act(async () => {
      useVivoStore.getState().proponer("s-laboral", { filtro: [{ variable: "E_sex", codigo: "2" }], comparar: null, traidos: [] });
    });
    await esperar(10);
    expect(document.querySelectorAll(".tb-pres-lamina .tb-esc-capa:not(.is-saliendo) .tb-esc-bloque[data-esperando]").length).toBeGreaterThan(0);
    await esperar(3000);
    expect(document.querySelector(".tb-pres")?.classList.contains("is-quieto")).toBe(false);
    soltar.forEach((f) => f());
    await asentar();
    expect(document.querySelectorAll(".tb-pres-lamina .tb-esc-bloque[data-esperando]")).toHaveLength(0);
  });

  it("un error del motor sin causa conocida dice que la escena sigue como estaba", async () => {
    await act(async () => root.render(<EnLaApp desde={iLaboral} />));
    await asentar();
    modo = "falla";
    await act(async () => {
      useVivoStore.getState().proponer("s-laboral", { filtro: [{ variable: "E_sex", codigo: "2" }], comparar: null, traidos: [] });
    });
    await asentar();
    const aviso = document.querySelector(".tb-vivo-aviso")?.textContent ?? "";
    expect(aviso).not.toBe("Esta cifra no se pudo calcular.");
    expect(aviso).toBe("Esta respuesta no se pudo calcular por un error interno. La escena sigue como estaba.");
  });
});

describe("buscador con un grupo entero apagado", () => {
  it("la causa común se dice una vez en el encabezado del grupo y no en cada fila; un grupo mezclado la dice por fila", async () => {
    const tope = "Para comparar quita un filtro: una cifra admite dos preguntas entre filtros y comparación";
    const estado = { tipo: "estado" as const, estado: SIN_VIVO };
    const acciones: AccionDelBuscador[] = [
      { clave: "f1", grupo: "Filtrar", texto: "Sexo: Mujer", causa: null, hecho: estado },
      { clave: "f2", grupo: "Filtrar", texto: "Distrito: Villa Aurora", causa: "Otra causa", hecho: estado },
      { clave: "c1", grupo: "Comparar por", texto: "Nivel educativo", causa: tope, hecho: estado },
      { clave: "c2", grupo: "Comparar por", texto: "Vivienda", causa: tope, hecho: estado },
    ];
    await act(async () => root.render(<BuscadorEnVivo acciones={acciones} alElegir={() => undefined} alCerrar={() => undefined} />));
    const grupos = [...document.querySelectorAll(".tb-vivo-grupo")];
    const comparar = grupos.find((g) => g.firstChild?.textContent === "Comparar por");
    expect(comparar?.querySelector(".tb-vivo-grupo-causa")?.textContent).toBe(tope);
    const filas = [...document.querySelectorAll<HTMLElement>(".tb-vivo-op")];
    const deComparar = filas.filter((o) => o.textContent === "Nivel educativo" || o.textContent === "Vivienda");
    expect(deComparar).toHaveLength(2);
    expect(deComparar.every((o) => o.querySelector(".tb-vivo-op-causa") === null && o.getAttribute("aria-describedby") === comparar?.querySelector(".tb-vivo-grupo-causa")?.id)).toBe(true);
    // Filtrar tiene una fila activa: su encabezado no lleva causa y la apagada dice la suya.
    expect(grupos.find((g) => g.firstChild?.textContent === "Filtrar")?.querySelector(".tb-vivo-grupo-causa")).toBeNull();
    expect(filas.find((o) => o.textContent?.startsWith("Distrito: Villa Aurora"))?.querySelector(".tb-vivo-op-causa")?.textContent).toBe("Otra causa");
  });
});

describe("un clic en una opción pide solo lo que cambia", () => {
  it("el gráfico pulsado no vuelve a pedir sus cifras: solo el otro gráfico va al motor", async () => {
    const iVivienda = escenas.findIndex((e) => e.id === "s-vivienda");
    await act(async () => root.render(<EnLaApp desde={iVivienda} />));
    await asentar();
    const antes = pedidos.length;
    // Clic en "Trabaja en empleo formal" de b_lab: b_viv se filtra; b_lab marca la opción con las cifras que ya tiene.
    useVivoStore.getState().proponer("s-vivienda", { filtro: [{ variable: "L_sit", codigo: "1" }], comparar: null, traidos: [] });
    await asentar();
    const ids = pedidos.slice(antes).flatMap((p) => [...(p.bloques ?? []), ...Object.keys(p.consultas ?? {})]);
    expect(ids).toContain("b_viv");
    expect(ids).not.toContain("b_lab");
    expect(fuera()).toBe(true);
  });
});

describe("la barra conserva sus nombres mientras quepan", () => {
  it("cede los nombres por escalones solo lo necesario: con lugar, ninguno; angosta, primero el expositor y el mapa", () => {
    const ctl = document.createElement("div");
    // Cada escalón aparta un nombre de unos 120 px: con todos, la barra mide 1100 px.
    Object.defineProperty(ctl, "offsetWidth", { configurable: true, get: () => 1100 - 120 * Number(ctl.dataset.cede ?? 0) });
    expect(etiquetasQueCaben(ctl, 1440)).toBe(0);
    expect(ctl.dataset.cede).toBe("0");
    // A 1024 px (con 16 px de aire por lado) basta ceder uno, Vista del expositor; a 900, también Mapa del tablero.
    expect(etiquetasQueCaben(ctl, 1024)).toBe(1);
    expect(etiquetasQueCaben(ctl, 900)).toBe(2);
    expect(etiquetasQueCaben(ctl, 200)).toBe(5);
  });

  it("vuelve a medir cuando los controles fuera del guion entran a la barra por su portal", async () => {
    const raiz = document.createElement("section");
    Object.defineProperty(raiz, "clientWidth", { configurable: true, get: () => 1440 });
    const ctl = document.createElement("div");
    const ranura = document.createElement("span");
    ctl.append(ranura);
    // Con los controles fuera del guion la barra pide 360 px más; cada escalón aparta unos 120 px.
    Object.defineProperty(ctl, "offsetWidth", { configurable: true, get: () => 1100 + (ranura.childNodes.length ? 360 : 0) - 120 * Number(ctl.dataset.cede ?? 0) });
    const dejar = vigilarLaBarra(ctl, raiz);
    etiquetasQueCaben(ctl, 1440);
    expect(ctl.dataset.cede).toBe("0");
    ranura.append(document.createElement("button"));
    await new Promise((ok) => setTimeout(ok, 0));
    expect(ctl.dataset.cede).toBe("1");
    dejar();
  });

  it("la hoja aparta los nombres por orden: con dos escalones, el expositor y el mapa; Escenas y Explorar quedan", () => {
    const hoja = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "presentacion.css"), "utf8");
    expect(hoja).toContain('.tb-pres-ctl[data-cede="2"] .tb-pres-b-txt:is([data-cede="1"], [data-cede="2"])');
    // Ya no hay un corte por ancho de ventana que esconda los nombres fuera del guion aunque quepan.
    expect(hoja).not.toMatch(/\.tb-pres-ctl:has\(\.tb-pres-fuera\) \.tb-pres-b \.tb-pres-b-txt/);
  });
});
