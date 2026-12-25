// Lo que le falta o le sobra a cada bloque de una multiapilada. Se dice junto al bloque que lo tiene, una sola vez. El
// validador del plan bloquea la exportación con el mismo criterio de escala (multiApiladasScale.ts).

import { formatoConteo } from "../../../lib/formatoNumero";
import { describeScale, type ScaleVar } from "../multiApiladasScale";
import {
  bloquesDe, grupoDeBloque, preguntasDeBloque, preguntasDeOtraEscala, temasDe, tipoDeBloque, type Registro,
} from "./modeloBloques";

export type ProblemaBloque = {
  tipo: "falta" | "escala" | "grupos";
  mensaje: string;
};

type Contexto = { resolver: (ref: string) => ScaleVar | undefined; /** Hay más de un bloque en el gráfico. */ varios: boolean };

export function problemasDeBloque(b: Readonly<Registro>, { resolver, varios }: Contexto): ProblemaBloque[] {
  const tipo = tipoDeBloque(b);
  const salida: ProblemaBloque[] = [];
  const falta = (mensaje: string) => salida.push({ tipo: "falta", mensaje });
  if (tipo === "publico") {
    const vacios = temasDe(b.vars, b.titulos_grupo).filter((t) => !t.vars.length);
    if (vacios.length === 1) falta(`El enunciado "${vacios[0].title}" no tiene preguntas.`);
    else if (vacios.length > 1) falta(`${formatoConteo(vacios.length)} enunciados no tienen preguntas.`);
  } else if (!preguntasDeBloque(b).length) {
    falta("Falta al menos una pregunta.");
  }
  if (tipo === "grupo" && !grupoDeBloque(b)) falta("Falta la variable de grupo.");

  const ajenas = preguntasDeOtraEscala(b, resolver);
  if (ajenas.length) {
    const escalas = [...new Set(ajenas.map((r) => describeScale(resolver(r))))];
    salida.push({
      tipo: "escala",
      mensaje: `${ajenas.length === 1 ? "1 pregunta tiene" : `${formatoConteo(ajenas.length)} preguntas tienen`} otra escala: ${escalas.join(" y ")}.`,
    });
  }
  if (tipo === "grupo" && varios) {
    salida.push({ tipo: "grupos", mensaje: "Un bloque dividido por grupos, junto a otros bloques, queda demasiado desagregado. Corresponde a un gráfico propio." });
  }
  return salida;
}

/** Los problemas de todo el gráfico, bloque por bloque. */
export function problemasDelGrafico(args: Readonly<Registro>, resolver: Contexto["resolver"]): ProblemaBloque[][] {
  const bloques = bloquesDe(args);
  return bloques.map((b) => problemasDeBloque(b, { resolver, varios: bloques.length > 1 }));
}
