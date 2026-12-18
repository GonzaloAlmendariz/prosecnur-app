/**
 * Áreas ordenadas: las áreas del territorio de mayor a menor cifra, como un
 * ranking (prototipo aprobado, `bloques.js`, `areasOrdenadas`).
 *
 * Lee `territorio.areas` del resultado si viene (un bloque de mapa); si no, la
 * frecuencia de la pregunta territorial del estudio, una fila por categoría.
 * Pasar el puntero o enfocar una fila resalta su área en los mapas de la página
 * y al revés (el resaltado es por la categoría de la pregunta territorial). Un
 * área sin casos o sin dato va al final con su causa. Las filas cambian de
 * puesto con `useReordenFilas` y su barra con `RellenoAnimado`.
 *
 * No calcula nada. Sin store.
 */

import { notasDeCasosDelMapa } from "./casosDelMapa";
import { useRef, type CSSProperties } from "react";
import type { BloqueProps, ContextoDeBloque } from "../modelo/contratoVista";
import { codigosDelFiltro } from "../modelo/corteDeBloque";
import { NOMBRE_DEL_NIVEL } from "../modelo/geo";
import type { Resultado, TerritorioDelResultado } from "../modelo/tipos";
import { RellenoAnimado } from "./animacion/RellenoAnimado";
import { useReordenFilas } from "./animacion/useReordenFilas";
import { BloqueMarco, segunCarga } from "./BloqueMarco";
import { useBarrasEnLaCelda } from "./BarrasEnLaCelda";
import { atenuada, resaltada, useDetalleDelBloque } from "./detalleDelBloque";
import { EstadoPorCompletar, EstadoVacio } from "./estados";
import { areaTieneCodigo, celdaDelArea, codigosDelArea, cuentasDelTerritorio, enCasos, nombreDelArea, notaDeBasePequena, puestoDelArea, textoDeAreas, textoDelArea as textoDelAreaPublicada, valorDelArea } from "./territorio";
import { TEXTO_AREA_EXCLUIDA } from "./causas";

/** La cifra del área en palabras; un área excluida de los cruces se nombra así, ni "Sin casos" ni sin dato (M4). */
const textoDelArea: typeof textoDelAreaPublicada = (a, medida, t, minimo) => (a.estado === "excluida" ? TEXTO_AREA_EXCLUIDA : textoDelAreaPublicada(a, medida, t, minimo));
import { esBasePequena, ordenDeLaLista, umbralDeBasePequena } from "./mapaClases";

/**
 * El territorio que ordena el bloque: el del resultado de un mapa o, sin él, la frecuencia de la pregunta
 * territorial (cada celda es una categoría con su proporción, publicada por R).
 */
export function territorioDeAreas(r: Resultado, contexto: Pick<ContextoDeBloque, "territorio">): TerritorioDelResultado | null {
  if (r.territorio) return r.territorio;
  const t = contexto.territorio;
  if (!t || r.variables[0] !== t.variable || r.cruce !== null) return null;
  return {
    variable: t.variable,
    nivel: t.nivel,
    cifra: { tipo: "cobertura" },
    areas: r.celdas.flatMap((c) =>
      c.codigo === null
        ? []
        : [
            {
              codigo: c.codigo,
              etiqueta: c.etiqueta || null,
              ubigeo: t.ambitos.find((a) => a.codigo === c.codigo)?.ubigeo ?? c.codigo,
              valor: c.valor,
              n: c.n,
              base: r.base,
              estado: c.estado,
              base_pequena: false,
              centro: null,
            },
          ],
    ),
    sin_area: [],
  };
}

