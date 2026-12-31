/**
 * Tabla: las cifras de R en filas y columnas (prototipo aprobado, `bloques.js`,
 * `tabla`). Es el único archivo de la superficie que escribe `<table>`
 * (`superficiePublicada.ts`, `TABLAS_DE_LA_SUPERFICIE`).
 *
 * - Una pregunta (resultado de siempre): una fila por opción con casos y
 *   porcentaje, la base en la última fila y, como en los demás bloques, al pie
 *   (`textoDeBase`).
 * - Varias preguntas (contenedor con partes): una fila por pregunta, la base
 *   de cada una y una columna por opción. Cada parte se lee por su cuenta.
 *
 * En cada celda: el porcentaje si es publicable; "Sin porcentaje" si la base
 * no llega al mínimo (los casos sí se escriben); "Sin cifra" o "Menos de 5
 * casos" si no se publica. No calcula nada.
 */

import type { BloqueProps, ContextoDeBloque } from "../modelo/contratoVista";
import { formatoCasos, formatoEntero, formatoPorcentaje } from "../modelo/formato";
import type { Bloque, Celda, ParteDeResultado, Resultado } from "../modelo/tipos";
import { ordenarCeldas, type OrdenDeFilas } from "../modelo/formatoBloque";
import { BloqueMarco, formatoDelBloque, segunCarga } from "./BloqueMarco";
import { causaCortaDeFila, causaDelResultado, leyendaDeFilasSinCifra, situacionDelResultado, textoDeBase, tituloSinCifra } from "./causas";
import { EstadoSinCifra, EstadoVacio, LeyendaDeEstados } from "./estados";
import { esGrupo, filasConGrupos, ID_OTROS } from "./grupos";
import { baseDePartes, nombreDePregunta, partesDe } from "./partes";
import { porcentajeDeCelda as porcentajePublicado } from "./valorDeCelda";
import { colorDeOpcion, conColoresElegidos } from "./colorDeOpcion";
import { useRef, type CSSProperties } from "react";
import { useBarrasEnLaCelda } from "./BarrasEnLaCelda";
import { noSustantivasDe, residualesAlFinal } from "./opcionesResiduales";

/** Muestra del color de la opción, cuando el analista eligió colores para su lista: la tabla sirve de leyenda. */
function Muestra({ contexto, variable, codigo }: { contexto: ContextoDeBloque; variable: string | null; codigo: string | null }) {
  const color = conColoresElegidos(contexto, variable) ? colorDeOpcion(contexto, variable, codigo) : null;
  return color ? <i className="tb-tabla-muestra" style={{ "--tb-tono": color } as CSSProperties} aria-hidden="true" /> : null;
}

/** Texto de la columna de porcentaje para una celda. */
export function porcentajeDeCelda(c: Celda | undefined, r: Resultado, decimales: number, contexto: ContextoDeBloque): string {
  if (!c) return "";
  if (c.estado === "publicable" && c.valor !== null) return porcentajePublicado(c, decimales);
  if (c.estado === "base_insuficiente") return "Sin porcentaje";
  return causaCortaDeFila(c, r, contexto.minimo);
}

