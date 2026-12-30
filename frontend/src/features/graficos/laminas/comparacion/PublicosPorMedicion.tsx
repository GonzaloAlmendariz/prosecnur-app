// "Resultado por medición": los públicos que llevan panel en este gráfico. Sin elección propia rigen los que muestra
// Mediciones anteriores; volver a esos mismos borra la elección, para que el gráfico los siga si cambian.

import { useEffect, useState } from "react";
import { getMediciones, type PublicoComparado } from "../../../../api/graficosMediciones";
import { InterruptoresDeGrupos } from "../cruce/InterruptoresDeGrupos";
import { POCOS_CASOS } from "../cruce/modeloGrupos";
import { useDatosInformeUi } from "../datosInforme/store";
import { apagadosDe, publicosDelGrafico, publicosTrasApagar } from "./modeloPublicosPorMedicion";

export function PublicosPorMedicion({ args, onCambio }: { args: Readonly<Record<string, unknown>>; onCambio: (patch: Record<string, unknown>) => void }) {
  const version = useDatosInformeUi((s) => s.version);
  const [todos, setTodos] = useState<readonly PublicoComparado[]>([]);
  useEffect(() => {
    let vigente = true;
    // Sin respuesta del motor no hay lista: el gráfico conserva sus públicos y su vista previa dice la causa.
    getMediciones().then((v) => { if (vigente) setTodos(v.publicos); }, () => undefined);
    return () => { vigente = false; };
  }, [version]);
  const publicos = publicosDelGrafico(todos, args.vars);
  if (publicos.length < 2) return null;
  return (
    <InterruptoresDeGrupos titulo="Públicos" minimo="El gráfico necesita al menos un público" grupos={publicos.map((p) => ({ clave: p.clave, rotulo: p.rotulo, n: p.casos, pocos: p.casos < POCOS_CASOS }))}
      excluidos={apagadosDe(publicos, args.publicos)} onCambiar={(apagados) => onCambio({ publicos: publicosTrasApagar(publicos, apagados) })} />
  );
}
