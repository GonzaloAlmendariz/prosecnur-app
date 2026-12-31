// @vitest-environment happy-dom
/**
 * Gráfico en foco en Presentar, montado como en la app (la fuente de escenas real con el resolver del arnés): el botón
 * "Foco" y la tecla Z, la repisa, el hilo de pasos, atrás, rehacer, retomar y volver al guion, los punteros, la pantalla en
 * negro, los números, la barra de ancho estable y lo que se limpia al terminar.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { PedidoResolver } from "../../../../api/dashboardTablero";
import { CASOS, FICHA_VIVA, FUENTE_VIVA, TABLERO_VIVO, crearResolverDelArnes } from "../arnes/vivoDelArnes";
import { useFuenteDeEscenasEnVivo } from "../estado/useCargasEnVivo";
import { useLimpiarLoEnVivo } from "../estado/useLimpiarLoEnVivo";
import { olvidarResultados } from "../estado/useResultados";
import { useTableroStore } from "../estado/useTableroStore";
import { hiloDe, useVivoStore } from "../estado/useVivoStore";
import { escenasDelRecorrido } from "../escenas/entradas";
import { indiceDeEscenas, pasoDeEscena } from "../modelo/escenas";
import { SIN_VIVO } from "../modelo/consultasEnVivo";
import type { RespuestaResolver, Tablero } from "../modelo/tipos";
import { cerrarHerramientas, darLugarALaSala, deLaEsfera, herramientas, nombreDe, nombres } from "./esfera/pruebaDeLaEsfera";
import { SIN_GRAFICO_EN_FOCO } from "./EscenarioConVivo";
import { etiquetasQueCaben, Presentacion } from "./Presentacion";

// Monta la sala entera con su fuente real: con la máquina cargada una prueba pasa de los 5 s por defecto, se corta a
// medias y arrastra a las que siguen (rojo de la pausa del 2026-11-25). Con más tiempo termina y no deja nada pendiente.
vi.setConfig({ testTimeout: 30_000 });

const TABLERO: Tablero = { ...TABLERO_VIVO, cortes: { ...TABLERO_VIVO.cortes, variables: ["E_dist", "E_sex", "E_niv"] } };
const recorrido = TABLERO.recorridos[0];
const escenas = escenasDelRecorrido(TABLERO, recorrido);
const i = (id: string) => escenas.findIndex((e) => e.id === id);
const delArnes = crearResolverDelArnes(() => TABLERO, 0);
let salio = -1;
let pedidos: PedidoResolver[] = [];
/** Con una compuerta puesta, los pedidos con corte esperan a que se abra. */
let compuerta: Promise<void> | null = null;
const resolver = async (p: PedidoResolver): Promise<RespuestaResolver> => {
  pedidos.push(p);
  if (compuerta && p.corte?.length) await compuerta;
  return delArnes(p);
};

function EnLaApp({ desde, presentando = true, explorar }: { desde: number; presentando?: boolean; explorar?: (n: number) => void }) {
  const documento = useTableroStore((s) => s.documento) ?? TABLERO;
  useLimpiarLoEnVivo(presentando);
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
  return fuente && presentando ? <Presentacion recorrido={documento.recorridos[0]} desde={desde} movimientoReducido escenas={fuente} alSalir={(n) => (salio = n)} notaDe={() => "Nota"} alExplorar={explorar ?? (() => undefined)} /> : null;
}

let host: HTMLDivElement;
let root: Root;
const esperar = async (ms = 20) => act(async () => new Promise((r) => setTimeout(r, ms)));
const asentar = async () => {
  for (let k = 0; k < 8; k += 1) await esperar(15);
};
const montar = async (desde: number, presentando = true) => {
  await act(async () => root.render(<EnLaApp desde={desde} presentando={presentando} />));
  await asentar();
};
const tecla = async (key: string, destino: EventTarget = document.body, extra: KeyboardEventInit = {}) => {
  await act(async () => {
    destino.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...extra }));
  });
  await asentar();
};
const pulsar = async (el: HTMLElement | null | undefined) => {
  if (!el) throw new Error("no está");
  await act(async () => el.click());
  await asentar();
};
const capa = () => document.querySelector(".tb-pres-lamina .tb-esc-capa:not(.is-saliendo)") as HTMLElement;
const boton = (nombre: string) => [...document.querySelectorAll<HTMLButtonElement>(".tb-pres-ctl button")].find((b) => (b.getAttribute("aria-label") ?? b.textContent ?? "").trim() === nombre);
const botonFoco = (clave: string) => capa().querySelector<HTMLButtonElement>(`[data-esc-clave="${clave}"] .tb-esc-foco`);
const titulo = () => capa().querySelector(".tb-esc-foco-titulo")?.textContent ?? null;
const titular = () => capa().querySelector(".tb-esc-titular")?.textContent ?? null;
const hilo = () => [...capa().querySelectorAll(".tb-esc-hilo-paso")].map((p) => p.textContent);
const repisa = () => [...capa().querySelectorAll(".tb-esc-rep-foco")].map((p) => p.textContent);
const cuenta = () => document.querySelector(".tb-pres-cuenta")?.textContent;
const claves = () => [...capa().querySelectorAll<HTMLElement>(".tb-esc-bloque")].map((b) => b.dataset.escClave);
const idsPedidos = (desde = 0) => pedidos.slice(desde).flatMap((p) => [...(p.bloques ?? []), ...Object.keys(p.consultas ?? {})]);

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  olvidarResultados();
  salio = -1;
  pedidos = [];
  compuerta = null;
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

