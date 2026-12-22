// Color del título de las láminas para todo el informe (pedido de Gonzalo, 2026-12-21). Antes solo lo fijaba el formato
// elegido. Va en el grupo "Títulos de las láminas" de Portada, títulos, sección y pie, junto a los demás colores del
// informe. Escribe en los presets del plan (un paso deshacible) y "Del formato" vuelve al del formato aplicado.

import { useCallback } from "react";
import { usePlanStore } from "../store";
import { useFormatoAplicado } from "../estiloInforme/useFormatoAplicado";
import type { MapaPresets } from "../estiloInforme/modeloEstiloInforme";
import { useFormatoVigente } from "../formato/useFormatos";
import { ColorDelInforme } from "./ColorDelInforme";
import { colorTituloDelPlan, colorTituloPropio, conColorTitulo, sinColorTitulo } from "./modeloTituloLamina";

export function ColorTituloLamina() {
  const presets = usePlanStore((s) => s.presets) as MapaPresets;
  const setPresets = usePlanStore((s) => s.setPresets);
  const formato = useFormatoAplicado();
  const vigente = useFormatoVigente();
  const cambiar = useCallback((f: (p: MapaPresets) => MapaPresets) => {
    const actual = usePlanStore.getState().presets as MapaPresets;
    const siguiente = f(actual);
    if (siguiente !== actual) setPresets(siguiente);
  }, [setPresets]);
  return (
    <ColorDelInforme rotulo="Título" valor={colorTituloDelPlan(presets) ?? vigente.lamina.titulo.color}
      propio={colorTituloPropio(presets, formato)}
      onElegir={(hex) => cambiar((p) => conColorTitulo(p, hex))}
      onDelFormato={() => cambiar((p) => sinColorTitulo(p, formato))} />
  );
}
