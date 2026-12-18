/**
 * Datos > Agrupaciones (prototipo, capturas `22-v17-maq-datos-agrupaciones` y
 * `22-v18-maq-hab-agrupaciones-extremos`): opciones que se suman en una sola fila,
 * siempre por código.
 *
 * - "Otros": junta, a elección del analista, las opciones con pocos casos (menos de
 *   `minimo_casos.insuficiente` respuestas; en modo estricto, las que el tablero oculta).
 * - Extremos de las escalas: favorable y desfavorable, solo en preguntas de escala.
 * - Uniones: cualquier grupo de opciones de una pregunta, con su nombre.
 *
 * Una opción va en una sola agrupación: la pantalla lo impide y dice la causa
 * (`problemasDeAgrupaciones`), antes de que el motor lo rechace.
 */

import { useMemo, useState } from "react";

import { Alert } from "../../../../components/Alert";
import { ChipSeleccion } from "../../../../components/ChipSeleccion";
import { PulsoButton, PulsoButtonEnlace } from "../../../../components/PulsoButton";
import { PulsoInput } from "../../../../components/PulsoInput";
import { PulsoSwitch } from "../../../../components/PulsoSwitch";
import { EmptyState, ErrorBlock, LoadingBlock } from "../../../../components/States";
import { formatoConteoDe } from "../../../../lib/formatoNumero";
import { BarChart3, Combine, Layers, Plus, Trash2 } from "../../../../vendor/lucide-react";
import { ETIQUETA_OTRAS_RESPUESTAS } from "../modelo/otrasRespuestas";
import { conExtremos, ID_OTROS, idsDelTablero, LARGO_ETIQUETA_GRUPO, ponerAgrupaciones, problemasDeAgrupaciones, escalasDeAnalitica } from "../modelo/operaciones";
import type { Agrupacion, FuenteDelTablero, Tablero, VariableDeFuente } from "../modelo/tipos";
import { editarDocumento } from "./editarDocumento";
import { codigosNoSustantivos, escalasConExtremos, nombreDe, opcionesConPocosCasos, type EscalaConExtremos } from "./modeloDatos";
import { useFrecuencias } from "./useFrecuencias";
import { useCapasVigentes } from "../estado/baseVigente";
import { useBasesDelEstudio } from "../estado/useBases";
import { capasDe } from "../modelo/bases";
import { ColumnasDeHoja, Hoja, SeccionDeHoja } from "../editor/controles/Hoja";
import { opcionesDePreguntas } from "../editor/controles/modeloSelector";
import { SelectorDePregunta } from "../editor/controles/SelectorDePregunta";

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

function FilaOtros({ v, tablero, ocultas }: { v: VariableDeFuente; tablero: Tablero; ocultas: string[] }) {
  const capas = useCapasVigentes(tablero);
  const actuales = capas.agrupaciones[v.variable] ?? [];
  const otros = actuales.find((g) => g.id === ID_OTROS) ?? null;
  const propuesta: Agrupacion = { id: ID_OTROS, etiqueta: ETIQUETA_OTRAS_RESPUESTAS, codigos: ocultas };
  const problemas = otros ? [] : problemasDeAgrupaciones([...actuales, propuesta], v.opciones);
  return (
    <li className="tablero-hoja-renglon tablero-datos-agrupacion">
      <PulsoSwitch
        size="sm"
        label={nombreDe(v, capas)}
        description={problemas.length ? problemas[0] : `Une ${comillas(etiquetasDe(v, otros?.codigos ?? ocultas))} en "${ETIQUETA_OTRAS_RESPUESTAS}"`}
        checked={otros !== null}
        disabled={!otros && problemas.length > 0}
        onCheckedChange={(si) => aplicar(capas.base_datos, v, si ? [...actuales, propuesta] : actuales.filter((g) => g.id !== ID_OTROS))}
      />
    </li>
  );
}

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
        {/* El interruptor va delante de lo que suma, como en "Opciones con pocos casos" y en Filtros. */}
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

