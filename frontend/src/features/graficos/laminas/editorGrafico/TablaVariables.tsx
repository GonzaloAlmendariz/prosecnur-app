// La tabla de variables de un gráfico: una fila por enunciado y una columna por público, grupo o pregunta. Cada celda
// dice qué pregunta es, con la misma barra que se dibuja en la lámina y los casos que cuenta. Señalar una celda señala
// su barra en la lámina, y al revés.

import type { CSSProperties, ReactNode } from "react";
import { ArrowDown, ArrowUp, Plus, X } from "../../../../vendor/lucide-react";
import { PulsoButton } from "../../../../components/PulsoButton";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { textoPlano } from "../../textoPlano";
import { parseVarRef, type VarWithSource } from "../../useVariables";
import type { BarraDibujada } from "./graficoEnEdicion";
import { useEdicionUi } from "./graficoEnEdicion";
import "./tablaVariables.css";

export type ColumnaVariables = { id: string; titulo: ReactNode; /** "corta" es la base de la pregunta y "grupo", una barra que solo se lee. */ ancho?: "corta" | "grupo" };
export type FilaVariables = {
  id: string;
  enunciado: ReactNode;
  celdas: readonly ReactNode[];
  acciones: ReactNode;
  /** Lo que va a todo el ancho bajo la fila (el separador de la brecha). */
  debajo?: ReactNode;
};

type Props = {
  etiqueta: string;
  /** Qué es cada fila: "Enunciado", "Tema" o "Pregunta". */
  cabecera: string;
  columnas: readonly ColumnaVariables[];
  filas: readonly FilaVariables[];
  pie?: ReactNode;
  /** Cómo ordena la lámina las filas cuando no es el orden de la tabla: se dice sobre la tabla, que no ofrece moverlas. */
  ordenLamina?: string | null;
};

/** Cuántas columnas hay de cada ancho: con eso la hoja calcula el ancho bajo el cual se desplaza la tabla. */
function cuentaColumnas(columnas: readonly ColumnaVariables[]): CSSProperties {
  const n = (ancho?: string) => columnas.filter((c) => c.ancho === ancho).length;
  return { "--tv-preguntas": n(), "--tv-cortas": n("corta"), "--tv-grupos": n("grupo") } as CSSProperties;
}

export function TablaVariables({ etiqueta, cabecera, columnas, filas, pie, ordenLamina }: Props) {
  return (
    <div className="pulso-tv" data-filas={filas.length > 2 ? "varias" : "pocas"}>
      {ordenLamina && filas.length > 1 && <p className="pulso-tv-orden">{`Orden en la lámina: ${ordenLamina}`}</p>}
      <div className="pulso-tv-marco">
        <table aria-label={etiqueta} style={cuentaColumnas(columnas)}>
          <thead>
            <tr>
              <th scope="col" className="pulso-tv-enunciado">{cabecera}</th>
              {columnas.map((c) => <th key={c.id} scope="col" className={c.ancho && `is-${c.ancho}`}>{c.titulo}</th>)}
              <th scope="col" className="pulso-tv-acciones"><span className="pulso-sr-only">Acciones</span></th>
            </tr>
          </thead>
          {filas.map((f) => (
            <tbody key={f.id}>
              <tr>
                <th scope="row" className="pulso-tv-enunciado">{f.enunciado}</th>
                {f.celdas.map((c, i) => <td key={columnas[i]?.id ?? i}>{c}</td>)}
                <td className="pulso-tv-acciones">{f.acciones}</td>
              </tr>
              {f.debajo && <tr className="pulso-tv-debajo"><td colSpan={columnas.length + 2}>{f.debajo}</td></tr>}
            </tbody>
          ))}
        </table>
      </div>
      {pie && <div className="pulso-tv-pie">{pie}</div>}
    </div>
  );
}

/** Subir, bajar y quitar una fila. Con una sola fila, o si la lámina las ordena sola, no hay orden que cambiar. */
export function AccionesDeFila({ nombre, i, total, onMover, onQuitar }: { nombre: string; i: number; total: number; onMover?: (d: -1 | 1) => void; onQuitar: () => void }) {
  return (
    <span className="pulso-tv-botones">
      {total > 1 && onMover && (
        <>
          <PulsoButton variant="icon" tone="quiet" size="sm" aria-label={`Subir ${nombre}`} disabled={i === 0} onClick={() => onMover(-1)}><ArrowUp aria-hidden="true" /></PulsoButton>
          <PulsoButton variant="icon" tone="quiet" size="sm" aria-label={`Bajar ${nombre}`} disabled={i === total - 1} onClick={() => onMover(1)}><ArrowDown aria-hidden="true" /></PulsoButton>
        </>
      )}
      <PulsoButton variant="icon" tone="quiet" size="sm" intent="remove" aria-label={`Quitar ${nombre}`} onClick={onQuitar}><X aria-hidden="true" /></PulsoButton>
    </span>
  );
}

