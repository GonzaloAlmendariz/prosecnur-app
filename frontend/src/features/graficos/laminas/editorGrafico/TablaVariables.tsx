// La tabla de variables de un gráfico que cruza temas con públicos o con ejes: una fila por tema y una columna por
// público o eje, con el código de la pregunta y sus casos en cada celda. Lo que es una barra por fila va en la lista
// (ListaDeBarras.tsx).

import type { CSSProperties, ReactNode } from "react";
import { Plus } from "../../../../vendor/lucide-react";
import { textoPlano } from "../../textoPlano";
import { parseVarRef, type VarWithSource } from "../../useVariables";
import type { BarraDibujada } from "./graficoEnEdicion";
import { casosDe } from "./CeldaDeBarra";
import { accionesDeOrden, MenuDeFila } from "./ListaDeBarras";
import "./tablaVariables.css";

export type ColumnaVariables = { id: string; titulo: ReactNode };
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
  /** Qué es cada fila: "Tema" o "Enunciado". */
  cabecera: string;
  columnas: readonly ColumnaVariables[];
  filas: readonly FilaVariables[];
  pie?: ReactNode;
  /** Cómo ordena la lámina las filas cuando no es el orden de la tabla: se dice sobre la tabla, que no ofrece moverlas. */
  ordenLamina?: string | null;
};

export function TablaVariables({ etiqueta, cabecera, columnas, filas, pie, ordenLamina }: Props) {
  return (
    <div className={`pulso-tv${columnas.length > 3 ? " is-apilada" : ""}`}>
      {ordenLamina && filas.length > 1 && <p className="pulso-tv-orden">{`Orden en la lámina: ${ordenLamina}`}</p>}
      <div className="pulso-tv-marco">
        <table aria-label={etiqueta} style={{ "--tv-columnas": columnas.length } as CSSProperties}>
          <thead>
            <tr>
              <th scope="col" className="pulso-tv-enunciado">{cabecera}</th>
              {columnas.map((c) => <th key={c.id} scope="col">{c.titulo}</th>)}
              <th scope="col" className="pulso-tv-acciones"><span className="pulso-sr-only">Acciones</span></th>
            </tr>
          </thead>
          {filas.map((f) => (
            <tbody key={f.id}>
              <tr>
                <th scope="row" className="pulso-tv-enunciado">{f.enunciado}</th>
                {f.celdas.map((c, i) => <td key={columnas[i]?.id ?? i} data-columna={typeof columnas[i]?.titulo === "string" ? columnas[i].titulo as string : undefined}>{c}</td>)}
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

/** Subir, bajar y quitar una fila, en un menú. */
export function AccionesDeFila({ nombre, i, total, onMover, onQuitar }: { nombre: string; i: number; total: number; onMover?: (d: -1 | 1) => void; onQuitar: () => void }) {
  return <MenuDeFila nombre={nombre} acciones={accionesDeOrden({ i, total, onMover, onQuitar })} />;
}

/** Lo que se lee en una celda con pregunta. Los casos son los de la barra dibujada; sin ella, los de la pregunta. */
export function ContenidoDePregunta({ refPregunta, variable, barra }: { refPregunta: string; variable: VarWithSource | undefined; barra?: BarraDibujada }) {
  const n = barra?.fila.n ?? variable?.n_non_empty;
  return (
    <span className="pulso-tv-pregunta" title={variable ? textoPlano(variable.label || variable.name) : undefined}>
      <strong>{parseVarRef(refPregunta).name}</strong>
      {variable ? (typeof n === "number" && <span className="pulso-tv-casos">{casosDe(n)}</span>) : <span className="is-aviso">No está en la base</span>}
    </span>
  );
}

export const CeldaVacia = () => <span className="pulso-tv-vacia"><Plus size={14} aria-hidden="true" /> Elegir</span>;
