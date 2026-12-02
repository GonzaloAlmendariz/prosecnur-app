// Los formatos del informe para las vistas: el vigente (con los presets y paletas del plan), Pulso, los de la app y los
// guardados en la biblioteca. Una sola fuente para la tarjeta, la lista, las piezas, el lienzo, el selector y el chip.

import { useEffect, useMemo } from "react";
import type { PptStyleProfileMeta } from "../../../api/graficos";
import { useLineasPropias } from "../estilo/lineasPropiasStore";
import { usePlanStore } from "../store";
import { usePptStyleProfiles } from "../usePptStyleProfiles";
import { aparienciaDePerfil, formatoPulso, formatoVigente, perfilDeReglas, type AparienciaFormato } from "./modeloFormato";

export type OpcionFormato = {
  /** `profile_id` que aplica el formato, o "pulso" (sin perfil). */
  id: string;
  apariencia: AparienciaFormato;
  /** El perfil que se aplica al elegirlo; null para Pulso. */
  perfil: PptStyleProfileMeta | null;
};

export const idDePerfil = (p: PptStyleProfileMeta): string => perfilDeReglas(p.scope_rules) || p.name;

/** El formato vigente del informe, dibujado con el plan. */
export function useFormatoVigente(): AparienciaFormato {
  const scopeRules = usePlanStore((s) => s.scopeRules);
  const presets = usePlanStore((s) => s.presets);
  const paletas = usePlanStore((s) => s.paletas);
  const { profiles } = usePptStyleProfiles();
  const propias = useLineasPropias((s) => s.lineas);
  return useMemo(() => formatoVigente({ scopeRules, presets, paletas }, profiles, propias), [scopeRules, presets, paletas, profiles, propias]);
}

/** Pulso, una vez por sesión de la vista. */
export function useFormatoPulso(): AparienciaFormato {
  return useMemo(() => formatoPulso(), []);
}

/** Los formatos que se pueden elegir: predefinidos (Pulso y los de la app) y guardados (la biblioteca). */
export function useFormatosDisponibles(): {
  predefinidos: OpcionFormato[];
  guardados: OpcionFormato[];
  cargando: boolean;
  error: string;
  cargados: boolean;
  errorGuardados: string;
} {
  const { profiles, loading, error } = usePptStyleProfiles();
  const propias = useLineasPropias((s) => s.lineas);
  const cargados = useLineasPropias((s) => s.cargadas);
  const errorGuardados = useLineasPropias((s) => s.error);
  useEffect(() => {
    if (!useLineasPropias.getState().cargadas) void useLineasPropias.getState().cargar();
  }, []);
  const predefinidos = useMemo<OpcionFormato[]>(() => [
    { id: "pulso", apariencia: formatoPulso(), perfil: null },
    ...profiles.map((p) => ({ id: idDePerfil(p), apariencia: aparienciaDePerfil(p, "app"), perfil: p })),
  ], [profiles]);
  const guardados = useMemo<OpcionFormato[]>(
    () => propias.map((p) => ({ id: idDePerfil(p), apariencia: aparienciaDePerfil(p, "propio"), perfil: p })),
    [propias],
  );
  return { predefinidos, guardados, cargando: loading, error: error ?? "", cargados, errorGuardados };
}
