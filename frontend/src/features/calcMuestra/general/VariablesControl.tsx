import { Plus } from "lucide-react";

import type { CalcMuestraWorkspace, CalcMuestraWorkspaceVariableControl } from "../../../api/calcMuestra";
import { Panel } from "../../../components/Panel";
import { PulsoInput } from "../../../components/PulsoInput";
import { PulsoSelect } from "../../../components/PulsoSelect";
import { PulsoTable, type PulsoTableColumna } from "../../../components/PulsoTable";
import { Switch } from "../../../components/Switch";
import { uid } from "../sharedCore";
import { variableControl } from "./catalogos";
import "./general.css";

const USOS = [
  { value: "estrato", label: "Estrato" },
  { value: "cuota", label: "Cuota" },
  { value: "filtro", label: "Filtro" },
  { value: "segmento", label: "Segmento" },
  { value: "otro", label: "Otro" },
];

/** Muestra general › Marco: las variables de control que el marco trae. */
export function VariablesControl({
  workspace,
  onWorkspace,
}: {
  workspace: CalcMuestraWorkspace;
  onWorkspace: (workspace: CalcMuestraWorkspace) => void;
}) {
  const variables = workspace.variables_control;
  function update(index: number, patch: Partial<CalcMuestraWorkspaceVariableControl>) {
    onWorkspace({
      ...workspace,
      variables_control: variables.map((v, i) => (i === index ? { ...v, ...patch } : v)),
    });
  }
  const indice = (v: CalcMuestraWorkspaceVariableControl) => variables.indexOf(v);
  // Anchos que caben en media página a 1024 (380 px) sin desplazar.
  const columnas: PulsoTableColumna<CalcMuestraWorkspaceVariableControl>[] = [
    {
      id: "variable",
      encabezado: "Variable",
      ancho: 150,
      celda: (v) => (
        <PulsoInput size="sm" aria-label={`Nombre de la variable ${indice(v) + 1}`} value={v.label} onChange={(e) => update(indice(v), { label: e.currentTarget.value })} />
      ),
    },
    {
      id: "uso",
      encabezado: "Uso",
      ancho: 128,
      celda: (v) => (
        <PulsoSelect
          size="sm"
          ariaLabel={`Uso de ${v.label}`}
          value={v.tipo}
          options={USOS}
          onValueChange={(valor) => update(indice(v), { tipo: valor as CalcMuestraWorkspaceVariableControl["tipo"] })}
        />
      ),
    },
    {
      id: "disponible",
      encabezado: "En el marco",
      ancho: 100,
      // Interruptor y no casilla: dice si la variable ESTÁ en el marco ahora,
      // con el color del módulo (`cmg-switch-modulo`).
      celda: (v) => (
        <Switch
          className="cmg-switch-modulo"
          checked={v.disponible}
          ariaLabel={`${v.label || `Variable ${indice(v) + 1}`} disponible en el marco`}
          onToggle={() => update(indice(v), { disponible: !v.disponible })}
        />
      ),
    },
  ];
  return (
    <Panel
      className="cmg-variables"
      aria-labelledby="cmg-variables-titulo"
      eyebrow="Control"
      title={<span id="cmg-variables-titulo">Variables disponibles</span>}
    >
      <PulsoTable
        columnas={columnas}
        filas={variables}
        idDeFila={(v) => v.id}
        ariaLabel="Variables de control del marco"
        densidad="compacta"
        vacio="Sin variables de control. Agrega las que trae el marco."
      />
      <button
        type="button"
        className="cmv2-ghost cmg-variables-agregar"
        onClick={() => onWorkspace({ ...workspace, variables_control: [...variables, variableControl(uid("var"), "Nueva variable", "estrato")] })}
      >
        <Plus size={14} aria-hidden="true" /> Agregar variable
      </button>
    </Panel>
  );
}
