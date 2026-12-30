// Correspondencias entre la base leída y el estudio: públicos primero y después cada pregunta con sus respuestas. El
// motor propone por texto y nombre; lo que no coincide queda en "No se compara" hasta que lo decida el analista.

import { useState } from "react";
import type { EleccionEmparejamiento, Emparejamiento, PreguntaEmparejada } from "../../../../api/graficosMediciones";
import { PulsoTable } from "../../../../components/PulsoTable";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { ListaPartes, type EstadoParte } from "../../../../components/ListaPartes";
import { PulsoField } from "../../../../components/PulsoField";
import { PulsoSelect } from "../../../../components/PulsoSelect";
import { ROTULO_ACTUAL } from "./textosMediciones";

const PUBLICOS = "\u0000publicos";
/** Radix reserva la cadena vacía. */
const NINGUNO = "\u0000ninguno";
const ID = "mediciones-correspondencia";

const estadoDe = (p: PreguntaEmparejada): EstadoParte =>
  p.estado === "comparable" ? { tono: "listo", texto: "Comparable" }
    : p.estado === "sin_pregunta" ? { tono: "neutro", texto: "Sin pareja" }
      : { tono: "aviso", texto: p.estado === "revisar" ? "Revisar" : "No comparable" };

export function EmparejarMedicion({ pares, eleccion, actual, anterior, onCambiar }: {
  pares: Emparejamiento; eleccion: EleccionEmparejamiento; actual: string; anterior: string; onCambiar: (e: EleccionEmparejamiento) => void;
}) {
  const [parte, setParte] = useState(PUBLICOS);
  const hoy = actual || ROTULO_ACTUAL;
  const antes = anterior || "la otra base";
  const q = pares.preguntas.find((p) => p.id === parte);
  // El total de la base se empareja casi siempre; lo que falta por resolver son los demás públicos.
  const propios = pares.publicos.filter((p) => !p.total);
  const n = propios.filter((p) => p.con).length;

  const cambiarPregunta = (id: string, cambio: { variable?: string; opciones?: Record<string, string> }) => {
    const previa = eleccion.preguntas?.[id];
    // Otra pregunta trae otras respuestas: se vuelve a la propuesta del motor.
    const nueva = cambio.variable !== undefined ? { variable: cambio.variable } : { variable: q?.con, opciones: { ...previa?.opciones, ...cambio.opciones } };
    onCambiar({ ...eleccion, variable: eleccion.variable ?? pares.variable, preguntas: { ...eleccion.preguntas, [id]: nueva } });
  };

  return (
    <div className="pulso-mediciones-emparejar">
      <ListaPartes etiqueta="Correspondencias" actual={q ? q.id : PUBLICOS} onElegir={setParte} idPanel={ID} prefijoId="mediciones-par" detalleLineas={2}
        grupos={[
          { id: "publicos", partes: [{ clave: PUBLICOS, rotulo: "Públicos", detalle: `${formatoConteo(n)} de ${formatoConteo(propios.length)} emparejados`, estado: n < propios.length ? { tono: "aviso", texto: "Revisar" } : { tono: "listo", texto: "Listo" } }] },
          { id: "preguntas", titulo: "Preguntas", partes: pares.preguntas.map((p) => ({ clave: p.id, rotulo: p.rotulo, detalle: p.texto || undefined, estado: estadoDe(p) })) },
        ]} />
      <section id={ID} aria-label={q ? q.rotulo : "Públicos"}>
        {!q ? (
          <>
            <PulsoField label={`Variable que separa los públicos en ${antes}`}>
              <PulsoSelect value={pares.variable || NINGUNO} onValueChange={(v) => onCambiar({ ...eleccion, variable: v === NINGUNO ? "" : v, publicos: {} })}
                options={[{ value: NINGUNO, label: "Ninguna: la base es un solo público" }, ...pares.variables.map((v) => ({ value: v.variable, label: v.rotulo }))]} />
            </PulsoField>
            {pares.pesos.length > 0 && (
              <PulsoField label={`Ponderación de ${antes}`}>
                <PulsoSelect value={pares.peso || NINGUNO} onValueChange={(v) => onCambiar({ ...eleccion, peso: v === NINGUNO ? "" : v })}
                  options={[{ value: NINGUNO, label: "Sin ponderar" }, ...pares.pesos.map((v) => ({ value: v, label: v }))]} />
              </PulsoField>
            )}
            <Pares cabeza={[`Público en ${hoy}`, `Corresponde en ${antes} a`]} filas={pares.publicos.map((p) => ({
              clave: p.clave, rotulo: p.rotulo, valor: p.con,
              opciones: pares.publicos_leidos.map((x) => ({ value: x.clave, label: x.rotulo })),
              alCambiar: (con) => onCambiar({ ...eleccion, variable: eleccion.variable ?? pares.variable, publicos: { ...eleccion.publicos, [p.clave]: con } }),
            }))} />
          </>
        ) : (
          <>
            <dl className="pulso-mediciones-textos">
              <div><dt>Pregunta en {hoy}</dt><dd>{q.texto_actual || q.rotulo}</dd></div>
              <div>
                <dt>Pregunta en {antes}</dt>
                <dd>
                  <PulsoSelect ariaLabel={`Pregunta en ${antes}`} value={q.con || NINGUNO} onValueChange={(v) => cambiarPregunta(q.id, { variable: v === NINGUNO ? "" : v })}
                    options={[{ value: NINGUNO, label: "No se compara" }, ...pares.preguntas_leidas.map((x) => ({ value: x.variable, label: x.rotulo }))]} />
                </dd>
              </div>
            </dl>
            {q.avisos.length > 0 && <div className="pulso-mediciones-aviso" data-estado={q.estado} role="note"><p>{q.avisos.join(" ")}</p></div>}
            {q.opciones.length > 0 && (
              <Pares cabeza={[`Respuesta en ${antes}`, `Corresponde en ${hoy} a`]} filas={q.opciones.map((o) => ({
                clave: o.codigo, rotulo: o.rotulo, valor: o.con,
                opciones: (pares.opciones_actuales[q.id] ?? []).map((x) => ({ value: x.codigo, label: x.rotulo })),
                alCambiar: (con) => cambiarPregunta(q.id, { opciones: { [o.codigo]: con } }),
              }))} />
            )}
          </>
        )}
      </section>
    </div>
  );
}

type FilaDePar = { clave: string; rotulo: string; valor: string; opciones: { value: string; label: string }[]; alCambiar: (con: string) => void };

function Pares({ cabeza, filas }: { cabeza: [string, string]; filas: FilaDePar[] }) {
  return (
    <PulsoTable ariaLabel="Correspondencias" filas={filas} idDeFila={(f) => f.clave} columnas={[
      { id: "actual", encabezado: cabeza[0], ancho: 260, celda: (f) => f.rotulo },
      { id: "con", encabezado: cabeza[1], ancho: 300, celda: (f) => (
        <PulsoSelect size="sm" ariaLabel={`Correspondencia de ${f.rotulo}`} className={f.valor ? undefined : "pulso-mediciones-sin-par"} value={f.valor || NINGUNO}
          onValueChange={(v) => f.alCambiar(v === NINGUNO ? "" : v)} options={[...f.opciones, { value: NINGUNO, label: "No se compara" }]} />
      ) },
    ]} />
  );
}
