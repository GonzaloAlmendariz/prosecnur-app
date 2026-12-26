import { RadioDeTarjeta } from "../../components/RadioDeTarjeta";
import {
  Database,
  GitMerge,
  Layers,
  Lock,
  Network,
  Split,
} from "../../vendor/lucide-react";
import type {
  CargaTopologyIntent,
  CargaTopologyResolution,
} from "./CargaTopologyModel";
import type { MultiBaseStrategy } from "./store";

// Una línea por opción (C-06): el nombre y cuándo corresponde. Los nombres son
// los de la franja (`textoDeRelacion`). La marca de elegida es el radio y el
// borde de la opción; no lleva chip aparte.
type StrategyCopy = {
  label: string;
  meaning: string;
  Icon: typeof Layers;
};

const STRATEGIES: Array<MultiBaseStrategy> = ["separate", "integrated", "independent"];

const STRATEGY_COPY: Record<MultiBaseStrategy, StrategyCopy> = {
  separate: {
    label: "Bases separadas",
    meaning: "Cada base tiene su propio formulario, por ejemplo estudiantes, docentes y egresados. Se reportan por base o en conjunto.",
    Icon: Layers,
  },
  integrated: {
    label: "Una base con varias fuentes",
    meaning: "Las respuestas de formularios iguales o parecidos se reúnen en una sola base, por ejemplo las de correo y las de teléfono.",
    Icon: GitMerge,
  },
  independent: {
    label: "Bases independientes",
    meaning: "Encuestas distintas que comparten reglas de trabajo. Sus datos no se mezclan.",
    Icon: Split,
  },
};

function selectedStrategy(resolution: CargaTopologyResolution, intent: CargaTopologyIntent) {
  if (resolution.strategy) return resolution.strategy;
  return STRATEGIES.find((strategy) => strategy === intent) ?? null;
}

export function CargaTopologyDecision({
  resolution,
  intent,
  disabled,
  onIntentChange,
}: {
  resolution: CargaTopologyResolution;
  intent: CargaTopologyIntent;
  disabled: boolean;
  onIntentChange: (intent: CargaTopologyIntent) => void;
}) {
  const modeDisabled = disabled || resolution.modeLocked;
  const strategyDisabled = disabled || resolution.strategyLocked;
  const strategy = selectedStrategy(resolution, intent);
  const showStrategies = resolution.mode === "multi" || intent === "multi" || strategy !== null;
  // Sin nada decidido rige una base, como dice la franja: el radio la trae marcada.
  const single = resolution.mode === "single" || (resolution.mode === "undecided" && intent === null);

  return (
    <div className="pulso-carga-topology-decision">
      <fieldset
        className="pulso-carga-topology-mode"
        disabled={modeDisabled}
        aria-describedby={resolution.lockReason ? "carga-topology-lock" : undefined}
      >
        <legend>¿Cuántas bases organizará el estudio?</legend>
        <div className="pulso-carga-topology-mode-gallery">
          <label className={single ? "is-selected" : ""}>
            <RadioDeTarjeta
              name="carga-topology-mode"
              value="single"
              checked={single}
              onChange={() => onIntentChange("single")}
            />
            <span className="pulso-carga-topology-option-icon" aria-hidden="true">
              <Database size={17} />
            </span>
            <span className="pulso-carga-topology-option-copy">
              <strong>Una base</strong>
              <small>Un formulario con una sola fuente de respuestas.</small>
            </span>
          </label>
          <label className={resolution.mode === "multi" ? "is-selected" : ""}>
            <RadioDeTarjeta
              name="carga-topology-mode"
              value="multi"
              checked={resolution.mode === "multi"}
              onChange={() => onIntentChange(strategy ?? "multi")}
            />
            <span className="pulso-carga-topology-option-icon" aria-hidden="true">
              <Network size={17} />
            </span>
            <span className="pulso-carga-topology-option-copy">
              <strong>Varias bases</strong>
              <small>Más de un formulario, o respuestas del mismo formulario que llegan de varias fuentes.</small>
            </span>
          </label>
        </div>
      </fieldset>

      {showStrategies && (
        <fieldset
          className="pulso-carga-topology-strategies"
          disabled={strategyDisabled}
          aria-describedby={resolution.lockReason ? "carga-topology-lock" : undefined}
        >
          <legend>¿Cómo se relacionan esas bases?</legend>
          <div className="pulso-carga-topology-strategy-gallery">
            {STRATEGIES.map((key) => {
              const copy = STRATEGY_COPY[key];
              const Icon = copy.Icon;
              const selected = strategy === key;
              return (
                <label key={key} className={selected ? "is-selected" : ""}>
                  <RadioDeTarjeta
                    name="carga-topology-strategy"
                    value={key}
                    checked={selected}
                    onChange={() => onIntentChange(key)}
                  />
                  <span className="pulso-carga-topology-option-icon" aria-hidden="true">
                    <Icon size={16} />
                  </span>
                  <span className="pulso-carga-topology-option-copy">
                    <strong>{copy.label}</strong>
                    <small>{copy.meaning}</small>
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
      )}

      {resolution.lockReason && (
        <p
          id="carga-topology-lock"
          className={`pulso-carga-topology-lock${resolution.status === "conflict" ? " is-conflict" : ""}`}
          role={resolution.status === "conflict" ? "alert" : "status"}
        >
          <Lock size={13} aria-hidden="true" />
          {resolution.lockReason}
        </p>
      )}
    </div>
  );
}
