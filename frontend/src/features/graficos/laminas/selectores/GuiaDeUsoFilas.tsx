// Para qué sirve un gráfico o una lámina: qué pregunta responde, qué compara, con qué medida y cuándo no conviene
// (graficos_guia_uso.R). Son filas de la ficha del selector; en el panel, el mismo texto va en el "?" junto al nombre.

import type { GuiaDeUso } from "../../../../api/graficos";

const FILAS = [["responde", "Responde a"], ["compara", "Compara"], ["medida", "Medida"], ["no_conviene", "No conviene"]] as const;

export function GuiaDeUsoFilas({ guia }: { guia: GuiaDeUso | undefined }) {
  if (!guia) return null;
  return <>{FILAS.filter(([k]) => guia[k]).map(([k, rotulo]) => [<dt key={`${k}-t`}>{rotulo}</dt>, <dd key={k} data-guia={k}>{guia[k]}</dd>])}</>;
}

const minuscula = (s: string): string => s.charAt(0).toLocaleLowerCase("es") + s.slice(1);

/** La guía para el globo de ayuda, un renglón por dato. */
export const guiaEnTexto = (guia: GuiaDeUso | undefined): string =>
  guia ? [guia.responde, `Compara: ${minuscula(guia.compara)}`, ...(guia.medida ? [`Medida: ${minuscula(guia.medida)}`] : []), `No conviene: ${minuscula(guia.no_conviene)}`].join("\n") : "";
