// Lo que comparten la lista y la tabla de variables: el marco que une cada fila o celda con su barra en la lámina.

import type { ReactNode } from "react";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { textoPlano } from "../../textoPlano";
import { useEdicionUi } from "./graficoEnEdicion";

/** El marco de una celda o de una fila: la une con su barra en la lámina. */
export function CeldaDeBarra({ clave, children, aviso = false, className = "pulso-tv-celda" }: { clave: string | null; children: ReactNode; aviso?: boolean; className?: string }) {
  const senalada = useEdicionUi((s) => clave !== null && s.senalada === clave);
  const senalar = useEdicionUi((s) => s.senalar);
  return (
    <div className={`${className}${senalada ? " is-senalada" : ""}${aviso ? " is-aviso" : ""}`} data-barra={clave ?? undefined}
      onMouseEnter={() => senalar(clave)} onMouseLeave={() => senalar(null)} onFocus={() => senalar(clave)} onBlur={() => senalar(null)}>
      {children}
    </div>
  );
}

export const casosDe = (n: number) => `${formatoConteo(n)} ${n === 1 ? "caso" : "casos"}`;

/** El enunciado de la fila suele ser el de la pregunta, entero o cortado al final: en ese caso no se repite. Un nombre
    corto ("Tutoría") que solo aparece en medio de la pregunta no la reemplaza. */
export function mismoTexto(pregunta: string, enunciado: string): boolean {
  const [x, y] = [pregunta, enunciado].map((t) => textoPlano(t).toLocaleLowerCase("es").replace(/[\s.:;]+$/, "").trim());
  return y.includes(x) || (x.startsWith(y) && y.length >= 0.6 * x.length);
}
