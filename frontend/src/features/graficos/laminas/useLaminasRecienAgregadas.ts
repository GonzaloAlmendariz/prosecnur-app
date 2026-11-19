// La lámina que el usuario acaba de agregar o duplicar entra con el gesto común de lo recién agregado
// (components/useRecienAgregados.ts, el mismo de Codificación y Formularios) en la Vista general, la Estructura y la
// tira. La clave es el número de hidrataciones del plan: cargar el proyecto, cambiar de base o de alcance reemplaza la
// lista sin marcar nada, aunque el plan que llega sea corto.

import { useRecienAgregados } from "../../../components/useRecienAgregados";
import { usePlanStore } from "../store";

export function useLaminasRecienAgregadas(ids: readonly string[]): ReadonlySet<string> {
  const hidrataciones = usePlanStore((s) => s.hidrataciones);
  return useRecienAgregados(ids, String(hidrataciones));
}
