// @vitest-environment happy-dom
/**
 * Regresiones de la revisión independiente del gráfico en foco (2026-11-24): el paso que entra al hilo es siempre coherente
 * con su escena, lo que se guarda es lo que se ve, un error del motor no rechaza un paso válido y, mientras se espera una
 * respuesta, botones, teclas y gestos ven el mismo nivel.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { PedidoResolver } from "../../../../api/dashboardTablero";
import type { PedidoDeDiferencias } from "../../../../api/dashboardTableroDiferencias";
import { CASOS, FICHA_VIVA, FUENTE_VIVA, TABLERO_VIVO, crearResolverDelArnes } from "../arnes/vivoDelArnes";
import { escenasDelRecorrido } from "../escenas/entradas";
import type { ControlDelVivo, OpcionDeEscena } from "../escenas/fuente";
import { conFiltro, conResaltada, conTarjeta, conTraido, sinTraido, SIN_VIVO } from "../modelo/consultasEnVivo";
import type { Escena, RespuestaResolver, Tablero } from "../modelo/tipos";
import { useFuenteDeEscenasEnVivo } from "./useCargasEnVivo";
import { olvidarResultados } from "./useResultados";
import { useTableroStore } from "./useTableroStore";
import { hiloDe, pasoVigente, useVivoStore } from "./useVivoStore";

vi.mock("../../../../api/dashboardTableroDiferencias", async (original) => ({
  ...(await original<typeof import("../../../../api/dashboardTableroDiferencias")>()),
  apiTableroDiferencias: (_: PedidoDeDiferencias) => new Promise(() => undefined),
}));

const TABLERO: Tablero = { ...TABLERO_VIVO, cortes: { ...TABLERO_VIVO.cortes, variables: ["E_dist", "E_sex", "E_niv", "L_sit", "V_viv"] } };
const recorrido = TABLERO.recorridos[0];
const delGuion = escenasDelRecorrido(TABLERO, recorrido);
const iViv = delGuion.findIndex((e) => e.id === "s-vivienda");
const MUJER = { variable: "E_sex", codigo: "2" };
const HOMBRE = { variable: "E_sex", codigo: "1" };

let control: ControlDelVivo | null = null;
let resolver: (p: PedidoResolver) => Promise<RespuestaResolver>;

function Prueba({ escenas }: { escenas: readonly Escena[] }) {
  const fuente = useFuenteDeEscenasEnVivo({ tablero: TABLERO, guardado: TABLERO, recorrido, estudio: { casos: CASOS, ambito: null, periodo: null }, ficha: FICHA_VIVA, rotulo: (v) => v, resolver });
  control = fuente?.vivo?.usar({ fuente, escenas, indice: iViv, activa: null }) ?? null;
  return null;
}

let host: HTMLDivElement;
let root: Root;
const esperar = async (ms = 30) => act(async () => new Promise((r) => setTimeout(r, ms)));
const asentar = async () => {
  for (let k = 0; k < 8; k += 1) await esperar(15);
};
const pintar = async (escenas: readonly Escena[] = delGuion) => {
  await act(async () => root.render(<Prueba escenas={escenas} />));
  await asentar();
};
const C = () => control as ControlDelVivo;
const hacer = async (f: (c: ControlDelVivo) => void) => {
  await act(async () => f(C()));
  await asentar();
};
const opcion = (bloque: string, variable: string, codigo: string): OpcionDeEscena => ({ bloque, lado: null, categoria: { variable, codigo }, celda: null, resultado: null, elemento: document.body, punto: null });

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  olvidarResultados();
  resolver = crearResolverDelArnes(() => TABLERO, 0);
  useVivoStore.getState().reiniciar();
  useTableroStore.setState({ carga: "listo", documento: TABLERO, guardado: TABLERO, fuente: FUENTE_VIVA, estadoDeGuardado: "guardado" });
  control = null;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const guardada = (): Escena => {
  let r: ReturnType<ControlDelVivo["guardar"]> | null = null;
  act(() => {
    r = C().guardar(true);
  });
  const x = r as ReturnType<ControlDelVivo["guardar"]> | null;
  if (x?.tipo !== "guardada") throw new Error(JSON.stringify(x));
  return useTableroStore.getState().documento?.recorridos[0].pasos[x.indice].escena as Escena;
};

describe("el paso que entra al hilo es coherente", () => {
  it("1. Foco desde el menú de otro gráfico quita la tarjeta del anterior", async () => {
    await pintar();
    await hacer((c) => c.alOpcion(opcion("b_viv", "V_viv", "1")));
    await hacer((c) => c.elegirDelMenu({ tipo: "tarjeta", por: "E_sex", otra: null }));
    expect(C().tarjeta).not.toBeNull();
    await hacer((c) => c.alOpcion(opcion("b_lab", "L_sit", "1")));
    await hacer((c) => c.elegirDelMenu({ tipo: "foco", clave: "u~b_lab" }));
    expect(C().exploracion.foco?.claves).toEqual(["u~b_lab"]);
    expect(C().tarjeta).toBeNull();
    expect(pasoVigente(useVivoStore.getState()).condiciones.tarjeta).toBeUndefined();
  });

  it("2. quitar el gráfico traído que está en foco vuelve al guion, con Guardar sin nada que guardar", async () => {
    await pintar();
    await hacer((c) => c.hacer({ tipo: "estado", estado: conTraido(SIN_VIVO, "E_sex") }));
    const id = pasoVigente(useVivoStore.getState()).condiciones.traidos[0].id;
    await hacer((c) => c.exploracion.enfocar(`u~${id}`));
    expect(C().exploracion.nivel).toBe("foco");
    // El paso ya entra coherente: sin el gráfico en foco es el guion, que no espera cifras ni pasa por el hilo.
    let alProponer: unknown = "sin leer";
    await hacer((c) => {
      c.hacer({ tipo: "estado", estado: sinTraido(pasoVigente(useVivoStore.getState()).condiciones, id) });
      alProponer = useVivoStore.getState().propuesta;
    });
    expect(alProponer).toBeNull();
    expect(C().exploracion.nivel).toBe("guion");
    expect(C().ahora().nivel).toBe("guion");
    expect(C().enVivo).toBe(false);
    expect(C().guardar()).toMatchObject({ tipo: "no_se_puede" });
  });

  it("2. un gráfico que se borró mientras se exploraba ya no está en el hilo al volver", async () => {
    await pintar();
    await hacer((c) => c.exploracion.enfocar("u~b_lab"));
    expect(C().exploracion.nivel).toBe("foco");
    const sinLab = delGuion.map((e) => (e.id === "s-vivienda" ? { ...e, composicion: "uno-ancho" as const, encuadre: { ...e.encuadre, bloques: e.encuadre.bloques.filter((b) => b.bloque !== "b_lab") } } : e));
    await pintar(sinLab);
    expect(C().exploracion.nivel).toBe("guion");
    expect(C().ahora().nivel).toBe("guion");
    expect(hiloDe(useVivoStore.getState(), "s-vivienda").pasos).toHaveLength(1);
  });
});

describe("lo que se guarda es lo que se ve", () => {
  it("3. la opción resaltada en otro gráfico no se guarda desde el foco; la del gráfico a la vista, sí", async () => {
    await pintar();
    await hacer((c) => c.hacer({ tipo: "estado", estado: conResaltada(SIN_VIVO, { bloque: "b_viv", variable: "V_viv", codigo: "2" }) }));
    await hacer((c) => c.exploracion.enfocar("u~b_lab"));
    expect(guardada().estado.resaltada).toBeNull();
    useVivoStore.getState().reiniciar();
    await pintar();
    await hacer((c) => c.hacer({ tipo: "estado", estado: conResaltada(SIN_VIVO, { bloque: "b_viv", variable: "V_viv", codigo: "2" }) }));
    await hacer((c) => c.exploracion.enfocar("u~b_viv"));
    expect(guardada().estado.resaltada).toBe("2");
  });

  it("4. el filtro sobre la pregunta del único gráfico se guarda como opción resaltada, no como filtro", async () => {
    await pintar();
    await hacer((c) => c.hacer({ tipo: "estado", estado: conFiltro(SIN_VIVO, { variable: "L_sit", codigo: "2" }) }));
    await hacer((c) => c.exploracion.enfocar("u~b_lab"));
    const e = guardada();
    expect(e.encuadre.bloques.map((b) => b.bloque)).toEqual(["b_lab"]);
    expect(e.estado).toMatchObject({ filtro: [], resaltada: "2" });
  });
});

describe("errores y esperas", () => {
  it("5. tras un error del motor, atrás llega al paso anterior sin la causa vieja, y la respuesta siguiente también", async () => {
    const base = crearResolverDelArnes(() => TABLERO, 0);
    resolver = (p) => (p.corte?.some((f) => f.variable === "E_niv") ? Promise.reject(new Error("sin conexión")) : base(p));
    await pintar();
    await hacer((c) => c.hacer({ tipo: "estado", estado: conFiltro(SIN_VIVO, MUJER) }));
    await hacer((c) => c.hacer({ tipo: "estado", estado: conFiltro(SIN_VIVO, HOMBRE) }));
    await hacer((c) => c.hacer({ tipo: "estado", estado: conFiltro(SIN_VIVO, { variable: "E_dist", codigo: "1" }) }));
    expect(pasoVigente(useVivoStore.getState()).condiciones.filtro).toEqual([{ variable: "E_dist", codigo: "1" }]);
    await hacer((c) => c.hacer({ tipo: "estado", estado: conFiltro(SIN_VIVO, { variable: "E_niv", codigo: "1" }) }));
    expect(C().mensaje?.tipo).toBe("error");
    await hacer((c) => void c.exploracion.atras());
    expect(pasoVigente(useVivoStore.getState()).condiciones.filtro).toEqual([HOMBRE]);
    expect(C().mensaje?.tipo).not.toBe("error");
  });

  it("5. volver a pedir lo que falló lo pide de verdad: no se rechaza con la causa de antes", async () => {
    const base = crearResolverDelArnes(() => TABLERO, 0);
    let caido = true;
    resolver = (p) => (caido && p.corte?.length ? Promise.reject(new Error("sin conexión")) : base(p));
    await pintar();
    await hacer((c) => c.hacer({ tipo: "estado", estado: conFiltro(SIN_VIVO, MUJER) }));
    expect(C().mensaje?.tipo).toBe("error");
    caido = false;
    await hacer((c) => c.hacer({ tipo: "estado", estado: conFiltro(SIN_VIVO, MUJER) }));
    expect(pasoVigente(useVivoStore.getState()).condiciones.filtro).toEqual([MUJER]);
    expect(C().mensaje?.tipo).not.toBe("error");
  });

  it("7. la ficha elegida mientras se espera otra respuesta se conserva al llegar, y cambiar la de un paso intermedio corta Rehacer", async () => {
    const s = useVivoStore.getState();
    const t = { bloque: "b_lab", lado: null, variable: "L_sit", codigo: "1", segmento: null } as const;
    s.entrarEn("s-vivienda");
    s.proponer("s-vivienda", conTarjeta(SIN_VIVO, t), { comparacion: { por: "E_sex", otra: null } });
    useVivoStore.getState().confirmar();
    useVivoStore.getState().proponer("s-vivienda", conFiltro(conTarjeta(SIN_VIVO, t), { variable: "E_niv", codigo: "1" }));
    useVivoStore.getState().fijarComparacion({ por: "E_dist", otra: null });
    useVivoStore.getState().confirmar();
    expect(pasoVigente(useVivoStore.getState()).comparacion).toEqual({ por: "E_dist", otra: null });
    expect(hiloDe(useVivoStore.getState(), "s-vivienda").pasos.map((p) => p.comparacion?.por ?? null)).toEqual([null, "E_dist", "E_dist"]);
    const h = hiloDe(useVivoStore.getState(), "s-vivienda");
    useVivoStore.setState({ hilos: { "s-vivienda": { ...h, cursor: 1 } } });
    useVivoStore.getState().fijarComparacion({ por: "E_sex", otra: null });
    expect(hiloDe(useVivoStore.getState(), "s-vivienda")).toMatchObject({ cursor: 1, retomar: 1 });
    expect(hiloDe(useVivoStore.getState(), "s-vivienda").pasos).toHaveLength(2);
  });

  it("8. mientras se espera una respuesta, el nivel y lo que se puede hacer son los de la respuesta pedida", async () => {
    await pintar();
    const base = resolver;
    let soltar: () => void = () => undefined;
    const compuerta = new Promise<void>((r) => {
      soltar = r;
    });
    resolver = async (p) => {
      if (p.corte?.length) await compuerta;
      return base(p);
    };
    await pintar();
    await act(async () => C().hacer({ tipo: "estado", estado: conFiltro(SIN_VIVO, MUJER) }));
    await esperar(40);
    expect(C().calculando).toBe(true);
    expect(C().ahora().nivel).toBe("escena");
    expect(C().exploracion.nivel).toBe("escena");
    expect(C().exploracion.puede).toEqual({ atras: true, rehacer: false, retomar: false });
    // Atrás deja de esperar: la escena sigue en su guion.
    await hacer((c) => void c.exploracion.atras());
    expect(C().calculando).toBe(false);
    expect(C().exploracion.nivel).toBe("guion");
    soltar();
  });
});
