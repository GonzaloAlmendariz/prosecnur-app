// El estilo aplicado al informe, con su perfil cuando el backend ya lo mandó (estiloVigente.ts).

import { useMemo } from "react";
import { useLineasPropias } from "../estilo/lineasPropiasStore";
import { usePlanStore } from "../store";
import { usePptStyleProfiles } from "../usePptStyleProfiles";
import { estiloVigente, type EstiloVigente } from "./estiloVigente";
import "./marcasPlantilla.css";

export function useEstiloVigente(): EstiloVigente | null {
  const scopeRules = usePlanStore((s) => s.scopeRules);
  const { profiles } = usePptStyleProfiles();
  const propias = useLineasPropias((s) => s.lineas);
  return useMemo(() => estiloVigente(scopeRules, [...profiles, ...propias]), [scopeRules, profiles, propias]);
}