describe("entrar en foco y salir", () => {
  it("el botón Foco deja a la vista un gráfico, los demás en la repisa, sin pedir cifras", async () => {
    await montar(i("s-vivienda"));
    const antes = pedidos.length;
    await pulsar(botonFoco("u~b_lab"));
    expect(claves()).toEqual(["u~b_lab"]);
    expect(titulo()).toBe("Situación laboral");
    expect(hilo()).toEqual([`Escena ${i("s-vivienda") + 1}`, "Situación laboral"]);
    expect(repisa()).toEqual(["Vivienda"]);
    expect(capa().querySelector(".tb-esc")?.getAttribute("data-disposicion")).toBe("foco");
    expect(capa().querySelector("[data-esc-clave='u~b_lab'] .tb-esc-rot")?.textContent).toBe(FUENTE_VIVA.variables.find((v) => v.variable === "L_sit")?.etiqueta);
    expect(pedidos.length).toBe(antes);
    // Con el gráfico ya en foco, su botón no está; el foco del teclado queda en el hilo.
    expect(botonFoco("u~b_lab")).toBeNull();
  });

  it("una pieza de la repisa cambia de gráfico; es un paso más y atrás lo deshace", async () => {
    await montar(i("s-vivienda"));
    await pulsar(botonFoco("u~b_lab"));
    await pulsar(capa().querySelector<HTMLElement>(".tb-esc-rep-foco"));
    expect(titulo()).toBe("Vivienda");
    expect(repisa()).toEqual(["Situación laboral"]);
    expect(hilo()).toHaveLength(3);
    await pulsar(boton("Atrás"));
    expect(titulo()).toBe("Situación laboral");
    await pulsar(boton("Rehacer"));
    expect(titulo()).toBe("Vivienda");
    // Un paso del hilo se alcanza directo.
    await pulsar([...capa().querySelectorAll<HTMLElement>(".tb-esc-hilo-paso")][1]);
    expect(titulo()).toBe("Situación laboral");
  });

  it("Z entra al gráfico enfocado o al primero y sale a la escena", async () => {
    await montar(i("s-vivienda"));
    await tecla("z");
    expect(claves()).toEqual(["u~b_viv"]);
    await tecla("z");
    expect(titulo()).toBeNull();
    const marca = capa().querySelector<HTMLElement>('[data-esc-clave="u~b_lab"] [data-marca="si"][tabindex]');
    marca?.focus();
    await tecla("z", marca ?? document.body);
    expect(claves()).toEqual(["u~b_lab"]);
  });

  it("con 1, 2 y 3 gráficos y en la vista general; una portada no tiene foco", async () => {
    for (const [id, n] of [["s-laboral", 0], ["s-vivienda", 1], ["s-confianza", 2], ["s-pagina", 1]] as const) {
      await montar(i(id));
      await tecla("z");
      expect(claves(), id).toHaveLength(1);
      expect(repisa(), id).toHaveLength(n);
      act(() => root.unmount());
      useVivoStore.getState().reiniciar();
      root = createRoot(host);
    }
    await montar(0);
    await tecla("z");
    expect(titulo()).toBeNull();
    expect(document.querySelector(".tb-vivo-aviso")?.textContent).toBe(SIN_GRAFICO_EN_FOCO);
  });

  it("el menú de una opción ofrece Foco en la escena y no dentro del foco", async () => {
    await montar(i("s-vivienda"));
    const abrir = async () => {
      const m = capa().querySelector<HTMLElement>('[data-esc-clave="u~b_lab"] [data-marca="si"][tabindex]');
      m?.focus();
      await tecla("Enter", m ?? document.body);
    };
    const item = (t: string) => [...document.querySelectorAll<HTMLElement>(".tb-menu [data-nav]")].find((b) => b.querySelector(".tb-menu-txt")?.textContent === t);
    await abrir();
    await pulsar(item("Foco"));
    expect(claves()).toEqual(["u~b_lab"]);
    await abrir();
    expect(item("Foco")).toBeUndefined();
    // Filtrar los demás trae el otro gráfico, filtrado por esa opción: la relación.
    await pulsar(item("Filtrar los demás gráficos"));
    expect(claves()).toEqual(["u~b_lab", "u~b_viv"]);
    expect(titulo()).toBe('Vivienda, entre quienes respondieron "Empleo formal" en Situación laboral');
  });
});

