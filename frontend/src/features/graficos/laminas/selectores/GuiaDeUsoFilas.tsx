// Para qué sirve un gráfico o una lámina: qué pregunta responde, qué compara, con qué medida y cuándo no conviene
// (graficos_guia_uso.R). Son filas de la ficha del selector; en el panel, el mismo texto va en el "?" junto al nombre.

import type { GuiaDeUso } from "../../../../api/graficos";

const FILAS = [["responde", "Responde a"], ["compara", "Compara"], ["medida", "Medida"], ["no_conviene", "No conviene"]] as const;

export function GuiaDeUsoFilas({ guia }: { guia: GuiaDeUso | undefined }) {
  if (!guia) return null;
  return <>{FILAS.map(([k, rotulo]) => [<dt key={`${k}-t`}>{rotulo}</dt>, <dd key={k} data-guia={k}>{guia[k]}</dd>])}</>;
}

/** La guía en una sola frase corrida, para el globo de ayuda. */
export const guiaEnTexto = (guia: GuiaDeUso | undefined): string =>
  guia ? `${guia.responde} Medida: ${guia.medida.charAt(0).toLocaleLowerCase("es")}${guia.medida.slice(1)} No conviene: ${guia.no_conviene.charAt(0).toLocaleLowerCase("es")}${guia.no_conviene.slice(1)}` : "";
