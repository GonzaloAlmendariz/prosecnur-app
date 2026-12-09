// Campos de prueba que comparten "Probar valores" (Restricciones) y "Probar con respuestas" (Cálculos): una fila por
// pregunta que se lee, con su tipo y su enunciado, y una tabla de vueltas cuando la regla mira una repetición. Una
// pregunta de opciones se prueba eligiendo la opción por su texto; las demás, escribiendo el valor.

import { PulsoTable, type PulsoTableColumna } from "../../../components/PulsoTable";
import { TypeIcon } from "../kit";
import type { Vuelta } from "./probarVueltas";

/** Tipos cuyo valor de prueba es una fecha con hora (`2026-12-08T10:00:00`): su campo es más ancho para verse entero. */
const FECHA_HORA = new Set(["start", "end", "datetime"]);

const FORMA_LOCAL = {
  date: /^\d{4}-\d{2}-\d{2}$/,
  "datetime-local": /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/,
  time: /^\d{2}:\d{2}(:\d{2})?$/,
} as const;

/** El campo de fecha del sistema que corresponde al tipo, si el valor está en su forma local (o vacío). */
export function tipoDeCampoFecha(base: string, valor: string): keyof typeof FORMA_LOCAL | null {
  const tipo = base === "date" || base === "today" ? "date" : FECHA_HORA.has(base) ? "datetime-local" : base === "time" ? "time" : null;
  if (!tipo) return null;
  return valor === "" || FORMA_LOCAL[tipo].test(valor) ? tipo : null;
}

export type PreguntaPrueba = { nombre: string; base: string; etiqueta: string; opciones: readonly { name: string; label: string }[] };

function Valor({ p, valor, onCambio, nombreAccesible }: { p: PreguntaPrueba; valor: string; onCambio: (v: string) => void; nombreAccesible: string }) {
  if (p.base === "select_one" && p.opciones.length) {
    return (
      <select value={valor} onChange={(e) => onCambio(e.target.value)} aria-label={nombreAccesible}>
        <option value="">(sin respuesta)</option>
        {p.opciones.map((o) => <option key={o.name} value={o.name}>{o.label || o.name}</option>)}
      </select>
    );
  }
  // Auditoría estética F11 (2026-12-09): una fecha de prueba se veía en ISO ("2026-12-09T01:47:28"). Con el valor en la
  // forma local que guarda el teléfono, el campo es de fecha del sistema: se lee en el idioma del equipo y trae su
  // calendario. El valor técnico queda al pasar el puntero. Un valor escrito a mano en otra forma sigue en texto.
  const tipoFecha = tipoDeCampoFecha(p.base, valor);
  if (tipoFecha) {
    return <input type={tipoFecha} step={tipoFecha === "date" ? undefined : 1} value={valor} title={valor || undefined} onChange={(e) => onCambio(e.target.value)} aria-label={nombreAccesible} />;
  }
  const numerico = ["integer", "decimal", "range"].includes(p.base);
  return <input value={valor} inputMode={numerico ? "decimal" : undefined} onChange={(e) => onCambio(e.target.value)} aria-label={nombreAccesible} spellCheck={false} autoComplete="off" />;
}

/** Una fila por pregunta leída, con el valor con que se prueba. */
export function CamposPrueba({ preguntas, valores, onCambio }: {
  preguntas: readonly PreguntaPrueba[];
  valores: Readonly<Record<string, string>>;
  onCambio: (nombre: string, valor: string) => void;
}) {
  return (
    <div className="xfp-entradas">
      {preguntas.map((p) => (
        <label key={p.nombre} className={FECHA_HORA.has(p.base) ? "xfp-entrada xfp-entrada--ancha" : "xfp-entrada"}>
          <span className="xfp-entrada__rot">
            <TypeIcon baseType={p.base} size={12} />
            {p.etiqueta ? <span className="xfp-entrada__txt" title={p.etiqueta}>{p.etiqueta}</span> : <code className="xfp-var is-codigo">{p.nombre}</code>}
          </span>
          <Valor p={p} valor={valores[p.nombre] ?? ""} onCambio={(v) => onCambio(p.nombre, v)} nombreAccesible={`Valor de prueba para ${p.etiqueta || p.nombre}`} />
        </label>
      ))}
    </div>
  );
}

/** Las vueltas de prueba de una repetición: una fila por vuelta y una columna por pregunta que se mira en cada una. */
export function VueltasPrueba({ titulo, campos, vueltas, desde = 1, onCambio }: {
  titulo: string;
  campos: readonly PreguntaPrueba[];
  vueltas: readonly Vuelta[];
  /** Número de la primera vuelta de la tabla (2 cuando la primera es la que se está respondiendo). */
  desde?: number;
  onCambio: (vuelta: number, nombre: string, valor: string) => void;
}) {
  const filas = vueltas.map((v, i) => ({ i, v }));
  const columnas: PulsoTableColumna<{ i: number; v: Vuelta }>[] = [
    { id: "vuelta", encabezado: "Vuelta", ancho: 72, tipo: "cifra", celda: (f) => desde + f.i },
    ...campos.map((c): PulsoTableColumna<{ i: number; v: Vuelta }> => ({
      id: c.nombre,
      encabezado: c.etiqueta || c.nombre,
      ancho: FECHA_HORA.has(c.base) ? 220 : 180,
      celda: (f) => (
        <Valor p={c} valor={f.v[c.nombre] ?? ""} onCambio={(x) => onCambio(f.i, c.nombre, x)} nombreAccesible={`${c.etiqueta || c.nombre} en la vuelta ${desde + f.i}`} />
      ),
    })),
  ];
  return (
    <div className="xfp-vueltas" data-qa-geometry-group="xlsform/probar-vueltas" data-qa-geometry-contract="intrinsic">
      <span className="xfp-vueltas__titulo">{titulo}</span>
      <div className="xfp-vueltas__tabla">
        <PulsoTable
          columnas={columnas}
          filas={filas}
          idDeFila={(f) => String(f.i)}
          ariaLabel={titulo}
          densidad="compacta"
        />
      </div>
    </div>
  );
}
