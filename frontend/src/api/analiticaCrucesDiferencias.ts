// analiticaCrucesDiferencias.ts: la lista de diferencias entre grupos de las tablas de Cruces
// (`POST /api/analitica/cruces/diferencias`, `analitica_cruces_diferencias.R`). Todas las cifras llegan calculadas.

import { lectorDeR } from "./analitica";
import { apiFetch, handle, headers } from "./core";

/** `codigo`: el de su columna; `null` en "Resto de los casos". */
export type GrupoDeDiferencia = { codigo: string | null; etiqueta: string; pct: number; base_n: number };

/** Una respuesta que se distingue entre los grupos de una variable de cruce: el par marcado con más distancia. */
export type DiferenciaDeCruces = {
  variable: string;
  pregunta: string;
  /** ADR 0157: el servicio de una pregunta de un grupo que se repite. */
  servicio: string | null;
  servicio_etiqueta: string | null;
  fila: string;
  respuesta: string;
  cruce: string;
  cruce_etiqueta: string;
  mayor: GrupoDeDiferencia;
  menor: GrupoDeDiferencia;
  /** El código de la columna cuya celda lleva la letra. */
  columna: string;
  puntos: number;
  fragil: boolean;
  /** Cuántos pares de grupos más marcó la prueba en la misma respuesta. */
  otros_pares: number;
};

export type DiferenciasDeCruces = {
  /** Las letras de diferencias están activas en los ajustes. */
  con_letras: boolean;
  diferencias: DiferenciaDeCruces[];
  /** Las variables con alguna diferencia. */
  preguntas: string[];
  cruces_revisados: number;
  cruces_con_diferencias: number;
  cruces_sin_comparar: number;
};

export class DiferenciasDeCrucesInvalidas extends Error {
  constructor(campo: string) {
    super(`La lista de diferencias llegó incompleta (${campo}).`);
    this.name = "DiferenciasDeCrucesInvalidas";
  }
}

export function normalizarDiferenciasDeCruces(raw: unknown): DiferenciasDeCruces {
  const { objeto, lista, texto, numero, logico, exigido, textos } = lectorDeR((campo) => new DiferenciasDeCrucesInvalidas(campo));
  const r = objeto(raw);
  const grupo = (v: unknown, donde: string): GrupoDeDiferencia => {
    const g = objeto(v);
    return {
      codigo: texto(g.codigo),
      etiqueta: exigido(texto(g.etiqueta), `${donde}.etiqueta`),
      pct: exigido(numero(g.pct), `${donde}.pct`),
      base_n: exigido(numero(g.base_n), `${donde}.base_n`),
    };
  };
  return {
    con_letras: logico(r.con_letras),
    diferencias: lista(r.diferencias).map((item, i): DiferenciaDeCruces => {
      const d = objeto(item);
      const donde = `diferencias[${i}]`;
      const codigo = (campo: string) => exigido(texto(d[campo]), `${donde}.${campo}`);
      return {
        variable: codigo("variable"),
        pregunta: texto(d.pregunta) ?? codigo("variable"),
        servicio: texto(d.servicio),
        servicio_etiqueta: texto(d.servicio_etiqueta),
        fila: codigo("fila"),
        respuesta: texto(d.respuesta) ?? codigo("fila"),
        cruce: codigo("cruce"),
        cruce_etiqueta: texto(d.cruce_etiqueta) ?? codigo("cruce"),
        mayor: grupo(d.mayor, `${donde}.mayor`),
        menor: grupo(d.menor, `${donde}.menor`),
        columna: codigo("columna"),
        puntos: exigido(numero(d.puntos), `${donde}.puntos`),
        fragil: logico(d.fragil),
        otros_pares: numero(d.otros_pares) ?? 0,
      };
    }),
    preguntas: textos(r.preguntas),
    cruces_revisados: exigido(numero(r.cruces_revisados), "cruces_revisados"),
    cruces_con_diferencias: exigido(numero(r.cruces_con_diferencias), "cruces_con_diferencias"),
    cruces_sin_comparar: numero(r.cruces_sin_comparar) ?? 0,
  };
}

export async function apiAnaliticaCrucesDiferencias(): Promise<DiferenciasDeCruces> {
  return normalizarDiferenciasDeCruces(await handle<unknown>(
    await apiFetch("/api/analitica/cruces/diferencias", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: "{}",
    }),
  ));
}