/** La barra de la lámina, en chico: los mismos tramos y colores. */
export function MiniBarra({ barra }: { barra: BarraDibujada }) {
  const total = barra.fila.u.reduce((s, x) => s + x, 0);
  if (!(total > 0)) return null;
  return (
    <span className="pulso-tv-barra" aria-hidden="true">
      {barra.fila.u.map((x, i) => (x > 0 ? <span key={i} style={{ width: `${(100 * x) / total}%`, background: barra.categorias[i]?.color || "var(--pulso-border-strong)" }} /> : null))}
    </span>
  );
}

/** El marco de una celda: une la celda con su barra. */
export function CeldaDeBarra({ clave, children, aviso = false }: { clave: string | null; children: ReactNode; aviso?: boolean }) {
  const senalada = useEdicionUi((s) => clave !== null && s.senalada === clave);
  const senalar = useEdicionUi((s) => s.senalar);
  return (
    <div className={`pulso-tv-celda${senalada ? " is-senalada" : ""}${aviso ? " is-aviso" : ""}`} data-barra={clave ?? undefined}
      onMouseEnter={() => senalar(clave)} onMouseLeave={() => senalar(null)} onFocus={() => senalar(clave)} onBlur={() => senalar(null)}>
      {children}
    </div>
  );
}

const casos = (n: number) => `${formatoConteo(n)} ${n === 1 ? "caso" : "casos"}`;

/** El enunciado de la fila suele ser el de la pregunta, entero o cortado al final: en ese caso no se repite. Un nombre
    corto ("Tutoría") que solo aparece en medio de la pregunta no la reemplaza. */
export function mismoTexto(pregunta: string, enunciado: string): boolean {
  const [x, y] = [pregunta, enunciado].map((t) => textoPlano(t).toLocaleLowerCase("es").replace(/[\s.:;]+$/, "").trim());
  return y.includes(x) || (x.startsWith(y) && y.length >= 0.6 * x.length);
}

/** Lo que se lee en una celda con pregunta. Los casos son los de la barra dibujada; sin ella, los de la pregunta. */
export function ContenidoDePregunta({ refPregunta, variable, barra, enunciado }: {
  refPregunta: string; variable: VarWithSource | undefined; barra?: BarraDibujada;
  /** El enunciado de la fila: si el de la pregunta es otro, la celda también lo dice. */
  enunciado?: string;
}) {
  const propio = variable ? textoPlano(variable.label || variable.name) : "";
  const n = barra?.fila.n ?? variable?.n_non_empty;
  return (
    <span className="pulso-tv-pregunta" title={propio || undefined}>
      <span className="pulso-tv-linea">
        <strong>{parseVarRef(refPregunta).name}</strong>
        {variable ? (typeof n === "number" && <span className="pulso-tv-casos">{casos(n)}</span>) : <span className="is-aviso">No está en la base</span>}
      </span>
      {barra && <MiniBarra barra={barra} />}
      {enunciado !== undefined && propio && !mismoTexto(propio, enunciado) && <span className="pulso-tv-otro">{propio}</span>}
    </span>
  );
}

/** Una celda que solo se lee: la barra de un grupo, que sale de la pregunta de la fila. */
export function CeldaDeGrupo({ clave, barra }: { clave: string; barra: BarraDibujada | undefined }) {
  if (!barra) return <span className="pulso-tv-nada">Sin casos</span>;
  return (
    <CeldaDeBarra clave={clave}>
      <span className="pulso-tv-pregunta is-lectura" tabIndex={0}>
        {typeof barra.fila.n === "number" && <span className="pulso-tv-linea"><span className="pulso-tv-casos">{casos(barra.fila.n)}</span></span>}
        <MiniBarra barra={barra} />
      </span>
    </CeldaDeBarra>
  );
}

export const CeldaVacia = () => <span className="pulso-tv-vacia"><Plus size={14} aria-hidden="true" /> Elegir pregunta</span>;