describe("hilo, guion y retomar", () => {
  it("adelante vuelve al guion; otra vez, pasa de escena; al regresar se ve el guion y Retomar devuelve el paso", async () => {
    await montar(i("s-vivienda"));
    const guion = titular();
    await tecla("z");
    await tecla("ArrowDown");
    expect(titulo()).toBe("Situación laboral");
    await tecla("PageDown");
    expect(titular()).toBe(guion);
    expect(cuenta()).toBe(`${i("s-vivienda") + 1} de ${escenas.length}`);
    await tecla("PageDown");
    expect(cuenta()).toBe(`${i("s-vivienda") + 2} de ${escenas.length}`);
    await tecla("PageUp");
    expect(titular()).toBe(guion);
    await pulsar(boton("Retomar lo explorado"));
    expect(titulo()).toBe("Situación laboral");
    expect(hilo()).toHaveLength(3);
  });

  it("Retroceso deshace un paso y, en el guion, va a la escena anterior", async () => {
    await montar(i("s-vivienda"));
    await tecla("z");
    await tecla("Backspace");
    expect(titulo()).toBeNull();
    expect(cuenta()).toBe(`${i("s-vivienda") + 1} de ${escenas.length}`);
    await tecla("Backspace");
    expect(cuenta()).toBe(`${i("s-vivienda")} de ${escenas.length}`);
  });

  it("Esc deshace un paso y solo en el guion termina, no si acaba de atenderse otra", async () => {
    await montar(i("s-vivienda"));
    await tecla("z");
    await tecla("ArrowDown");
    await tecla("Escape");
    expect(titulo()).toBe("Vivienda");
    await tecla("Escape");
    expect(titulo()).toBeNull();
    await tecla("Escape");
    expect(salio).toBe(-1);
    await esperar(760);
    await tecla("Escape", document.body, { repeat: true });
    expect(salio).toBe(-1);
    await esperar(760);
    await tecla("Escape");
    expect(salio).toBe(i("s-vivienda"));
  });

  it("Cmd Z deshace, con Mayús rehace y en el guion retoma", async () => {
    await montar(i("s-vivienda"));
    await tecla("z");
    await tecla("z", document.body, { metaKey: true });
    expect(titulo()).toBeNull();
    await tecla("z", document.body, { metaKey: true });
    expect(titulo()).toBe("Vivienda");
    await tecla("Backspace");
    await tecla("Z", document.body, { ctrlKey: true, shiftKey: true });
    expect(titulo()).toBe("Vivienda");
  });

  it("guardar un foco crea una escena de un gráfico; el documento no gana claves nuevas", async () => {
    await montar(i("s-vivienda"));
    await pulsar(botonFoco("u~b_lab"));
    await pulsar(boton("Guardar como escena"));
    const doc = useTableroStore.getState().documento as Tablero;
    expect(doc.recorridos[0].pasos).toHaveLength(recorrido.pasos.length + 1);
    expect(doc.recorridos[0].pasos[i("s-vivienda") + 1].escena).toMatchObject({ composicion: "uno-ancho", titular: "Situación laboral" });
    expect(cuenta()).toBe(`${i("s-vivienda") + 2} de ${escenas.length + 1}`);
  });

  it("terminar olvida los hilos y otra presentación empieza limpia; desmontar para explorar los conserva", async () => {
    await montar(i("s-vivienda"));
    await tecla("z");
    expect(hiloDe(useVivoStore.getState(), "s-vivienda").pasos).toHaveLength(2);
    // Explorar desmonta la sección y volver la monta ya presentando: mismo paso.
    act(() => root.unmount());
    root = createRoot(host);
    await montar(i("s-vivienda"));
    expect(titulo()).toBe("Vivienda");
    // Terminar: la sección sigue montada y deja de presentar.
    await montar(i("s-vivienda"), false);
    expect(hiloDe(useVivoStore.getState(), "s-vivienda").pasos).toHaveLength(1);
    await montar(i("s-vivienda"));
    expect(titulo()).toBeNull();
    expect(boton("Retomar lo explorado")?.disabled).toBe(true);
  });
});

