// El estado de Envío por Mailchimp de una campaña (audiencia, remitente, carga y borradores del estudio, guardados en
// el .pulso) para las pestañas que lo usan sin ser la ruta: Revisión (Lista de prueba, bandeja de entrada) y el panel
// Envíos del editor. Es la misma fuente que Entrega › Envío por Mailchimp: no hay una segunda audiencia ni un segundo
// remitente guardados en el navegador.

import { useCallback, useEffect, useRef, useState } from "react";

import { apiEstadoDeLaRuta, type EstadoDeLaRuta } from "../../../api/mailchimpRuta";
import { mensajeDeError } from "../../../components/errorPresentation";

export type LecturaDeLaRuta = {
  estado: EstadoDeLaRuta | null;
  error: string;
  cargando: boolean;
  releer: () => void;
};

export function useEstadoDeLaRuta(campaignId: string | null, habilitado = true): LecturaDeLaRuta {
  const [estado, setEstado] = useState<EstadoDeLaRuta | null>(null);
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);
  const vigente = useRef<AbortController | null>(null);

  const releer = useCallback(() => {
    vigente.current?.abort();
    if (!campaignId || !habilitado) return;
    const control = new AbortController();
    vigente.current = control;
    setCargando(true);
    apiEstadoDeLaRuta(campaignId, control.signal)
      .then((e) => { if (!control.signal.aborted) { setEstado(e); setError(""); } })
      .catch((e: unknown) => { if (!control.signal.aborted) setError(mensajeDeError(e, "No se pudo leer la campaña.")); })
      .finally(() => { if (!control.signal.aborted) setCargando(false); });
  }, [campaignId, habilitado]);

  useEffect(() => {
    setEstado(null);
    releer();
    return () => vigente.current?.abort();
  }, [releer]);

  return { estado, error, cargando, releer };
}
