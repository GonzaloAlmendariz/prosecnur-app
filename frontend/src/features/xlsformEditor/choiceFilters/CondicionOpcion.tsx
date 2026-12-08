// Condición de una opción del filtro por opción (H3, práctica del hogar, 2026-12-08): la pregunta que la habilita y
// las respuestas con que aparece ("Trabajo" solo si "¿Trabaja?" es "Sí"). La comparten el asistente "Nuevo filtro" y
// la zona "Opciones que se muestran". Cambiar de pregunta arranca con su primera respuesta: una opción con condición
// siempre tiene al menos una, así el filtro nunca deja de depender de las respuestas.

import type { PreguntaHabilitadora } from "./candidatasFiltro";
import type { AsignacionOpcion } from "./porOpcion";

type Props = {
  /** Rótulo de la opción, para los nombres accesibles. */
  opcion: string;
  asignacion: AsignacionOpcion | undefined;
  preguntas: readonly PreguntaHabilitadora[];
  /** Respuesta elegida en la vista previa a la pregunta de la condición: la que cumple se resalta. */
  respuestaActual?: string | string[];
  editable: boolean;
  onCambio: (a: AsignacionOpcion) => void;
};

/** Hasta este número de respuestas se muestran todas; con más, las elegidas y un selector para agregar. */
const MAX_EN_LINEA = 6;

export function CondicionOpcion({ opcion, asignacion, preguntas, respuestaActual, editable, onCambio }: Props) {
  const propia = asignacion?.pregunta ? preguntas.find((p) => p.name === asignacion.pregunta) : undefined;
  if (asignacion?.pregunta && !propia) {
    // La pregunta no se puede elegir aquí (está después o no es de selección): se lee, no se edita.
    return <span className="xcf-cond-op__solo"><code>{asignacion.pregunta}</code> es {asignacion.valores.join(", ")}</span>;
  }
  const pregunta = propia ?? preguntas[0];
  if (!pregunta) return <span className="xcf-nota">No hay preguntas de selección antes de esta.</span>;
  const valores = asignacion?.pregunta === pregunta.name ? asignacion.valores : [];
  const cumple = (v: string) => (Array.isArray(respuestaActual) ? respuestaActual.includes(v) : respuestaActual === v);
  const alternar = (v: string) => {
    if (!valores.includes(v)) { onCambio({ pregunta: pregunta.name, valores: [...valores, v] }); return; }
    if (valores.length > 1) onCambio({ pregunta: pregunta.name, valores: valores.filter((x) => x !== v) });
  };
  const elegir = (name: string) => {
    const p = preguntas.find((x) => x.name === name);
    if (p?.respuestas[0]) onCambio({ pregunta: p.name, valores: [p.respuestas[0].codigo] });
  };
  const enLinea = pregunta.respuestas.length <= MAX_EN_LINEA;
  const mostradas = enLinea ? pregunta.respuestas : pregunta.respuestas.filter((r) => valores.includes(r.codigo));
  const resto = enLinea ? [] : pregunta.respuestas.filter((r) => !valores.includes(r.codigo));

  return (
    <span className="xcf-cond-op">
      <select className="xcf-input xcf-cond-op__pregunta" aria-label={`Pregunta que habilita ${opcion}`} title={`${pregunta.name}: ${pregunta.titulo}`}
        value={pregunta.name} disabled={!editable} onChange={(e) => elegir(e.target.value)}>
        {preguntas.map((p) => <option key={p.name} value={p.name}>{p.titulo}</option>)}
      </select>
      <span className="xcf-cond-op__es" aria-hidden="true">es</span>
      <span className="xcf-cond-op__resps" role="group" aria-label={`Respuestas que habilitan ${opcion}`}>
        {enLinea && !valores.length ? <span className="xcf-cond-op__falta">Elige al menos una respuesta</span> : null}
        {mostradas.map((r) => {
          const on = valores.includes(r.codigo);
          const unica = on && valores.length === 1;
          return (
            <button key={r.codigo} type="button" className={`xcf-tira__op${on && cumple(r.codigo) ? " is-cumple" : ""}`} aria-pressed={on}
              aria-disabled={unica || undefined} disabled={!editable} title={unica ? "Al menos una respuesta" : r.codigo} onClick={() => alternar(r.codigo)}>
              {r.etiqueta}
            </button>
          );
        })}
        {editable && resto.length ? (
          <select className="xcf-input xcf-cond-op__mas" aria-label={`Agregar respuesta que habilita ${opcion}`} value=""
            onChange={(e) => { if (e.target.value) alternar(e.target.value); }}>
            <option value="">{valores.length ? "Agregar respuesta" : "Elegir respuesta"}</option>
            {resto.map((r) => <option key={r.codigo} value={r.codigo}>{r.etiqueta}</option>)}
          </select>
        ) : null}
      </span>
    </span>
  );
}
