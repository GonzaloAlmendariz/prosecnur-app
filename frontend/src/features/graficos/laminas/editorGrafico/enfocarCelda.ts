import { useEdicionUi } from "./graficoEnEdicion";

/** Cuadros que se espera a que aparezca la tabla del bloque recién abierto. */
const CUADROS = 30;

/** Abre el bloque de una barra, lleva el foco a su celda y la deja a la vista. */
export function irACelda(clave: string): void {
  useEdicionUi.setState({ pedida: clave });
  const intentar = (quedan: number) => window.requestAnimationFrame(() => {
    if (!enfocarCelda(clave) && quedan > 0) intentar(quedan - 1);
  });
  intentar(CUADROS);
}

function enfocarCelda(clave: string): boolean {
  const celda = [...document.querySelectorAll<HTMLElement>("[data-barra]")].find((el) => el.dataset.barra === clave);
  if (!celda) return false;
  const boton = celda.matches("button") ? celda : celda.querySelector<HTMLElement>("button");
  (boton ?? celda).scrollIntoView({ block: "nearest", inline: "nearest" });
  boton?.focus({ preventScroll: true });
  return true;
}
