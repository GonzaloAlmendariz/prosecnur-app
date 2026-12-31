// La configuración de la campaña telefónica (P10): se lee al abrir y se guarda con la
// revisión leída; tras un guardado rechazado se relee para no pisar un cambio ajeno, y
// `guardando` dura hasta que la relectura llega.

import { useCallback, useEffect, useState } from "react";

import {
  apiMaterialTelefonicaConfig,
  apiMaterialTelefonicaGuardarConfig,
  type CambioTelefonico,
  type ConfigTelefonica,
} from "../../../api/materialTelefonica";
import { mensajeDeError } from "../../../components/errorPresentation";

function mensaje(e: unknown, porDefecto: string): string {
  return mensajeDeError(e, porDefecto);
}

export function useConfigTelefonica(campaignId: string) {
  const [config, setConfig] = useState<ConfigTelefonica | null>(null);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  const recargar = useCallback(async () => {
    setCargando(true);
    try {
      setConfig(await apiMaterialTelefonicaConfig(campaignId));
      setError("");
    } catch (e: unknown) {
      setError(mensaje(e, "No se pudo leer la campaña telefónica."));
    } finally {
      setCargando(false);
    }
  }, [campaignId]);

  useEffect(() => { void recargar(); }, [recargar]);

  const guardar = useCallback(async (cambio: CambioTelefonico): Promise<boolean> => {
    if (!config) return false;
    setGuardando(true);
    setError("");
    try {
      setConfig(await apiMaterialTelefonicaGuardarConfig(campaignId, cambio, config.revision));
      return true;
    } catch (e: unknown) {
      setError(mensaje(e, "No se pudo guardar la configuración."));
      // Se relee antes de soltar `guardando` y de responder: un PUT confirmado mientras tanto saldría con la
      // revisión vieja y chocaría otra vez. Si la relectura falla, queda a la vista el error del guardado.
      try {
        setConfig(await apiMaterialTelefonicaConfig(campaignId));
      } catch {
        // El error del guardado ya explica el fallo; la configuración anterior sigue en pantalla.
      }
      return false;
    } finally {
      setGuardando(false);
    }
  }, [campaignId, config]);

  return { config, cargando, guardando, error, recargar, guardar };
}