function Uniones({ tablero, preguntas }: { tablero: Tablero; preguntas: VariableDeFuente[] }) {
  const capas = useCapasVigentes(tablero);
  const [variable, setVariable] = useState<string | undefined>(preguntas[0]?.variable);
  const [nombre, setNombre] = useState("");
  const [elegidas, setElegidas] = useState<string[]>([]);
  const [problemas, setProblemas] = useState<string[]>([]);
  const v = preguntas.find((p) => p.variable === variable) ?? null;
  const actuales = v ? capas.agrupaciones[v.variable] ?? [] : [];
  const ocupadas = new Map(actuales.flatMap((g) => g.codigos.map((c) => [c, g.etiqueta] as const)));
  const crear = () => {
    if (!v) return;
    const usados = new Set([...idsDelTablero(tablero), ...actuales.map((g) => g.id)]);
    let n = 1;
    while (usados.has(`union-${n}`)) n += 1;
    const nuevos = [...actuales, { id: `union-${n}`, etiqueta: nombre, codigos: elegidas }];
    const p = aplicar(capas.base_datos, v, nuevos);
    setProblemas(p);
    if (!p.length) {
      setNombre("");
      setElegidas([]);
    }
  };
  if (!preguntas.length) return <p className="tablero-hoja-vacio">El estudio no tiene preguntas de una opción.</p>;
  return (
    <div className="tablero-datos-uniones">
      <SelectorDePregunta
        ariaLabel="Pregunta"
        valor={variable}
        opciones={opcionesDePreguntas(preguntas, capas.rotulos)}
        alElegir={(x) => {
          setVariable(x);
          setElegidas([]);
          setProblemas([]);
        }}
      />
      {v ? (
        <>
          {actuales.length ? (
            <ul className="tablero-datos-lista" aria-label="Agrupaciones de la pregunta" data-qa-geometry-group="tablero/datos/grupos" data-qa-geometry-contract="intrinsic">
              {actuales.map((g) => (
                <li key={g.id} className="tablero-datos-grupo">
                  <span>
                    <strong>{g.etiqueta}</strong>
                    <small>{comillas(etiquetasDe(v, g.codigos))}</small>
                  </span>
                  <PulsoButton variant="icon" size="sm" aria-label={`Quitar ${g.etiqueta}`} ayuda="Quitar" onClick={() => aplicar(capas.base_datos, v, actuales.filter((x) => x.id !== g.id))}>
                    <Trash2 size={14} aria-hidden="true" />
                  </PulsoButton>
                </li>
              ))}
            </ul>
          ) : (
            <p className="tablero-hoja-vacio">{`${nombreDe(v, capas)} no tiene uniones.`}</p>
          )}
          <div className="tablero-datos-nueva">
            {/* Elegir opciones de una lista no es encender un estado: van como fichas de selección del kit. */}
            <ul className="tablero-datos-union" aria-label="Opciones de la unión" data-qa-geometry-group="tablero/datos/union" data-qa-geometry-contract="intrinsic">
              {v.opciones.map((o) => {
                const en = ocupadas.get(o.codigo);
                return (
                  <li key={o.codigo}>
                    <ChipSeleccion
                      etiqueta={o.etiqueta}
                      envuelve
                      activo={elegidas.includes(o.codigo)}
                      bloqueado={en !== undefined}
                      title={en ? `Ya está en ${en}` : undefined}
                      onAlternar={(si) => setElegidas((xs) => (si ? [...xs, o.codigo] : xs.filter((x) => x !== o.codigo)))}
                    />
                  </li>
                );
              })}
            </ul>
            {/* Primero las opciones, después el nombre con su botón en la misma fila (auditoría estética D8). */}
            <div className="tablero-datos-nueva-fila">
              <PulsoInput size="sm" aria-label="Nombre de la unión" placeholder="Nombre de la unión" value={nombre} maxLength={LARGO_ETIQUETA_GRUPO} onChange={(e) => setNombre(e.target.value)} />
              <PulsoButton variant="secondary" size="sm" disabled={!nombre.trim() || elegidas.length < 2} onClick={crear}>
                <Plus size={14} aria-hidden="true" />
                Crear la unión
              </PulsoButton>
            </div>
            {problemas.length ? <Alert kind="error">{problemas.join(" ")}</Alert> : null}
          </div>
        </>
      ) : null}
    </div>
  );
}

