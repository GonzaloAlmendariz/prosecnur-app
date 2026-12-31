/**
 * Datos > Agrupaciones (prototipo, capturas `22-v17-maq-datos-agrupaciones` y
 * `22-v18-maq-hab-agrupaciones-extremos`): opciones que se suman en una sola fila,
 * siempre por código.
 *
 * - Extremos de las escalas: favorable y desfavorable, solo en preguntas de escala. Se deciden aquí.
 * - Uniones de opciones y "Otras respuestas": se declaran una vez en Analítica › Categorías, por lista de opciones, y
 *   valen para Frecuencias, Cruces, Gráficos y el Dashboard (I3). Aquí se leen y se cambian allá.
 * - Agrupaciones que un tablero guardó antes de eso (las suyas de "Otros" y de unir): se ven y se pueden quitar.
 *
 * Una opción va en una sola agrupación: la pantalla lo impide y dice la causa
 * (`problemasDeAgrupaciones`), antes de que el motor lo rechace.
 */

import { useMemo } from "react";

import { PulsoButton, PulsoButtonEnlace } from "../../../../components/PulsoButton";
import { PulsoSwitch } from "../../../../components/PulsoSwitch";
import { EmptyState, ErrorBlock, LoadingBlock } from "../../../../components/States";
import { formatoConteoDe } from "../../../../lib/formatoNumero";
import { BarChart3, Combine, History, Trash2 } from "../../../../vendor/lucide-react";
import { conExtremos, ponerAgrupaciones, problemasDeAgrupaciones, escalasDeAnalitica } from "../modelo/operaciones";
import type { Agrupacion, FuenteDelTablero, Tablero, VariableDeFuente } from "../modelo/tipos";
import { editarDocumento } from "./editarDocumento";
import { escalasConExtremos, nombreDe, type EscalaConExtremos } from "./modeloDatos";
import type { UnionesDeAnalitica, UnionesDeUnaLista } from "./useUnionesDeAnalitica";
import { useCapasVigentes } from "../estado/baseVigente";
import { capasDe } from "../modelo/bases";
import { ColumnasDeHoja, Hoja, SeccionDeHoja } from "../editor/controles/Hoja";

/** "A" y "B"; "A", "B" y "C". */
const comillas = (xs: readonly string[]) => {
  const c = xs.map((x) => `"${x}"`);
  return c.length <= 1 ? c.join("") : `${c.slice(0, -1).join(", ")} y ${c[c.length - 1]}`;
};

function etiquetasDe(v: VariableDeFuente, codigos: readonly string[]): string[] {
  return codigos.map((c) => v.opciones.find((o) => o.codigo === c)?.etiqueta ?? c);
}

/** Aplica un juego de agrupaciones a una pregunta si no tiene problemas; si los tiene, los devuelve. */
function aplicar(base: string, v: VariableDeFuente, grupos: Agrupacion[]): string[] {
  const problemas = problemasDeAgrupaciones(grupos, v.opciones);
  if (!problemas.length) editarDocumento((d) => ponerAgrupaciones(d, base, v.variable, grupos, v.opciones));
  return problemas;
}

/** Dirección de Analítica › Categorías, con la lista enfocada si se da. */
export const hrefDeCategorias = (lista?: string) =>
  `/analitica?pestana=orden${lista ? `&foco=${encodeURIComponent(lista)}` : ""}`;

/** "Menos de 5 %"; "menos de 30 casos". */
const umbralDe = (o: UnionesDeUnaLista["otras"]) => (o.unidad === "casos" ? formatoConteoDe(o.umbral, "caso") : `${o.umbral} %`);

const esExtremo = (g: Agrupacion) => g.id === "favorable" || g.id === "desfavorable";

