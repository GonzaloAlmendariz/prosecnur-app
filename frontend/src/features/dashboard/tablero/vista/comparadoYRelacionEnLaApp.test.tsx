// @vitest-environment happy-dom
/**
 * Gráfico en foco, segunda parte, montado como en la app (la fuente de escenas real con el resolver del arnés): las fichas y
 * sus listas, frente al total, al lado, la relación entre dos gráficos, lo que se guarda y las respuestas.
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
import { CAUSA_SIN_FILTRO_TOTAL } from "../modelo/frenteAlTotal";
import type { RespuestaResolver, Tablero } from "../modelo/tipos";
import { Presentacion } from "./Presentacion";

// Monta la sala entera con su fuente real: con la máquina cargada una prueba pasa de los 5 s por defecto, se corta a
// medias y arrastra a las que siguen (rojo de la pausa del 2026-11-25). Con más tiempo termina y no deja nada pendiente.
vi.setConfig({ testTimeout: 30_000 });

const TABLERO: Tablero = { ...TABLERO_VIVO, cortes: { ...TABLERO_VIVO.cortes, variables: ["E_dist", "E_sex", "E_niv"] } };
const recorrido = TABLERO.recorridos[0];
const escenas = escenasDelRecorrido(TABLERO, recorrido);
const i = (id: string) => escenas.findIndex((e) => e.id === id);
const delArnes = crearResolverDelArnes(() => TABLERO, 0);
let pedidos: PedidoResolver[] = [];
const resolver = async (p: PedidoResolver): Promise<RespuestaResolver> => {
  pedidos.push(p);
  return delArnes(p);
};

function EnLaApp({ desde }: { desde: number }) {
  const documento = useTableroStore((s) => s.documento) ?? TABLERO;
  useLimpiarLoEnVivo(true);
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
  return fuente ? <Presentacion recorrido={documento.recorridos[0]} desde={desde} movimientoReducido escenas={fuente} alSalir={() => undefined} notaDe={() => "Nota"} alExplorar={() => undefined} /> : null;
}

let host: HTMLDivElement;
let root: Root;
const asentar = async () => {
  for (let k = 0; k < 8; k += 1) await act(async () => new Promise((r) => setTimeout(r, 15)));
};
const montar = async (id: string) => {
  await act(async () => root.render(<EnLaApp desde={i(id)} />));
  await asentar();
};
const tecla = async (key: string, destino: EventTarget = document.body) => {
  await act(async () => {
    destino.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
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
const foco = (clave: string) => capa().querySelector<HTMLButtonElement>(`[data-esc-clave="${clave}"] .tb-esc-foco`);
const ficha = (clave: string) => capa().querySelector<HTMLButtonElement>(`.tb-esc-cond[data-ficha="${clave}"]`);
const fichas = () => [...capa().querySelectorAll(".tb-esc-cond")].map((x) => x.textContent);
const item = (t: string) => [...document.querySelectorAll<HTMLElement>(".tb-menu [data-nav]")].find((b) => b.querySelector(".tb-menu-txt")?.textContent === t);
const deLaFicha = async (clave: string, ...textos: string[]) => {
  await pulsar(ficha(clave));
  for (const t of textos) await pulsar(item(t));
};
const deLaOpcion = async (clave: string, codigo: string, ...textos: string[]) => {
  const m = capa().querySelector<HTMLElement>(`[data-esc-clave="${clave}"] [data-ancla="${codigo}"][data-marca="si"], [data-esc-clave="${clave}"] [data-ancla="${codigo}"] [data-marca="si"]`);
  await tecla("F10", m ?? document.body);
  if (!document.querySelector(".tb-menu")) await act(async () => void m?.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })));
  await asentar();
  for (const t of textos) await pulsar(item(t));
};
const titulo = () => capa().querySelector(".tb-esc-foco-titulo")?.textContent ?? null;
const hilo = () => [...capa().querySelectorAll(".tb-esc-hilo-paso")].map((p) => p.textContent).slice(1);
const claves = () => [...capa().querySelectorAll<HTMLElement>(".tb-esc-bloque")].map((b) => b.dataset.escClave);
const base = () => (capa().querySelector(".tb-esc-base")?.textContent ?? "").replace(/\s+/g, " ").trim();
const relacion = () => capa().querySelector<SVGElement>(".tb-esc-relacion")?.dataset ?? null;
const guardada = (id: string) => (useTableroStore.getState().documento as Tablero).recorridos[0].pasos[i(id) + 1].escena;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  olvidarResultados();
  pedidos = [];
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

describe("las fichas", () => {
  it("guion, pasos 2 a 4: comparar por una pregunta desde su ficha, y atrás", async () => {
    await montar("s-seguridad");
    await pulsar(foco("u~b_seg"));
    expect(fichas()).toEqual(["Comparar por", "Filtro", "Al lado", "Frente al total"]);
    await deLaFicha("comparar", "Sexo");
    expect(hilo()).toEqual(["Seguridad", "Por sexo"]);
    expect(fichas()[0]).toBe("Por sexo");
    expect(document.querySelector(".tb-menu")).toBeNull();
    expect(capa().querySelector("[data-forma-comparada]")).not.toBeNull();
    const antes = pedidos.length;
    await tecla("Backspace");
    expect(hilo()).toEqual(["Seguridad"]);
    expect(pedidos.length).toBe(antes);
  });

  it("guion, pasos 8 a 10: filtro y total, otra categoría en el mismo paso y quitar", async () => {
    await montar("s-seguridad");
    await pulsar(foco("u~b_seg"));
    await tecla("t");
    expect(document.querySelector(".tb-vivo-aviso")?.textContent).toBe(CAUSA_SIN_FILTRO_TOTAL);
    await deLaFicha("filtro", "Sexo", "Mujer");
    expect(fichas()).toEqual(["Comparar por", "Sexo: Mujer", "Otro filtro", "Al lado", "Frente al total"]);
    await tecla("t");
    expect(hilo()).toEqual(["Seguridad", "Sexo: Mujer", "Frente al total"]);
    expect(ficha("total")?.getAttribute("aria-pressed")).toBe("true");
    expect(capa().querySelectorAll(".tb-marca-total")).toHaveLength(5);
    expect(capa().querySelectorAll(".tb-barra-dif")).toHaveLength(5);
    expect(base()).toMatch(/^Base: \d+ casos\. ?Total: 1,283 casos\.$/);
    await deLaFicha("filtro:E_sex", "Hombre");
    expect(hilo()).toEqual(["Seguridad", "Sexo: Mujer", "Sexo: Hombre"]);
    expect(capa().querySelectorAll(".tb-marca-total")).toHaveLength(5);
    await deLaFicha("filtro:E_sex", "Quitar");
    expect(fichas()).toEqual(["Comparar por", "Filtro", "Al lado", "Frente al total"]);
    expect(base()).toBe("Base: 1,283 casos.");
    expect(capa().querySelector(".tb-marca-total")).toBeNull();
  });

  it("apagada, dice su causa y no abre nada; Esc cierra la lista y devuelve el foco a su ficha", async () => {
    await montar("s-vivienda");
    await pulsar(foco("u~b_viv"));
    await deLaFicha("filtro", "Sexo", "Mujer");
    await pulsar(ficha("total"));
    expect(document.querySelector(".tb-vivo-aviso")?.textContent).toBe("En una dona no se marca el total.");
    await pulsar(ficha("comparar"));
    expect(document.querySelector(".tb-menu")).not.toBeNull();
    await tecla("Escape", document.activeElement ?? document.body);
    expect(document.querySelector(".tb-menu")).toBeNull();
    expect(titulo()).toBe("Vivienda");
    expect(document.activeElement).toBe(ficha("comparar"));
  });

  it("T también marca el total en la escena con su filtro", async () => {
    await montar("s-puerto");
    await tecla("t");
    expect(capa().querySelectorAll(".tb-marca-total").length).toBeGreaterThan(0);
    expect(base()).toContain("Total: 1,283 casos.");
    await tecla("t");
    expect(capa().querySelector(".tb-marca-total")).toBeNull();
  });
});

describe("dos a la vista y relación", () => {
  it("Al lado, de la ficha o de la repisa: dos gráficos del mismo tamaño, sin repisa", async () => {
    await montar("s-vivienda");
    await pulsar(foco("u~b_lab"));
    await pulsar(capa().querySelector<HTMLButtonElement>(".tb-esc-rep-lado"));
    expect(claves()).toEqual(["u~b_lab", "u~b_viv"]);
    expect(titulo()).toBe("Situación laboral y vivienda");
    expect(hilo()).toEqual(["Situación laboral", "Con vivienda"]);
    expect(capa().querySelector(".tb-esc")?.getAttribute("data-disposicion")).toBe("dos");
    expect(capa().querySelector(".tb-esc-rep")).toBeNull();
    expect(relacion()).toBeNull();
    // Cada uno tiene su botón para volver a verlo solo.
    await pulsar(foco("u~b_viv"));
    expect(claves()).toEqual(["u~b_viv"]);
  });

  it("guion, pasos 11 a 13: traer, relacionar y otra opción, que suma un paso", async () => {
    await montar("s-seguridad");
    await pulsar(foco("u~b_seg"));
    await deLaFicha("lado", "Principal problema");
    expect(claves()).toEqual(["u~b_seg", "u~envivo_1"]);
    await deLaOpcion("u~b_seg", "4", "Filtrar los demás gráficos");
    expect(titulo()).toBe('Principal problema, entre quienes respondieron "De acuerdo" en Seguridad');
    expect(relacion()).toMatchObject({ origen: "u~b_seg", destino: "u~envivo_1", codigo: "4" });
    expect(fichas()).toContain("Seguridad: De acuerdo");
    expect(capa().querySelector('[data-esc-clave="u~b_seg"] .is-resaltado[data-ancla="4"]')).not.toBeNull();
    const pasos = hilo().length;
    await tecla("t");
    expect(capa().querySelectorAll('[data-esc-clave="u~envivo_1"] .tb-marca-total').length).toBeGreaterThan(0);
    expect(capa().querySelector('[data-esc-clave="u~b_seg"] .tb-marca-total')).toBeNull();
    await deLaOpcion("u~b_seg", "1", "Filtrar los demás gráficos");
    expect(relacion()).toMatchObject({ codigo: "1" });
    expect(hilo()).toHaveLength(pasos + 2);
    await tecla("Backspace");
    expect(relacion()).toMatchObject({ codigo: "4" });
    // Quitar el filtro de la fuente deja los dos a la vista.
    await deLaFicha("filtro:S_seg", "Quitar");
    expect(relacion()).toBeNull();
    expect(claves()).toEqual(["u~b_seg", "u~envivo_1"]);
  });

  it("guion, paso 14: con la tarjeta queda el destino y la fuente baja a la repisa con su opción", async () => {
    await montar("s-confianza");
    await pulsar(foco("u~b_vec"));
    await deLaOpcion("u~b_vec", "4", "Filtrar los demás gráficos");
    expect(claves()).toEqual(["u~b_vec", "u~b_seg"]);
    await deLaOpcion("u~b_seg", "1", "Sexo");
    expect(claves()).toEqual(["u~b_seg"]);
    expect(capa().querySelector(".tb-tarj")).not.toBeNull();
    expect(titulo()).toBe('Seguridad, entre quienes respondieron "De acuerdo" en Confianza en los vecinos');
    expect([...capa().querySelectorAll(".tb-esc-rep-txt")].map((x) => x.textContent)).toEqual(["Confianza en los vecinosDe acuerdo", "Servicios municipales"]);
    expect(relacion()).toBeNull();
    await tecla("Backspace");
    expect(relacion()).toMatchObject({ origen: "u~b_vec", destino: "u~b_seg" });
  });

  it("guardar una relación: lado a lado, con la fuente de principal y su filtro; la línea se deduce en la escena guardada", async () => {
    await montar("s-vivienda");
    await pulsar(foco("u~b_lab"));
    await deLaOpcion("u~b_lab", "1", "Filtrar los demás gráficos");
    await pulsar(boton("Guardar como escena"));
    // El filtro no está entre los del tablero: se ofrece declararlo.
    await pulsar([...document.querySelectorAll<HTMLButtonElement>(".tb-vivo-declarar button")].find((b) => b.textContent === "Declarar y guardar"));
    expect(guardada("s-vivienda")).toMatchObject({ composicion: "dos-lado", encuadre: { principal: "b_lab" }, estado: { filtro: [{ variable: "L_sit", codigo: "1" }] } });
    expect(Object.keys(guardada("s-vivienda")?.estado ?? {}).sort()).toEqual(Object.keys(escenas[0].estado).sort());
    expect(relacion()).toMatchObject({ origen: "u~b_lab", destino: "u~b_viv", codigo: "1" });
    expect(capa().querySelector(".tb-esc")?.hasAttribute("data-disposicion")).toBe(false);
  });

  it("guardar dice que la marca del total no se guarda", async () => {
    await montar("s-puerto");
    await tecla("t");
    await pulsar(boton("Guardar como escena"));
    expect(document.querySelector(".tb-vivo-aviso")?.textContent).toBe(`Escena guardada en el guion, en el lugar ${i("s-puerto") + 2}. La marca del total no se guarda.`);
    expect(JSON.stringify(guardada("s-puerto"))).not.toContain("total");
  });
});

describe("respuestas", () => {
  it("lista lo respondido en todas las escenas, se ancla y se reabre en su escena", async () => {
    await montar("s-vivienda");
    expect(boton("Respuestas")?.disabled).toBe(true);
    await pulsar(foco("u~b_lab"));
    await deLaFicha("filtro", "Sexo", "Mujer");
    await tecla("v");
    await tecla("ArrowRight");
    await tecla("z");
    await pulsar(boton("Respuestas (2)"));
    const filas = () => [...document.querySelectorAll<HTMLElement>(".tb-resp-fila")];
    expect(filas().map((f) => f.getAttribute("aria-label"))).toEqual([`Escena ${i("s-vivienda") + 1}: Situación laboral, Sexo: Mujer`, `Escena ${i("s-vivienda") + 2}: Confianza en los vecinos`]);
    await pulsar(document.querySelector<HTMLElement>('.tb-resp-b[aria-label="Anclar: Situación laboral"]'));
    expect(hiloDe(useVivoStore.getState(), "s-vivienda").anclados).toHaveLength(1);
    await pulsar(filas()[0]);
    expect(document.querySelector(".tb-resp")).toBeNull();
    expect(titulo()).toBe("Situación laboral");
    expect(fichas()).toContain("Sexo: Mujer");
  });

  it("Esc cierra el panel sin deshacer un paso", async () => {
    await montar("s-vivienda");
    await pulsar(foco("u~b_lab"));
    await pulsar(boton("Respuestas (1)"));
    await tecla("Escape");
    expect(document.querySelector(".tb-resp")).toBeNull();
    expect(titulo()).toBe("Situación laboral");
  });

  it("en la pantalla final se eligen las que se guardan en el guion", async () => {
    await montar("s-vivienda");
    await pulsar(foco("u~b_lab"));
    await tecla("v");
    await tecla("ArrowRight");
    await tecla("z");
    await tecla("v");
    await tecla("End");
    await tecla("ArrowRight");
    const final = () => document.querySelector(".tb-pres-final .tb-resp") as HTMLElement;
    expect(final().querySelectorAll('[role="switch"][aria-checked="true"]')).toHaveLength(2);
    await pulsar(final().querySelector<HTMLElement>('[role="switch"]'));
    await pulsar(final().querySelector<HTMLElement>(".tb-resp-guardar"));
    const pasos = (useTableroStore.getState().documento as Tablero).recorridos[0].pasos;
    expect(pasos).toHaveLength(recorrido.pasos.length + 1);
    expect(pasos[i("s-confianza") + 1].escena).toMatchObject({ composicion: "uno-ancho", titular: "Confianza en los vecinos" });
    expect(final().textContent).toContain("Guardada");
  });
});

describe("los atajos", () => {
  it("se cierran al abrir la rejilla o al cambiar de escena con el teclado", async () => {
    const abiertos = () => !document.getElementById("tb-pres-atajos")?.hidden;
    await montar("s-vivienda");
    await tecla("?");
    expect(abiertos()).toBe(true);
    await tecla("ArrowRight");
    expect(abiertos()).toBe(false);
    await tecla("?");
    await tecla("g");
    expect(abiertos()).toBe(false);
  });
});
