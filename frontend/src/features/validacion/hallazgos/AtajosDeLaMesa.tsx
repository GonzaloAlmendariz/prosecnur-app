/**
 * Los atajos de la mesa de Hallazgos, desde la cabecera de la Decisión (V-04).
 * La ayuda general de la app ("?") lista los de toda la app; estos son los de
 * esta mesa.
 */
import { Keyboard } from "../../../vendor/lucide-react";
import { Popover } from "../../../components/Popover";
import { PulsoButton } from "../../../components/PulsoButton";
import { teclaMod } from "../../../lib/teclado";

export function AtajosDeLaMesa({ nTratamientos }: { nTratamientos: number }) {
  const hasta = Math.min(9, Math.max(1, nTratamientos));
  const filas: Array<{ teclas: string[]; que: string; rango?: boolean }> = [
    { teclas: ["J", "K"], que: "Hallazgo siguiente y anterior" },
    { teclas: hasta > 1 ? ["1", String(hasta)] : ["1"], que: "Elegir el tratamiento", rango: true },
    { teclas: [teclaMod(), "↵"], que: "Guardar y seguir" },
    { teclas: [teclaMod(), "⇧", "↵"], que: "Guardar como borrador" },
  ];
  return (
    <Popover
      align="end"
      maxWidth={300}
      ariaLabel="Atajos de la mesa"
      className="pulso-hz-atajos"
      trigger={(
        <PulsoButton variant="icon" size="sm" aria-label="Atajos de la mesa" title="Atajos de la mesa">
          <Keyboard size={14} aria-hidden="true" />
        </PulsoButton>
      )}
    >
      <p className="pulso-hz-atajos-titulo">Atajos de la mesa</p>
      <dl className="pulso-hz-atajos-lista">
        {filas.map((f) => (
          <div key={f.que}>
            <dt>
              {f.teclas.map((t, i) => (
                <span key={`${t}-${i}`}>
                  {i > 0 && f.rango ? <span className="pulso-hz-atajos-a">a</span> : null}
                  <kbd>{t}</kbd>
                </span>
              ))}
            </dt>
            <dd>{f.que}</dd>
          </div>
        ))}
      </dl>
    </Popover>
  );
}
