import { PulsoButton } from "../../../components/PulsoButton";
import { pausarMapas, useAvanceDeMapas } from "./preparacionDeMapas";
import "./avanceDeMapas.css";

/** Los distritos cuyo mapa ya se puede dibujar, mientras quedan otros por preparar. */
export function AvanceDeMapas() {
  const { listos, total, pausada } = useAvanceDeMapas();
  if (!total || listos >= total) return null;
  return (
    <span className="hr-avance-mapas" role="status">
      <span>
        {pausada ? "Mapas en pausa" : "Preparando mapas"}, <strong>{listos} de {total} {total === 1 ? "distrito" : "distritos"}</strong>
      </span>
      <PulsoButton variant="ghost" size="sm" onClick={() => void pausarMapas(!pausada)}>
        {pausada ? "Continuar" : "Pausar"}
      </PulsoButton>
    </span>
  );
}
