// "Nuevo indicador" (prototipo, `vGaleria`; capturas 04 y 05): los nueve tipos
// juntos (decisión 2), la dimensión donde nace el indicador y los atajos
// generales (decisión 8). Elegir un tipo abre el constructor con el indicador
// vacío: el analista elige las preguntas; nada viene sugerido del instrumento.

import type { DimensionDeIndicadores, TipoIndicador } from "../../../api/indicadores";
import { Dialog } from "../../../components/Dialog";
import { PulsoField } from "../../../components/PulsoField";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoSelect } from "../../../components/PulsoSelect";
import { AccionPrincipal, TarjetaAccionable } from "../../../components/TarjetaAccionable";
import type { AtajoDelBorrador } from "./borrador";
import { nombreDeDimension } from "./borradorAlDocumento";
import { NOMBRE_DE_TIPO } from "./modeloDeIndicadores";
import { PANEL_NUEVO_INDICADOR } from "../panelesAnalitica";
import { usePanelDireccionable } from "../../../lib/navegacion/paneles";

/** El glifo de cada tipo, en la tesela de su tarjeta y del constructor. */
export const GLIFO_DE_TIPO: Readonly<Record<TipoIndicador, string>> = {
  porcentaje: "%",
  neto: "A - B",
  promedio: "Prom.",
  puntaje: "1 a 5",
  suma: "Σ",
  razon: "a / b",
  clasificacion: "B M A",
  compuesto: "A+B+C",
  formula: "f(x)",
};

const DESCRIPCION: Readonly<Record<TipoIndicador, string>> = {
  porcentaje: "Casos que cumplen una condición, sobre una base.",
  neto: "Un porcentaje menos otro, de la misma pregunta.",
  promedio: "De una pregunta numérica o de otro indicador.",
  puntaje: "Cada opción vale un número, en el rango que se elija.",
  suma: "Suma de preguntas, con pesos, o número de condiciones cumplidas.",
  razon: "Una cantidad sobre otra, por caso o entre totales.",
  clasificacion: "Niveles por tramos de un número.",
  compuesto: "Combina otros indicadores, con pesos.",
  formula: "Expresión aritmética sobre preguntas.",
};

const ORDEN: readonly TipoIndicador[] = ["porcentaje", "neto", "promedio", "puntaje", "suma", "razon", "clasificacion", "compuesto", "formula"];

const SIN_DIMENSION = "__sin_dimension__";

export function GaleriaDeIndicadores({ dims, dimension, nivel, onDimension, onCrear }: {
  dims: readonly DimensionDeIndicadores[];
  dimension: string | null;
  /** El nombre del nivel en el estudio: "Dimensión", "Conductor". */
  nivel: string;
  onDimension: (id: string | null) => void;
  onCrear: (tipo: TipoIndicador, atajo: AtajoDelBorrador | null) => void;
}) {
  const { cerrar } = usePanelDireccionable(PANEL_NUEVO_INDICADOR);
  return (
    <Dialog
      panel={PANEL_NUEVO_INDICADOR}
      size="lg"
      title="Nuevo indicador"
      // B4 (auditoría estética, 2026-12-09): el pie común de los diálogos (ayuda de teclado y Cancelar); elegir una
      // tarjeta sigue siendo la acción.
      footer={<PulsoButton variant="ghost" size="sm" onClick={cerrar}>Cancelar</PulsoButton>}
      closeLabel="Cerrar la galería de indicadores"
      bodyClassName="ind-galeria-cuerpo"
    >
      <div className="ind-galeria">
        <PulsoField label={nivel} inline className="ind-galeria-dimension">
          <PulsoSelect
            size="sm"
            value={dimension ?? SIN_DIMENSION}
            onValueChange={(v) => onDimension(v === SIN_DIMENSION ? null : v)}
            options={[
              ...dims.map((d) => ({ value: d.id, label: nombreDeDimension(d) })),
              { value: SIN_DIMENSION, label: `Sin ${nivel.toLocaleLowerCase("es-PE")}` },
            ]}
          />
        </PulsoField>
        {/* C1: las nueve tarjetas son pares; comparten marco. La tarjeta entera es el botón. */}
        <ul className="ind-tipos" aria-label="Tipos de indicador" data-qa-geometry-group="analitica/indicadores-galeria" data-qa-geometry-contract="equal">
          {ORDEN.map((tipo) => (
            <TarjetaAccionable key={tipo} as="li" className="ind-tipo">
              <span className="ind-glifo" aria-hidden="true">{GLIFO_DE_TIPO[tipo]}</span>
              <span className="ind-tipo-texto">
                <AccionPrincipal className="ind-tipo-nombre" onClick={() => onCrear(tipo, null)} aria-describedby={`ind-tipo-${tipo}`}>
                  {NOMBRE_DE_TIPO[tipo]}
                </AccionPrincipal>
                <span id={`ind-tipo-${tipo}`}>{DESCRIPCION[tipo]}</span>
              </span>
            </TarjetaAccionable>
          ))}
        </ul>
        <div className="ind-atajos" role="group" aria-label="Atajos">
          <span className="ind-tenue">Atajos</span>
          <PulsoButton variant="secondary" size="sm" onClick={() => onCrear("porcentaje", "favorable")}>Favorable de una escala</PulsoButton>
          <PulsoButton variant="secondary" size="sm" onClick={() => onCrear("neto", "neta")}>Recomendación neta</PulsoButton>
        </div>
      </div>
    </Dialog>
  );
}
