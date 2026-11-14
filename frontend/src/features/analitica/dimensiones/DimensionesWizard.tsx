import { useEffect, useState } from "react";

import { PulsoButton } from "../../../components/PulsoButton";
import { ArrowRight } from "../../../vendor/lucide-react";
import { PieDelAsistente } from "./PieDelAsistente";
import { ProgressStepper } from "./ProgressStepper";
import { Step1_Plantilla } from "./steps/Step1_Plantilla";
import { Step2_ListasEvaluativas } from "./steps/Step2_ListasEvaluativas";
import { Step3_Bloques } from "./steps/Step3_Bloques";
import { Step4_Indices } from "./steps/Step4_Indices";
import { Step5_Confirmar } from "./steps/Step5_Confirmar";
import { useDimensionesWizardStore, WizardStep } from "./store";

// El asistente de Dimensiones: el stepper del kit, los contenedores de la mesa de
// cada paso y el pie con Atrás y Continuar. Guarda hasta qué paso se llegó para
// que el stepper deje volver atrás sin saltar adelante. El paso 1 elige su camino
// con sus propios botones y el paso 5 trae su pie con "Calcular los puntajes".

export function DimensionesWizard({ onComplete }: { onComplete: () => void }) {
  const step = useDimensionesWizardStore((s) => s.step);
  const goTo = useDimensionesWizardStore((s) => s.goTo);
  const next = useDimensionesWizardStore((s) => s.next);
  const back = useDimensionesWizardStore((s) => s.back);
  const draft = useDimensionesWizardStore((s) => s.draft);

  const [furthestVisited, setFurthestVisited] = useState<WizardStep>(step);
  useEffect(() => {
    setFurthestVisited((cur) => (step > cur ? step : cur));
  }, [step]);

  // Sin listas o sin preguntas en un bloque no se sigue; atrás siempre se puede.
  const puedeAvanzar = step === 2
    ? draft.listas_objetivo.length > 0
    : step === 3
      ? draft.subindices.some((b) => b.vars.length > 0)
      : true;
  const aviso = puedeAvanzar ? null : step === 2 ? "Activa al menos una lista." : "Pon al menos una pregunta en un bloque.";

  return (
    <div className="dimensiones-wizard">
      <ProgressStepper current={step} furthestVisited={furthestVisited} onJump={goTo} />

      {step === 1 && (
        <Step1_Plantilla
          onAdvance={(toStep) => {
            setFurthestVisited((cur) => (toStep > cur ? toStep : cur));
            goTo(toStep);
          }}
        />
      )}
      {step === 2 && <Step2_ListasEvaluativas />}
      {step === 3 && <Step3_Bloques onIrA={goTo} />}
      {step === 4 && <Step4_Indices onIrA={goTo} />}
      {step === 5 && <Step5_Confirmar onSuccess={onComplete} onAtras={back} onIrA={goTo} />}

      {step >= 2 && step <= 4 && (
        <PieDelAsistente
          onAtras={back}
          aviso={aviso}
          accion={(
            <PulsoButton variant="primary" disabled={!puedeAvanzar} onClick={next}>
              Continuar <ArrowRight size={14} aria-hidden="true" />
            </PulsoButton>
          )}
        />
      )}
    </div>
  );
}
