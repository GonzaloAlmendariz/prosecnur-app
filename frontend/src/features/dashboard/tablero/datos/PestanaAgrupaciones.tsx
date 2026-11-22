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
import { Panel } from "../../../../components/Panel";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoInput } from "../../../../components/PulsoInput";
import { PulsoSelect } from "../../../../components/PulsoSelect";
import { PulsoSwitch } from "../../../../components/PulsoSwitch";
import { ErrorBlock, LoadingBlock } from "../../../../components/States";
import { formatoConteoDe } from "../../../../lib/formatoNumero";
import { BarChart3, Combine, Layers, Plus, Trash2 } from "../../../../vendor/lucide-react";
import { conExtremos, ID_OTROS, idsDelTablero, LARGO_ETIQUETA_GRUPO, ponerAgrupaciones, problemasDeAgrupaciones } from "../modelo/operaciones";
import type { Agrupacion, FuenteDelTablero, Tablero, VariableDeFuente } from "../modelo/tipos";
import { editarDocumento } from "./editarDocumento";
import { escalasConExtremos, nombreDe, opcionesConPocosCasos, type EscalaConExtremos } from "./modeloDatos";
import { useFrecuencias } from "./useFrecuencias";
import { useCapasVigentes } from "../estado/baseVigente";
import { useBasesDelEstudio } from "../estado/useBases";
import { capasDe } from "../modelo/bases";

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
  const propuesta: Agrupacion = { id: ID_OTROS, etiqueta: "Otros", codigos: ocultas };
  const problemas = otros ? [] : problemasDeAgrupaciones([...actuales, propuesta], v.opciones);
  return (
    <li className="tablero-datos-agrupacion">
      <PulsoSwitch
        label={nombreDe(v, capas)}
        description={problemas.length ? problemas[0] : `Une ${comillas(etiquetasDe(v, otros?.codigos ?? ocultas))} en "Otros"`}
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
        <span className="tablero-datos-extremos-textos">
          <strong>{favorable.etiqueta}</strong>
          <small>{`Suma ${etiqueta(favorable.codigos)}, en ${formatoConteoDe(escala.preguntas.length, "pregunta")}`}</small>
          <strong>{desfavorable.etiqueta}</strong>
          <small>{`Suma ${etiqueta(desfavorable.codigos)}`}</small>
        </span>
        <PulsoSwitch
          ariaLabel={`Sumar los extremos en ${formatoConteoDe(escala.preguntas.length, "pregunta")}`}
          checked={conTodas}
          disabled={!conTodas && choques.length > 0}
          onCheckedChange={alternar}
        />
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
  if (!preguntas.length) return <p className="tablero-datos-nota">El estudio no tiene preguntas de una opción.</p>;
  return (
    <div className="tablero-datos-uniones">
      <PulsoSelect
        ariaLabel="Pregunta"
        value={variable}
        onValueChange={(x) => {
          setVariable(x);
          setElegidas([]);
          setProblemas([]);
        }}
        options={preguntas.map((p) => ({ value: p.variable, label: nombreDe(p, capas) }))}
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
            <p className="tablero-datos-nota">La pregunta no tiene agrupaciones.</p>
          )}
          <div className="tablero-datos-nueva">
            <PulsoInput size="sm" aria-label="Nombre de la unión" placeholder="Nombre de la unión" value={nombre} maxLength={LARGO_ETIQUETA_GRUPO} onChange={(e) => setNombre(e.target.value)} />
            <ul className="tablero-datos-lista" data-qa-geometry-group="tablero/datos/union" data-qa-geometry-contract="intrinsic">
              {v.opciones.map((o) => {
                const en = ocupadas.get(o.codigo);
                return (
                  <li key={o.codigo}>
                    <PulsoSwitch
                      label={o.etiqueta}
                      description={en ? `Ya está en ${en}` : undefined}
                      disabled={en !== undefined}
                      checked={elegidas.includes(o.codigo)}
                      onCheckedChange={(si) => setElegidas((xs) => (si ? [...xs, o.codigo] : xs.filter((x) => x !== o.codigo)))}
                    />
                  </li>
                );
              })}
            </ul>
            {problemas.length ? <Alert kind="error">{problemas.join(" ")}</Alert> : null}
            <PulsoButton variant="secondary" size="sm" disabled={!nombre.trim() || elegidas.length < 2} onClick={crear}>
              <Plus size={14} aria-hidden="true" />
              Crear la unión
            </PulsoButton>
          </div>
        </>
      ) : null}
    </div>
  );
}

