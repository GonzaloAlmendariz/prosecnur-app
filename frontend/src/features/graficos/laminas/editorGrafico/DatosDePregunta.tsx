// Lo que hay que saber de una pregunta elegida: su tipo, cuántas respuestas ofrece y cuántos casos la contestaron.

import { formatoConteo } from "../../../../lib/formatoNumero";
import { buscar } from "../../multiapiladas/temasPublicos";
import { useVariables } from "../../useVariables";
import { useMesa } from "./mesaEdicion";

const TIPO: readonly [RegExp, string][] = [[/select_one/, "Selección única"], [/select_multiple/, "Selección múltiple"], [/integer|decimal/, "Número"], [/date/, "Fecha"], [/text/, "Texto"]];

export function DatosDePregunta({ valor }: { valor: unknown }) {
  const mesa = useMesa();
  const { variables } = useVariables();
  const v = mesa && typeof valor === "string" && valor ? buscar(variables, valor) : undefined;
  if (!v) return null;
  const tipo = TIPO.find(([re]) => re.test(String(v.tipo ?? "")))?.[1];
  const opciones = v.choices?.length ?? 0;
  const datos = [
    tipo,
    opciones ? opciones === 1 ? "1 respuesta posible" : `${formatoConteo(opciones)} respuestas posibles` : null,
    typeof v.n_non_empty === "number" ? `${formatoConteo(v.n_non_empty)} ${v.n_non_empty === 1 ? "caso" : "casos"}` : null,
  ].filter((d): d is string => !!d);
  return <span className="pulso-lpreg-datos">{datos.map((d) => <span key={d}>{d}</span>)}</span>;
}
