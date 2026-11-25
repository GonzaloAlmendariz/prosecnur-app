/**
 * Barras, Múltiple y Ranking (prototipo aprobado, `bloques.js`, `barras`).
 *
 * Tres situaciones, según lo que R publicó:
 * - publicable: cada opción con su porcentaje; el largo de la barra es el
 *   porcentaje respecto del mayor del bloque;
 * - conteos (base de 5 a 29): una hilera de puntos, un punto por caso, y el
 *   número de casos. Nunca un largo calculado como conteo sobre base ni una
 *   pista que represente la base (ADR 0151 §7);
 * - sin cifra: el bloque entero lo dice con su causa.
 *
 * Etapa E3, todo sobre cifras ya publicadas (`modelo/formatoBloque.ts`):
 * - agrupaciones de R (`grupos.ts`): "Otros" en lugar de las opciones que
 *   reúne y los extremos como filas de resumen debajo;
 * - orden, primeras opciones y etiquetas de valor del formato;
 * - color por valor y línea de referencia (`marcas/LineaReferencia`);
 * - con `comparar_total` y un filtro, la marca del total del estudio en cada
 *   pista (`marcas/MarcaTotal`) y la diferencia que escribió R.
 *
 * Una fila sin cifra conserva su lugar con la causa dentro de la pista.
 */

import { tituloDeGrupo } from "./baseDeGrupo";
import { useRef } from "react";
import type { BloqueProps, ContextoDeBloque, Resaltado } from "../modelo/contratoVista";
import { codigoElegido } from "../modelo/corteDeBloque";
import { anchoDeDibujo, formatoCasos, formatoConteoYPorcentaje, formatoDiferencia, formatoPorcentaje } from "../modelo/formato";
import { leerFormato, ordenarCeldas, tonoCondicional, type FormatoDeBloque } from "../modelo/formatoBloque";
import type { Bloque, Celda, Resultado } from "../modelo/tipos";
import { BloqueMarco, enteroDelAspecto, segunCarga } from "./BloqueMarco";
import {
  avisoDeConteos,
  causaCortaDeFila,
  causaDelResultado,
  leyendaDeFilasSinCifra,
  situacionDelResultado,
  textoDeBase,
  tituloSinCifra,
  type Situacion,
} from "./causas";
import { EstadoSinCifra, EstadoVacio, HileraDePuntos, LeyendaDeEstados } from "./estados";
import { esGrupo, filasConGrupos } from "./grupos";
import { RellenoAnimado } from "./animacion/RellenoAnimado";
import { useReordenFilas } from "./animacion/useReordenFilas";
import { atenuada, resaltada, useDetalleDelBloque, type MarcaDelDetalle, type PropsDeMarca } from "./detalleDelBloque";
import { LineaReferencia } from "./marcas/LineaReferencia";
import { conRespuestas, porcentajeDeCelda } from "./valorDeCelda";
import { comparaConTotal, MarcaTotal } from "./marcas/MarcaTotal";
import { colorDeOpcion, conColoresElegidos } from "./colorDeOpcion";
import type { CSSProperties } from "react";

const sinCifra = (c: Celda) => c.estado === "suprimida" || c.estado === "error";

/**
 * Filas que se dibujan, en orden. Las opciones (con "Otros" en lugar de las que
 * reúne) se ordenan y recortan según el formato; el ranking ordena siempre de
 * mayor a menor lo publicado y deja fuera lo que no tiene cifra ni casos.
 */
export function filasDeBarras(bloque: Bloque, r: Resultado, situacion: Situacion, formato: FormatoDeBloque = leerFormato(bloque.aspecto)): Celda[] {
  const { opciones } = filasConGrupos(r);
  const conteos = situacion === "conteos";
  if (bloque.tipo === "ranking") {
    const primeras = formato.primeras ?? enteroDelAspecto(bloque.aspecto, "primeras", 5, 1, 50);
    return ordenarCeldas(
      opciones.filter((c) => !sinCifra(c) && (c.estado === "base_insuficiente" ? (c.n ?? 0) > 0 : conRespuestas(c))),
      "mayor",
      conteos,
    ).slice(0, primeras);
  }
  const ordenadas = ordenarCeldas(opciones, formato.orden, conteos);
  return formato.primeras === null ? ordenadas : ordenadas.slice(0, formato.primeras);
}

