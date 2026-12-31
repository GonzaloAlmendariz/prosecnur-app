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
import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import type { BloqueProps, ContextoDeBloque, Resaltado } from "../modelo/contratoVista";
import { codigosDelFiltro } from "../modelo/corteDeBloque";
import { anchoDeDibujo, formatoCasos, formatoConteoYPorcentaje, formatoDiferencia, formatoPorcentaje } from "../modelo/formato";
import { leerFormato, ordenarCeldas, tonoCondicional, type FormatoDeBloque } from "../modelo/formatoBloque";
import type { Bloque, Celda, Resultado } from "../modelo/tipos";
import { BloqueMarco, enteroDelAspecto, formatoDelBloque, segunCarga } from "./BloqueMarco";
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
import { useBarrasEnLaCelda } from "./BarrasEnLaCelda";
import { esResidual, noSustantivasDe, residualesAlFinal } from "./opcionesResiduales";
import type { CSSProperties } from "react";
import { conCifraPrincipalActiva } from "../modelo/estiloDeBloque";
import { cifraPrincipalDe } from "./cifraPrincipal";
import { CifraPrincipal } from "./CifraPrincipalDelBloque";
import { varianteDelBloque } from "../modelo/varianteDeBloque";
import "./variantes.css";

const sinCifra = (c: Celda) => c.estado === "suprimida" || c.estado === "error";

/**
 * Filas que se dibujan, en orden. Las opciones (con "Otros" en lugar de las que
 * reúne) se ordenan y recortan según el formato; el ranking ordena siempre de
 * mayor a menor lo publicado y deja fuera lo que no tiene cifra ni casos. Las
 * residuales ("Otros", "No sabe", "No responde"; `opcionesResiduales.ts`) van al
 * final en cualquier orden, antes de recortar.
 */
export function filasDeBarras(
  bloque: Bloque,
  r: Resultado,
  situacion: Situacion,
  formato: FormatoDeBloque = leerFormato(bloque.aspecto),
  noSustantivas: ReadonlySet<string> = new Set(),
): Celda[] {
  const { opciones } = filasConGrupos(r);
  const conteos = situacion === "conteos";
  if (bloque.tipo === "ranking") {
    const primeras = formato.primeras ?? enteroDelAspecto(bloque.aspecto, "primeras", 5, 1, 50);
    return residualesAlFinal(
      ordenarCeldas(
        opciones.filter((c) => !sinCifra(c) && (c.estado === "base_insuficiente" ? (c.n ?? 0) > 0 : conRespuestas(c))),
        "mayor",
        conteos,
      ),
      noSustantivas,
      opciones,
    ).slice(0, primeras);
  }
  const ordenadas = residualesAlFinal(ordenarCeldas(opciones, formato.orden, conteos), noSustantivas, opciones);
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
  /** Opciones del filtro del lector sobre la propia pregunta (marcadas), o `null`. */
  elegido: readonly string[] | null;
  variable: string | null;
  resaltado: Resaltado;
  alResaltar?: (r: Resaltado) => void;
  /** Manejadores del detalle del puntero, del resaltado y del teclado (`detalleDelBloque.tsx`). */
  marca?: (m: MarcaDelDetalle, teclado?: boolean) => PropsDeMarca;
  /** Registra el nodo de la fila para que el reorden la desplace desde su lugar anterior. */
  registrar?: (el: HTMLLIElement | null) => void;
  /** En Presentar, tras un cambio de filtro: el largo anterior de la barra (fracción de la pista) y la vez del cambio. */
  antes?: { largo: number; vez: number } | null;
  /** Códigos no sustantivos de la pregunta: sus filas van en el gris residual. */
  noSustantivas?: ReadonlySet<string>;
  /** Lollipop (`modelo/varianteDeBloque.ts`): la barra es una línea fina con un punto en su extremo. */
  lollipop?: boolean;
};

/**
 * Hasta dónde llega la marca más larga de la fila (barra, total del estudio o referencia), en fracción de la pista: la
 * cifra se escribe ahí, al extremo (manual de estética, sección 9). `null` en una fila sin barra (conteo o sin cifra).
 */
