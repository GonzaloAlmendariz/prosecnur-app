// Ajustes de la lectura: el corte (hasta cuándo se cuentan las completas; vacío
// es ahora), las encuestas de SurveyMonkey de donde salen las completas y la
// variable del enlace que identifica a cada persona. Plegados bajo un botón de
// la barra; abrirlos es estado de la vista. Cada campo se guarda al salir de él.
//
// Contrato de Superficie: `.../flujo/ajustes` (PulsoFieldRow, equal).

import { useState } from "react";

import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoField, PulsoFieldRow } from "../../../components/PulsoField";
import { PulsoInput } from "../../../components/PulsoInput";
import { SlidersHorizontal } from "../../../vendor/lucide-react";
import { aProgramado } from "./modeloSeguimiento";
import { useMedicionStore } from "./storeMedicion";

const ID_AJUSTES = "rec-med-ajustes";

/** "123, 456 789" → ["123", "456", "789"]: los números de encuesta, sin repetir. */
export function leerEncuestas(texto: string): string[] {
  return [...new Set(texto.split(/[\s,;]+/).map((x) => x.trim()).filter(Boolean))];
}

export function BotonAjustes() {
  const abiertos = useMedicionStore((s) => s.ajustesAbiertos);
  return (
    <PulsoButton
      variant="ghost"
      size="sm"
      aria-expanded={abiertos}
      aria-controls={ID_AJUSTES}
      onClick={() => useMedicionStore.getState().setAjustesAbiertos(!abiertos)}
    >
      <SlidersHorizontal size={14} aria-hidden /> Ajustes de la lectura
    </PulsoButton>
  );
}

export function AjustesDeMedicion() {
  const abiertos = useMedicionStore((s) => s.ajustesAbiertos);
  const estado = useMedicionStore((s) => s.estado);
  const [corte, setCorte] = useState<string | null>(null);
  const [encuestas, setEncuestas] = useState<string | null>(null);
  const [variable, setVariable] = useState<string | null>(null);
  if (!abiertos || !estado) return null;

  const guardar = useMedicionStore.getState().guardar;
  const valorCorte = corte ?? estado.corte;
  const corteValido = !valorCorte || Boolean(aProgramado(valorCorte));
  const guardarCorte = () => {
    if (corte === null) return;
    const v = aProgramado(corte);
    if ((corte && !v) || v === estado.corte) { setCorte(null); return; }
    void guardar({ corte: v }).then(() => setCorte(null));
  };
  const valorEncuestas = encuestas ?? estado.encuestas.join(", ");
  const guardarEncuestas = () => {
    if (encuestas === null) return;
    const ids = leerEncuestas(encuestas);
    if (ids.join(",") === estado.encuestas.join(",")) { setEncuestas(null); return; }
    void guardar({ encuestas: ids }).then(() => setEncuestas(null));
  };
  const valorVariable = variable ?? estado.variable;
  const guardarVariable = () => {
    if (variable === null) return;
    const v = variable.trim();
    if (!v || v === estado.variable) { setVariable(null); return; }
    void guardar({ variable: v }).then(() => setVariable(null));
  };

  return (
    <div id={ID_AJUSTES} className="rec-seg-tarjeta rec-med-ajustes" role="group" aria-label="Ajustes de la lectura">
      <PulsoFieldRow geometryGroup="material-campo/correo/seguimiento/flujo/ajustes" ariaLabel="Ajustes de la lectura" role="group">
        <PulsoField label="Corte" hint="Vacío: ahora." error={corteValido ? undefined : "Fecha y hora completas."}>
          <PulsoInput type="datetime-local" value={valorCorte} onChange={(e) => setCorte(e.target.value)} onBlur={guardarCorte} />
        </PulsoField>
        <PulsoField label="Encuestas de SurveyMonkey" hint="Números de encuesta, separados por coma.">
          <PulsoInput
            value={valorEncuestas}
            inputMode="numeric"
            onChange={(e) => setEncuestas(e.target.value)}
            onBlur={guardarEncuestas}
            onKeyDown={(e) => { if (e.key === "Enter") guardarEncuestas(); }}
          />
        </PulsoField>
        <PulsoField label="Variable del enlace">
          <PulsoInput
            value={valorVariable}
            maxLength={60}
            onChange={(e) => setVariable(e.target.value)}
            onBlur={guardarVariable}
            onKeyDown={(e) => { if (e.key === "Enter") guardarVariable(); }}
          />
        </PulsoField>
      </PulsoFieldRow>
    </div>
  );
}
