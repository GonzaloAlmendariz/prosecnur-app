// La lista de preguntas de un gráfico (`vars`) en la pestaña Gráfico (catálogo del recetario, I1).
//
// Antes no tenía control: el inspector de las barras divergentes decía «Elige una pregunta…» con seis preguntas en la
// lámina, y la serie temporal y la tabla no decían qué preguntas tenían. Una lista se edita aquí (ordenar, quitar,
// agregar); unos temas con sus preguntas por base van en TemasDeLista. P21: la serie temporal, el radar entre públicos y la
// brecha entre dos bases ya no pasan por aquí: se arman con temas por público (temasEquivalentes/).

import VariablePicker from "../VariablePicker";
import { parseVarRef, useVariables } from "../useVariables";
import { FilasDePreguntas, filaDeVariable, type FilaDePregunta } from "../preguntas/FilasDePreguntas";
import { TemasDeLista } from "./TemasDeLista";
import type { TipoIndicador } from "../../../api/indicadores";
import { baseDeRefIndicador, esRefIndicador, idDeRefIndicador } from "../refIndicador";
import { baseDeIndicadoresSueltos } from "./indicadoresComoVariables";
import { useIndicadoresDeBase } from "../useIndicadoresDeBase";

type Props = {
  valor: unknown; onCambio: (v: unknown) => void; describe?: string;
  /** La lista admite indicadores ("base$ind:<id>", ADR 0153 §5); el mapa vive en indicadoresEnLamina.ts. */
  admiteIndicadores?: boolean;
  /** Sólo indicadores, sin preguntas de la base (las barras de indicadores). */
  soloIndicadores?: boolean;
  excluirTiposIndicador?: readonly TipoIndicador[];
  /** Cómo ordena la lámina las preguntas, si no es en el orden de la lista. */
  ordenLamina?: string | null;
};

export function ListaPreguntas({ valor, onCambio, describe, admiteIndicadores = false, soloIndicadores = false, excluirTiposIndicador, ordenLamina }: Props) {
  const { variables, baseActiva, sources } = useVariables();
  const lista = (Array.isArray(valor) ? valor : []).map(String).filter(Boolean);
  // Un indicador se nombra como en Analítica, no por su id: se leen los de la base del primero citado.
  const primerIndicador = lista.find(esRefIndicador);
  const conIndicadores = (admiteIndicadores || soloIndicadores) && !!primerIndicador;
  const indicadores = useIndicadoresDeBase(conIndicadores ? baseDeRefIndicador(primerIndicador) ?? baseDeIndicadoresSueltos(baseActiva, sources) : null, conIndicadores);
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
    const temas = Object.entries(valor as Record<string, unknown>).map(([tema, refs]) => [tema, (Array.isArray(refs) ? refs : [refs]).map(String)] as const);
    return (
      <div aria-describedby={describe}>
        <TemasDeLista temas={temas} variables={variables} onChange={(s) => onCambio(Object.fromEntries(s))} />
      </div>
    );
  }

  const publicos = new Set(variables.map((v) => v.source)).size;
  const filas = lista.map((ref): FilaDePregunta => {
    const r = parseVarRef(ref);
    if (esRefIndicador(ref) || r.name === "*") return { ref, texto: nombre(ref) };
    return filaDeVariable(ref, variables.find((x) => x.name === r.name && (!r.source || x.source === r.source)), publicos > 1);
  });
  return (
    <div aria-describedby={describe}>
      <FilasDePreguntas ordenLamina={ordenLamina} filas={filas} onChange={onCambio} etiqueta={soloIndicadores ? "Indicadores del gráfico" : "Preguntas del gráfico"}
        selector={{ admiteIndicadores, soloIndicadores, excluirTiposIndicador }}>
        <VariablePicker agrega value={null} fuenteInicial={lista.length ? parseVarRef(lista[lista.length - 1]).source ?? undefined : undefined} onChange={(v) => v && onCambio([...lista, v])} placeholder={soloIndicadores ? "Agregar indicador" : "Agregar pregunta"}
          excluir={new Set(lista)}
          admiteIndicadores={admiteIndicadores} soloIndicadores={soloIndicadores} excluirTiposIndicador={excluirTiposIndicador} />
      </FilasDePreguntas>
    </div>
  );
}
