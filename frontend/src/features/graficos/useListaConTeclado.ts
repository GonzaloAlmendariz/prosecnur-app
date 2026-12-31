import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type RefObject } from "react";

/**
 * Teclado de una lista con buscador: el foco se queda en el campo, las flechas mueven la opción señalada y Enter la
 * elige. Recorre las opciones tal como están en la lista (`role="option"`), así sirve para preguntas e indicadores.
 *
 * Con texto escrito queda señalada la primera coincidencia. Sin texto no se señala nada hasta la primera flecha, que
 * parte de la opción elegida: Enter al abrir la lista no cambia la pregunta.
 */
export function useListaConTeclado({ lista, campo, abierta, consulta, clave, idSenalada }: {
  lista: RefObject<HTMLElement>;
  campo: RefObject<HTMLInputElement>;
  abierta: boolean;
  consulta: string;
  /** Cambia con el contenido de la lista (la base a la vista): la señal vuelve a empezar. */
  clave: string;
  /** Id que lleva la opción señalada, para el lector de pantalla. */
  idSenalada: string;
}): (e: KeyboardEvent<HTMLInputElement>) => void {
  const [senalada, setSenalada] = useState<number | null>(null);
  const porTeclado = useRef(false);
  useEffect(() => {
    porTeclado.current = false;
    setSenalada(null);
  }, [abierta, consulta, clave]);

  const opciones = () => [...(lista.current?.querySelectorAll<HTMLElement>('[role="option"]') ?? [])];
  /** La opción "Sin variable" no es una coincidencia: se llega a ella con la flecha. */
  const primera = (todas: HTMLElement[]) => {
    const i = todas.findIndex((o) => !o.classList.contains("is-empty"));
    return i < 0 ? null : i;
  };
  const vigente = (todas: HTMLElement[]) => {
    if (senalada !== null) return Math.min(senalada, todas.length - 1);
    return consulta ? primera(todas) : null;
  };

  useLayoutEffect(() => {
    if (!abierta) return;
    const todas = opciones();
    const i = todas.length ? vigente(todas) : null;
    todas.forEach((o, k) => {
      o.toggleAttribute("data-senalada", k === i);
      if (k === i) o.id = idSenalada;
      else if (o.id === idSenalada) o.removeAttribute("id");
    });
    const opcion = i === null ? null : todas[i];
    if (opcion) campo.current?.setAttribute("aria-activedescendant", idSenalada);
    else campo.current?.removeAttribute("aria-activedescendant");
    if (opcion && porTeclado.current) opcion.scrollIntoView?.({ block: "nearest" });
  });

  return (e) => {
    const todas = opciones();
    if (!todas.length || e.nativeEvent.isComposing) return;
    const i = vigente(todas);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      porTeclado.current = true;
      if (i !== null) setSenalada(Math.max(0, Math.min(todas.length - 1, i + (e.key === "ArrowDown" ? 1 : -1))));
      else {
        const elegida = todas.findIndex((o) => o.getAttribute("aria-selected") === "true" && !o.classList.contains("is-empty"));
        setSenalada(elegida >= 0 ? elegida : primera(todas) ?? 0);
      }
    } else if (e.key === "Enter" && i !== null) {
      e.preventDefault();
      todas[i].click();
    }
  };
}