describe("protección y teclado", () => {
  it("B pone la pantalla en negro; cualquier tecla la quita y no hace otra cosa", async () => {
    await montar(1);
    await tecla("b");
    expect(document.querySelector(".tb-pres-negro")).not.toBeNull();
    await tecla("ArrowRight");
    expect(document.querySelector(".tb-pres-negro")).toBeNull();
    expect(cuenta()).toBe(`2 de ${escenas.length}`);
  });

  it("un número e Intro llevan a esa escena, también con un botón enfocado", async () => {
    await montar(1);
    boton("Preguntar")?.focus();
    await tecla("1", document.activeElement as HTMLElement);
    await tecla("0", document.activeElement as HTMLElement);
    await tecla("Enter", document.activeElement as HTMLElement);
    expect(cuenta()).toBe(`10 de ${escenas.length}`);
  });

  it("la barra tiene los mismos botones en todo nivel, con la X al final", async () => {
    await montar(i("s-vivienda"));
    const n = () => [...document.querySelectorAll(".tb-pres-ctl button")].length;
    const ultimo = () => [...document.querySelectorAll(".tb-pres-ctl button")].at(-1)?.getAttribute("aria-label");
    const enGuion = n();
    expect(ultimo()).toBe("Terminar la presentación");
    expect(boton("Retomar lo explorado")?.disabled).toBe(true);
    await tecla("z");
    expect(n()).toBe(enGuion);
    expect(ultimo()).toBe("Terminar la presentación");
  });

  it("la barra de la sala también cede sus nombres, aunque su caja tenga tope y lo demás se salga", async () => {
    // A 1024 px la barra topada medía 1000 px y sus botones, 1035: la X quedaba fuera de la ventana.
    const ctl = document.createElement("div");
    Object.defineProperty(ctl, "offsetWidth", { configurable: true, get: () => 980 });
    Object.defineProperty(ctl, "scrollWidth", { configurable: true, get: () => 1100 - 120 * Number(ctl.dataset.cede ?? 0) });
    expect(etiquetasQueCaben(ctl, 1024)).toBe(1);
    await montar(i("s-vivienda"));
    const sala = document.querySelector<HTMLElement>(".tb-pres-ctl.is-sala");
    // Medida como la de Presentar (aquí sin ancho, así que cede todo): sin esa medida no tenía escalón.
    expect(sala?.dataset.cede).toMatch(/^[0-5]$/);
    expect([...(sala?.querySelectorAll<HTMLElement>(".tb-pres-b-txt") ?? [])].map((t) => `${t.textContent}:${t.dataset.cede}`)).toEqual(["Escenas:2", "Preguntar:4", "Respuestas:1", "Guardar:5", "Más:3"]);
  });

  it("Más: lo que no aplica en foco se ve apagado con su causa", async () => {
    await montar(i("s-vivienda"));
    await tecla("z");
    await pulsar(boton("Más"));
    const items = [...document.querySelectorAll<HTMLElement>(".tb-sala-mas [data-nav]")];
    // La pantalla en negro y dónde van los controles pasaron al engranaje de ajustes (indicación del dueño, 2026-11-25).
    expect(items.map((x) => x.querySelector(".tb-menu-txt")?.firstChild?.textContent)).toEqual(["Explorar el tablero", "Mapa del tablero", "Vista del expositor", "Avance automático", "Puntero láser", "Reflector"]);
    expect(items.filter((x) => x.getAttribute("aria-disabled")).map((x) => x.querySelector(".tb-sala-causa")?.textContent)).toEqual(["Solo con la escena completa.", "Solo en el guion."]);
    expect(document.activeElement).toBe(items[0]);
    await tecla("Escape", items[0]);
    expect(document.querySelector(".tb-sala-mas")).toBeNull();
    expect(titulo()).toBe("Vivienda");
  });

  it("Ajustes: un engranaje con los controles, el tema, la pantalla en negro y los atajos; Esc vuelve a él", async () => {
    await montar(i("s-vivienda"));
    expect(boton("Atajos de teclado")).toBeUndefined();
    const engranaje = boton("Ajustes");
    await pulsar(engranaje);
    expect(engranaje?.getAttribute("aria-expanded")).toBe("true");
    expect(document.querySelector(".tb-sala-mas")).toBeNull();
    const menu = document.querySelector<HTMLElement>('.tb-sala-ajustes[role="menu"]');
    expect(menu?.getAttribute("aria-label")).toBe("Ajustes");
    const grupos = [...(menu?.querySelectorAll<HTMLElement>(".tb-menu-grupo") ?? [])].map((g) => ({
      rotulo: g.querySelector(".tb-menu-rotulo")?.textContent ?? null,
      items: [...g.querySelectorAll<HTMLElement>("[data-nav]")].map((x) => `${x.querySelector(".tb-menu-txt")?.firstChild?.textContent}:${x.getAttribute("role")}:${x.getAttribute("aria-checked") ?? "-"}`),
    }));
    expect(grupos).toEqual([
      { rotulo: "Controles", items: ["En barra:menuitemradio:true", "En un botón de esquina:menuitemradio:false"] },
      { rotulo: "Tema", items: ["Del recorrido:menuitemradio:true", "Claro:menuitemradio:false", "Oscuro:menuitemradio:false"] },
      { rotulo: null, items: ["Pantalla en negro:menuitem:-", "Atajos de teclado:menuitemcheckbox:false"] },
    ]);
    const primero = menu?.querySelector<HTMLElement>("[data-nav]");
    expect(document.activeElement).toBe(primero);
    await tecla("Escape", primero ?? document.body);
    expect(document.querySelector(".tb-sala-ajustes")).toBeNull();
    expect(document.activeElement).toBe(engranaje);
    // Atajos de teclado, desde el engranaje.
    await pulsar(engranaje);
    await pulsar([...document.querySelectorAll<HTMLElement>(".tb-sala-ajustes [data-nav]")].find((x) => x.textContent?.includes("Atajos de teclado")));
    expect(document.querySelector<HTMLElement>("#tb-pres-atajos")?.hidden).toBe(false);
  });
});

