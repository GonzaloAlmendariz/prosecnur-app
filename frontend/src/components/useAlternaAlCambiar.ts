import { useState } from "react";

/**
 * Fase "a" | "b" que alterna cada vez que cambia el valor recibido. Sirve para reiniciar una animación CSS sin
 * re-montar el nodo (dos keyframes iguales con distinto nombre, uno por fase): así no se pierden su estado ni su
 * scroll. Es null hasta el primer cambio, de modo que el primer render no anima. Se deriva en el render, no en un
 * efecto, para que la fase llegue al DOM en el mismo commit que el contenido nuevo.
 */
export function useAlternaAlCambiar(valor: string | null | undefined): "a" | "b" | null {
  const [visto, setVisto] = useState<{ valor: string | null | undefined; fase: "a" | "b" | null }>({ valor, fase: null });
  if (visto.valor === valor) return visto.fase;
  const fase = visto.fase === "a" ? "b" : "a";
  setVisto({ valor, fase });
  return fase;
}