function FilaExtremos({ escala, tablero }: { escala: EscalaConExtremos; tablero: Tablero }) {
  const capas = useCapasVigentes(tablero);
  const { favorable, desfavorable } = escala.extremos;
  const ejemplo = escala.preguntas[0];
  const conTodas = escala.preguntas.every((v) => (capas.agrupaciones[v.variable] ?? []).some((g) => g.id === "favorable"));
  const choques = escala.preguntas.flatMap((v) => problemasDeAgrupaciones(conExtremos(capas.agrupaciones[v.variable] ?? [], escala.extremos, true), v.opciones));
  const alternar = (poner: boolean) => {
    editarDocumento((d) => {
      let t = d;
      for (const v of escala.preguntas) {
        const grupos = conExtremos(capasDe(t, capas.base_datos).agrupaciones[v.variable] ?? [], escala.extremos, poner);
        t = ponerAgrupaciones(t, capas.base_datos, v.variable, grupos, v.opciones);
      }
      return t;
    });
  };
  const etiqueta = (codigos: readonly string[]) => comillas(etiquetasDe(ejemplo, codigos));
  return (
    <li className="tablero-datos-extremos">
      <div className="tablero-datos-extremos-cab">
        {/* El interruptor va delante de lo que suma, como en Filtros. */}
        <PulsoSwitch
          size="sm"
          ariaLabel={`Sumar los extremos en ${formatoConteoDe(escala.preguntas.length, "pregunta")}`}
          checked={conTodas}
          disabled={!conTodas && choques.length > 0}
          onCheckedChange={alternar}
        />
        <span className="tablero-datos-extremos-textos">
          <span className="tablero-datos-extremo">
            <strong>{favorable.etiqueta}</strong>
            <small>{`Suma ${etiqueta(favorable.codigos)}, en ${formatoConteoDe(escala.preguntas.length, "pregunta")}`}</small>
          </span>
          <span className="tablero-datos-extremo">
            <strong>{desfavorable.etiqueta}</strong>
            <small>{`Suma ${etiqueta(desfavorable.codigos)}`}</small>
          </span>
        </span>
      </div>
      {!conTodas && choques.length ? <p className="tablero-datos-causa">{choques[0]}</p> : null}
      <ul
        className="tablero-datos-opciones"
        aria-label={`Opciones de ${nombreDe(ejemplo, capas)}`}
        data-qa-geometry-group={`tablero/datos/opciones/${escala.clave}`}
        data-qa-geometry-contract="intrinsic"
      >
        {ejemplo.opciones.map((o) => {
          const lado = favorable.codigos.includes(o.codigo) ? "favorable" : desfavorable.codigos.includes(o.codigo) ? "desfavorable" : "fuera";
          return (
            <li key={o.codigo} className="tablero-datos-opcion" data-lado={lado}>
              {o.etiqueta}
            </li>
          );
        })}
      </ul>
    </li>
  );
}

/**
 * Las opciones que junta una unión, con su etiqueta del formulario. La fuente del tablero no sirve para esto: llega con
 * la unión aplicada, así que un código lleva el nombre de la unión y los demás ya no están. Sin la etiqueta de alguna
 * se dice cuántas son, nunca el código.
 */
function opcionesUnidas(codigos: readonly string[], etiquetas: Record<string, string> | undefined): string {
  const nombres = codigos.map((c) => etiquetas?.[c]?.trim() ?? "");
  return nombres.every(Boolean) ? comillas(nombres) : formatoConteoDe(codigos.length, "opción", "opciones");
}

function UnionDeAnalitica({ lista, declaracion, etiquetas, preguntas, tablero }: { lista: string; declaracion: UnionesDeUnaLista; etiquetas: Record<string, Record<string, string>>; preguntas: VariableDeFuente[]; tablero: Tablero }) {
  const capas = useCapasVigentes(tablero);
  const ejemplo = preguntas[0];
  const originales = preguntas.map((v) => etiquetas[v.variable]).find(Boolean);
  const nombre = preguntas.length > 1 ? `${nombreDe(ejemplo, capas)} y ${formatoConteoDe(preguntas.length - 1, "pregunta")} más` : nombreDe(ejemplo, capas);
  return (
    <li className="tablero-datos-grupo tablero-datos-union-analitica">
      <span>
        <strong>{nombre}</strong>
        {declaracion.uniones.map((u) => (
          <small key={u.etiqueta}>{`${u.etiqueta}: ${opcionesUnidas(u.codigos, originales)}`}</small>
        ))}
        {declaracion.otras.activo ? <small>{`Otras respuestas: las opciones con menos de ${umbralDe(declaracion.otras)}`}</small> : null}
      </span>
      <PulsoButtonEnlace variant="secondary" size="sm" nav href={hrefDeCategorias(lista)} aria-label={`Cambiar en Analítica las uniones de ${nombre}`}>
        Cambiar en Analítica
      </PulsoButtonEnlace>
    </li>
  );
}

function AgrupacionesAnteriores({ tablero, preguntas }: { tablero: Tablero; preguntas: VariableDeFuente[] }) {
  const capas = useCapasVigentes(tablero);
  const filas = preguntas.flatMap((v) => (capas.agrupaciones[v.variable] ?? []).filter((g) => !esExtremo(g)).map((g) => ({ v, g })));
  if (!filas.length) return null;
  return (
    <SeccionDeHoja titulo="Agrupaciones guardadas en el tablero" icono={History} cuenta={filas.length}>
      <p className="tablero-datos-nota">Se guardaron aquí antes de que las uniones pasaran a Analítica. Siguen valiendo; quítalas al declararlas en Analítica para no unir dos veces.</p>
      <ul className="tablero-datos-lista" aria-label="Agrupaciones guardadas en el tablero" data-qa-geometry-group="tablero/datos/grupos" data-qa-geometry-contract="intrinsic">
        {filas.map(({ v, g }) => {
          const actuales = capas.agrupaciones[v.variable] ?? [];
          return (
            <li key={`${v.variable}-${g.id}`} className="tablero-datos-grupo">
              <span>
                <strong>{`${nombreDe(v, capas)}: ${g.etiqueta}`}</strong>
                <small>{comillas(etiquetasDe(v, g.codigos))}</small>
              </span>
              <PulsoButton variant="icon" size="sm" aria-label={`Quitar ${g.etiqueta} de ${nombreDe(v, capas)}`} ayuda="Quitar" onClick={() => aplicar(capas.base_datos, v, actuales.filter((x) => x.id !== g.id))}>
                <Trash2 size={14} aria-hidden="true" />
              </PulsoButton>
            </li>
          );
        })}
      </ul>
    </SeccionDeHoja>
  );
}

