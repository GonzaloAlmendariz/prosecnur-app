// @vitest-environment happy-dom
/**
 * La tarjeta de diferencias en el tablero publicado (contrato E3, 21.5 "En el visor" y 21.7, test 15): se lee de
 * `diferencias~<escena>.json` y se dibuja fija. El paquete es el recorte real de `fixtures/paquete-con-escenas/` con la
 * tarjeta que R escribe en `diferencias-publicada.json`. Cada caso lleva lo que lo pone rojo: sin archivo, archivo de
 * otra comparación, otro filtro a la vista, gráfico que no viaja.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Escenario } from "../features/dashboard/tablero/escenas/Escenario";
import type { FuenteDeEscenas } from "../features/dashboard/tablero/escenas/fuente";
import { escenasDelRecorrido } from "../features/dashboard/tablero/escenas/entradas";
import { crearUseTarjetaDeOrigen } from "../features/dashboard/tablero/escenas/useTarjetaDeOrigen";
import { normalizarTablero } from "../features/dashboard/tablero/modelo/normalizar";
import type { Filtro } from "../features/dashboard/tablero/modelo/tipos";
import { abrirPaquete, ArchivoAusente, origenDelPaquete, rutaDeDiferencias, tarjetaDelArchivo, type LectorDeArchivos } from "./origenPaquete";
import { RecorridoDelVisor } from "./RecorridoDelVisor";
import { soltarReferenciasAusentes } from "./recorridosDelVisor";

const RAIZ = path.join(__dirname, "fixtures", "paquete-con-escenas");
const crudo = (ruta: string): unknown => JSON.parse(readFileSync(path.join(RAIZ, ruta), "utf8"));
const PUBLICADAS = JSON.parse(readFileSync(path.resolve(__dirname, "../../../api/tests/testthat/fixtures/tablero/diferencias-publicada.json"), "utf8")) as { casos: { nombre: string; proyeccion: Record<string, unknown> }[] };
const TARJETA = PUBLICADAS.casos.find((c) => c.nombre === "grupo_chico")?.proyeccion;
const D = { bloque: "barras_3", lado: null, variable: "A1_leg", codigo: "4", por: "E2_sex", otra: null };
const RUTA = rutaDeDiferencias("r1", "e08");

type Documento = { recorridos: { pasos: (Record<string, unknown> & { estado: Record<string, unknown> })[] }[] };
/** El documento publicado con la tarjeta guardada en e08. */
function documento(estado: Record<string, unknown> = {}): Documento {
  const t = crudo("tablero.json") as Documento;
  const e08 = t.recorridos[0].pasos[0];
  e08.estado = { ...e08.estado, filtro: [], diferencias: D, ...estado };
  return t;
}
const lector = (archivos: Record<string, unknown>, leidos: string[] = []): LectorDeArchivos => async (ruta) => {
  leidos.push(ruta);
  if (ruta in archivos) return archivos[ruta];
  try {
    return crudo(ruta);
  } catch {
    throw new ArchivoAusente(ruta);
  }
};
const archivo = (diferencias: unknown) => ({ recorrido: "r1", escena: "e08", diferencias });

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
const asentar = async () => {
  for (let i = 0; i < 6; i += 1) await act(async () => new Promise((r) => setTimeout(r, 15)));
};

async function abrir(archivos: Record<string, unknown>, presentando = false, leidos: string[] = []) {
  const leer = lector({ "tablero.json": documento(), ...archivos }, leidos);
  const paquete = await abrirPaquete(leer);
  const origen = origenDelPaquete(leer, paquete.tablero);
  await act(async () =>
    root.render(
      <RecorridoDelVisor paquete={paquete} origen={origen} leer={leer} bases={{ activa: null, varias: false, listas: {} }} recorrido={paquete.tablero.recorridos[0]} indice={0} presentando={presentando} movimientoReducido alCambiar={() => undefined} alVolver={() => undefined} />,
    ),
  );
  await asentar();
}
const tarjeta = () => document.querySelector<HTMLElement>(".tb-esc-capa:not(.is-saliendo) .tb-tarj");

