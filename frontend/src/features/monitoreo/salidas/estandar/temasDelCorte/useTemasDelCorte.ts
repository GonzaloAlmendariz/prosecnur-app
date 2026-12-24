import { useCallback, useEffect, useState } from "react";
import { apiMonitoreoState } from "../../../../../api/client";
import type { MonitoreoReportScope } from "../../../profiles/types";
import { avisarConDeshacer } from "../../../../../components/avisoConDeshacer";
import { apiMarcarTemaRevisado, apiTemasRevisados, type ClaveDeTema } from "../../../../../api/monitoreoTemasRevisados";
import { temasDelCorte } from "./cargarTemas";
import type { FamiliaConTemas, TemaDelCorte } from "./temasModelo";

/** Los cortes que trae cada modo para contar sus temas: los mismos que piden sus vistas, así salen del caché. */
const CORTES: Record<FamiliaConTemas, { consultas?: MonitoreoReportScope; avance?: MonitoreoReportScope }> = {
  telefonico: { consultas: "phone_summary" },
  acreditacion: { consultas: "queries_summary", avance: "advance_summary" },
  territorial: { consultas: "queries_summary", avance: "advance_summary" },
  aulas: { avance: "advance_summary" },
};

export type EstadoDeTemas = {
  /** `null` mientras se cuentan. */
  temas: TemaDelCorte[] | null;
  revisados: string[];
  /** No se pudieron leer: se dice, y nunca se muestra como "0 temas". */
  error: string;
  reintentar: () => void;
  marcar: (clave: ClaveDeTema, revisado: boolean) => Promise<void>;
};

/** Los temas abiertos de un corte y cuáles se marcaron ya. Con otro corte (`corteId`) se vuelve a contar. */
export function useTemasDelCorte(familia: FamiliaConTemas, corteId: string): EstadoDeTemas {
  const [temas, setTemas] = useState<TemaDelCorte[] | null>(null);
  const [revisados, setRevisados] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [intento, setIntento] = useState(0);
  useEffect(() => {
    if (!corteId) return undefined;
    let vigente = true;
    setTemas(null);
    setError("");
    const leer = (scope: MonitoreoReportScope | undefined) => (scope ? apiMonitoreoState({ includeReports: true, reportScope: scope }) : Promise.resolve(null));
    const { consultas, avance } = CORTES[familia];
    Promise.all([
      leer(consultas),
      leer(avance),
      apiTemasRevisados(),
    ]).then(async ([porConsultas, porAvance, yaRevisados]) => {
      const contados = await temasDelCorte(familia, { consultas: porConsultas, avance: porAvance });
      if (!vigente) return;
      setTemas(contados);
      setRevisados(yaRevisados);
    }).catch((causa: unknown) => {
      if (vigente) setError(causa instanceof Error ? causa.message : String(causa));
    });
    return () => { vigente = false; };
  }, [familia, corteId, intento]);
  const marcar = useCallback(async (clave: ClaveDeTema, revisado: boolean) => {
    try {
      setRevisados(await apiMarcarTemaRevisado(clave, revisado));
      const rotulo = temas?.find((tema) => tema.clave === clave)?.rotulo ?? "Tema";
      avisarConDeshacer(`${rotulo}: ${revisado ? "revisado" : "por revisar"}`, async () => setRevisados(await apiMarcarTemaRevisado(clave, !revisado)));
    } catch (causa) {
      setError(causa instanceof Error ? causa.message : String(causa));
    }
  }, [temas]);
  return { temas, revisados, error, reintentar: () => setIntento((n) => n + 1), marcar };
}
