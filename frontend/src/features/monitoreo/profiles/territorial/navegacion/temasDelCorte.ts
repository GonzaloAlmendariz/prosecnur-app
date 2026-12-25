// Lo que el corte de este modo deja abierto. Lo carga `cargarTemas.ts`: el núcleo no importa un perfil.
import { normalizeTerritorialCuotasCabecera } from "../../../../../api/client";
import { casosEnObservacion } from "../control/bandejaModel";
import { conteo, type LecturaDeTemas, type TemaDelCorte } from "../../../salidas/estandar/temasDelCorte/temasModelo";

export function temasTerritoriales({ consultas, avance }: LecturaDeTemas): TemaDelCorte[] {
  const temas: TemaDelCorte[] = [];
  const observacion = casosEnObservacion(consultas?.dashboard?.territorial_reports) ?? 0;
  if (observacion > 0) temas.push({ clave: "observacion", rotulo: "Casos en observación", cifra: conteo(observacion, "caso", "casos"), destino: { seccion: "control", pestana: "bandeja" } });
  const sinCelda = normalizeTerritorialCuotasCabecera(avance?.dashboard?.territorial_reports?.advance?.cuotas_cabecera)?.sinCelda ?? 0;
  if (sinCelda > 0) temas.push({ clave: "sin-celda", rotulo: "Encuestas sin celda asignada", cifra: conteo(sinCelda, "encuesta", "encuestas"), destino: { seccion: "insumos", pestana: "mapeo" } });
  return temas;
}