describe("punteros", () => {
  const conCaja = (el: Element, left: number, top: number, width: number, height: number) => {
    el.getBoundingClientRect = () => ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) });
  };
  const ubicar = () => {
    capa().querySelectorAll<HTMLElement>(".tb-esc-bloque").forEach((s, k) => {
      conCaja(s, 100 + k * 500, 200, 400, 300);
      s.querySelectorAll(".tb-lam-bloque > *").forEach((a) => conCaja(a, 100 + k * 500, 220, 400, 200));
    });
  };
  const puntero = (tipo: string, el: Element, x: number, y: number, id = 1) => el.dispatchEvent(new PointerEvent(tipo, { bubbles: true, cancelable: true, button: 0, pointerId: id, pointerType: "touch", clientX: x, clientY: y }));
  const tocar = async (el: Element, x: number, y: number) => {
    await esperar(400);
    await act(async () => {
      puntero("pointerdown", el, x, y);
      puntero("pointerup", el, x, y);
    });
    await asentar();
  };
  const deslizar = async (el: Element, x1: number, y1: number, x2: number, y2: number) => {
    await act(async () => {
      puntero("pointerdown", el, x1, y1);
      puntero("pointermove", el, x2, y2);
      puntero("pointerup", el, x2, y2);
    });
    await asentar();
  };
  const marco = () => document.querySelector(".tb-pres-lamina .tb-esc-marco") as HTMLElement;

  it("tocar el cuerpo pone en foco; tocar lo libre avanza en el guion y no fuera de él", async () => {
    await montar(i("s-vivienda"));
    ubicar();
    await tocar(capa().querySelectorAll(".tb-lam-bloque")[1], 700, 300);
    expect(titulo()).toBe("Situación laboral");
    await tocar(marco(), 20, 20);
    expect(titulo()).toBe("Situación laboral");
    expect(cuenta()).toBe(`${i("s-vivienda") + 1} de ${escenas.length}`);
    await tecla("v");
    await tocar(marco(), 20, 20);
    expect(cuenta()).toBe(`${i("s-vivienda") + 2} de ${escenas.length}`);
  });

  it("doble toque en el cuerpo del gráfico en foco vuelve a la escena completa", async () => {
    await montar(i("s-vivienda"));
    await tecla("z");
    ubicar();
    const cuerpo = capa().querySelector(".tb-lam-bloque") as HTMLElement;
    await tocar(cuerpo, 480, 415);
    expect(titulo()).toBe("Vivienda");
    await act(async () => {
      for (let k = 0; k < 2; k += 1) {
        puntero("pointerdown", cuerpo, 480, 415);
        puntero("pointerup", cuerpo, 480, 415);
      }
    });
    await asentar();
    expect(titulo()).toBeNull();
  });

  it("deslizar pasa de escena en el guion y de gráfico en foco; hacia abajo deshace un paso", async () => {
    await montar(i("s-vivienda"));
    await tecla("z");
    await deslizar(marco(), 500, 300, 400, 300);
    expect(titulo()).toBe("Situación laboral");
    await deslizar(marco(), 500, 300, 400, 300);
    expect(titulo()).toBe("Situación laboral");
    await deslizar(marco(), 500, 300, 500, 400);
    expect(titulo()).toBe("Vivienda");
    await deslizar(marco(), 500, 300, 500, 400);
    expect(titulo()).toBeNull();
    await deslizar(marco(), 500, 300, 400, 300);
    expect(cuenta()).toBe(`${i("s-vivienda") + 2} de ${escenas.length}`);
  });

  it("la misma opción se abre también la segunda vez que se toca, sin puntero encima", async () => {
    await montar(i("s-laboral"));
    const m = capa().querySelector<HTMLElement>('[data-marca="si"][data-ancla="1"]') as HTMLElement;
    const dentro = m.querySelector(".tb-barra-rot") as HTMLElement;
    for (let vez = 0; vez < 2; vez += 1) {
      await tocar(dentro, 120, 250);
      expect(document.querySelector(".tb-menu")?.getAttribute("aria-label"), `vez ${vez + 1}`).toBe("Empleo formal");
      await tecla("Escape", document.querySelector(".tb-menu") as HTMLElement);
      expect(document.querySelector(".tb-menu")).toBeNull();
      m.blur();
    }
  });

  it("la opción es la de la marca pulsada, aunque el puntero o el teclado estén en otra", async () => {
    await montar(i("s-laboral"));
    const marca = (c: string) => capa().querySelector<HTMLElement>(`[data-marca="si"][data-ancla="${c}"]`) as HTMLElement;
    await act(async () => marca("1").focus());
    await act(async () => marca("2").dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 })));
    await asentar();
    expect(document.querySelector(".tb-menu")?.getAttribute("aria-label")).toBe(FUENTE_VIVA.variables.find((v) => v.variable === "L_sit")?.opciones[1].etiqueta);
  });

  it("un toque que cierra el menú no hace nada más", async () => {
    await montar(i("s-laboral"));
    const dentro = capa().querySelector<HTMLElement>('[data-marca="si"][data-ancla="1"] .tb-barra-rot') as HTMLElement;
    await tocar(dentro, 120, 250);
    expect(document.querySelector(".tb-menu")).not.toBeNull();
    await tocar(marco(), 20, 20);
    expect(document.querySelector(".tb-menu")).toBeNull();
    expect(cuenta()).toBe(`${i("s-laboral") + 1} de ${escenas.length}`);
  });

  it("con la pantalla en negro, el toque la quita y no avanza", async () => {
    await montar(i("s-laboral"));
    await tecla("b");
    await tocar(document.querySelector(".tb-pres-negro") as HTMLElement, 20, 20);
    expect(document.querySelector(".tb-pres-negro")).toBeNull();
    expect(cuenta()).toBe(`${i("s-laboral") + 1} de ${escenas.length}`);
  });

  it("pellizcar abre el foco y lo cierra", async () => {
    await montar(i("s-vivienda"));
    const pellizcar = async (a: number, b: number) => {
      await act(async () => {
        puntero("pointerdown", marco(), 300, 300, 1);
        puntero("pointerdown", marco(), 300 + a, 300, 2);
        puntero("pointermove", marco(), 300 + b, 300, 2);
        puntero("pointerup", marco(), 300, 300, 1);
        puntero("pointerup", marco(), 300 + b, 300, 2);
      });
      await asentar();
    };
    await pellizcar(100, 140);
    expect(titulo()).toBe("Vivienda");
    await pellizcar(140, 100);
    expect(titulo()).toBeNull();
  });
});

