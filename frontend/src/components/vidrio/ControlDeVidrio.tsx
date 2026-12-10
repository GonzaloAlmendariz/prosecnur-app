import { useState } from "react";
import { createPortal } from "react-dom";

import { useEstadoVidrio } from "../../lib/vidrio/contexto";
import { LIMITE_POR_DEFECTO, SIN_LIMITE, medirVidrio, setLimiteVidrio, setVidrioActivo, type MedicionVidrio } from "../../lib/vidrio/estado";
import { PulsoButton } from "../PulsoButton";
import { PulsoSelect } from "../PulsoSelect";
import { PulsoSwitch } from "../PulsoSwitch";

const LIMITES = [4, 8, LIMITE_POR_DEFECTO, 32, SIN_LIMITE];

function textoDeMedicion(m: MedicionVidrio): string {
  const tareas = `${m.tareasLargas} ${m.tareasLargas === 1 ? "tarea larga" : "tareas largas"} (${m.msEnTareasLargas} ms)`;
  return `${m.fps} fps, cuadro p95 ${m.cuadroP95} ms, ${m.cuadrosLentos} lentos, ${tareas}`;
}

/**
 * Control de la prueba, abajo a la derecha: enciende o apaga el vidrio para comparar con el estilo
 * actual, fija cuántos controles pueden llevarlo a la vez y mide cuadros y tareas largas durante 5 s.
 * Sus propios controles nunca llevan vidrio (queda fuera de la zona).
 */
export function ControlDeVidrio() {
  const estado = useEstadoVidrio();
  const [midiendo, setMidiendo] = useState(false);
  const [medicion, setMedicion] = useState<MedicionVidrio | null>(null);

  async function medir() {
    setMidiendo(true);
    try {
      setMedicion(await medirVidrio(5));
    } finally {
      setMidiendo(false);
    }
  }

  const resumen = !estado.soportado
    ? "Este equipo no dibuja WebGL2: se ve el estilo actual"
    : !estado.activo
      ? "Estilo actual"
      : `${estado.concedidas} de ${estado.pedidas} ${estado.pedidas === 1 ? "control" : "controles"} con vidrio`;

  return createPortal(
    <aside className="pulso-vidrio-control" aria-label="Prueba de vidrio">
      <div className="pulso-vidrio-control-fila">
        <PulsoSwitch size="sm" label="Vidrio" checked={estado.activo} onCheckedChange={setVidrioActivo} disabled={!estado.soportado} />
        <PulsoSelect
          size="sm"
          ariaLabel="Límite de controles con vidrio"
          value={String(estado.limite)}
          onValueChange={(v) => setLimiteVidrio(Number(v))}
          options={(LIMITES.includes(estado.limite) ? LIMITES : [...LIMITES, estado.limite].sort((a, b) => (a || 1e9) - (b || 1e9))).map((n) => ({
            value: String(n),
            label: n === SIN_LIMITE ? "Sin límite" : `Hasta ${n}`,
          }))}
          className="pulso-vidrio-control-limite"
        />
        <PulsoButton variant="secondary" size="sm" onClick={() => void medir()} disabled={midiendo}>
          {midiendo ? "Midiendo" : "Medir 5 s"}
        </PulsoButton>
      </div>
      <p className="pulso-vidrio-control-texto">{resumen}</p>
      {medicion ? <p className="pulso-vidrio-control-texto">{textoDeMedicion(medicion)}</p> : null}
    </aside>,
    document.body,
  );
}
