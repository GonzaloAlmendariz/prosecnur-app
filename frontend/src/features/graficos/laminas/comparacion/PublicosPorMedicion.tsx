// "Resultado por medición": los públicos que llevan panel en este gráfico. Sin elección propia rigen los que muestra
// Mediciones anteriores; volver a esos mismos borra la elección, para que el gráfico los siga si cambian.

import { useEffect, useState } from "react";
import { getMediciones, type VistaMediciones } from "../../../../api/graficosMediciones";
import { Alert } from "../../../../components/Alert";
import { InterruptoresDeGrupos } from "../cruce/InterruptoresDeGrupos";
import { POCOS_CASOS } from "../cruce/modeloGrupos";
import { useDatosInformeUi } from "../datosInforme/store";
import { apagadosDe, conVariosPaneles, publicosDelGrafico, publicosTrasApagar } from "./modeloPublicosPorMedicion";

export function PublicosPorMedicion({ args, onCambio }: { args: Readonly<Record<string, unknown>>; onCambio: (patch: Record<string, unknown>) => void }) {
  const version = useDatosInformeUi((s) => s.version);
  const [vista, setVista] = useState<VistaMediciones | null>(null);
  useEffect(() => {
    let vigente = true;
    // Sin respuesta del motor no hay lista: el gráfico conserva sus públicos y su vista previa dice la causa.
    getMediciones().then((v) => { if (vigente) setVista(v); }, () => undefined);
    return () => { vigente = false; };
  }, [version]);
  const publicos = publicosDelGrafico(vista?.publicos ?? [], args.vars);
  if (!vista || publicos.length < 2) return null;
  const apagados = apagadosDe(publicos, args.publicos);
  const sobran = publicos.length - apagados.length > 1 && conVariosPaneles(vista.candidatas, args.vars, args.corte);
  return (
    <>
      <InterruptoresDeGrupos titulo="Públicos" minimo="El gráfico necesita al menos un público" excluidos={apagados}
        grupos={publicos.map((p) => ({ clave: p.clave, rotulo: p.rotulo, n: p.casos, pocos: p.casos < POCOS_CASOS }))}
        onCambiar={(fuera) => onCambio({ publicos: publicosTrasApagar(publicos, fuera) })} />
      {sobran && <Alert kind="warn">Con varias preguntas o respuestas, el gráfico lleva un solo público.</Alert>}
    </>
  );
}