export function PestanaAgrupaciones({ tablero, fuente }: { tablero: Tablero; fuente: FuenteDelTablero }) {
  const capas = useCapasVigentes(tablero);
  const { varias } = useBasesDelEstudio();
  const deAnalitica = useMemo(() => escalasDeAnalitica(fuente), [fuente]);
  const confirmadas = new Set(deAnalitica.confirmadas);
  const deUnaOpcion = useMemo(
    () => fuente.variables.filter((v) => (v.tipo === "unica" || v.tipo === "escala") && v.opciones.length > 0 && !capas.excluidas.includes(v.variable)),
    [fuente, capas.excluidas],
  );
  const variables = useMemo(() => deUnaOpcion.map((v) => v.variable), [deUnaOpcion]);
  const frecuencias = useFrecuencias(variables, varias ? capas.base_datos : null);
  const escalas = useMemo(() => escalasConExtremos(fuente, { escalas: deAnalitica }).filter((e) => e.preguntas.some((v) => !capas.excluidas.includes(v.variable))), [fuente, deAnalitica, capas.excluidas]);
  // En una escala no se juntan puntos de la escala en "Otros": sus agrupaciones son los extremos.
  const conOcultas = frecuencias.estado === "listo"
    ? deUnaOpcion.filter((v) => !(v.lista && confirmadas.has(v.lista))).map((v) => ({ v, ocultas: opcionesConPocosCasos(frecuencias.resultados[v.variable], tablero.proteccion, tablero.minimo_casos.insuficiente, codigosNoSustantivos(v)) })).filter((x) => x.ocultas.length > 0 || (capas.agrupaciones[x.v.variable] ?? []).some((g) => g.id === ID_OTROS))
    : [];
  const unidas = conOcultas.filter((x) => (capas.agrupaciones[x.v.variable] ?? []).some((g) => g.id === ID_OTROS)).length;

  return (
    <Hoja className="tablero-datos-agrupaciones">
      <ColumnasDeHoja grupo="tablero/datos/agrupaciones">
        <SeccionDeHoja data-qa-geometry-capacity="owned" titulo="Opciones con pocos casos" icono={Layers} cuenta={frecuencias.estado === "listo" && conOcultas.length ? `${unidas} de ${conOcultas.length}` : null}>
          {tablero.proteccion === "estricta" ? <p className="tablero-datos-nota">Un grupo no se muestra si con su cifra se puede deducir una opción oculta.</p> : null}
          {frecuencias.estado === "cargando" ? (
            <LoadingBlock label="Leyendo las respuestas del estudio" variant="inline" />
          ) : frecuencias.estado === "error" ? (
            <ErrorBlock label="No se pudieron leer las respuestas del estudio" causa={frecuencias.mensaje} />
          ) : conOcultas.length ? (
            <ul className="tablero-hoja-lista" data-qa-geometry-group="tablero/datos/otros" data-qa-geometry-contract="intrinsic">
              {conOcultas.map(({ v, ocultas }) => <FilaOtros key={v.variable} v={v} tablero={tablero} ocultas={ocultas} />)}
            </ul>
          ) : (
            <p className="tablero-hoja-vacio">
              {tablero.proteccion === "estricta"
                ? "Ninguna pregunta tiene opciones ocultas."
                : `Ninguna pregunta tiene dos o más opciones con menos de ${tablero.minimo_casos.insuficiente} casos para juntar en "Otros".`}
            </p>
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
              cta={<PulsoButtonEnlace variant="secondary" size="sm" nav href="/analitica?pestana=orden">Ir a Analítica</PulsoButtonEnlace>}
            />
          )}
        </SeccionDeHoja>
      </ColumnasDeHoja>
      <SeccionDeHoja titulo="Uniones de opciones" icono={Combine}>
        <Uniones tablero={tablero} preguntas={deUnaOpcion} />
      </SeccionDeHoja>
    </Hoja>
  );
}
