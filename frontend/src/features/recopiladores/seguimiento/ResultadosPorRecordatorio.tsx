// Prueba de horarios > Resultados por recordatorio (medición de envíos): por
// brazo, el porcentaje que completó a 24 horas del envío (cifra grande) y a 2
// horas (secundaria), cada uno con "k de n"; la diferencia en puntos, la razón
// de odds con a favor de quién, el valor p y el método. La tabla por público va
// plegada y los públicos fuera de la comparación, con su motivo.
//
// Las cifras y las frases las calcula el backend; aquí sólo se escriben.

import type { FilaDeComparacion } from "../../../api/mailSeguimiento";
import type { FilaMedida, ResultadoDeRecordatorio, VentanaDeRecordatorio } from "../../../api/mailMedicion";
import { formatoConteo } from "../../../lib/formatoNumero";
import { avisoDeVentana, kDeN, nombreDeBrazo, textoOr, veredictoDeVentana } from "./modeloMedicion";
import { formatoPct, formatoPuntos } from "./modeloSeguimiento";
import { anchosComparados } from "./modeloTablero";
import { Chip } from "./piezas";
import { TablaDeComparacion } from "./TablaDeComparacion";

const plural = (n: number, a: string, b: string) => (n === 1 ? a : b);

/** Una fila medida en la forma de la tabla de comparación (sin intervalos de cada tasa). */
export function aFilaDeComparacion(f: FilaMedida, horaA = "", horaB = ""): FilaDeComparacion {
  return {
    ...f,
    pctA_li: null, pctA_ls: null, pctB_li: null, pctB_ls: null,
    horaA,
    horaB,
  };
}

/** La línea de la prueba: diferencia, razón de odds, valor p y método. */
export function lineaDePrueba(v: Pick<VentanaDeRecordatorio, "total" | "or" | "or_favor" | "p_txt" | "metodo_txt">): string {
  const partes = [
    v.total?.dif_pp != null ? `Diferencia: ${formatoPuntos(v.total.dif_pp)}` : "",
    textoOr(v.or, v.or_favor),
    v.p_txt,
  ].filter(Boolean);
  const linea = partes.join(", ");
  return [linea ? `${linea}.` : "", v.metodo_txt ? `Método: ${v.metodo_txt.replace(/\.$/, "")}.` : ""].filter(Boolean).join(" ");
}

function Brazo({ lado, nombre, h24, h2, ancho }: {
  lado: "a" | "b";
  nombre: string;
  h24: { pct: number | null; x: number; n: number };
  h2: { pct: number | null; x: number; n: number } | null;
  ancho: number;
}) {
  return (
    <div className={`rec-seg-brazo is-${lado}`}>
      <dt>{nombre}</dt>
      <dd>{formatoPct(h24.pct)}</dd>
      <small>{kDeN(h24.x, h24.n)} a 24 horas</small>
      {h2 ? <small>A 2 horas: {formatoPct(h2.pct)} ({kDeN(h2.x, h2.n)})</small> : null}
      <span className="rec-seg-brazo-pista" aria-hidden><span style={{ width: `${ancho}%` }} /></span>
    </div>
  );
}

export function TarjetaDeRecordatorio({ r }: { r: ResultadoDeRecordatorio }) {
  const v24 = r.ventanas.h24;
  const v2 = r.ventanas.h2;
  const t = v24.total;
  const t2 = v2.total;
  const nombreA = nombreDeBrazo(r.brazoA, r.horaA, 0);
  const nombreB = nombreDeBrazo(r.brazoB, r.horaB, 1);
  const titulo = `${r.etiqueta}${r.fecha ? `, ${r.fecha}` : ""}`;
  const veredicto = veredictoDeVentana(v24);
  const anchos = anchosComparados(t?.pctA ?? null, t?.pctB ?? null);
  const aviso = avisoDeVentana(r);
  const comparadas = [r.horaA && r.horaB ? `${r.horaA} frente a ${r.horaB}` : "", r.dia].filter(Boolean).join(", ");
  const d = r.descartados;
  const descartes = [
    d.en_ambos ? `${formatoConteo(d.en_ambos)} en los dos brazos` : "",
    d.completas_previas ? `${formatoConteo(d.completas_previas)} ya ${plural(d.completas_previas, "había completado", "habían completado")}` : "",
    d.fuera_de_la_prueba ? `${formatoConteo(d.fuera_de_la_prueba)} fuera de la prueba` : "",
  ].filter(Boolean);

  return (
    <section className="rec-seg-tarjeta rec-seg-ronda" aria-label={titulo} data-qa-geometry-group="material-campo/correo/seguimiento/horarios/recordatorio" data-qa-geometry-contract="intrinsic">
      <header className="rec-seg-cabeza">
        <h4 className="rec-seg-titulo">{titulo}</h4>
        <span className="rec-seg-acciones">
          {r.cruce ? <Chip>Grupos cruzados</Chip> : null}
          {r.comparable ? <span className={`rec-seg-veredicto is-${veredicto.tono} is-grande`}>{veredicto.texto}</span> : null}
        </span>
      </header>
      {comparadas ? <p className="rec-seg-nota">{comparadas}</p> : null}
      {aviso ? <p className="rec-seg-cruce" role="status">{aviso}</p> : null}
      {r.comparable && t ? (
        <>
          <dl className="rec-seg-ab">
            <Brazo lado="a" nombre={nombreA} h24={{ pct: t.pctA, x: t.xA, n: t.nA }} h2={t2 ? { pct: t2.pctA, x: t2.xA, n: t2.nA } : null} ancho={anchos.A} />
            <Brazo lado="b" nombre={nombreB} h24={{ pct: t.pctB, x: t.xB, n: t.nB }} h2={t2 ? { pct: t2.pctB, x: t2.xB, n: t2.nB } : null} ancho={anchos.B} />
            <div>
              <dt>Diferencia a 24 horas</dt>
              <dd>{formatoPuntos(t.dif_pp)}</dd>
              <small>{v24.p_txt}</small>
            </div>
          </dl>
          {lineaDePrueba(v24) ? <p className="rec-seg-lectura">{lineaDePrueba(v24)}</p> : null}
          {v24.publicos.length > 1 ? (
            <details className="rec-med-detalle">
              <summary>Por público ({formatoConteo(v24.publicos.length)})</summary>
              <TablaDeComparacion
                ariaLabel={`Comparación por público, ${r.etiqueta}`}
                filas={v24.publicos.map((f) => aFilaDeComparacion(f, r.horaA, r.horaB))}
                total={aFilaDeComparacion(t, r.horaA, r.horaB)}
                nombreA={nombreA}
                nombreB={nombreB}
                rotuloDiferencia="Diferencia a 24 horas"
              />
            </details>
          ) : null}
        </>
      ) : (
        <p className="rec-seg-nota">{r.motivo || "Este recordatorio no se puede comparar."}</p>
      )}
      {r.excluidos.length ? (
        <p className="rec-seg-nota">Fuera de la comparación: {r.excluidos.map((e) => `${e.publico} (${e.motivo})`).join("; ")}.</p>
      ) : null}
      {descartes.length ? <p className="rec-seg-nota">Personas que no cuentan: {descartes.join(", ")}.</p> : null}
    </section>
  );
}