/** Texto del valor de una fila según las etiquetas del formato. */
export function textoDelValor(celda: Celda, conteo: boolean, formato: FormatoDeBloque): string {
  if (sinCifra(celda) || formato.etiquetas === "ninguna") return "";
  if (conteo || celda.valor === null) return formatoCasos(celda.n);
  // Los casos solo se escriben si R los manda (`mostrar_casos`, sección 11); si no, el porcentaje.
  if (formato.etiquetas === "casos" && celda.n !== null) return formatoCasos(celda.n);
  if (formato.etiquetas === "ambos" && celda.n !== null) return formatoConteoYPorcentaje(celda.n, celda.valor, formato.decimales);
  return porcentajeDeCelda(celda, formato.decimales);
}

type FilaProps = {
  celda: Celda;
  puesto: number | null;
  situacion: Situacion;
  maximo: number;
  r: Resultado;
  contexto: ContextoDeBloque;
  formato: FormatoDeBloque;
  comparar: boolean;
  elegido: string | null;
  variable: string | null;
  resaltado: Resaltado;
  alResaltar?: (r: Resaltado) => void;
  /** Manejadores del detalle del puntero, del resaltado y del teclado (`detalleDelBloque.tsx`). */
  marca?: (m: MarcaDelDetalle, teclado?: boolean) => PropsDeMarca;
  /** Registra el nodo de la fila para que el reorden la desplace desde su lugar anterior. */
  registrar?: (el: HTMLLIElement | null) => void;
};

function Fila({ celda, puesto, situacion, maximo, r, contexto, formato, comparar, elegido, variable, resaltado, alResaltar, marca, registrar }: FilaProps) {
  const vacia = sinCifra(celda);
  const conteo = situacion === "conteos" && !vacia;
  const clases = ["tb-barra"];
  if (vacia) clases.push("is-sin-cifra");
  if (esGrupo(celda)) clases.push("is-grupo");
  if (elegido !== null) clases.push(celda.codigo === elegido ? "is-fijado" : "is-atenuado");
  if (resaltada(resaltado, variable, celda.codigo)) clases.push("is-resaltado");
  // La categoría resaltada en esta pregunta (por puntero o fijada con un clic) atenúa las demás barras.
  else if (elegido === null && atenuada(resaltado, variable, celda.codigo)) clases.push("is-atenuado");
  const puedeResaltar = !!alResaltar && !!variable && celda.codigo !== null;
  const categoria: Resaltado = puedeResaltar && variable && celda.codigo !== null ? { variable, codigo: celda.codigo } : null;
  // Una barra de un resultado con segmento es un grupo: su base es el `denominador` de la celda. Sin segmento, ese
  // denominador es el de la pregunta y no se repite en cada barra.
  const baseDelGrupo = celda.segmento_codigo !== null ? celda.denominador : null;
  const tono = !vacia && !conteo ? tonoCondicional(celda.valor, formato.condicional) : null;
  const conMarca = comparar && !vacia && !conteo && celda.valor_total !== null;
  const dif = conMarca && celda.diferencia !== null ? formatoDiferencia(celda.diferencia, "proporcion", formato.decimales) : "";
  // Con colores elegidos para la lista, cada barra lleva el de su opción; el color por valor sigue mandando.
  const deLista = !vacia && conColoresElegidos(contexto, variable) ? colorDeOpcion(contexto, variable, celda.codigo) : null;
  return (
    <li
      ref={registrar}
      style={deLista ? ({ "--tb-barra": deLista } as CSSProperties) : undefined}
      className={clases.join(" ")}
      // Código de la opción: las anotaciones y el énfasis de una lámina la encuentran por él (vista/Anotaciones.tsx).
      data-ancla={celda.codigo ?? undefined}
      {...(marca ? marca({ celda, resultado: r, categoria }) : {})}
    >
      {puesto !== null ? <span className="tb-rank">{puesto}</span> : null}
      <span className="tb-barra-rot" title={tituloDeGrupo({ etiqueta: celda.etiqueta, base: baseDelGrupo })}>
        {celda.etiqueta || "Sin rótulo"}
        {baseDelGrupo !== null ? <small className="tb-barra-base">{formatoCasos(baseDelGrupo)}</small> : null}
      </span>
      <span className={`tb-barra-pista${conteo ? " is-conteo" : ""}${vacia ? " con-causa" : ""}`}>
        {vacia ? (
          <span className="tb-barra-causa">{causaCortaDeFila(celda, r, contexto.minimo)}</span>
        ) : conteo ? (
          <HileraDePuntos n={celda.n ?? 0} />
        ) : (
          <>
            <RellenoAnimado proporcion={anchoDeDibujo(celda.valor, maximo) / 100} tono={tono} />
            {conMarca ? <MarcaTotal izquierda={anchoDeDibujo(celda.valor_total, maximo)} /> : null}
            {formato.referencia && situacion === "publicable" ? <LineaReferencia izquierda={anchoDeDibujo(formato.referencia.valor, maximo)} /> : null}
          </>
        )}
      </span>
      <span className={`tb-barra-valor${conteo ? " is-conteo" : ""}`}>
        {textoDelValor(celda, conteo, formato)}
        {dif ? <small className="tb-barra-dif">{dif}</small> : null}
      </span>
    </li>
  );
}

