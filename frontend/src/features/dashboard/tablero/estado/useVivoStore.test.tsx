// @vitest-environment happy-dom
/**
 * Estado de responder en vivo (contrato de escenas, 4.1): "Volver al guion" deja la escena como estaba, pasar a otra
 * escena descarta lo hecho, nada se escribe en el documento ni lo marca como modificado, y una respuesta que el motor
 * no puede dar deja la escena como estaba con un aviso que dice la causa (nunca una cifra vieja como nueva).
 *
 * Usa la fuente de escenas real de la app con el resolver del arnés (microdatos sintéticos con la forma del motor).
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { PedidoResolver } from "../../../../api/dashboardTablero";
import { CASOS, FICHA_VIVA, FUENTE_VIVA, PEDIDOS, TABLERO_VIVO, crearResolverDelArnes } from "../arnes/vivoDelArnes";
import { escenasDelRecorrido } from "../escenas/entradas";
import type { ControlDelVivo } from "../escenas/fuente";
import { CAUSA_ORDEN_ESCALA, motivoSinOrdenarEnLaEscena } from "../escenas/ordenEnVivo";
import { conFiltro, conTraido, SIN_VIVO } from "../modelo/consultasEnVivo";
import type { RespuestaResolver, Tablero } from "../modelo/tipos";
import { AVISO_SIN_SEGUNDO_FILTRO } from "./resolverConTope";
import { useFuenteDeEscenasEnVivo } from "./useCargasEnVivo";
import { olvidarResultados } from "./useResultados";
import { useTableroStore } from "./useTableroStore";
import { hiloDe, pasoPropuesto, pasoVigente, useVivoStore } from "./useVivoStore";

const recorrido = TABLERO_VIVO.recorridos[0];
const escenas = escenasDelRecorrido(TABLERO_VIVO, recorrido);
const iLaboral = escenas.findIndex((e) => e.id === "s-laboral");
const MUJER = { variable: "E_sex", codigo: "2" };

let control: ControlDelVivo | null = null;
let resolver: (p: PedidoResolver) => Promise<RespuestaResolver> = crearResolverDelArnes(() => TABLERO_VIVO, 0);

function Prueba({ indice }: { indice: number }) {
  const fuente = useFuenteDeEscenasEnVivo({
    tablero: TABLERO_VIVO,
    guardado: TABLERO_VIVO,
    recorrido,
    estudio: { casos: CASOS, ambito: null, periodo: null },
    ficha: FICHA_VIVA,
    rotulo: (v) => v,
    resolver,
  });
  const c = fuente?.vivo?.usar({ fuente, escenas, indice, activa: null }) ?? null;
  control = c;
  return null;
}

let host: HTMLDivElement;
let root: Root;
const esperar = async (ms = 30) => {
  await act(async () => new Promise((r) => setTimeout(r, ms)));
};
const pintar = async (indice: number) => {
  await act(async () => root.render(<Prueba indice={indice} />));
  await esperar();
};
const hacer = async (f: (c: ControlDelVivo) => void) => {
  await act(async () => f(control as ControlDelVivo));
  for (let i = 0; i < 6; i += 1) await esperar(20);
};

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  olvidarResultados();
  PEDIDOS.length = 0;
  resolver = crearResolverDelArnes(() => TABLERO_VIVO, 0);
  useVivoStore.getState().reiniciar();
  useTableroStore.setState({ carga: "listo", documento: TABLERO_VIVO, guardado: TABLERO_VIVO, fuente: FUENTE_VIVA, estadoDeGuardado: "guardado" });
  control = null;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe("el store en vivo", () => {
  it("una respuesta pasa a la vista solo al confirmarse; volver al guion la deja retomable", () => {
    const s = useVivoStore.getState();
    s.entrarEn("s-laboral");
    s.proponer("s-laboral", conFiltro(SIN_VIVO, MUJER));
    expect(pasoVigente(useVivoStore.getState()).condiciones).toEqual(SIN_VIVO);
    expect(pasoPropuesto(useVivoStore.getState())?.condiciones).toEqual(conFiltro(SIN_VIVO, MUJER));
    useVivoStore.getState().confirmar();
    expect(pasoVigente(useVivoStore.getState()).condiciones.filtro).toEqual([MUJER]);
    useVivoStore.getState().volver();
    expect(pasoVigente(useVivoStore.getState()).condiciones).toEqual(SIN_VIVO);
  });

  it("pasar a otra escena deja la anterior en su guion, con su hilo retomable, y el aviso se queda", () => {
    const s = useVivoStore.getState();
    s.entrarEn("s-laboral");
    s.proponer("s-laboral", conFiltro(SIN_VIVO, MUJER));
    useVivoStore.getState().confirmar();
    useVivoStore.getState().avisar("guardada", "Escena guardada en el guion, en el lugar 4.");
    useVivoStore.getState().entrarEn("s-puerto");
    const d = useVivoStore.getState();
    expect(pasoVigente(d).condiciones).toEqual(SIN_VIVO);
    expect(d.escena).toBe("s-puerto");
    expect(hiloDe(d, "s-laboral")).toMatchObject({ cursor: 0, retomar: 1 });
    expect(hiloDe(d, "s-laboral").pasos).toHaveLength(2);
    expect(d.mensaje?.texto).toBe("Escena guardada en el guion, en el lugar 4.");
  });

  it("un rechazo deja la escena como estaba y dice la causa", () => {
    const s = useVivoStore.getState();
    s.entrarEn("s-laboral");
    s.proponer("s-laboral", conFiltro(SIN_VIVO, MUJER));
    useVivoStore.getState().rechazar("La pregunta no se puede calcular en esta base.");
    const d = useVivoStore.getState();
    expect(pasoVigente(d).condiciones).toEqual(SIN_VIVO);
    expect(d.propuesta).toBeNull();
    expect(d.mensaje).toMatchObject({ tipo: "error", texto: "La pregunta no se puede calcular en esta base." });
  });
});

describe("responder en vivo con el motor", () => {
  it("filtrar: la escena viva tiene el filtro cuando llegan sus cifras, y nada se escribe en el documento", async () => {
    await pintar(iLaboral);
    const doc: Tablero | null = useTableroStore.getState().documento;
    await hacer((c) => c.hacer({ tipo: "estado", estado: conFiltro(SIN_VIVO, MUJER) }));
    const c = control as ControlDelVivo;
    expect(c.enVivo).toBe(true);
    expect(c.calculando).toBe(false);
    expect(c.escenas[iLaboral].estado.filtro).toEqual([MUJER]);
    expect(c.escenas[iLaboral].titular).not.toBe(escenas[iLaboral].titular);
    expect(useTableroStore.getState().documento).toBe(doc);
    expect(useTableroStore.getState().estadoDeGuardado).toBe("guardado");
  });

  it("un filtro sin declarar va como consulta suelta, con su corte", async () => {
    await pintar(iLaboral);
    PEDIDOS.length = 0;
    await hacer((c) => c.hacer({ tipo: "estado", estado: conFiltro(SIN_VIVO, MUJER) }));
    expect(PEDIDOS.some((p) => p.bloques?.length)).toBe(false);
    const suelto = PEDIDOS.find((p) => p.consultas && "b_lab" in p.consultas);
    expect(suelto?.corte).toEqual([MUJER]);
  });

  it("si el motor responde con un error, la escena se queda como estaba y el aviso dice la causa", async () => {
    await pintar(iLaboral);
    await hacer((c) => c.hacer({ tipo: "estado", estado: conTraido(SIN_VIVO, "I_ing") }));
    const c = control as ControlDelVivo;
    expect(c.enVivo).toBe(false);
    expect(c.escenas[iLaboral]).toBe(escenas[iLaboral]);
    expect(c.mensaje?.tipo).toBe("error");
    expect(c.mensaje?.texto).toBeTruthy();
  });

  it("una cifra que llega sin uno de sus filtros no se presenta como la respuesta", async () => {
    const base = crearResolverDelArnes(() => TABLERO_VIVO, 0);
    resolver = async (p) => {
      const r = await base(p);
      const marcar = (x: RespuestaResolver["consultas"]) =>
        Object.fromEntries(Object.entries(x).map(([k, v]) => [k, { ...v, avisos: [...v.avisos, { codigo: AVISO_SIN_SEGUNDO_FILTRO, mensaje: "Esta cifra no aplica el filtro de Sexo.", etiquetas: [], codigos: [], casos: null }] }]));
      return p.corte?.length ? { ...r, consultas: marcar(r.consultas) } : r;
    };
    await pintar(iLaboral);
    await hacer((c) => c.hacer({ tipo: "estado", estado: conFiltro(SIN_VIVO, MUJER) }));
    const c = control as ControlDelVivo;
    expect(c.enVivo).toBe(false);
    expect(c.mensaje?.texto).toBe("Esta cifra no aplica el filtro de Sexo.");
  });

  it("volver al guion y pasar a otra escena dejan las escenas del guion", async () => {
    await pintar(iLaboral);
    await hacer((c) => c.hacer({ tipo: "estado", estado: conFiltro(SIN_VIVO, MUJER) }));
    await hacer((c) => c.volver());
    expect((control as ControlDelVivo).escenas[iLaboral]).toBe(escenas[iLaboral]);
    await hacer((c) => c.hacer({ tipo: "estado", estado: conFiltro(SIN_VIVO, MUJER) }));
    await pintar(iLaboral + 1);
    expect((control as ControlDelVivo).enVivo).toBe(false);
    await pintar(iLaboral);
    expect((control as ControlDelVivo).enVivo).toBe(false);
  });

  it("guardar como escena: con un filtro sin declarar pide declararlo; al declarar, el documento gana la escena después de la actual", async () => {
    await pintar(iLaboral);
    await hacer((c) => c.hacer({ tipo: "estado", estado: conFiltro(SIN_VIVO, MUJER) }));
    let r: ReturnType<ControlDelVivo["guardar"]> | null = null;
    await hacer((c) => {
      r = c.guardar();
    });
    expect(r).toMatchObject({ tipo: "declarar" });
    await hacer((c) => {
      r = c.guardar(true);
    });
    expect(r).toEqual({ tipo: "guardada", indice: iLaboral + 1 });
    const doc = useTableroStore.getState().documento as Tablero;
    expect(doc.recorridos[0].pasos).toHaveLength(recorrido.pasos.length + 1);
    expect(doc.cortes.variables).toContain("E_sex");
    expect(useVivoStore.getState().mensaje?.texto).toBe(`Escena guardada en el guion, en el lugar ${iLaboral + 2}.`);
    expect(pasoVigente(useVivoStore.getState()).condiciones).toEqual(SIN_VIVO);
  });
});

// "Ordenar" no reordena una escala: el control de la app entrega las preguntas de la fuente con su marca de escala, como
// el del tablero publicado. Sin ellas se decidía solo por el tipo de gráfico y una escala en barras se ordenaba.
describe("las preguntas de la sala en la app", () => {
  it("el control las entrega, y con ellas una lista ordinal no se ordena y una nominal sí", async () => {
    const variables = FUENTE_VIVA.variables.map((v) => (v.variable === "S_seg" ? { ...v, ordinal: true } : v));
    useTableroStore.setState({ fuente: { ...FUENTE_VIVA, variables } });
    await pintar(iLaboral);
    const preguntas = control?.preguntas;
    expect(preguntas?.get("S_seg")?.ordinal).toBe(true);
    expect(preguntas?.get("L_sit")?.ordinal).toBeUndefined();
    const ctx = { tablero: TABLERO_VIVO, ...(preguntas ? { preguntas } : {}) };
    expect(motivoSinOrdenarEnLaEscena(ctx, { recorrido }, "b_seg")).toBe(CAUSA_ORDEN_ESCALA);
    expect(motivoSinOrdenarEnLaEscena(ctx, { recorrido }, "b_lab")).toBeNull();
    // Sin las preguntas, la escala en barras pasaba por ordenable: el defecto.
    expect(motivoSinOrdenarEnLaEscena({ tablero: TABLERO_VIVO }, { recorrido }, "b_seg")).toBeNull();
  });
});
