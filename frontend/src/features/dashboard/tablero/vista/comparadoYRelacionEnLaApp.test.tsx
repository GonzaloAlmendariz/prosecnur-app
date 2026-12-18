// @vitest-environment happy-dom
/**
 * Gráfico en foco, segunda parte, montado como en la app (la fuente de escenas real con el resolver del arnés): comparar y
 * filtrar desde la esfera del gráfico, frente al total, dos gráficos, la relación entre dos gráficos, lo que se guarda y las
 * respuestas.
 *
 * Hasta el 2026-11-25 estas pruebas pulsaban la fila de fichas que iba entre el título y el gráfico. El dueño del producto
 * la retiró (sus mandos están en la esfera): las mismas reglas se prueban ahora por la esfera, y lo que la fila informaba
 * se lee en el hilo de pasos y en la línea de estado.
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
import { abrirHerramientas, cerrarHerramientas, darLugarALaSala, deLaEsfera, herramienta, nombres } from "./esfera/pruebaDeLaEsfera";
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
/** Los mandos que la fila de fichas tenía entre el título y el gráfico: ya no hay ninguno. */
const mandosBajoElTitulo = () => capa().querySelectorAll(".tb-esc-conds, .tb-esc-cond, .tb-reparto-seg").length;
/** La línea de estado bajo el título: solo lo que el hilo y el título no dicen. */
const estado = () => [...capa().querySelectorAll(".tb-esc-foco-estado > span")].map((x) => x.textContent);
const item = (t: string) => [...document.querySelectorAll<HTMLElement>(".tb-menu [data-nav]")].find((b) => b.querySelector(".tb-menu-txt")?.textContent === t);
/** Lo que ofrece un nivel de la esfera, y se cierra. */
const enLaEsfera = async (...camino: string[]) => {
  await deLaEsfera(...camino);
  const l = nombres();
  await cerrarHerramientas();
  return l;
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

describe("comparar y filtrar desde la esfera", () => {
  it("entre el título y el gráfico no hay mandos: las cinco herramientas están en la esfera", async () => {
    await montar("s-seguridad");
    await pulsar(foco("u~b_seg"));
    expect(mandosBajoElTitulo()).toBe(0);
    expect(estado()).toEqual([]);
    await abrirHerramientas();
    expect(nombres()).toEqual(["Comparar", "Filtro", "Forma", "Dos gráficos", "Más"]);
    expect(document.querySelector('.tb-esf [role="menu"]')?.getAttribute("aria-label")).toBe("Herramientas del gráfico");
  });

  it("guion, pasos 2 a 4: comparar por una pregunta desde la esfera, y atrás", async () => {
    await montar("s-seguridad");
    await pulsar(foco("u~b_seg"));
    await deLaEsfera("Comparar", "Sexo");
    expect(hilo()).toEqual(["Seguridad", "Por sexo"]);
    // El hilo ya dice la comparación: la línea de estado no la repite.
    expect(estado()).toEqual([]);
    expect(document.querySelector(".tb-esf")).toBeNull();
    expect(mandosBajoElTitulo()).toBe(0);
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
    await deLaEsfera("Filtro", "Sexo", "Mujer");
    expect(hilo()).toEqual(["Seguridad", "Sexo: Mujer"]);
    // El filtro puesto se cambia o se quita desde Filtro, que deja el lugar del siguiente.
    expect(await enLaEsfera("Filtro")).toEqual(["Sexo: Mujer", "Otro filtro"]);
    await tecla("t");
    expect(hilo()).toEqual(["Seguridad", "Sexo: Mujer", "Frente al total"]);
    // Con la raya del total puesta, la herramienta de Más la quita.
    expect(await enLaEsfera("Más")).toContain("Quitar el total");
    expect(capa().querySelectorAll(".tb-marca-total")).toHaveLength(5);
    expect(capa().querySelectorAll(".tb-barra-dif")).toHaveLength(5);
    expect(base()).toMatch(/^Base: \d+ casos\. ?Total: 1,283 casos\.$/);
    await deLaEsfera("Filtro", "Sexo: Mujer", "Hombre");
    expect(hilo()).toEqual(["Seguridad", "Sexo: Mujer", "Sexo: Hombre"]);
    expect(capa().querySelectorAll(".tb-marca-total")).toHaveLength(5);
    await deLaEsfera("Filtro", "Sexo: Hombre", "Quitar");
    // Sin filtro, Filtro vuelve a ofrecer las preguntas.
    expect((await enLaEsfera("Filtro")).slice(0, 3)).toEqual(["Distrito", "Sexo", "Nivel educativo"]);
    expect(base()).toBe("Base: 1,283 casos.");
    expect(capa().querySelector(".tb-marca-total")).toBeNull();
  });

  it("apagada, dice su causa dentro de su grupo y no hace nada; Esc vuelve un nivel y después devuelve el foco a quien abrió", async () => {
    await montar("s-vivienda");
    await pulsar(foco("u~b_viv"));
    await deLaEsfera("Filtro", "Sexo", "Mujer");
    // Frente al total, en una dona: no se puede. Dentro de Más solo se ve lo que se puede hacer (indicación del
    // 2026-12-18, la navaja más simple); en el primer nivel, una apagada se ve apagada y dice su causa al pulsarla.
    await deLaEsfera("Más");
    expect(herramienta("Frente al total")).toBeUndefined();
    expect(nombres().length).toBeGreaterThan(0);
    await cerrarHerramientas();
    await abrirHerramientas();
    const forma = herramienta("Forma");
    expect(forma?.getAttribute("aria-disabled")).toBe("true");
    const causa = forma?.getAttribute("aria-label")?.replace(/^Forma\. /, "") ?? "";
    expect(causa.length).toBeGreaterThan(0);
    await pulsar(forma);
    expect(document.querySelector(".tb-esf-causa")?.textContent).toBe(causa);
    expect(hilo()).toEqual(["Vivienda", "Sexo: Mujer"]);
    await cerrarHerramientas();
    // La tecla T dice la misma causa.
    await tecla("t");
    expect(document.querySelector(".tb-vivo-aviso")?.textContent).toBe("En una dona no se marca el total.");
    // Esc dentro de Comparar vuelve al primer nivel; otra vez, cierra y el foco vuelve al paso del hilo desde el que se abrió.
    const paso = capa().querySelector<HTMLElement>(".tb-esc-hilo-paso[aria-current]");
    paso?.focus();
    await deLaEsfera("Comparar");
    await tecla("Escape", document.activeElement ?? document.body);
    expect(nombres()).toEqual(["Comparar", "Filtro", "Forma", "Dos gráficos", "Más"]);
    expect(document.activeElement).toBe(herramienta("Comparar"));
    await tecla("Escape", document.activeElement ?? document.body);
    expect(document.querySelector(".tb-esf")).toBeNull();
    expect(titulo()).toBe("Vivienda");
    expect(document.activeElement).toBe(paso);
  });

  it("C sin una comparación anterior abre las herramientas en Comparar; elegida una, C la quita y la vuelve a poner", async () => {
    await montar("s-seguridad");
    await pulsar(foco("u~b_seg"));
    darLugarALaSala();
    await tecla("c");
    expect(document.querySelector('.tb-esf [role="menu"]')?.getAttribute("aria-label")).toBe("Comparar");
    expect(nombres().slice(0, 3)).toEqual(["Distrito", "Sexo", "Nivel educativo"]);
    // Del 1 al 9: el 2 elige la segunda pregunta.
    await tecla("2", document.activeElement ?? document.body);
    expect(hilo()).toEqual(["Seguridad", "Por sexo"]);
    // C la quita: quitarla da el paso anterior, así que es paso atrás (`modelo/exploracion.ts`).
    await tecla("c");
    expect(hilo()).toEqual(["Seguridad"]);
    expect(titulo()).toBe("Seguridad");
    // Y C la vuelve a poner: la última pregunta con que se comparó.
    await tecla("c");
    expect(hilo()).toEqual(["Seguridad", "Por sexo"]);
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
  it("Al lado, de la repisa: dos gráficos del mismo tamaño, sin repisa", async () => {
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
    await deLaEsfera("Dos gráficos", "Traer un gráfico", "Principal problema");
    expect(claves()).toEqual(["u~b_seg", "u~envivo_1"]);
    await deLaOpcion("u~b_seg", "4", "Filtrar los demás gráficos");
    expect(titulo()).toBe('Principal problema, entre quienes respondieron "De acuerdo" en Seguridad');
    expect(relacion()).toMatchObject({ origen: "u~b_seg", destino: "u~envivo_1", codigo: "4" });
    // El título ya dice el filtro de la relación: la línea de estado no lo repite; en Filtro sigue para cambiarlo o quitarlo.
    expect(estado()).toEqual([]);
    expect(await enLaEsfera("Filtro")).toContain("Seguridad: De acuerdo");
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
    await deLaEsfera("Filtro", "Seguridad: De acuerdo", "Quitar");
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
    await deLaEsfera("Filtro", "Sexo", "Mujer");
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
    // El filtro de la respuesta reabierta está puesto: lo dice el hilo.
    expect(hilo()).toContain("Sexo: Mujer");
    expect(await enLaEsfera("Filtro")).toContain("Sexo: Mujer");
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