export function PestanaAgrupaciones({ tablero, fuente, onIrAPreguntas }: { tablero: Tablero; fuente: FuenteDelTablero; onIrAPreguntas: () => void }) {
  const capas = useCapasVigentes(tablero);
  const { varias } = useBasesDelEstudio();
  const confirmadas = new Set(capas.escalas.confirmadas);
  const deUnaOpcion = useMemo(
    () => fuente.variables.filter((v) => (v.tipo === "unica" || v.tipo === "escala") && v.opciones.length > 0 && !capas.excluidas.includes(v.variable)),
    [fuente, capas.excluidas],
  );
  const variables = useMemo(() => deUnaOpcion.map((v) => v.variable), [deUnaOpcion]);
  const frecuencias = useFrecuencias(variables, varias ? capas.base_datos : null);
  const escalas = useMemo(() => escalasConExtremos(fuente, capas).filter((e) => e.preguntas.some((v) => !capas.excluidas.includes(v.variable))), [fuente, capas]);
  // En una escala no se juntan puntos de la escala en "Otros": sus agrupaciones son los extremos.
  const conOcultas = frecuencias.estado === "listo"
    ? deUnaOpcion.filter((v) => !(v.lista && confirmadas.has(v.lista))).map((v) => ({ v, ocultas: opcionesConPocosCasos(frecuencias.resultados[v.variable], tablero.proteccion, tablero.minimo_casos.insuficiente) })).filter((x) => x.ocultas.length > 0 || (capas.agrupaciones[x.v.variable] ?? []).some((g) => g.id === ID_OTROS))
    : [];
  const unidas = conOcultas.filter((x) => (capas.agrupaciones[x.v.variable] ?? []).some((g) => g.id === ID_OTROS)).length;

  return (
    <div className="tablero-datos-agrupaciones">
      <div className="tablero-datos-dos" data-qa-geometry-group="tablero/datos/agrupaciones" data-qa-geometry-contract="intrinsic">
        <Panel
          className="tablero-datos-panel"
          title={(
            <span className="tablero-datos-titulo">
              <Layers size={16} aria-hidden="true" />
              Opciones con pocos casos
              {frecuencias.estado === "listo" ? <span className="tablero-datos-cuenta">{`${unidas} de ${conOcultas.length}`}</span> : null}
            </span>
          )}
          hint={tablero.proteccion === "estricta" ? "Un grupo no se muestra cuando con su cifra se podría deducir, restando, una opción que el tablero oculta." : undefined}
        >
          {frecuencias.estado === "cargando" ? (
            <LoadingBlock label="Leyendo las respuestas del estudio" variant="inline" />
          ) : frecuencias.estado === "error" ? (
            <ErrorBlock label="No se pudieron leer las respuestas del estudio" causa={frecuencias.mensaje} />
          ) : conOcultas.length ? (
            <ul className="tablero-datos-lista" data-qa-geometry-group="tablero/datos/otros" data-qa-geometry-contract="intrinsic">
              {conOcultas.map(({ v, ocultas }) => <FilaOtros key={v.variable} v={v} tablero={tablero} ocultas={ocultas} />)}
            </ul>
          ) : (
            <p className="tablero-datos-nota">
              {tablero.proteccion === "estricta"
                ? "Ninguna pregunta tiene opciones ocultas por tener pocos casos."
                : `Ninguna pregunta tiene opciones con menos de ${tablero.minimo_casos.insuficiente} casos.`}
            </p>
          )}
        </Panel>
        <Panel
          className="tablero-datos-panel"
          title={<span className="tablero-datos-titulo"><BarChart3 size={16} aria-hidden="true" />Extremos de las escalas</span>}
        >
          {escalas.length ? (
            <ul className="tablero-datos-lista" data-qa-geometry-group="tablero/datos/extremos" data-qa-geometry-contract="intrinsic">
              {escalas.map((e) => <FilaExtremos key={e.clave} escala={e} tablero={tablero} />)}
            </ul>
          ) : (
            <div className="tablero-datos-vacio">
              <p className="tablero-datos-nota">
                {confirmadas.size
                  ? "Las escalas confirmadas no tienen de 3 a 7 puntos seguidos, así que no se les suman extremos."
                  : "Ninguna lista de opciones está confirmada como escala. Los extremos solo se suman en una escala que el analista confirmó en Preguntas."}
              </p>
              <PulsoButton variant="secondary" size="sm" nav onClick={onIrAPreguntas}>Ir a Preguntas</PulsoButton>
            </div>
          )}
        </Panel>
      </div>
      <Panel className="tablero-datos-panel" title={<span className="tablero-datos-titulo"><Combine size={16} aria-hidden="true" />Uniones de opciones</span>}>
        <Uniones tablero={tablero} preguntas={deUnaOpcion} />
      </Panel>
    </div>
  );
}
