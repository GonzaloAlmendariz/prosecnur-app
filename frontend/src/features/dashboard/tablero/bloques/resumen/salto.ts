/**
 * Lo que dibuja Pregunta filtro y subpregunta (diseño de gráficos de resumen, ficha "Pregunta filtro y subpregunta";
 * motor `dashboard_tablero_salto.R`): dos partes, la filtro y la subpregunta, en ese orden, cada una con sus celdas
 * (y sus grupos, si el bloque compara), más lo que el motor escribe del salto:
 *
 * - quiénes habilitan la subpregunta: una celda por grupo (o una sola) con dos textos ya escritos por el motor, uno por
 *   cifra: `texto` ("Respondieron "Sí": 37 (2.9 % del total)") y `texto_base` ("Base de la subpregunta: 31 que la
 *   respondieron");
 * - los casos que respondieron la subpregunta sin haberla habilitado (`fuera_del_salto`), que no se cuentan.
 *
 * Aquí solo se eligen y ordenan celdas publicadas: no se calcula ninguna cifra. Archivo puro: lo prueba `salto.test.ts`.
 */

import { formatoCasos } from "../../modelo/formato";
import type { Celda, ParteDeResultado, Resultado, SaltoDelResultado } from "../../modelo/tipos";
import { opcionesDe, segmentosDe, type Segmento } from "../indicador";

export type OpcionDelSalto = {
  codigo: string | null;
  etiqueta: string;
  /** Una celda por grupo, en el orden de los grupos; sin grupos, una sola. */
  celdas: (Celda | undefined)[];
  /** La respuesta que habilita la subpregunta (solo en la filtro). */
  habilita: boolean;
};

export type ParteDelSalto = {
  clave: string;
  resultado: Resultado;
  opciones: OpcionDelSalto[];
};

export type BaseQueHabilita = {
  /** El grupo, o `null` sin grupos. */
  grupo: Segmento | null;
  /** Quienes dieron la respuesta que habilita. */
  texto: string;
  /** La base de la subpregunta; vacío en un paquete anterior. */
  textoBase: string;
};

export type SaltoParaDibujar = {
  filtro: ParteDelSalto;
  sub: ParteDelSalto;
  /** Grupos del cruce (de la filtro); vacío sin comparar. */
  grupos: Segmento[];
  /** Los grupos con que se dibuja la subpregunta: los mismos si llegó partida por ellos; si no, ninguno. */
  gruposDeLaSub: Segmento[];
  /** Rótulo de la respuesta que habilita ("Sí"). */
  queHabilita: string;
  /** La base de la subpregunta, escrita por el motor: una por grupo, o una sola. */
  bases: BaseQueHabilita[];
  /** Casos fuera del salto, si el motor los contó; `null` si no llegó el número. */
  fuera: number | null;
};

function opcionesDeParte(r: Resultado, grupos: readonly Segmento[], habilita: readonly string[]): OpcionDelSalto[] {
  const celdas = [...r.celdas, ...r.grupos];
  const de = (codigo: string | null, etiqueta: string, segmento: string | null) =>
    celdas.find((c) => c.codigo === codigo && c.segmento_codigo === segmento && (codigo !== null || c.etiqueta === etiqueta));
  return opcionesDe(r).map((o) => ({
    codigo: o.codigo,
    etiqueta: o.etiqueta,
    celdas: grupos.length ? grupos.map((g) => de(o.codigo, o.etiqueta, g.codigo)) : [de(o.codigo, o.etiqueta, null)],
    habilita: o.codigo !== null && habilita.includes(o.codigo),
  }));
}

const comoParte = (p: ParteDeResultado, grupos: readonly Segmento[], habilita: readonly string[]): ParteDelSalto => ({
  clave: p.clave,
  resultado: p.resultado,
  opciones: opcionesDeParte(p.resultado, grupos, habilita),
});

/** `null` si el resultado no es el de un salto (sin `salto` o sin sus dos partes). */
export function armarSalto(r: Resultado): SaltoParaDibujar | null {
  const s: SaltoDelResultado | undefined = r.salto;
  if (!s) return null;
  const pf = r.partes.find((p) => p.clave === s.variable) ?? r.partes[0];
  const ps = r.partes.find((p) => p.clave === s.subpregunta) ?? r.partes[1];
  if (!pf || !ps) return null;
  const grupos = segmentosDe(pf.resultado);
  const bases: BaseQueHabilita[] = s.habilitan.map((c) => ({
    grupo: c.segmento_codigo === null ? null : (grupos.find((g) => g.codigo === c.segmento_codigo) ?? { codigo: c.segmento_codigo, etiqueta: c.segmento_etiqueta ?? c.segmento_codigo, base: null }),
    texto: c.texto,
    textoBase: c.texto_base,
  }));
  const gruposDeLaSub = segmentosDe(ps.resultado).length ? grupos : [];
  return {
    filtro: comoParte(pf, grupos, s.codigos),
    sub: comoParte(ps, gruposDeLaSub, []),
    grupos,
    gruposDeLaSub,
    queHabilita: s.etiquetas[0] ?? s.codigos[0] ?? "",
    bases,
    fuera: s.fuera_del_salto,
  };
}

/** Cuántos grupos tiene el salto, para la tabla de capacidad. */
export const cantidadDeGruposDelSalto = (r: Resultado): number => (r.partes[0] ? segmentosDe(r.partes[0].resultado).length : 0);

/**
 * El pie: la base de la pregunta filtro. La de la subpregunta va bajo su enunciado (`texto_base` del motor), que es la
 * única que dice cuántos la respondieron: quienes dieron la respuesta que habilita pueden no haberla respondido.
 */
export function pieDelSalto(d: SaltoParaDibujar): string[] {
  const bf = d.filtro.resultado.base;
  return bf !== null ? [`Base de la filtro: ${formatoCasos(bf)}.`] : [];
}

/** Los casos que respondieron la subpregunta sin haberla habilitado; `null` si no hay (o no se contaron). */
export function notaFueraDelSalto(d: Pick<SaltoParaDibujar, "fuera" | "queHabilita">): string | null {
  if (d.fuera === null || d.fuera <= 0) return null;
  const uno = d.fuera === 1;
  return `${formatoCasos(d.fuera)} ${uno ? "respondió" : "respondieron"} la subpregunta sin haber dicho "${d.queHabilita}": no se ${uno ? "cuenta" : "cuentan"}.`;
}