describe("revisión del 2026-11-24", () => {
  /** Los filtros puestos, como los ofrece Filtro en la esfera (para cambiarlos o quitarlos). */
  const filtrosPuestos = async () => {
    await deLaEsfera("Filtro");
    const l = nombres().filter((n) => n.includes(": "));
    await cerrarHerramientas();
    return l;
  };
  /** La línea de estado bajo el título: lo puesto que el hilo y el título no dicen. */
  const estado = () => [...capa().querySelectorAll(".tb-esc-foco-estado > span")].map((x) => x.textContent);
  const poner = async (estado: Parameters<ReturnType<typeof useVivoStore.getState>["proponer"]>[1], clave: string) => {
    await act(async () => useVivoStore.getState().proponer("s-vivienda", estado, { disposicion: { tipo: "foco", clave } }));
    await asentar();
  };
  const tocarConClic = async (el: Element) => {
    await esperar(400);
    await act(async () => {
      for (const t of ["pointerdown", "pointerup"]) el.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, button: 0, pointerId: 1, pointerType: "touch", clientX: 20, clientY: 20 }));
      el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, clientX: 20, clientY: 20, detail: 1 }));
    });
    await asentar();
  };

  it("4. el filtro sobre la propia pregunta no es un filtro puesto: su opción se ve marcada; el de otra pregunta sí lo es", async () => {
    await montar(i("s-vivienda"));
    await poner({ ...SIN_VIVO, filtro: [{ variable: "L_sit", codigo: "2" }] }, "u~b_lab");
    expect(titulo()).toBe("Situación laboral");
    expect(await filtrosPuestos()).toEqual([]);
    expect(estado()).toEqual([]);
    expect(capa().querySelector('[data-esc-clave="u~b_lab"] .is-resaltado[data-ancla="2"]')).not.toBeNull();
    await poner({ ...SIN_VIVO, filtro: [{ variable: "E_sex", codigo: "2" }] }, "u~b_lab");
    expect(await filtrosPuestos()).toEqual(["Sexo: Mujer"]);
    // El paso del hilo ya dice ese filtro: la línea de estado no lo repite.
    expect(hilo()).toContain("Sexo: Mujer");
    expect(estado()).toEqual([]);
  });

  it("4. en el lado de una comparación, el filtro de ese lado lo dice el título y la línea de estado no lo repite", async () => {
    const entrada = (lado: "a" | "b", codigo: string) => ({ bloque: "b_lab", lado, filtro: [{ variable: "E_sex", codigo }], forma: null, item: null, tramo: null });
    const base = escenas[i("s-vivienda")];
    const comparada = pasoDeEscena({ ...base, composicion: "comparacion", encuadre: { ...base.encuadre, bloques: [entrada("a", "1"), entrada("b", "2")] } }, indiceDeEscenas(TABLERO.paginas, [recorrido]));
    const pasos = recorrido.pasos.map((p) => (p.id === "s-vivienda" ? comparada : p));
    useTableroStore.setState({ documento: { ...TABLERO, recorridos: [{ ...recorrido, pasos }] } });
    await montar(i("s-vivienda"));
    await poner({ ...SIN_VIVO, filtro: [{ variable: "E_sex", codigo: "1" }] }, "b~b_lab");
    // El filtro del lado lo dice el título de la comparación ("Situación laboral (Sexo: Mujer)"): la línea de estado no lo
    // repite. Sin título que lo dijera, lo diría ella (`estadoDelFoco.test.ts`).
    expect(titulo()).toBe("Situación laboral (Sexo: Mujer)");
    expect(estado()).toEqual([]);
  });

  it("8. el botón Siguiente, mientras se espera una respuesta, deja de esperarla y no pasa de escena", async () => {
    await montar(i("s-vivienda"));
    compuerta = new Promise(() => undefined);
    await act(async () => useVivoStore.getState().proponer("s-vivienda", { ...SIN_VIVO, filtro: [{ variable: "E_niv", codigo: "1" }] }));
    await asentar();
    expect(cuenta()).toBe("Calculando");
    expect(boton("Atrás")?.disabled).toBe(false);
    await pulsar(boton("Siguiente"));
    expect(cuenta()).toBe(`${i("s-vivienda") + 1} de ${escenas.length}`);
    expect(useVivoStore.getState().propuesta).toBeNull();
  });

  it("9. el toque que cierra el buscador, los atajos o Más no hace nada más, tampoco su clic", async () => {
    await montar(i("s-laboral"));
    const marca = () => capa().querySelector<HTMLElement>('[data-marca="si"][data-ancla="1"] .tb-barra-rot') as HTMLElement;
    await tecla("p");
    expect(document.querySelector(".tb-vivo-buscador")).not.toBeNull();
    await tocarConClic(marca());
    expect(document.querySelector(".tb-vivo-buscador")).toBeNull();
    expect(document.querySelector(".tb-menu")).toBeNull();
    await tecla("?");
    const atajos = () => document.querySelector<HTMLElement>("#tb-pres-atajos");
    expect(atajos()?.hidden).toBe(false);
    await tocarConClic(marca());
    expect(atajos()?.hidden).toBe(true);
    expect(document.querySelector(".tb-menu")).toBeNull();
    await pulsar(boton("Más"));
    await tocarConClic(marca());
    expect(document.querySelector(".tb-menu")).toBeNull();
    // El toque siguiente ya es suyo.
    await tocarConClic(marca());
    expect(document.querySelector(".tb-menu")).not.toBeNull();
  });

  it("9. en la barra, el botón que cierra Más también hace lo suyo", async () => {
    await montar(i("s-laboral"));
    await pulsar(boton("Más"));
    await tocarConClic(boton("Escenas") as HTMLElement);
    expect(document.querySelector(".tb-sala-mas")).toBeNull();
    expect(boton("Escenas")?.getAttribute("aria-pressed")).toBe("true");
  });

  it("10. en el fin del recorrido no se retoma, rehace ni pregunta", async () => {
    useTableroStore.setState({ documento: { ...TABLERO, recorridos: [{ ...recorrido, pasos: recorrido.pasos.slice(0, -1) }] } });
    await montar(i("s-distritos"));
    await tecla("z");
    expect(titulo()).not.toBeNull();
    await tecla("ArrowRight");
    expect(boton("Retomar lo explorado")?.disabled).toBe(false);
    await tecla("ArrowRight");
    expect(document.querySelector(".tb-pres-final")).not.toBeNull();
    for (const b of ["Retomar lo explorado", "Rehacer", "Preguntar"]) expect(boton(b)?.disabled, b).toBe(true);
  });

  it("11. otro proyecto mientras se explora olvida los hilos, aunque la sección no esté montada", async () => {
    await montar(i("s-vivienda"));
    await tecla("z");
    act(() => root.unmount());
    window.dispatchEvent(new Event("pulso:session-changed"));
    root = createRoot(host);
    await montar(i("s-vivienda"));
    expect(titulo()).toBeNull();
    expect(boton("Retomar lo explorado")?.disabled).toBe(true);
  });

  it("15. Guardar dice por qué no guardó", async () => {
    await montar(i("s-vivienda"));
    await pulsar(botonFoco("u~b_lab"));
    useTableroStore.setState({ documento: { ...TABLERO, recorridos: [{ ...recorrido, pasos: recorrido.pasos.filter((p) => p.id !== "s-vivienda") }] } });
    const guardar = boton("Guardar como escena") as HTMLButtonElement;
    act(() => guardar.click());
    await asentar();
    expect(document.querySelector(".tb-vivo-aviso")?.textContent).toBe("La escena ya no está en el recorrido.");
  });
});