export function AreasOrdenadas({ bloque, carga, contexto, resaltado, alResaltar }: BloqueProps) {
  const r = carga.estado === "listo" ? carga.resultado : null;
  const t = r ? territorioDeAreas(r, contexto) : null;
  const { props: marca, detalle } = useDetalleDelBloque(bloque, contexto, alResaltar);
  // El mismo orden que la lista del mapa: un área de base pequeña no encabeza aunque su cifra sea la mayor.
  const filas = t ? ordenDeLaLista(t.areas, "cifra", t, contexto.minimo.insuficiente) : [];
  const nodos = useRef(new Map<string, HTMLElement>());
  useReordenFilas(nodos, filas.map((a) => a.codigo), contexto.movimientoReducido);
  // En una celda de filas fijas, las áreas que no caben salen enteras y el cuerpo dice "y N más" (`BarrasEnLaCelda.ts`).
  // Se activa con las filas a la vista: la lista se monta cuando llegan las cifras.
  const lista = useRef<HTMLOListElement | null>(null);
  useBarrasEnLaCelda(lista, contexto.modo !== "lamina" && filas.length > 0);
  // Un porcentaje se dibuja sobre 100; los casos, contra el área con más casos.
  const maximo = !t ? 0 : enCasos("cifra", t) ? Math.max(0, ...filas.map((a) => valorDelArea(a, "cifra", t) ?? 0)) : 1;
  const nombre = t ? NOMBRE_DEL_NIVEL[t.nivel].toLowerCase() : "área";
  const pie = t
    ? [enCasos("cifra", t) ? `Casos por ${nombre}` : t.cifra?.tipo === "cobertura" ? `Porcentaje de la muestra por ${nombre}` : `Sobre la base de cada ${nombre}`, (notasDeCasosDelMapa(t.cuentas, nombre, t.cifra?.tipo === "cobertura") ?? []).join(". ") || null, notaDeBasePequena(t.areas.filter((a) => a.base !== r?.base), umbralDeBasePequena(t, contexto.minimo.insuficiente))]
        .filter(Boolean)
        .join(". ")
    : null;
  // El título de partida nombra lo que la lista muestra: los casos de cada área o su porcentaje de la muestra.
  const tituloDePartida = t && t.cifra?.tipo === "cobertura" ? (enCasos("cifra", t) ? "Casos" : "Distribución de la muestra") : null;
  return (
    <BloqueMarco bloque={bloque} contexto={contexto} datos={r} pie={pie} avisos={r?.avisos} flotante={detalle} tituloDePartida={tituloDePartida}>
      {segunCarga(
        carga,
        (res) => {
          if (!res) return <EstadoVacio titulo="Sin datos" detalle="El bloque no tiene una pregunta elegida." />;
          if (!t) return <EstadoPorCompletar titulo="Sin territorio" instruccion="El estudio no declara su pregunta territorial en Datos." modo={contexto.modo} />;
          // Con el filtro del lector sobre la pregunta territorial, su área queda marcada y las demás atenuadas.
          const elegido = codigosDelFiltro(contexto.filtro, t.variable);
          return (
            <ol ref={lista} className="tb-barras is-ranking tb-areas" aria-label={`Áreas de mayor a menor, ${textoDeAreas(cuentasDelTerritorio(t).areas_dibujadas)}`} data-filas={filas.length} style={{ "--tb-filas": filas.length } as CSSProperties} data-qa-geometry-group={`areas-${bloque.id}`} data-qa-geometry-contract="intrinsic">
              {filas.map((a, i) => {
                const v = valorDelArea(a, "cifra", t);
                const { celda, resultado } = celdaDelArea(a, "cifra", t, res);
                const clases = ["tb-barra"];
                if (v === null) clases.push("is-sin-cifra");
                if (esBasePequena(a, "cifra", t, contexto.minimo.insuficiente)) clases.push("is-base-pequena");
                // Un área que reúne varias opciones responde a cualquiera de ellas.
                const codigos = codigosDelArea(a);
                if (elegido !== null) clases.push(elegido.some((c) => areaTieneCodigo(a, c)) ? "is-fijado" : "is-atenuado");
                else if (codigos.some((c) => resaltada(resaltado, t.variable, c))) clases.push("is-resaltado");
                else if (codigos.every((c) => atenuada(resaltado, t.variable, c))) clases.push("is-atenuado");
                return (
                  <li
                    key={a.codigo}
                    ref={(el) => {
                      if (el) nodos.current.set(a.codigo, el);
                      else nodos.current.delete(a.codigo);
                    }}
                    className={clases.join(" ")}
                    {...marca({ celda, resultado, categoria: alResaltar ? { variable: t.variable, codigo: a.codigo } : null })}
                  >
                    <span className="tb-rank">{v === null ? "" : puestoDelArea(a, i)}</span>
                    <span className="tb-barra-rot" title={nombreDelArea(a)}>{nombreDelArea(a)}</span>
                    <span className={`tb-barra-pista${v === null ? " con-causa" : ""}`}>
                      {v === null ? <span className="tb-barra-causa">{textoDelArea(a, "cifra", t, contexto.minimo)}</span> : <RellenoAnimado proporcion={maximo > 0 ? v / maximo : 0} />}
                    </span>
                    <span className="tb-barra-valor">{v === null ? "" : textoDelArea(a, "cifra", t, contexto.minimo)}</span>
                  </li>
                );
              })}
            </ol>
          );
        },
        bloque,
        contexto.modo,
      )}
    </BloqueMarco>
  );
}