function TablaDeUnaPregunta({ r, decimales, contexto, variable, orden }: { r: Resultado; decimales: number; contexto: ContextoDeBloque; variable: string | null; orden: OrdenDeFilas }) {
  const multiple = r.medida === "multiple";
  // La columna de casos solo existe si R los manda (`mostrar_casos` o conteos de modo estricto; sección 11). Las
  // opciones van en el orden del formato, como en las barras; los resúmenes, al final.
  const { opciones, resumen } = filasConGrupos(r);
  // Las residuales ("Otros", "No sabe") van al final en cualquier orden, como en las barras y la dona.
  const filas = [...residualesAlFinal(ordenarCeldas(opciones, orden, situacionDelResultado(r) === "conteos"), noSustantivasDe(contexto, variable), opciones), ...resumen];
  const conCasos = filas.some((c) => c.n !== null);
  // La fila de la base cierra la columna de casos; sin esa columna repetiría la línea del pie ("Base: 612 casos").
  const conBase = conCasos && r.base !== null;
  // En una celda de filas fijas, las filas que no caben salen enteras y el cuerpo dice "y N más" (`BarrasEnLaCelda.ts`).
  const lista = useRef<HTMLTableSectionElement | null>(null);
  useBarrasEnLaCelda(lista, contexto.modo !== "lamina");
  return (
    // Filas del cuerpo más la cabecera y la base: con ellas la hoja reparte el alto de la caja hasta un tope por fila.
    <div className="tb-tabla-marco" tabIndex={0} role="region" aria-label="Tabla de cifras" style={{ "--tb-filas": filas.length + (conBase ? 2 : 1) } as CSSProperties}>
      <table className="tb-tabla">
        <thead>
          <tr>
            <th scope="col">Opción</th>
            {conCasos ? <th scope="col" className="is-num">Casos</th> : null}
            <th scope="col" className="is-num">Porcentaje</th>
          </tr>
        </thead>
        <tbody ref={lista}>
          {filas.map((c, i) => (
            <tr
              key={`${c.codigo ?? "x"}-${i}`}
              data-ancla={c.codigo ?? undefined}
              className={[c.estado === "publicable" ? "" : "is-sin-cifra", esGrupo(c) && c.codigo !== ID_OTROS ? "is-grupo" : ""].filter(Boolean).join(" ") || undefined}
            >
              <th scope="row">
                <span className="tb-tabla-rot" title={c.etiqueta || undefined}>
                  <Muestra contexto={contexto} variable={variable} codigo={c.codigo} />
                  {c.etiqueta || "Sin rótulo"}
                </span>
              </th>
              {conCasos ? <td className="is-num">{c.n !== null ? formatoEntero(c.n) : ""}</td> : null}
              <td className="is-num">{porcentajeDeCelda(c, r, decimales, contexto)}</td>
            </tr>
          ))}
        </tbody>
        {conBase ? (
          <tfoot>
            <tr>
              <th scope="row">{multiple ? "Base, marcaron alguna opción" : "Base"}</th>
              <td className="is-num">{formatoEntero(r.base ?? 0)}</td>
              <td />
            </tr>
          </tfoot>
        ) : null}
      </table>
    </div>
  );
}