describe("pedidos", () => {
  it("volver a la escena desde el foco usa las cifras ya pedidas", async () => {
    await montar(i("s-confianza"));
    const antes = pedidos.length;
    await tecla("z");
    await tecla("ArrowDown");
    await tecla("ArrowDown");
    await tecla("z");
    expect(idsPedidos(antes)).toEqual([]);
  });
});

describe("controles en esfera de esquina", () => {
  it("Ajustes los pasa a un botón en la esquina, la elección se recuerda y la barra vuelve desde la esfera", async () => {
    const guardado = new Map<string, string>();
    vi.stubGlobal("localStorage", { getItem: (k: string) => guardado.get(k) ?? null, setItem: (k: string, v: string) => void guardado.set(k, v), removeItem: (k: string) => void guardado.delete(k) });
    await montar(i("s-vivienda"));
    await pulsar(boton("Ajustes"));
    const item = [...document.querySelectorAll<HTMLElement>(".tb-sala-ajustes [data-nav]")].find((x) => x.textContent?.includes("En un botón de esquina"));
    await pulsar(item);
    const esquina = document.querySelector<HTMLButtonElement>(".tb-pres-ctl .tb-sala-esquina");
    expect(esquina?.getAttribute("aria-label")).toBe("Controles de la presentación");
    expect(boton("Más")).toBeUndefined();
    expect(guardado.get("prosecnur.presentar.controles")).toBe("esfera");
    // La esfera de esquina, con cinco en el primer nivel; Ajustes tiene la vuelta a la barra, el negro, los atajos y el tema.
    darLugarALaSala();
    if (esquina) esquina.getBoundingClientRect = () => ({ left: 1210, top: 730, width: 44, height: 44, right: 1254, bottom: 774, x: 1210, y: 730, toJSON: () => ({}) }) as DOMRect;
    await pulsar(esquina);
    expect(herramientas().map((b) => b.getAttribute("aria-label") ?? nombreDe(b))).toHaveLength(5);
    expect(nombres()).toEqual(["Escena anterior", "Escena siguiente", "Escenas", "Más", "Ajustes"]);
    await deLaEsfera("Ajustes");
    expect(nombres()).toEqual(["Controles en barra", "Pantalla en negro", "Atajos de teclado", "Tema del recorrido", "Tema claro", "Tema oscuro"]);
    await deLaEsfera("Controles en barra");
    expect(boton("Más")).toBeDefined();
    expect(guardado.get("prosecnur.presentar.controles")).toBe("barra");
    vi.unstubAllGlobals();
  });
});
