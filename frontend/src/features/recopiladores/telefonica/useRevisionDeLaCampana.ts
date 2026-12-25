// La revisión de la campaña, leída una vez para toda ella: los puntos que faltan, los cambios que el equipo todavía no
// recibió y las primeras filas del libro. Se relee con cada lectura de la configuración (subir otra base no cambia su
// revisión) y al cambiar `lectura`, porque el guion y el reparto conservado se guardan aparte.

import { useCallback, useEffect, useState } from "react";

import type { ConfigTelefonica } from "../../../api/materialTelefonica";
import { apiRevisionTelefonica, type CambiosSinEntregar, type FilaDelLibro, type RevisionTelefonica } from "../../../api/materialTelefonicaCasos";
import { apiGuionTelefonico, type GuionTelefonico } from "../../../api/materialTelefonicaGuion";
import { comprobacionDelGuion, comprobacionesDeCasos, comprobacionesTelefonicas, type Comprobacion } from "./modeloComprobaciones";

export type RevisionDeLaCampana = {
  revision: RevisionTelefonica | null;
  fase: "leyendo" | "lista" | "error";
  /** Lo que falta va primero; dentro de cada grupo se conserva el orden de la campaña. */
  puntos: Comprobacion[];
  faltan: number;
  /** Ya se leyeron los casos y el guion: solo entonces se puede dar por lista. */
  completa: boolean;
  reintentar: () => void;
  /** `null` si no hay nada por entregar, si todavía no se entregó la base o mientras se lee. */
  sinEntregar: CambiosSinEntregar | null;
  /** Vacía sin base o mientras se lee. */
  primeras: readonly FilaDelLibro[];
};

const SIN_FILAS: readonly FilaDelLibro[] = [];

export function useRevisionDeLaCampana(config: ConfigTelefonica | null, lectura: string, estudioDeLaFicha?: string): RevisionDeLaCampana {
  const [revision, setRevision] = useState<RevisionTelefonica | null>(null);
  const [guion, setGuion] = useState<GuionTelefonico | null>(null);
  const [fase, setFase] = useState<RevisionDeLaCampana["fase"]>("leyendo");
  const [intento, setIntento] = useState(0);
  const id = config?.campaign_id ?? "";
  useEffect(() => {
    if (!config) return undefined;
    const ctl = new AbortController();
    setFase("leyendo");
    apiRevisionTelefonica(config.campaign_id, ctl.signal)
      .then((r) => { setRevision(r); setFase("lista"); })
      .catch(() => { if (!ctl.signal.aborted) { setRevision(null); setFase("error"); } });
    return () => ctl.abort();
  }, [config, lectura, intento]);
  useEffect(() => {
    if (!id) return undefined;
    let vigente = true;
    // Mientras no llega, la revisión no tiene su fila ni se da por completa.
    apiGuionTelefonico(id).then((g) => { if (vigente) setGuion(g); }).catch(() => undefined);
    return () => { vigente = false; };
  }, [id, lectura, intento]);
  const reintentar = useCallback(() => setIntento((n) => n + 1), []);
  const puntos = config ? [
    ...comprobacionesTelefonicas(config),
    ...(guion ? [comprobacionDelGuion(guion, estudioDeLaFicha)] : []),
    ...(revision ? comprobacionesDeCasos(revision) : []),
  ].sort((a, b) => Number(a.ok) - Number(b.ok)) : [];
  return {
    revision, fase, puntos, reintentar,
    faltan: puntos.filter((p) => !p.ok).length,
    completa: Boolean(guion) && Boolean(revision),
    sinEntregar: revision?.sinEntregar?.total ? revision.sinEntregar : null,
    primeras: revision?.primeras ?? SIN_FILAS,
  };
}