describe("el archivo de la tarjeta", () => {
  it("va en diferencias~<escena>.json, con los nombres del paquete", () => {
    expect(RUTA).toBe("datos/_recorridos/r1/diferencias~e08.json");
    expect(rutaDeDiferencias("r 1", "e 8")).toBe("datos/_recorridos/r~201/diferencias~e~208.json");
    expect(tarjetaDelArchivo(archivo(TARJETA))?.grupos.length).toBeGreaterThan(0);
    expect(tarjetaDelArchivo({ diferencias: {} })).toBeNull();
  });

  it("el origen lo lee una vez y, si no está, dice que no lo trae", async () => {
    const leidos: string[] = [];
    const t = normalizarTablero(documento());
    const origen = origenDelPaquete(lector({ [RUTA]: archivo(TARJETA) }, leidos), t);
    await origen.diferenciasDeEscena?.("r1", "e08");
    await origen.diferenciasDeEscena?.("r1", "e08");
    expect(leidos).toEqual([RUTA]);
    expect(await origenDelPaquete(lector({}), t).diferenciasDeEscena?.("r1", "e08")).toBeNull();
  });
});

describe("lo que se lee una vez se comparte", () => {
  it("retirarse uno (la lectura) no corta las cifras del otro (la presentación)", async () => {
    const conSenal: LectorDeArchivos = (ruta, senal) =>
      new Promise((ok, mal) => {
        senal?.addEventListener("abort", () => mal(new Error("The user aborted a request.")));
        setTimeout(() => lector({})(ruta).then(ok, mal), 20);
      });
    const t = normalizarTablero(documento());
    const origen = origenDelPaquete(conSenal, t);
    const propia = { id: "_recorridos:r1", nombre: "", icono: "", base_datos: null, filtro: null, bloques: [{ ...t.paginas[0].bloques[0], id: "g_prop", consulta: t.recorridos[0].graficos[0].consulta }] };
    const control = new AbortController();
    const uno = origen.resultadosDePropios?.("r1", propia, [], control.signal);
    const otro = origen.resultadosDePropios?.("r1", propia, []);
    const comparaciones = origen.comparacionesDeEscena?.("r1", "e13", control.signal);
    const otras = origen.comparacionesDeEscena?.("r1", "e13");
    control.abort();
    expect((await otro)?.resultados.g_prop?.base).toBe(1283);
    expect(await otras).toHaveLength(1);
    await Promise.allSettled([uno, comparaciones]);
  });
});