export function PestanaAgrupaciones({ tablero, fuente, uniones }: { tablero: Tablero; fuente: FuenteDelTablero; uniones: UnionesDeAnalitica }) {
  const capas = useCapasVigentes(tablero);
  const deAnalitica = useMemo(() => escalasDeAnalitica(fuente), [fuente]);
  const confirmadas = new Set(deAnalitica.confirmadas);
  const deUnaOpcion = useMemo(
    () => fuente.variables.filter((v) => (v.tipo === "unica" || v.tipo === "escala" || v.tipo === "multiple") && v.opciones.length > 0 && !capas.excluidas.includes(v.variable)),
    [fuente, capas.excluidas],
  );
  const escalas = useMemo(() => escalasConExtremos(fuente, { escalas: deAnalitica }).filter((e) => e.preguntas.some((v) => !capas.excluidas.includes(v.variable))), [fuente, deAnalitica, capas.excluidas]);
  // Una fila por lista declarada en Analítica que usa alguna pregunta del tablero.
  const declaradas = uniones.estado === "listo"
    ? Object.entries(uniones.listas)
        .map(([lista, declaracion]) => ({ lista, declaracion, preguntas: deUnaOpcion.filter((v) => v.lista === lista) }))
        .filter((x) => x.preguntas.length > 0)
    : [];

  return (
    <Hoja className="tablero-datos-agrupaciones">
      <ColumnasDeHoja grupo="tablero/datos/agrupaciones">
        <SeccionDeHoja
          data-qa-geometry-capacity="owned"
          titulo="Uniones y otras respuestas"
          icono={Combine}
          cuenta={declaradas.length || null}
          acciones={<PulsoButtonEnlace variant="secondary" size="sm" nav href={hrefDeCategorias()}>Cambiar en Analítica</PulsoButtonEnlace>}
        >
          {uniones.estado === "cargando" ? (
            <LoadingBlock label="Leyendo la configuración de Analítica" variant="inline" />
          ) : uniones.estado === "error" ? (
            <ErrorBlock label="No se pudo leer la configuración de Analítica" causa={uniones.mensaje} />
          ) : declaradas.length ? (
            <ul className="tablero-datos-lista" aria-label="Uniones declaradas en Analítica" data-qa-geometry-group="tablero/datos/uniones" data-qa-geometry-contract="intrinsic">
              {declaradas.map((x) => <UnionDeAnalitica key={x.lista} lista={x.lista} declaracion={x.declaracion} etiquetas={uniones.estado === "listo" ? uniones.etiquetas : {}} preguntas={x.preguntas} tablero={tablero} />)}
            </ul>
          ) : (
            <p className="tablero-hoja-vacio">Ninguna pregunta del tablero tiene opciones unidas. Se unen en Analítica › Categorías, para todas las salidas.</p>
          )}
        </SeccionDeHoja>
        <SeccionDeHoja data-qa-geometry-capacity="owned" titulo="Extremos de las escalas" icono={BarChart3} cuenta={escalas.length || null}>
          {escalas.length ? (
            <ul className="tablero-datos-lista" data-qa-geometry-group="tablero/datos/extremos" data-qa-geometry-contract="intrinsic">
              {escalas.map((e) => <FilaExtremos key={e.clave} escala={e} tablero={tablero} />)}
            </ul>
          ) : (
            <EmptyState
              variant="inline"
              icon={<BarChart3 size={20} aria-hidden="true" />}
              title={confirmadas.size ? "Ninguna escala de 3 a 7 puntos" : "Ninguna escala"}
              hint={confirmadas.size ? "Los extremos se suman en escalas de 3 a 7 puntos." : "Las escalas se declaran en Analítica."}
              cta={<PulsoButtonEnlace variant="secondary" size="sm" nav href={hrefDeCategorias()}>Ir a Analítica</PulsoButtonEnlace>}
            />
          )}
        </SeccionDeHoja>
      </ColumnasDeHoja>
      <AgrupacionesAnteriores tablero={tablero} preguntas={deUnaOpcion} />
    </Hoja>
  );
}
