/**
 * La entrada con gesto (`data-entra`, app/movimiento.css) solo la primera vez que aparece un mismo contenido.
 *
 * Un aviso que ya se vio y se vuelve a montar (el panel que lo contiene se rehace al terminar un trabajo, al cambiar de
 * base y volver) no repite su entrada: en el QA del 19/11 los avisos de Aplicar entraban dos veces, a los 3 s al
 * recibir la respuesta y a los 13 s al terminar el trabajo, sin haber cambiado. `clave` es la firma de lo que dice el
 * aviso: si cambia el contenido, entra otra vez.
 *
 * La memoria es de la página (se pierde al recargar) y se registra en un efecto, no al calcular: el doble render de
 * StrictMode no la consume antes de tiempo.
 */
import { useEffect, useState } from "react";

const vistas = new Set<string>();

export function useEntraUnaVez<T extends string>(clave: string, gesto: T): T | undefined {
  const [entra] = useState(() => !vistas.has(clave));
  useEffect(() => {
    vistas.add(clave);
  }, [clave]);
  return entra ? gesto : undefined;
}

/** Solo para tests: olvida lo visto. */
export function olvidarEntradasVistas(): void {
  vistas.clear();
}
