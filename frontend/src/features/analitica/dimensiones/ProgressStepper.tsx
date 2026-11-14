// Los cinco pasos del asistente de Dimensiones con el stepper del kit. Se puede
// volver a cualquier paso ya visitado; los siguientes se abren al pasar por el
// anterior.

import { StageStepper, type StageStepperItem } from "../../../components/StageStepper";
import type { WizardStep } from "./store";

const PASOS: { n: WizardStep; label: string }[] = [
  { n: 1, label: "Punto de partida" },
  { n: 2, label: "Listas" },
  { n: 3, label: "Bloques" },
  { n: 4, label: "Índices" },
  { n: 5, label: "Revisión" },
];

type ClavePaso = "1" | "2" | "3" | "4" | "5";

export function ProgressStepper({
  current,
  furthestVisited,
  onJump,
}: {
  current: WizardStep;
  furthestVisited: WizardStep;
  onJump: (s: WizardStep) => void;
}) {
  const stages: StageStepperItem<ClavePaso>[] = PASOS.map((p) => ({
    key: String(p.n) as ClavePaso,
    label: p.label,
    completed: p.n < current,
    disabled: p.n > furthestVisited,
    disabledReason: "Se abre al pasar por el paso anterior",
  }));
  return (
    <StageStepper
      stages={stages}
      currentStage={String(current) as ClavePaso}
      onStageChange={(clave) => onJump(Number(clave) as WizardStep)}
      ariaLabel="Pasos del asistente de Dimensiones"
      className="dimensiones-stepper"
    />
  );
}
