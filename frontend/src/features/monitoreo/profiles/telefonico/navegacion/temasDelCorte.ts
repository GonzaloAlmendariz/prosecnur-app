// Lo que el corte de este modo deja abierto. Lo carga `cargarTemas.ts`: el núcleo no importa un perfil.
import { esEnvioCorto } from "../control/respuestasModel";
import { discrepanciasDelCorte } from "./barraTelefonica";
import { filasDeBloque } from "./bloques";
import { conteo, type LecturaDeTemas, type TemaDelCorte } from "../../../salidas/estandar/temasDelCorte/temasModelo";

const sinEspacios = (valor: unknown) => String(valor ?? "").trim().toLowerCase();

export function temasTelefonicos({ consultas }: LecturaDeTemas): TemaDelCorte[] {
  const reports = consultas?.dashboard?.acreditacion_reports ?? null;
  const temas: TemaDelCorte[] = [];
  const discrepancias = discrepanciasDelCorte(reports);
  if (discrepancias) {
    temas.push({ clave: "discrepancias", rotulo: "Diferencias entre la plataforma y la hoja", cifra: conteo(discrepancias, "caso", "casos"), destino: { seccion: "control", pestana: "discrepancias" } });
  }
  // Entrar a una ronda no es estar supervisada: cuenta la que ya tiene un resultado o un control registrado.
  const yaSupervisados = new Set(filasDeBloque(reports, ["supervision_casos"])
    .filter((caso) => sinEspacios(caso.Resultado) || sinEspacios(caso["Status supervisión"]) || Number(caso.Controles) > 0)
    .map((caso) => sinEspacios(caso.CodPulso)));
  const cortas = filasDeBloque(reports, ["control_tiempo_kobo", "tiempos_kobo", "validacion_tiempos"])
    .filter((fila) => esEnvioCorto(fila) && !yaSupervisados.has(sinEspacios(fila.CodPulso))).length;
  if (cortas) {
    temas.push({ clave: "cortas", rotulo: "Entrevistas cortas sin supervisar", cifra: conteo(cortas, "entrevista", "entrevistas"), destino: { seccion: "control", pestana: "supervision" } });
  }
  return temas;
}