export function extremoDeLaFila(celda: Celda, situacion: Situacion, maximo: number, formato: FormatoDeBloque, comparar: boolean): number | null {
  if (sinCifra(celda) || situacion !== "publicable" || celda.valor === null) return null;
  const marcas = [celda.valor, comparar ? (celda.valor_total ?? 0) : 0, formato.referencia?.valor ?? 0];
  return Math.max(...marcas.map((v) => anchoDeDibujo(v, maximo) / 100));
}

/** Largo, en caracteres, de la cifra más larga de la lista (con su diferencia): la pista le reserva ese lugar al final. */
export function caracteresDeLaCifra(filas: readonly Celda[], situacion: Situacion, formato: FormatoDeBloque, comparar: boolean): number {
  const largos = filas.map((c) => {
    const conteo = situacion === "conteos" && !sinCifra(c);
    const dif = comparar && !conteo && c.diferencia !== null && c.valor_total !== null ? formatoDiferencia(c.diferencia, "proporcion", formato.decimales) : "";
    return textoDelValor(c, conteo, formato).length + (dif ? dif.length + 1 : 0);
  });
  return Math.max(4, ...largos);
}

function Fila({ celda, puesto, situacion, maximo, r, contexto, formato, comparar, elegido, variable, resaltado, alResaltar, marca, registrar, antes, noSustantivas, lollipop = false }: FilaProps) {
  const vacia = sinCifra(celda);
  const conteo = situacion === "conteos" && !vacia;
  const clases = ["tb-barra"];
  if (vacia) clases.push("is-sin-cifra");
  if (esGrupo(celda)) clases.push("is-grupo");
  if (esResidual(celda, noSustantivas ?? new Set())) clases.push("is-residual");
  if (elegido !== null) clases.push(celda.codigo !== null && elegido.includes(celda.codigo) ? "is-fijado" : "is-atenuado");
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
  const alBorde = extremoDeLaFila(celda, situacion, maximo, formato, comparar);
  // La raya del valor anterior cruzaba la cifra de una barra corta: ahí la cifra va después de la raya.
  const extremo = alBorde !== null && antes && antes.largo > alBorde - 0.005 && antes.largo - alBorde < RAYA_SOBRE_LA_CIFRA ? Math.max(alBorde, antes.largo) : alBorde;
  const estilo: Record<string, string> = {};
  if (deLista) estilo["--tb-barra"] = deLista;
  if (extremo !== null) estilo["--tb-extremo"] = extremo.toFixed(4);
  return (
    <li
      ref={registrar}
      style={Object.keys(estilo).length ? (estilo as CSSProperties) : undefined}
      className={clases.join(" ")}
      // Código de la opción: las anotaciones y el énfasis de una lámina la encuentran por él (vista/Anotaciones.tsx).
      data-ancla={celda.codigo ?? undefined}
      // En una celda de la página las filas se reparten el alto de la caja (`bloques.css`, "bloques que llenan su caja"): el aire de cada fila es suyo.
      data-qa-geometry-capacity="owned"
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
            <RellenoAnimado proporcion={anchoDeDibujo(celda.valor, maximo) / 100} tono={tono} className={lollipop ? "is-lollipop" : undefined} />
            {lollipop ? <span className="tb-barra-punta" data-tono={tono ?? undefined} style={{ left: `${anchoDeDibujo(celda.valor, maximo).toFixed(2)}%` }} aria-hidden="true" /> : null}
            {antes ? <span key={antes.vez} className="tb-barra-antes" style={{ left: `${(antes.largo * 100).toFixed(2)}%` }} aria-hidden="true" /> : null}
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
  if (formato.primeras !== null && ocultas > 0) notas.push(`Mostrando ${filas.length} de ${filas.length + ocultas} opciones`);
  return notas;
}

type Comun = Omit<FilaProps, "celda" | "puesto" | "registrar" | "antes">;

/** Clave estable de una fila: su código. Con la misma clave, un cambio de filtro anima la barra y el reorden la desplaza. */
export function clavesDeFilas(filas: readonly Celda[]): string[] {
  const vistas = new Set<string>();
  return filas.map((c, i) => {
    const clave = c.codigo !== null && !vistas.has(`c:${c.codigo}`) ? `c:${c.codigo}` : `i:${i}`;
    vistas.add(clave);
    return clave;
  });
}

/** Rótulo de la raya que deja cada barra en su valor anterior al cambiar el filtro en Presentar: dice qué era ese valor. */
export const ROTULO_ANTES = { total: "Total del estudio", filtro: "Filtro anterior" } as const;

/**
 * Cuánto a la derecha de la barra puede quedar la raya del valor anterior sin que la cifra se corra tras ella, en fracción
 * de la pista: más lejos, la cifra cabe entre las dos.
 */
const RAYA_SOBRE_LA_CIFRA = 0.2;

/** Cuánto se queda la raya del valor anterior si no llega otro cambio, en ms (`animacion.css`, `tb-antes-se-va`). */
export const RAYA_ANTES_MS = 4200;

/**
 * Las barras cuyo valor cambió con el último filtro, con su largo anterior. Solo en Presentar (la lista vive dentro de
 * una escena, `.tb-esc`) y solo si el valor cambió: emparejadas por la clave de su opción, nunca por posición. Se van
 * con el cambio siguiente o a los pocos segundos.
 */
export function largosAnteriores(antes: ReadonlyMap<string, number>, ahora: readonly (readonly [string, number])[]): Map<string, number> {
  const salida = new Map<string, number>();
  for (const [clave, largo] of ahora) {
    const previo = antes.get(clave);
    if (previo !== undefined && Math.abs(previo - largo) > 0.0005) salida.set(clave, previo);
  }
  return salida;
}

type ValoresAntes = { largos: ReadonlyMap<string, number>; vez: number; rotulo: string };

function useValoresAntes(lista: RefObject<HTMLElement | null>, largos: readonly (readonly [string, number])[], conFiltro: boolean): ValoresAntes {
  const [estado, setEstado] = useState<ValoresAntes>({ largos: new Map(), vez: 0, rotulo: "" });
  const previos = useRef<ReadonlyMap<string, number> | null>(null);
  const filtrados = useRef(conFiltro);
  const firma = largos.map(([c, v]) => `${c}:${v}`).join("|");
  const actuales = useRef(largos);
  actuales.current = largos;
  useLayoutEffect(() => {
    const ahora = new Map(actuales.current);
    const antes = previos.current;
    previos.current = ahora;
    const rotulo = filtrados.current ? ROTULO_ANTES.filtro : ROTULO_ANTES.total;
    filtrados.current = conFiltro;
    if (!antes || !lista.current?.closest(".tb-esc")) return undefined;
    const cambiaron = largosAnteriores(antes, actuales.current);
    setEstado((e) => (cambiaron.size || e.largos.size ? { largos: cambiaron, vez: e.vez + 1, rotulo } : e));
    if (!cambiaron.size) return undefined;
    const reloj = setTimeout(() => setEstado((e) => ({ ...e, largos: new Map() })), RAYA_ANTES_MS);
    return () => clearTimeout(reloj);
  }, [firma, lista, conFiltro]);
  return estado;
}

/** Largo, en caracteres, del rótulo más largo que entra en una línea aunque su letra crezca. */
export const ROTULO_CORTO = 18;

/** ¿Todos los rótulos de la lista caben en una línea? */
export function rotulosCortos(filas: readonly Pick<Celda, "etiqueta">[]): boolean {
  return filas.every((c) => (c.etiqueta ?? "").trim().length <= ROTULO_CORTO);
}

function ListaDeBarras({ bloque, filas, resumen, ranking, comun }: { bloque: Bloque; filas: Celda[]; resumen: Celda[]; ranking: boolean; comun: Comun }) {
  const nodos = useRef(new Map<string, HTMLElement>());
  const lista = useRef<HTMLOListElement>(null);
  const claves = clavesDeFilas(filas);
  useReordenFilas(nodos, claves, comun.contexto.movimientoReducido);
  const largos = comun.situacion === "publicable"
    ? filas.flatMap((c, i) => (c.estado === "publicable" && c.valor !== null ? [[claves[i], anchoDeDibujo(c.valor, comun.maximo) / 100] as const] : []))
    : [];
  const antes = useValoresAntes(lista, largos, comun.r.corte.length > 0);
  // En el lienzo y en la página las filas de la rejilla son fijas: las que la celda recorta salen enteras y el cuerpo dice
  // cuántas. Una lámina tiene su propio ajuste (`vista/laminas.css`).
  useBarrasEnLaCelda(lista, comun.contexto.modo !== "lamina");
  const registrar = (clave: string) => (el: HTMLLIElement | null) => {
    if (el) nodos.current.set(clave, el);
    else nodos.current.delete(clave);
  };
  return (
    <>
    <ol
      ref={lista}
      className={`tb-barras${ranking ? " is-ranking" : ""}${comun.situacion === "conteos" ? " is-conteo" : ""}${comun.lollipop ? " is-lollipop" : ""}`}
      data-filas={filas.length}
      // Rótulos que caben en una línea: su letra puede crecer con el alto real de la celda sin partirse (`bloques.css`).
      data-rotulos={rotulosCortos([...filas, ...resumen]) ? "cortos" : undefined}
      // La cifra va al extremo de su barra (manual de estética, sección 9); la pista le reserva su largo al final.
      data-cifra="extremo"
      style={{ "--tb-filas": filas.length + resumen.length, "--tb-cifra-ch": caracteresDeLaCifra([...filas, ...resumen], comun.situacion, comun.formato, comun.comparar) } as CSSProperties}
      data-qa-geometry-group={`barras-${bloque.id}`}
      data-qa-geometry-contract="intrinsic"
    >
      {filas.map((c, i) => (
        <Fila key={claves[i]} {...comun} celda={c} puesto={ranking ? i + 1 : null} registrar={registrar(claves[i])} antes={antes.largos.has(claves[i]) ? { largo: antes.largos.get(claves[i]) ?? 0, vez: antes.vez } : null} />
      ))}
      {resumen.length ? <li className="tb-barras-separador" aria-hidden="true" /> : null}
      {clavesDeFilas(resumen).map((clave, i) => (
        <Fila key={`resumen-${clave}`} {...comun} celda={resumen[i]} puesto={null} />
      ))}
    </ol>
    {antes.largos.size ? (
      // Distinta de la marca del total (sólida, gruesa): la raya del valor anterior es fina y punteada (`animacion.css`).
      <p key={antes.vez} className="tb-antes-ley" aria-hidden="true">
        <i />
        {antes.rotulo}
      </p>
    ) : null}
    </>
  );
}

export function Barras({ bloque, carga, contexto, resaltado, alResaltar }: BloqueProps) {
  const r = carga.estado === "listo" ? carga.resultado : null;
  const situacion = situacionDelResultado(r);
  const aviso = r && situacion === "conteos" ? avisoDeConteos(r) : null;
  const formato = formatoDelBloque(bloque, contexto);
  const { props: marca, detalle } = useDetalleDelBloque(bloque, contexto, alResaltar, formato.decimales);
  const comparar = !!r && comparaConTotal(!!bloque.consulta?.comparar_total, r.corte);
  const variable = bloque.consulta?.variables[0] ?? null;
  const noSustantivas = noSustantivasDe(contexto, variable);
  const filasPie = r && situacion !== "sin_cifra" ? filasDeBarras(bloque, r, situacion, formato, noSustantivas) : [];
  const principal = conCifraPrincipalActiva(bloque) && situacion === "publicable" && contexto.modo !== "lamina" ? cifraPrincipalDe(r, noSustantivas, formato.decimales) : null;
  const pie = carga.estado === "listo" && r ? [textoDeBase(r), ...notasDeBarras(r, formato, comparar && situacion === "publicable", filasPie, contexto.totalEnElPie)].filter(Boolean).join(". ") : null;
  return (
    <BloqueMarco bloque={bloque} contexto={contexto} datos={r} aviso={aviso} pie={pie} avisos={r?.avisos} flotante={detalle} principal={principal ? <CifraPrincipal datos={principal} /> : null}>
      {segunCarga(
        carga,
        (res) => {
          if (!res) return <EstadoVacio titulo="Sin datos" detalle="El bloque no tiene una pregunta elegida." />;
          if (situacion === "sin_cifra") return <EstadoSinCifra titulo={tituloSinCifra(res)} causa={causaDelResultado(res, contexto.minimo)} />;
          const filas = filasDeBarras(bloque, res, situacion, formato, noSustantivas);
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
          const elegido = variable ? codigosDelFiltro(contexto.filtro, variable) : null;
          const ranking = bloque.tipo === "ranking";
          return (
            <>
              <ListaDeBarras
                bloque={bloque}
                filas={filas}
                resumen={resumen}
                ranking={ranking}
                comun={{ situacion, maximo, r: res, contexto, formato, comparar: comparar && situacion === "publicable", elegido, variable, resaltado, alResaltar, marca, noSustantivas, lollipop: varianteDelBloque(bloque) === "lollipop" }}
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
