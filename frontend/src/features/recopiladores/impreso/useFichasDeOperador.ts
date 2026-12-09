// useFichasDeOperador: lee el guion de llamada (el guardado o el de partida) para imprimir las fichas de operador.
// Lo usan Origen › Operadores y Entrega › Asignación de la campaña telefónica.

import { useCallback, useState } from "react";

import { apiGuionTelefonico, type GuionTelefonico } from "../../../api/materialTelefonicaGuion";

export function useFichasDeOperador(campaignId: string) {
  const [guion, setGuion] = useState<GuionTelefonico | null>(null);
  const [leyendo, setLeyendo] = useState(false);
  const [error, setError] = useState("");
  const imprimir = useCallback(async () => {
    setLeyendo(true);
    setError("");
    try {
      setGuion(await apiGuionTelefonico(campaignId));
    } catch (e: unknown) {
      setError(e instanceof Error && e.message ? e.message.replace(/ · E_[A-Z_]+$/, "") : "No se pudo leer el guion de llamada.");
    } finally {
      setLeyendo(false);
    }
  }, [campaignId]);
  const terminar = useCallback(() => setGuion(null), []);
  return { guion, ocupado: leyendo || guion !== null, error, imprimir, terminar };
}
