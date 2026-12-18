// @vitest-environment happy-dom
/**
 * Responder en vivo en Presentar (contrato de escenas, 4.1), montado como en la app: la fuente de escenas real con el
 * resolver del arnés. "Preguntar" solo aparece si la fuente trae la capacidad (el tablero publicado no la trae); el
 * buscador se maneja con el teclado y devuelve el foco; fuera del guion el titular nombra lo que se ve y la barra
 * ofrece guardar y volver; Esc vuelve al guion antes de terminar. La rejilla de escenas salta a una escena y el mapa
 * del tablero marca los bloques en escena.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CASOS, FICHA_VIVA, FUENTE_VIVA, TABLERO_VIVO, crearResolverDelArnes } from "../arnes/vivoDelArnes";
import { fuenteDelArnes } from "../arnes/escenasDelArnes";
import { useFuenteDeEscenasEnVivo } from "../estado/useCargasEnVivo";
import { olvidarResultados } from "../estado/useResultados";
import { useTableroStore } from "../estado/useTableroStore";
import { useVivoStore } from "../estado/useVivoStore";
import { escenasDelRecorrido } from "../escenas/entradas";
import { Presentacion } from "./Presentacion";

// Monta la sala entera con su fuente real: con la máquina cargada una prueba pasa de los 5 s por defecto, se corta a
// medias y arrastra a las que siguen (rojo de la pausa del 2026-11-25). Con más tiempo termina y no deja nada pendiente.
vi.setConfig({ testTimeout: 30_000 });

const recorrido = TABLERO_VIVO.recorridos[0];
const escenas = escenasDelRecorrido(TABLERO_VIVO, recorrido);
const iLaboral = escenas.findIndex((e) => e.id === "s-laboral");
const resolver = crearResolverDelArnes(() => TABLERO_VIVO, 0);
let salio = -1;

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
const tecla = async (key: string, destino: EventTarget = document.activeElement ?? document.body) => {
  await act(async () => {
    destino.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  });
  await asentar();
};
const escribir = async (texto: string) => {
  const campo = document.querySelector<HTMLInputElement>(".tb-vivo-entrada input");
  if (!campo) throw new Error("sin campo");
  await act(async () => {
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    set?.call(campo, texto);
    campo.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await asentar();
};
const boton = (nombre: string) => [...document.querySelectorAll<HTMLButtonElement>(".tb-pres-ctl button")].find((b) => (b.getAttribute("aria-label") ?? b.textContent ?? "").trim() === nombre);
const titular = () => document.querySelector(".tb-pres-lamina .tb-esc-capa:not(.is-saliendo) .tb-esc-titular")?.textContent ?? "";
const fichas = () => [...document.querySelectorAll(".tb-pres-lamina .tb-esc-capa:not(.is-saliendo) .tb-esc-ficha")].map((f) => f.textContent);

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  olvidarResultados();
  salio = -1;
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

describe("Preguntar en Presentar", () => {
  it("el tablero publicado (una fuente sin la capacidad en vivo) no ofrece Preguntar ni Guardar; sí la rejilla y el mapa", async () => {
    const fuente = fuenteDelArnes();
    await act(async () => root.render(<Presentacion recorrido={fuente.recorrido} desde={1} movimientoReducido escenas={fuente} alSalir={() => undefined} />));
    await asentar();
    expect(fuente.vivo).toBeUndefined();
    expect(boton("Preguntar")).toBeUndefined();
    expect(boton("Escenas")).toBeDefined();
    // La barra es la de la sala, sin lo que solo existe en vivo: el mapa está en "Más", como en la app.
    expect(boton("Guardar como escena")).toBeUndefined();
    await act(async () => boton("Más")?.click());
    expect([...document.querySelectorAll(".tb-sala-mas [role='menuitem'], .tb-sala-mas button")].some((b) => (b.textContent ?? "").includes("Mapa del tablero"))).toBe(true);
  });

  it("en la app, P abre el buscador; escribir y elegir con el teclado filtra la escena; Esc vuelve al guion", async () => {
    await act(async () => root.render(<EnLaApp desde={iLaboral} />));
    await asentar();
    const guion = titular();
    expect(boton("Preguntar")).toBeDefined();
    await tecla("p", document.body);
    const campo = document.querySelector<HTMLInputElement>(".tb-vivo-entrada input");
    expect(campo).not.toBeNull();
    expect(document.activeElement).toBe(campo);
    expect(campo?.getAttribute("role")).toBe("combobox");
    await escribir("mujer");
    const opciones = [...document.querySelectorAll(".tb-vivo-op")].map((o) => o.textContent);
    expect(opciones).toEqual(["Sexo: Mujer"]);
    await tecla("Enter", campo as HTMLInputElement);
    expect(document.querySelector(".tb-vivo-buscador")).toBeNull();
    expect(fichas()).toContain("Sexo: Mujer");
    expect(titular()).toBe("Situación laboral");
    expect(boton("Guardar como escena")).toBeDefined();
    expect(boton("Volver a la escena")).toBeDefined();
    expect(boton("Guardar como escena")?.disabled).toBe(false);
    // Esc vuelve al guion, no termina la presentación.
    await tecla("Escape", document.body);
    expect(salio).toBe(-1);
    expect(titular()).toBe(guion);
    expect(boton("Volver a la escena")).toBeUndefined();
    expect(boton("Retomar lo explorado")?.disabled).toBe(false);
  });

  it("las flechas saltan las acciones desactivadas, que dicen su causa; Esc cierra el buscador y devuelve el foco", async () => {
    await act(async () => root.render(<EnLaApp desde={iLaboral} />));
    await asentar();
    useVivoStore.getState().proponer("s-laboral", { filtro: [{ variable: "E_sex", codigo: "2" }], comparar: "E_niv", traidos: [] });
    await asentar();
    const pregunta = boton("Preguntar") as HTMLButtonElement;
    pregunta.focus();
    await act(async () => pregunta.click());
    await asentar();
    await escribir("distrito");
    const fuera = document.querySelector(".tb-vivo-op.is-fuera");
    expect(fuera?.getAttribute("aria-disabled")).toBe("true");
    // Todo el grupo está apagado por la misma causa: se dice una vez en su encabezado, que la fila cita.
    const causa = fuera?.querySelector(".tb-vivo-op-causa") ?? document.getElementById(fuera?.getAttribute("aria-describedby") ?? "");
    expect(causa?.textContent).toContain("una cifra admite dos preguntas entre filtros y comparación");
    await tecla("Escape", document.querySelector(".tb-vivo-entrada input") as HTMLInputElement);
    expect(document.querySelector(".tb-vivo-buscador")).toBeNull();
    expect(document.activeElement).toBe(pregunta);
  });

  it("adelante, fuera del guion, vuelve al guion; al pasar a otra escena y regresar se ve el guion, con lo hecho retomable", async () => {
    await act(async () => root.render(<EnLaApp desde={iLaboral} />));
    await asentar();
    useVivoStore.getState().proponer("s-laboral", { filtro: [{ variable: "E_sex", codigo: "2" }], comparar: null, traidos: [] });
    await asentar();
    expect(fichas()).toContain("Sexo: Mujer");
    const cuenta = () => document.querySelector(".tb-pres-cuenta")?.textContent;
    await tecla("ArrowRight", document.body);
    expect(fichas()).not.toContain("Sexo: Mujer");
    expect(cuenta()).toBe(`${iLaboral + 1} de ${escenas.length}`);
    await tecla("ArrowRight", document.body);
    expect(cuenta()).toBe(`${iLaboral + 2} de ${escenas.length}`);
    await tecla("ArrowLeft", document.body);
    expect(fichas()).not.toContain("Sexo: Mujer");
    await tecla("r", document.body);
    expect(fichas()).toContain("Sexo: Mujer");
  });
});

describe("guardar como escena desde la barra", () => {
  it("con un filtro sin declarar pregunta antes; la pregunta toma el foco, Tab da la vuelta y Esc la cierra devolviéndolo", async () => {
    await act(async () => root.render(<EnLaApp desde={iLaboral} />));
    await asentar();
    useVivoStore.getState().proponer("s-laboral", { filtro: [{ variable: "E_sex", codigo: "2" }], comparar: null, traidos: [] });
    await asentar();
    const guardar = boton("Guardar como escena") as HTMLButtonElement;
    guardar.focus();
    await act(async () => guardar.click());
    await asentar();
    const pregunta = document.querySelector(".tb-vivo-declarar");
    expect(pregunta?.getAttribute("role")).toBe("alertdialog");
    expect(pregunta?.textContent).toContain("Sexo no está entre los filtros del tablero.");
    expect(document.activeElement?.textContent).toBe("Declarar y guardar");
    await tecla("Tab", document.activeElement as HTMLElement);
    expect(document.activeElement?.textContent).toBe("Cancelar");
    await tecla("Tab", document.activeElement as HTMLElement);
    expect(document.activeElement?.textContent).toBe("Declarar y guardar");
    await tecla("Escape", document.activeElement as HTMLElement);
    expect(document.querySelector(".tb-vivo-declarar")).toBeNull();
    expect(document.activeElement).toBe(guardar);
    // Sigue fuera del guion: la pregunta cerrada no descarta la respuesta.
    expect(boton("Volver a la escena")).toBeDefined();
  });

  it("al declarar y guardar, la presentación pasa a la escena nueva y lo dice", async () => {
    await act(async () => root.render(<EnLaApp desde={iLaboral} />));
    await asentar();
    useVivoStore.getState().proponer("s-laboral", { filtro: [{ variable: "E_sex", codigo: "2" }], comparar: null, traidos: [] });
    await asentar();
    await act(async () => (boton("Guardar como escena") as HTMLButtonElement).click());
    await asentar();
    const declarar = [...document.querySelectorAll<HTMLButtonElement>(".tb-vivo-declarar button")].find((b) => b.textContent === "Declarar y guardar") as HTMLButtonElement;
    await act(async () => declarar.click());
    await asentar();
    expect(document.querySelector(".tb-pres-cuenta")?.textContent).toBe(`${iLaboral + 2} de ${escenas.length + 1}`);
    expect(document.querySelector(".tb-vivo-aviso")?.textContent).toBe(`Escena guardada en el guion, en el lugar ${iLaboral + 2}.`);
    expect(titular()).toBe("Situación laboral");
    expect(boton("Volver a la escena")).toBeUndefined();
  });
});

describe("rejilla de escenas y mapa del tablero", () => {
  it("Tab no sale de la rejilla", async () => {
    await act(async () => root.render(<EnLaApp desde={0} />));
    await asentar();
    await tecla("g", document.body);
    const items = [...document.querySelectorAll<HTMLButtonElement>(".tb-pres-rejilla-escena")];
    expect(document.activeElement).toBe(items[0]);
    items[items.length - 1].focus();
    await tecla("Tab", items[items.length - 1]);
    expect(document.activeElement).toBe(items[0]);
  });

  it("G abre la rejilla con todas las escenas; elegir una salta a ella; Esc la cierra sin terminar", async () => {
    await act(async () => root.render(<EnLaApp desde={0} />));
    await asentar();
    await tecla("g", document.body);
    const items = document.querySelectorAll(".tb-pres-rejilla-escena");
    expect(items).toHaveLength(escenas.length);
    expect(document.querySelector(".tb-pres-rejilla-escena.is-actual")?.getAttribute("aria-current")).toBe("step");
    await act(async () => (items[iLaboral] as HTMLButtonElement).click());
    await asentar();
    expect(document.querySelector(".tb-pres-rejilla")).toBeNull();
    expect(document.querySelector(".tb-pres-cuenta")?.textContent).toBe(`${iLaboral + 1} de ${escenas.length}`);
    await tecla("g", document.body);
    await tecla("Escape", document.body);
    expect(document.querySelector(".tb-pres-rejilla")).toBeNull();
    expect(salio).toBe(-1);
  });

  it("M muestra el mapa del tablero en el pie, con los bloques de la escena encendidos", async () => {
    await act(async () => root.render(<EnLaApp desde={escenas.findIndex((e) => e.id === "s-confianza")} />));
    await asentar();
    expect(document.querySelector(".tb-esc-plano")).toBeNull();
    await tecla("m", document.body);
    const plano = document.querySelector(".tb-pres-lamina .tb-esc-capa:not(.is-saliendo) .tb-esc-plano");
    expect(plano?.getAttribute("aria-label")).toBe("Mapa del tablero: 3 de 8 bloques de la página Panorama en escena");
    expect(plano?.querySelectorAll(".tb-esc-plano-bloque.is-encendido")).toHaveLength(3);
    expect(plano?.querySelectorAll(".tb-esc-plano-bloque.is-principal")).toHaveLength(1);
  });
});