describe("la tarjeta en el recorrido publicado", () => {
  it("se lee y se dibuja fija: fichas a la vista sin botón ni foco, sin cerrar y con las cifras del archivo", async () => {
    await abrir({ [RUTA]: archivo(TARJETA) });
    expect(tarjeta()?.textContent).toContain("De acuerdo");
    expect(tarjeta()?.querySelectorAll(".tb-tarj-fila").length).toBeGreaterThan(1);
    expect(tarjeta()?.querySelector("button, select, a, [tabindex], [role='button']")).toBeNull();
    const fichas = [...(tarjeta()?.querySelectorAll(".tb-tarj-ficha") ?? [])];
    expect(fichas.length).toBeGreaterThan(1);
    expect(fichas.filter((f) => f.hasAttribute("data-pulsada"))).toHaveLength(1);
  });

  it("al presentar, Esc no hace nada sobre la tarjeta y no hay modo en vivo", async () => {
    await abrir({ [RUTA]: archivo(TARJETA) }, true);
    const enPres = document.querySelector("[aria-label^='Presentación'] .tb-tarj");
    expect(enPres).not.toBeNull();
    expect(enPres?.querySelector("button, select")).toBeNull();
    expect([...document.querySelectorAll(".tb-pres-ctl button")].some((b) => /Preguntar|Guardar como escena/.test(b.textContent ?? ""))).toBe(false);
  });

  it("sin su archivo lo dice; con uno que no se puede leer o de otra comparación, también", async () => {
    await abrir({});
    expect(tarjeta()?.querySelector(".tb-tarj-cuerpo")?.textContent).toBe("El tablero publicado no trae la tarjeta de diferencias de esta escena.");
    await abrir({ [RUTA]: archivo({ ...TARJETA, estado: "raro" }) });
    expect(tarjeta()?.textContent).toContain("no trae la tarjeta");
    await abrir({ [RUTA]: archivo({ ...TARJETA, codigo: "5" }) });
    expect(tarjeta()?.textContent).toContain("no trae la tarjeta");
    expect(tarjeta()?.querySelector(".tb-tarj-fila")).toBeNull();
  });

  it("con otro filtro a la vista no muestra cifras y ni siquiera lee el archivo", async () => {
    const leidos: string[] = [];
    const leer = lector({ [RUTA]: archivo(TARJETA) }, leidos);
    const tablero = normalizarTablero(documento());
    const recorrido = tablero.recorridos[0];
    const origen = origenDelPaquete(leer, tablero);
    const fuente: FuenteDeEscenas = {
      tablero,
      recorrido,
      estudio: { casos: null, ambito: null, periodo: null },
      ficha: { estado: "cargando" },
      useCargas: () => ({ porGrupo: {}, calculando: false }),
      useTarjeta: crearUseTarjetaDeOrigen({ origen, recorrido, tablero }),
    };
    const dibujar = async (filtro: Filtro[]) => {
      const escenas = escenasDelRecorrido(tablero, recorrido).map((e) => (e.id === "e08" ? { ...e, estado: { ...e.estado, filtro } } : e));
      await act(async () => root.render(<Escenario fuente={fuente} escenas={escenas} indice={0} movimientoReducido quieto />));
      await asentar();
    };
    await dibujar([{ variable: "M5_district", codigo: "sjl" }]);
    expect(tarjeta()?.querySelector(".tb-tarj-cuerpo")?.textContent).toBe("No disponible con este filtro");
    expect(tarjeta()?.querySelector(".tb-tarj-fila")).toBeNull();
    expect(leidos).toEqual([]);
    await dibujar([]);
    expect(tarjeta()?.querySelectorAll(".tb-tarj-fila").length).toBeGreaterThan(1);
    // Y de vuelta: las cifras leídas no quedan a la vista con otro filtro.
    await dibujar([{ variable: "M5_district", codigo: "sjl" }]);
    expect(tarjeta()?.querySelector(".tb-tarj-fila")).toBeNull();
  });
});

describe("una tarjeta cuyo gráfico no viaja", () => {
  it("se suelta y la escena queda entre las que citan algo que no viaja; el tablero abre", () => {
    const t = documento();
    (t as unknown as { paginas: { bloques: unknown[] }[] }).paginas[0].bloques = [];
    const { crudo: limpio, ausentes } = soltarReferenciasAusentes(t);
    expect(ausentes.has("r1/e08")).toBe(true);
    const e08 = (limpio as Documento).recorridos[0].pasos[0];
    expect(e08.estado.diferencias).toBeNull();
    expect(() => normalizarTablero(limpio)).not.toThrow();
  });

  it("una tarjeta que cita un gráfico borrado, con los de la escena en su sitio, también", () => {
    const { crudo: limpio, ausentes } = soltarReferenciasAusentes(documento({ diferencias: { ...D, bloque: "borrado" } }));
    expect(ausentes.has("r1/e08")).toBe(true);
    expect((limpio as Documento).recorridos[0].pasos[0].estado.diferencias).toBeNull();
    expect(() => normalizarTablero(limpio)).not.toThrow();
  });

  it("una cuyo gráfico viaja pero no está en el encuadre se suelta para que el tablero abra; con todo en su sitio no se toca", () => {
    const suelta = soltarReferenciasAusentes(documento({ diferencias: { ...D, bloque: "g_prop" } }));
    expect((suelta.crudo as Documento).recorridos[0].pasos[0].estado.diferencias).toBeNull();
    expect(suelta.ausentes.size).toBe(0);
    const entera = soltarReferenciasAusentes(documento());
    expect((entera.crudo as Documento).recorridos[0].pasos[0].estado.diferencias).toEqual(D);
    expect(entera.ausentes.size).toBe(0);
  });
});
