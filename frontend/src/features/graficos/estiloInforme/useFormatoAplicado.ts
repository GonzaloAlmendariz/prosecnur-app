// Presets del formato aplicado al plan (ACNUR u otro predefinido, o uno guardado en la biblioteca). La pestaña Reglas
// compara contra ellos para que el sello "Propio" salga sólo cuando el proyecto cambió algo después de aplicar el
// formato. Con Pulso (sin perfil) o mientras el perfil no se ha leído, no hay referencia y manda el default.

import { useEffect, useMemo } from "react";
import { usePlanStore } from "../store";
import { usePptStyleProfiles } from "../usePptStyleProfiles";
import { useLineasPropias } from "../estilo/lineasPropiasStore";
import { lineaVisualAplicada, presetsDelFormatoAplicado, type MapaPresets } from "./modeloEstiloInforme";

export function useFormatoAplicado(): MapaPresets | undefined {
  const scopeRules = usePlanStore((s) => s.scopeRules);
  const { profiles } = usePptStyleProfiles();
  const propias = useLineasPropias((s) => s.lineas);
  const aplicado = lineaVisualAplicada(scopeRules as Record<string, unknown>);
  useEffect(() => {
    if (aplicado && !useLineasPropias.getState().cargadas) void useLineasPropias.getState().cargar();
  }, [aplicado]);
  return useMemo(() => presetsDelFormatoAplicado(aplicado, [...profiles, ...propias]), [aplicado, profiles, propias]);
}
