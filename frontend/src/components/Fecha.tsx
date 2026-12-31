import type { ReactNode } from "react";
import { fechaCompleta } from "../lib/formatoFecha";

/** Una fecha en su forma corta, con la completa ("16 de noviembre de 2026, 18:10") al pasar el cursor. */
export function Fecha({ valor, children }: {
  /** La fecha como la trae el motor. Sin ella, o si no se puede leer, queda solo el texto. */
  valor: string | null | undefined;
  /** La forma corta, de `lib/formatoFecha`. */
  children: ReactNode;
}) {
  const completa = fechaCompleta(valor);
  return completa ? <time title={completa}>{children}</time> : <>{children}</>;
}
