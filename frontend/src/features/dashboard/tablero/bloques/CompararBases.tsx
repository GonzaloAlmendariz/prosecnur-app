/**
 * Un bloque que compara la misma pregunta en varias bases (contrato E3, 15.5): una serie por base, con el
 * rótulo de cada base. El resultado llega de R con una parte por base (`partes`), cada una con su cifra, su
 * peso y su número de casos; aquí solo se acomoda para dibujarlo con el Cruce, donde cada base ocupa el lugar
 * de un segmento. Ninguna cifra se calcula ni se combina: las bases no se suman entre sí.
 *
 * Las preguntas de una escala van apiladas, una barra por base (como en un bloque de varias preguntas); las
 * demás, agrupadas por opción, porque sus porcentajes no suman 100 entre opciones de varias respuestas.
 *
 * Sin store: lo comparten la app y el visor publicado.
 */

import { rotulosDistintivos } from "./rotuloDistintivo";
import { useMemo } from "react";
import type { BloqueProps, CargaDeBloque, ContextoDeBloque } from "../modelo/contratoVista";
import { formatoEntero } from "../modelo/formato";
import { AVISO_FILTRO_SOLO_APLICA } from "./causas";
import type { Aviso, Bloque, Celda, Resultado } from "../modelo/tipos";
import { Cruce } from "./Cruce";
import { noSustantivasDe } from "./opcionesResiduales";
import { conTopTwoBoxComparado } from "./topTwoBox";
import { EJE_DE_BASES } from "./partes";

/** Nombre del eje de un bloque que compara bases, en el lugar del segmento de un cruce. Nunca se muestra. */
export { EJE_DE_BASES };

export function comparaBases(bloque: Pick<Bloque, "consulta">): boolean {
  return (bloque.consulta?.comparar_bases?.length ?? 0) > 0;
}

/**
 * Rótulo de la base de una parte: el que manda el motor con el resultado o, sin él, el del contexto. El
 * nombre interno de la base nunca se muestra.
 */
export function rotuloDeLaParte(parte: { clave: string; base_datos?: string; rotulo_base?: string }, contexto: Pick<ContextoDeBloque, "rotulosDeBases">, posicion: number): string {
  return parte.rotulo_base?.trim() || contexto.rotulosDeBases?.[parte.base_datos ?? parte.clave] || `Base ${posicion + 1}`;
}

/**
 * El resultado de un bloque que compara bases con la forma de un cruce: una celda por opción y base, con el
 * número de casos de cada base en `denominador`. Los avisos de cada parte suben al bloque; el de un filtro
 * que no existe en una base lleva el rótulo de esa base, para que la nota diga de cuál habla.
 */
export function comoCruceDeBases(r: Resultado, contexto: Pick<ContextoDeBloque, "rotulosDeBases">): Resultado {
  const avisos: Aviso[] = [...r.avisos];
  const celdas: Celda[] = [];
  const sinFiltro = new Set<string>();
  r.partes.forEach((p, i) => {
    const rotulo = rotuloDeLaParte(p, contexto, i);
    for (const c of p.resultado.celdas) {
      celdas.push({ ...c, segmento_codigo: p.clave, segmento_etiqueta: rotulo, denominador: c.denominador ?? p.resultado.base });
    }
    for (const a of p.resultado.avisos) {
      if (a.codigo === "filtro_no_aplica") sinFiltro.add(p.clave);
      // La base pequeña no se anota: el pie ya da los casos de cada base.
      else if (a.codigo !== "base_pequena") avisos.push(a);
    }
  });
  // Una sola nota del filtro: a qué bases sí se aplicó.
  if (sinFiltro.size) {
    const aplica = r.partes.flatMap((p, i) => (sinFiltro.has(p.clave) ? [] : [rotuloDeLaParte(p, contexto, i)]));
    avisos.push({ codigo: AVISO_FILTRO_SOLO_APLICA, mensaje: "", etiquetas: aplica, codigos: [], casos: null });
  }

  const bases = r.partes.map((p) => p.resultado.base).filter((b): b is number => b !== null);
  return {
    ...r,
    medida: "cruce",
    cruce: EJE_DE_BASES,
    // La base del cruce es la mayor de sus partes: basta para saber que hay cifras; cada base dice la suya.
    base: bases.length ? Math.max(...bases) : null,
    avisos,
    celdas,
    partes: [],
    proporciones_suman_uno: null,
  };
}

/** El bloque como lo dibuja el Cruce: su pregunta (la de la primera base) y las bases en el lugar del segmento. */
export function bloqueComoCruce(bloque: Bloque): Bloque {
  const c = bloque.consulta;
  if (!c?.comparar_bases?.length) return bloque;
  const apiladas = bloque.tipo === "escala" || bloque.aspecto.modo_cruce === "apiladas";
  return {
    ...bloque,
    consulta: { ...c, variables: [c.comparar_bases[0].variable], cruce: EJE_DE_BASES },
    aspecto: { ...bloque.aspecto, modo_cruce: apiladas ? "apiladas" : "agrupadas" },
  };
}

/**
 * "Base: Docentes 52, Estudiantes 172": cada base dice sus casos, que no se suman. Cada base va con lo que la
 * distingue de las demás ("Base: 2021 1,283, 2022 1,193"): la leyenda ya da su rótulo entero.
 */
export function pieDeBases(r: Resultado, contexto: Pick<ContextoDeBloque, "rotulosDeBases">): string | null {
  const conBase = r.partes.map((p, i) => ({ p, i })).filter(({ p }) => p.resultado.base !== null);
  const cortos = rotulosDistintivos(conBase.map(({ p, i }) => rotuloDeLaParte(p, contexto, i)));
  const partes = conBase.map(({ p }, k) => `${cortos[k]} ${formatoEntero(p.resultado.base)}`);
  return partes.length ? `Base: ${partes.join(", ")}` : null;
}

export function CompararBases(props: BloqueProps) {
  const { bloque, carga, contexto } = props;
  const vista = useMemo(() => bloqueComoCruce(bloque), [bloque]);
  const convertida = useMemo((): CargaDeBloque => {
    if (carga.estado !== "listo" || !carga.resultado) return carga;
    return { estado: "listo", resultado: comoCruceDeBases(carga.resultado, contexto) };
  }, [carga, contexto]);
  const pie = carga.estado === "listo" && carga.resultado ? pieDeBases(carga.resultado, contexto) : null;
  // Una escala que compara bases lleva el Top Two Box de cada base con la misma decisión que sin comparar: la clave
  // guardada o la regla de partida, leída en la primera base con cifras (prueba con Acredita y DCI, 2026-12-20).
  const ttb = useMemo(() => {
    if (bloque.tipo !== "escala" || carga.estado !== "listo" || !carga.resultado) return null;
    const primera = carga.resultado.partes.find((p) => p.resultado.celdas.length);
    if (!primera) return null;
    const variable = primera.resultado.variables[0] ?? null;
    const noSustantivas = noSustantivasDe(contexto, variable);
    const sinComparar = { ...bloque, consulta: bloque.consulta ? { ...bloque.consulta, cruce: null } : null };
    return conTopTwoBoxComparado(sinComparar, primera.resultado.celdas, noSustantivas, false) ? noSustantivas : null;
  }, [bloque, carga, contexto]);
  return <Cruce {...props} bloque={vista} carga={convertida} pie={pie} topTwoBox={ttb} />;
}
