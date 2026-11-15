/**
 * Meta y logrado del estudio elegido, arriba de su lectura: cuatro cifras con
 * una nota corta de su origen y, si el estudio trae cuotas por facultad, la
 * "Meta por facultad". Esa tabla no va junto al rendimiento por facultad: la
 * meta cuenta las logradas según la cuota, no las aulas aplicadas. Al final van
 * las cuotas sin pareja en el marco, para que la tabla sume la meta del estudio.
 */
import type { CalcMuestraHistorico, CalcMuestraHistoricoEstudio } from "../../../../api/calcMuestraHistorico";
import { CifrasEnTarjeta, type CifraEnTarjeta } from "../../../../components/CifrasEnTarjeta";
import { PulsoTable, type PulsoTableColumna } from "../../../../components/PulsoTable";
import { avisoAulasSinObservar, cifrasDeLectura, metaPorFacultad, type FilaMetaFacultad } from "./historicoModel";

const COLUMNAS_META: PulsoTableColumna<FilaMetaFacultad>[] = [
  {
    id: "facultad",
    encabezado: "Facultad",
    ancho: 320,
    celda: (f) => (
      <span className="cmv2-histv-estudio">
        <span className="cmv2-histv-nombre">{f.facultad}</span>
        {f.nota ? <small className="cmv2-histv-nota-fila">{f.nota}</small> : null}
      </span>
    ),
    valor: (f) => (f.nota ? `${f.facultad}: ${f.nota}` : f.facultad),
  },
  { id: "meta", encabezado: "Meta de la facultad", ancho: 160, tipo: "cifra", celda: (f) => f.meta },
  { id: "logradas", encabezado: "Logradas en la facultad (según su cuota)", ancho: 300, tipo: "cifra", celda: (f) => f.logradas },
];

export function CifrasDeLaLectura({
  estudio,
  historico,
}: {
  estudio: CalcMuestraHistoricoEstudio;
  historico: CalcMuestraHistorico;
}) {
  const cifras: CifraEnTarjeta[] = cifrasDeLectura(estudio).map((c) => ({
    id: c.id,
    rotulo: c.rotulo,
    valor: c.sinDato ? <span className="cmv2-histv-sin-dato">{c.valor}</span> : c.valor,
    nota: c.nota,
    tono: c.id === "cumplimiento" && !c.sinDato && (estudio.lectura.cumplimiento ?? 0) < 1 ? "aviso" : undefined,
  }));
  const aviso = avisoAulasSinObservar(estudio);
  const porFacultad = metaPorFacultad(historico, estudio.id);

  return (
    <div className="cmv2-histv-meta" data-qa-geometry-member>
      <CifrasEnTarjeta cifras={cifras} grupo="calc-muestra/historico-meta" />
      {aviso ? <p className="cmv2-histv-aviso" role="status">{aviso}</p> : null}
      {porFacultad.length > 0 ? (
        <section className="cmv2-histv-meta-facultad" aria-labelledby="cmv2-histv-meta-facultad-titulo">
          <h4 id="cmv2-histv-meta-facultad-titulo" className="cmv2-histv-subtitulo">Meta por facultad</h4>
          <div className="cmv2-histv-tabla-wrap" data-qa-geometry-capacity="owned">
            <PulsoTable<FilaMetaFacultad>
              columnas={COLUMNAS_META}
              filas={porFacultad}
              idDeFila={(f) => `${f.facultad}::${f.nota ?? ""}`}
              ariaLabel="Meta por facultad"
              densidad="compacta"
            />
          </div>
        </section>
      ) : null}
    </div>
  );
}
