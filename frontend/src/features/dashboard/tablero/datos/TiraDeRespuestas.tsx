/**
 * Tira de respuestas de una pregunta en todo el estudio (prototipo, captura
 * `22-v14-maq-despues-datos-variables`): un tramo por opción publicada, de ancho igual
 * a la proporción que da R. Las opciones con menos casos que el mínimo no tienen
 * cifra ni tramo; se dice cuántas son. Nada se calcula aquí.
 */

import { formatoConteoDe } from "../../../../lib/formatoNumero";
import { formatoPorcentaje } from "../modelo/formato";
import type { Resultado, VariableDeFuente } from "../modelo/tipos";

export type TiraDeRespuestasProps = {
  pregunta: VariableDeFuente;
  estado: "cargando" | "listo" | "error";
  resultado: Resultado | null;
  suprimir: number;
};

export function TiraDeRespuestas({ pregunta, estado, resultado, suprimir }: TiraDeRespuestasProps) {
  const opciones = formatoConteoDe(pregunta.opciones.length, "opción", "opciones");
  if (pregunta.tipo !== "unica" && pregunta.tipo !== "escala") {
    return <span className="tablero-datos-tira-nota">{pregunta.opciones.length ? opciones : "Sin lista de opciones"}</span>;
  }
  if (estado !== "listo" || !resultado) {
    return <span className="tablero-datos-tira-nota">{estado === "cargando" ? opciones : `${opciones}, sin cifras`}</span>;
  }
  if (resultado.base === null || !resultado.celdas.length) {
    return <span className="tablero-datos-tira-nota">{`${opciones}, sin cifras: la pregunta tiene menos de ${suprimir} respuestas`}</span>;
  }
  const celdas = resultado.celdas.filter((c) => !c.segmento_codigo);
  const publicadas = celdas.filter((c) => c.estado === "publicable" && c.valor !== null && c.valor > 0);
  const ocultas = celdas.filter((c) => c.estado === "suprimida").length;
  return (
    <span className="tablero-datos-tira">
      <span className="tablero-datos-tira-barra" role="img" aria-label={`Respuestas de ${pregunta.etiqueta}: ${publicadas.map((c) => `${c.etiqueta} ${formatoPorcentaje(c.valor)}`).join(", ")}`}>
        {publicadas.map((c, i) => (
          <i key={`${c.codigo ?? i}`} data-i={i % 6} style={{ flexGrow: c.valor ?? 0 }} title={`${c.etiqueta}: ${formatoPorcentaje(c.valor)}`} />
        ))}
      </span>
      <span className="tablero-datos-tira-nota">
        {ocultas ? `${opciones}, ${`${ocultas} con menos de ${suprimir} casos`}` : opciones}
      </span>
    </span>
  );
}
