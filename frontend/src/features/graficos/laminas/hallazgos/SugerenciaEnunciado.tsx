// La sugerencia de enunciado que propone el motor para una cifra (hallazgos y cifra al lado). Gonzalo, 2026-12-20: el
// motor elige y calcula la cifra; la redacción es del analista. La sugerencia se ve debajo del campo y sólo entra si el
// analista la usa, para editarla ahí.

import { PulsoButton } from "../../../../components/PulsoButton";

export function SugerenciaEnunciado({ id, sugerencia, onUsar }: { id: string; sugerencia: string; onUsar: () => void }) {
  return (
    <div className="pulso-f6-sugerencia" id={id}>
      <span className="pulso-f6-sugerencia-rotulo">Sugerencia</span>
      <p className="pulso-f6-sugerencia-texto">{sugerencia}</p>
      <PulsoButton variant="secondary" size="sm" onClick={onUsar}>Usar y editar</PulsoButton>
    </div>
  );
}
