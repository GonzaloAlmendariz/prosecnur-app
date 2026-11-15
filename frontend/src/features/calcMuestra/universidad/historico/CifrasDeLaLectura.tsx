/**
 * Meta y logrado del estudio elegido (motor 4e4a7fdfc), arriba de su lectura.
 * Cuatro cifras con su base en la nota y, si el estudio trae cuotas por
 * facultad, la meta de cada facultad. Esa tabla no va junto al rendimiento por
 * facultad: la meta cuenta las logradas según la cuota, no las aulas aplicadas.
 */
import type { CalcMuestraHistorico, CalcMuestraHistoricoEstudio } from "../../../../api/calcMuestraHistorico";
import { CifrasEnTarjeta, type CifraEnTarjeta } from "../../../../components/CifrasEnTarjeta";
import { PulsoTable, type PulsoTableColumna } from "../../../../components/PulsoTable";
import { avisoAulasSinObservar, cifrasDeLectura, metaPorFacultad } from "./historicoModel";

type FilaMeta = ReturnType<typeof metaPorFacultad>[number];

const COLUMNAS_META: PulsoTableColumna<FilaMeta>[] = [
  { id: "facultad", encabezado: "Facultad", ancho: 280, celda: (f) => f.facultad, valor: (f) => f.facultad },
  { id: "meta", encabezado: "Meta de la facultad", ancho: 200, tipo: "cifra", celda: (f) => f.meta },
  { id: "logradas", encabezado: "Logradas en la facultad (según su cuota)", ancho: 280, tipo: "cifra", celda: (f) => f.logradas },
];

export function CifrasDeLaLectura({
  estudio,
  historico,
}: {
  estudio: CalcMuestraHistoricoEstudio;
  historico: CalcMuestraHistorico;
}) {
  const bases = estudio.lectura.bases ?? {};
  const baseDe: Record<string, string | undefined> = {
    meta: bases.meta,
    logrado: bases.logrado,
    diferencia: bases.diferencia_meta,
    cumplimiento: bases.cumplimiento,
  };
  const cifras: CifraEnTarjeta[] = cifrasDeLectura(estudio).map((c) => ({
    id: c.id,
    rotulo: c.rotulo,
    valor: c.sinDato ? <span className="cmv2-histv-sin-dato">{c.valor}</span> : c.valor,
    nota: c.nota ?? baseDe[c.id],
    tono: c.id === "cumplimiento" && !c.sinDato && (estudio.lectura.cumplimiento ?? 0) < 1 ? "aviso" : undefined,
  }));
  const aviso = avisoAulasSinObservar(estudio);
  const porFacultad = metaPorFacultad(historico, estudio.id);

  return (
    <div className="cmv2-histv-meta" data-qa-geometry-member>
      <CifrasEnTarjeta cifras={cifras} grupo="calc-muestra/historico-meta" />
      {aviso ? <p className="cmv2-histv-aviso" role="status">{aviso}</p> : null}
      {porFacultad.length > 0 ? (
        <div className="cmv2-histv-tabla-wrap" data-qa-geometry-capacity="owned">
          <PulsoTable<FilaMeta>
            columnas={COLUMNAS_META}
            filas={porFacultad}
            idDeFila={(f) => f.facultad}
            ariaLabel="Meta por facultad"
            densidad="compacta"
          />
        </div>
      ) : null}
    </div>
  );
}