/** Notas del pie que nacen del formato y de la comparación con el total. */
export function notasDeBarras(r: Resultado, formato: FormatoDeBloque, comparar: boolean, filas: readonly Celda[], totalEnElPie = false): string[] {
  const notas: string[] = [];
  if (formato.referencia) notas.push(`La línea marca ${formato.referencia.rotulo || "la referencia"}: ${formatoPorcentaje(formato.referencia.valor, formato.decimales)}`);
  if (comparar) {
    const base = r.total?.base;
    if (!totalEnElPie) notas.push(`La marca en cada barra es el total del estudio${base !== null && base !== undefined ? ` (${formatoCasos(base)})` : ""}; la diferencia, en puntos`);
    if (filas.some((c) => c.estado === "publicable" && c.valor_total === null)) notas.push("Sin marca donde el total del estudio no se publica");
  }
  const ocultas = filasConGrupos(r).opciones.length - filas.length;
  if (formato.primeras !== null && ocultas > 0) notas.push(`Se muestran las primeras ${filas.length}; quedan ${ocultas} fuera`);
  return notas;
}

type Comun = Omit<FilaProps, "celda" | "puesto" | "registrar">;

/** Clave estable de una fila: su código. Con la misma clave, un cambio de filtro anima la barra y el reorden la desplaza. */
export function clavesDeFilas(filas: readonly Celda[]): string[] {
  const vistas = new Set<string>();
  return filas.map((c, i) => {
    const clave = c.codigo !== null && !vistas.has(`c:${c.codigo}`) ? `c:${c.codigo}` : `i:${i}`;
    vistas.add(clave);
    return clave;
  });
}

/** Largo, en caracteres, del rótulo más largo que entra en una línea aunque su letra crezca. */
export const ROTULO_CORTO = 18;

/** ¿Todos los rótulos de la lista caben en una línea? */
export function rotulosCortos(filas: readonly Pick<Celda, "etiqueta">[]): boolean {
  return filas.every((c) => (c.etiqueta ?? "").trim().length <= ROTULO_CORTO);
}