function TablaDePartes({ bloque, partes, decimales, contexto }: { bloque: Bloque; partes: ParteDeResultado[]; decimales: number; contexto: ContextoDeBloque }) {
  // Columnas: las opciones en el orden en que aparecen, por código; una pregunta con otra lista suma las suyas.
  const columnas: { codigo: string | null; etiqueta: string }[] = [];
  for (const p of partes) {
    for (const c of p.resultado.celdas) {
      if (!columnas.some((x) => x.codigo === c.codigo && x.etiqueta === c.etiqueta)) columnas.push({ codigo: c.codigo, etiqueta: c.etiqueta || "Sin rótulo" });
    }
  }
  // En una celda de filas fijas, las preguntas que no caben salen enteras y el cuerpo dice "y N más" (`BarrasEnLaCelda.ts`).
  const lista = useRef<HTMLTableSectionElement | null>(null);
  useBarrasEnLaCelda(lista, contexto.modo !== "lamina");
  return (
    <div className="tb-tabla-marco" tabIndex={0} role="region" aria-label="Tabla de cifras" style={{ "--tb-filas": partes.length + 1 } as CSSProperties}>
      <table className="tb-tabla">
        <thead>
          <tr>
            <th scope="col">Pregunta</th>
            <th scope="col" className="is-num">Base</th>
            {columnas.map((c, i) => (
              <th key={`${c.codigo ?? "x"}-${i}`} scope="col" className="is-num">
                <Muestra contexto={contexto} variable={partes[0]?.clave ?? null} codigo={c.codigo} />
                {c.etiqueta}
              </th>
            ))}
          </tr>
        </thead>
        <tbody ref={lista}>
          {partes.map((p) => {
            const r = p.resultado;
            const sin = situacionDelResultado(r) === "sin_cifra";
            return (
              <tr key={p.clave}>
                <th scope="row">
                  <span className="tb-tabla-rot" title={nombreDePregunta(bloque, p, contexto.rotulos)}>{nombreDePregunta(bloque, p, contexto.rotulos)}</span>
                </th>
                <td className="is-num">{r.base !== null ? formatoEntero(r.base) : ""}</td>
                {sin ? (
                  <td className="is-causa" colSpan={columnas.length}>
                    {causaDelResultado(r, contexto.minimo)}
                  </td>
                ) : (
                  columnas.map((col, i) => (
                    <td key={`${col.codigo ?? "x"}-${i}`} className="is-num">
                      {porcentajeDeCelda(
                        r.celdas.find((c) => c.codigo === col.codigo && (c.etiqueta || "Sin rótulo") === col.etiqueta),
                        r,
                        decimales,
                        contexto,
                      )}
                    </td>
                  ))
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function Tabla({ bloque, carga, contexto }: BloqueProps) {
  const { decimales, orden } = formatoDelBloque(bloque, contexto);
  const r = carga.estado === "listo" ? carga.resultado : null;
  const lectura = r ? partesDe(bloque, r) : null;
  // Varias preguntas: el rango de sus bases. Una sola: la misma base que llevan Barras y Dona al pie.
  const pie =
    lectura?.estado === "partes" && lectura.partes.length > 1
      ? baseDePartes(
          lectura.partes.map((p) => p.resultado.base).filter((b): b is number => b !== null),
          formatoCasos,
          formatoEntero,
        )
      : lectura?.estado === "partes" && lectura.partes.length === 1
        ? textoDeBase(lectura.partes[0].resultado) || null
        : null;
  return (
    <BloqueMarco bloque={bloque} contexto={contexto} datos={r} pie={pie} avisos={r ? [...r.avisos, ...r.partes.flatMap((p) => p.resultado.avisos)] : []}>
      {segunCarga(carga, (res) => {
        if (!res || !lectura) return <EstadoVacio titulo="Sin datos" detalle="El bloque no tiene preguntas elegidas." />;
        if (lectura.estado === "sin_partes") {
          return <EstadoVacio titulo="Todavía no se calcula" detalle="Esta versión no calcula varias preguntas en un bloque." />;
        }
        // Toda celda "Sin cifra" lleva su causa al pie (QA E3, G3b): las de la pista dicen "Sin cifra" y aquí, por qué.
        const leyenda = [...new Set(lectura.partes.map((p) => leyendaDeFilasSinCifra(p.resultado, contexto.minimo)).filter((x): x is string => !!x))].join(" ");
        if (lectura.partes.length > 1) {
          return (
            <>
              <TablaDePartes bloque={bloque} partes={lectura.partes} decimales={decimales} contexto={contexto} />
              <LeyendaDeEstados texto={leyenda || null} />
            </>
          );
        }
        const una = lectura.partes[0].resultado;
        if (situacionDelResultado(una) === "sin_cifra") return <EstadoSinCifra titulo={tituloSinCifra(una)} causa={causaDelResultado(una, contexto.minimo)} />;
        return (
          <>
            <TablaDeUnaPregunta r={una} decimales={decimales} contexto={contexto} variable={lectura.partes[0].clave || null} orden={orden} />
            <LeyendaDeEstados texto={leyenda || null} />
          </>
        );
      }, bloque, contexto.modo)}
    </BloqueMarco>
  );
}

/**
 * Tabla equivalente de un gráfico (radar, mapa de calor, líneas, dispersión,
 * cruce): las mismas cifras en filas y columnas, solo para el lector de
 * pantalla. Vive aquí porque este es el archivo de la superficie que puede
 * escribir `<table>` (`superficiePublicada.ts`).
 */
export function TablaEquivalente({ titulo, columnas, filas }: { titulo: string; columnas: readonly string[]; filas: readonly (readonly string[])[] }) {
  // La tabla va dentro de una caja de 1 px que la recorta: una tabla no se encoge a su ancho declarado y,
  // oculta pero ancha, hacía que su bloque desbordara en horizontal.
  return (
    <div className="tb-solo-lector">
    <table>
      <caption>{titulo}</caption>
      <thead>
        <tr>
          {columnas.map((c, i) => (
            <th key={i} scope="col">
              {c}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {filas.map((f, i) => (
          <tr key={i}>
            {f.map((c, j) =>
              j === 0 ? (
                <th key={j} scope="row">
                  {c}
                </th>
              ) : (
                <td key={j}>{c}</td>
              ),
            )}
          </tr>
        ))}
      </tbody>
    </table>
    </div>
  );
}
