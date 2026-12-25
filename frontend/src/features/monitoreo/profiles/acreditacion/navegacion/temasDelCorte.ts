// Lo que el corte de este modo deja abierto. Lo carga `cargarTemas.ts`: el núcleo no importa un perfil.
import type { MonitoreoGoal } from "../../../../../api/client";
import { formatoConteo } from "../../../../../lib/formatoNumero";
import { normalizeInternalQueries } from "../../../internalQueries";
import { tieneMeta } from "../avance/avanceModelo";
import { casosDelCorte } from "../control/casos/tiposDeCaso";
import { avanceDeReports } from "./resumenDelCorte";
import { conteo, type LecturaDeTemas, type TemaDelCorte } from "../../../salidas/estandar/temasDelCorte/temasModelo";

export function temasDeAcreditacion({ consultas, avance }: LecturaDeTemas): TemaDelCorte[] {
  const temas: TemaDelCorte[] = [];
  const internas = consultas?.dashboard?.acreditacion_reports?.internal_queries;
  const esperan = internas ? casosDelCorte(normalizeInternalQueries(internas).issues).esperan : 0;
  if (esperan > 0) temas.push({ clave: "por-resolver", rotulo: "Casos por resolver", cifra: conteo(esperan, "caso", "casos"), destino: { seccion: "control", pestana: "resolver" } });
  const metas = (avance?.config?.goals ?? []) as MonitoreoGoal[];
  const conMeta = (avanceDeReports(avance?.dashboard?.acreditacion_reports ?? null, metas)?.tarjetas ?? []).filter(tieneMeta);
  const bajo = conMeta.filter((tarjeta) => tarjeta.effective < (tarjeta.meta ?? 0)).length;
  if (bajo > 0) temas.push({ clave: "metas", rotulo: "Públicos bajo su mínimo", cifra: `${formatoConteo(bajo)} de ${formatoConteo(conMeta.length)}`, destino: { seccion: "avance", pestana: "resumen" } });
  return temas;
}
