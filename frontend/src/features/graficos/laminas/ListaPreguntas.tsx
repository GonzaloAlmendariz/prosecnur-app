// La lista de preguntas de un gráfico (`vars`) en la pestaña Gráfico (catálogo del recetario, I1).
//
// Antes no tenía control: el inspector de las barras divergentes decía «Elige una pregunta…» con seis preguntas en la
// lámina, y la serie temporal y la tabla no decían qué preguntas tenían. Una lista se edita aquí (cambiar, quitar,
// agregar); unos temas con sus preguntas por base se muestran. P21: la serie temporal, el radar entre públicos y la
// brecha entre dos bases ya no pasan por aquí: se arman con temas por público (temasEquivalentes/).

import { Plus, X } from "../../../vendor/lucide-react";
import VariablePicker from "../VariablePicker";
import { parseVarRef, useVariables } from "../useVariables";
import { PulsoButton } from "../../../components/PulsoButton";
import type { TipoIndicador } from "../../../api/indicadores";
import { baseDeRefIndicador, esRefIndicador, idDeRefIndicador } from "../refIndicador";
import { useIndicadoresDeBase } from "../useIndicadoresDeBase";

type Props = {
  valor: unknown; onCambio: (v: unknown) => void; describe?: string;
  /** La lista admite indicadores ("base$ind:<id>", ADR 0153 §5); el mapa vive en indicadoresEnLamina.ts. */
  admiteIndicadores?: boolean;
  /** Sólo indicadores, sin preguntas de la base (las barras de indicadores). */
  soloIndicadores?: boolean;
  excluirTiposIndicador?: readonly TipoIndicador[];
};

export function ListaPreguntas({ valor, onCambio, describe, admiteIndicadores = false, soloIndicadores = false, excluirTiposIndicador }: Props) {
  const { variables, baseActiva } = useVariables();
  const lista = (Array.isArray(valor) ? valor : []).map(String).filter(Boolean);
  // Un indicador se nombra como en Analítica, no por su id: se leen los de la base del primero citado.
  const primerIndicador = lista.find(esRefIndicador);
  const conIndicadores = (admiteIndicadores || soloIndicadores) && !!primerIndicador;
  const indicadores = useIndicadoresDeBase(conIndicadores ? baseDeRefIndicador(primerIndicador) ?? baseActiva ?? null : null, conIndicadores);
  const nombre = (ref: string) => {
    const id = idDeRefIndicador(ref);
    if (id !== null) {
      if (indicadores.fase !== "lista") return "Indicador";
      return indicadores.indicadores.find((i) => i.id === id)?.nombre ?? "Indicador retirado";
    }
    const r = parseVarRef(ref);
    // ADR 0134: `base$*` en el panorama de públicos toma todas las preguntas de escala de esa base.
    if (r.name === "*") return r.source ? `Todas las preguntas de escala, ${r.source}` : "Todas las preguntas de escala";
    const v = variables.find((x) => x.name === r.name && (!r.source || x.source === r.source));
    const rotulo = v?.label?.trim() || r.name;
    return r.source ? `${rotulo}, ${r.source}` : rotulo;
  };

  if (valor && typeof valor === "object" && !Array.isArray(valor)) {
    const temas = Object.entries(valor as Record<string, unknown>);
    return (
      <ul className="pulso-f6-preguntas is-temas" aria-describedby={describe} data-qa-geometry-group="graficos/f6-preguntas" data-qa-geometry-contract="intrinsic">
        {temas.map(([tema, refs]) => (
          <li key={tema}>
            <span className="pulso-f6-preguntas-tema">{tema}</span>
            <span className="pulso-f6-preguntas-refs">{(Array.isArray(refs) ? refs : [refs]).map((r) => nombre(String(r))).join(", ")}</span>
          </li>
        ))}
      </ul>
    );
  }

  const reemplazar = (i: number, ref: string | null) => {
    const siguiente = [...lista];
    if (ref) siguiente[i] = ref;
    else siguiente.splice(i, 1);
    onCambio(siguiente);
  };
  return (
    <div className="pulso-f6-preguntas" aria-describedby={describe} data-qa-geometry-group="graficos/f6-preguntas-lista" data-qa-geometry-contract="intrinsic">
      {lista.map((ref, i) => (
        <div key={`${ref}-${i}`} className="pulso-f6-preguntas-fila">
          <VariablePicker value={ref} onChange={(v) => reemplazar(i, v)} placeholder={soloIndicadores ? "Falta el indicador" : "Falta la pregunta"}
            admiteIndicadores={admiteIndicadores} soloIndicadores={soloIndicadores} excluirTiposIndicador={excluirTiposIndicador} />
          <PulsoButton variant="icon" tone="quiet" size="sm" intent="remove" className="pulso-f6-preguntas-quitar" aria-label={`Quitar ${nombre(ref)}`} onClick={() => reemplazar(i, null)}>
            <X aria-hidden="true" />
          </PulsoButton>
        </div>
      ))}
      <div className="pulso-f6-preguntas-fila is-nueva">
        <Plus size={14} aria-hidden="true" />
        <VariablePicker value={null} onChange={(v) => v && onCambio([...lista, v])} placeholder={soloIndicadores ? "Agregar indicador" : "Agregar pregunta"}
          admiteIndicadores={admiteIndicadores} soloIndicadores={soloIndicadores} excluirTiposIndicador={excluirTiposIndicador} />
      </div>
    </div>
  );
}
