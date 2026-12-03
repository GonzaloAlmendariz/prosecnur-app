// Aviso en la ficha de un `rank` (orden por arrastre) importado: en Kobo web no deja ordenar. Ofrece pasar a la tabla
// de lugares y dice qué columnas tendrá la base después (conversionRank.ts).

import { TriangleAlert } from "../../../vendor/lucide-react";
import { textoPreguntaPlano } from "../helpers/markdownPregunta";
import type { BuilderStructure, CatalogSummary, XlsformEditorWorkbook } from "../types";
import { aplicarTablaLugares, filaTrasTablaLugares, planTablaLugares } from "./conversionRank";
import { nombresGenerados, type ConfigOrdenTabla } from "./modeloOrdenTabla";
import "./ordenTabla.css";

const SIN_REFERENCIAS = { etiquetaDe: () => undefined };
const BASE: ConfigOrdenTabla = { maximo: null, otro: "", otroTexto: "", sola: "", texto: "", trato: "tu", msgMax: "", msgSola: "", msgRepetido: "", pie: "", ayudaPapel: "" };

/** "a", "a y b", "a, b y c". */
function enumerar(xs: readonly string[]): string {
  if (xs.length <= 1) return xs[0] ?? "";
  return `${xs.slice(0, -1).join(", ")} y ${xs[xs.length - 1]}`;
}

export function AvisoOrdenArrastre({ fila, structure, survey, catalogs, onEditar, onSeleccionar }: {
  fila: number;
  structure: BuilderStructure | null;
  survey: XlsformEditorWorkbook["survey"] | null;
  catalogs: readonly CatalogSummary[];
  onEditar: (mutar: (draft: XlsformEditorWorkbook) => void) => void;
  onSeleccionar: (fila: number) => void;
}) {
  const plan = planTablaLugares(structure, survey, fila);
  if (!plan || !plan.nombre) return null;
  const codigos = catalogs.find((c) => c.listName === plan.lista)?.items.map((i) => i.name) ?? [];
  const puestos = nombresGenerados(plan.nombre, { ...BASE, maximo: plan.modo === "origen" ? plan.maximo : null }, codigos).puestos;
  const columnas = puestos.length ? enumerar(puestos) : `${plan.nombre}_1ra y siguientes`;

  const usar = () => {
    onEditar((draft) => aplicarTablaLugares(draft, plan));
    onSeleccionar(filaTrasTablaLugares(plan));
  };

  return (
    <div className="xfh-avisos">
      <div className="xfh-aviso is-warn xfot-arrastre" role="note" aria-label="Pregunta de orden por arrastre">
        <TriangleAlert size={15} aria-hidden="true" />
        <div>
          <b>En Kobo web esta pregunta de orden no deja arrastrar.</b>
          {plan.modo === "origen" ? (
            <p>
              El orden por arrastre no deja mover las opciones cuando se ordena solo lo marcado. Con la tabla de lugares,
              {` "${textoPreguntaPlano(plan.etiquetaOrigen, SIN_REFERENCIAS)}" `}pide marcar y luego ubicar cada opción en su lugar, y esta fila se quita.
            </p>
          ) : (
            <p>El orden por arrastre no deja mover las opciones. Con la tabla de lugares, esta pregunta pide marcar y luego ubicar cada opción en su lugar.</p>
          )}
          <p>
            En la base, el orden pasa a las columnas <code className="xfh-code">{columnas}</code>
            {plan.modo === "origen" && plan.nombreRank ? <> y la columna <code className="xfh-code">{plan.nombreRank}</code> deja de existir</> : null}.
            {plan.modo === "origen" && plan.referencias > 0
              ? ` ${plan.referencias === 1 ? "Hay 1 celda que la cita y queda" : `Hay ${plan.referencias} celdas que la citan y quedan`} sin destino.`
              : null}
          </p>
          <div className="xfot-arrastre__acc">
            <button type="button" className="xfh-boton is-primario" onClick={usar}>Usar tabla de lugares</button>
          </div>
        </div>
      </div>
    </div>
  );
}