function ListaDeBarras({ bloque, filas, resumen, ranking, comun }: { bloque: Bloque; filas: Celda[]; resumen: Celda[]; ranking: boolean; comun: Comun }) {
  const nodos = useRef(new Map<string, HTMLElement>());
  const claves = clavesDeFilas(filas);
  useReordenFilas(nodos, claves, comun.contexto.movimientoReducido);
  const registrar = (clave: string) => (el: HTMLLIElement | null) => {
    if (el) nodos.current.set(clave, el);
    else nodos.current.delete(clave);
  };
  return (
    <ol
      className={`tb-barras${ranking ? " is-ranking" : ""}${comun.situacion === "conteos" ? " is-conteo" : ""}`}
      data-filas={filas.length}
      // Rótulos que caben en una línea: su letra puede crecer con el alto real de la celda sin partirse (`bloques.css`).
      data-rotulos={rotulosCortos([...filas, ...resumen]) ? "cortos" : undefined}
      style={{ "--tb-filas": filas.length + resumen.length } as CSSProperties}
      data-qa-geometry-group={`barras-${bloque.id}`}
      data-qa-geometry-contract="intrinsic"
    >
      {filas.map((c, i) => (
        <Fila key={claves[i]} {...comun} celda={c} puesto={ranking ? i + 1 : null} registrar={registrar(claves[i])} />
      ))}
      {resumen.length ? <li className="tb-barras-separador" aria-hidden="true" /> : null}
      {clavesDeFilas(resumen).map((clave, i) => (
        <Fila key={`resumen-${clave}`} {...comun} celda={resumen[i]} puesto={null} />
      ))}
    </ol>
  );
}

export function Barras({ bloque, carga, contexto, resaltado, alResaltar }: BloqueProps) {
  const r = carga.estado === "listo" ? carga.resultado : null;
  const situacion = situacionDelResultado(r);
  const aviso = r && situacion === "conteos" ? avisoDeConteos(r) : null;
  const formato = leerFormato(bloque.aspecto);
  const { props: marca, detalle } = useDetalleDelBloque(bloque, contexto, alResaltar, formato.decimales);
  const comparar = !!r && comparaConTotal(!!bloque.consulta?.comparar_total, r.corte);
  const filasPie = r && situacion !== "sin_cifra" ? filasDeBarras(bloque, r, situacion, formato) : [];
  const pie = carga.estado === "listo" && r ? [textoDeBase(r), ...notasDeBarras(r, formato, comparar && situacion === "publicable", filasPie, contexto.totalEnElPie)].filter(Boolean).join(". ") : null;
  return (
    <BloqueMarco bloque={bloque} contexto={contexto} aviso={aviso} pie={pie} avisos={r?.avisos} flotante={detalle}>
      {segunCarga(
        carga,
        (res) => {
          if (!res) return <EstadoVacio titulo="Sin datos" detalle="El bloque no tiene una pregunta elegida." />;
          if (situacion === "sin_cifra") return <EstadoSinCifra titulo={tituloSinCifra(res)} causa={causaDelResultado(res, contexto.minimo)} />;
          const filas = filasDeBarras(bloque, res, situacion, formato);
          if (!filas.length) return <EstadoVacio titulo="Sin opciones con casos" />;
          const resumen = bloque.tipo === "ranking" ? [] : filasConGrupos(res).resumen;
          const publicadas = [...res.celdas, ...res.grupos].filter((c) => c.estado === "publicable");
          // Un porcentaje se dibuja sobre 100: la pista entera es el 100 % (decisión del 2026-11-22), de modo que dos
          // gráficos se comparan a la vista. Las demás medidas (casos, promedio) se dibujan contra su mayor valor,
          // con la referencia y los totales dentro, para que ninguna marca quede fuera de la pista.
          const maximo = res.escala === "proporcion"
            ? 1
            : Math.max(
                0,
                ...publicadas.map((c) => c.valor ?? 0),
                ...(comparar ? publicadas.map((c) => c.valor_total ?? 0) : []),
                formato.referencia?.valor ?? 0,
              );
          const variable = bloque.consulta?.variables[0] ?? null;
          const elegido = variable ? codigoElegido(contexto.filtro, variable) : null;
          const ranking = bloque.tipo === "ranking";
          return (
            <>
              <ListaDeBarras
                bloque={bloque}
                filas={filas}
                resumen={resumen}
                ranking={ranking}
                comun={{ situacion, maximo, r: res, contexto, formato, comparar: comparar && situacion === "publicable", elegido, variable, resaltado, alResaltar, marca }}
              />
              <LeyendaDeEstados texto={leyendaDeFilasSinCifra(res, contexto.minimo)} />
            </>
          );
        },
        bloque,
        contexto.modo,
      )}
    </BloqueMarco>
  );
}
