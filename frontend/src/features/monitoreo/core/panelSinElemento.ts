import { useEffect } from "react";

/**
 * Un panel que necesita un elemento elegido (un caso, una manzana, una variable) y llega por dirección sin él,
 * o con uno que ya no está en los datos, se retira de la dirección en lugar de quedar abierto sin pintar nada
 * (B17 de la auditoría estética 2026-12-09). `listo` espera a que los datos estén cargados: antes no se sabe si
 * el elemento existe.
 */
export function debeRetirarPanel({ abierto, listo, hayElemento }: { abierto: boolean; listo: boolean; hayElemento: boolean }): boolean {
  return abierto && listo && !hayElemento;
}

export function useRetirarPanelSinElemento(
  panel: { abierto: boolean; cerrar: () => void },
  { listo, hayElemento }: { listo: boolean; hayElemento: boolean },
): void {
  const retirar = debeRetirarPanel({ abierto: panel.abierto, listo, hayElemento });
  const { cerrar } = panel;
  useEffect(() => {
    if (retirar) cerrar();
  }, [cerrar, retirar]);
}
