// Prueba de horarios > Resultados por recordatorio (medición de envíos): por
// brazo, la tasa de completas a 24 horas del envío (cifra grande) y a 2 horas
// (secundaria), cada una con "k de n"; la diferencia en puntos a favor de la hora
// con mayor tasa, su intervalo del 95 %, el valor p y el ajustado por Holm, como
// en el informe PDF. La tabla por público va plegada y los públicos fuera de la
// comparación, con su motivo.
//
// Las cifras y las frases las calcula el backend; aquí sólo se escriben.

import type { FilaDeComparacion } from "../../../api/mailSeguimiento";
import type { EfectoDeRecordatorio, FilaMedida, ResultadoDeRecordatorio } from "../../../api/mailMedicion";
import { formatoConteo } from "../../../lib/formatoNumero";
import { avisoDeVentana, kDeN, ladoMayor, nombreDeBrazo, pildoraDeEfecto, textoAFavor, textoIntervalo, textoP } from "./modeloMedicion";
import { formatoPct } from "./modeloSeguimiento";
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

/** La línea de la prueba: intervalo, p, p ajustado y la diferencia mínima detectable. */
export function lineaDePrueba(e: EfectoDeRecordatorio | null | undefined): string {
  if (!e) return "";
  const m = ladoMayor(e);
  const partes = [
    textoIntervalo(m.li, m.ls),
    textoP(e.p, e.p_holm),
    e.dmd != null ? `diferencia mínima detectable: ${e.dmd.toFixed(2)} puntos` : "",
  ].filter(Boolean);
  return partes.length ? `${partes.join("; ")}.` : "";
}

/** "A 2 horas: 0.15 puntos a favor de 8:00 p. m.; p = 0.13." */
export function lineaDeDosHoras(e: EfectoDeRecordatorio | null | undefined): string {
  if (!e || e.dif == null) return "";
  const m = ladoMayor(e);
  return `A 2 horas: ${(m.puntos ?? 0).toFixed(2)} puntos a favor de ${m.alta}; ${textoP(e.p)}.`;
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

export function TarjetaDeRecordatorio({ r, efecto = null, efecto2h = null }: {
  r: ResultadoDeRecordatorio;
  efecto?: EfectoDeRecordatorio | null;
  efecto2h?: EfectoDeRecordatorio | null;
}) {
  const v24 = r.ventanas.h24;
  const v2 = r.ventanas.h2;
  const t = v24.total;
  const t2 = v2.total;
  const nombreA = nombreDeBrazo(r.brazoA, r.horaA, 0);
  const nombreB = nombreDeBrazo(r.brazoB, r.horaB, 1);
  const titulo = `${r.etiqueta}${r.fecha ? `, ${r.fecha}` : ""}`;
  const veredicto = pildoraDeEfecto(efecto);
  const mayor = efecto ? ladoMayor(efecto) : null;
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
              <dd>{mayor?.puntos != null ? `${mayor.puntos.toFixed(2)} puntos` : "Sin datos"}</dd>
              {efecto ? <small>{textoAFavor(efecto)}</small> : null}
            </div>
          </dl>
          {lineaDePrueba(efecto) ? <p className="rec-seg-lectura">{lineaDePrueba(efecto)}</p> : null}
          {lineaDeDosHoras(efecto2h) ? <p className="rec-seg-nota">{lineaDeDosHoras(efecto2h)}</p> : null}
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
