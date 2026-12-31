import { useEffect, useState } from "react";
import { Panel } from "../../../components/Panel";
import { Switch } from "../../../components/Switch";

/** Solo en la app de escritorio, que es la que avisa. */
export function AvisosDelSistema() {
  const puente = typeof window === "undefined" ? undefined : window.prosecnurApi?.avisos;
  const [activos, setActivos] = useState<boolean | null>(null);
  useEffect(() => {
    let vigente = true;
    puente?.leer().then((valor) => { if (vigente) setActivos(valor); }).catch(() => undefined);
    return () => { vigente = false; };
  }, [puente]);
  if (!puente) return null;
  return (
    <Panel className="ajustes-grupo" aria-labelledby="ajustes-avisos" title={<span id="ajustes-avisos">Avisos del sistema</span>}>
      <div className="ajustes-interruptor">
        <span id="ajustes-aviso-tarea">Aviso al terminar una tarea larga</span>
        <Switch checked={activos !== false} disabled={activos === null} ariaLabel="Aviso al terminar una tarea larga"
          onToggle={() => {
            const siguiente = activos === false;
            setActivos(siguiente);
            puente.fijar(siguiente).then(setActivos).catch(() => setActivos(!siguiente));
          }} />
      </div>
      <p className="ajustes-nota">Sale con la app en segundo plano, con el nombre de la tarea y del estudio.</p>
    </Panel>
  );
}
