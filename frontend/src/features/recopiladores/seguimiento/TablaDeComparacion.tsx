// Comparación A contra B por público, más el total: la tasa de cada brazo en
// grande con "x de n" subordinado y la diferencia en puntos con su intervalo
// dibujado (barra con el cero marcado; el punto toma el color del brazo cuando el
// intervalo no incluye el cero). Sin rótulos de veredicto: la evidencia va en cifras. La usan la prueba de horarios (grupo A contra grupo B)
// y el correo personal (correo personal contra control).

import type { CSSProperties } from "react";

import type { FilaDeComparacion } from "../../../api/mailSeguimiento";
import { PulsoTable, type PulsoTableColumna } from "../../../components/PulsoTable";
import { formatoConteo } from "../../../lib/formatoNumero";
import { diferenciaConIntervalo, formatoPct, formatoPuntos, tasaConBase } from "./modeloSeguimiento";
import { escalaDeIntervalos, posicionEnEscala } from "./modeloTablero";

type Props = {
  filas: readonly FilaDeComparacion[];
  total: FilaDeComparacion | null;
  nombreA: string;
  nombreB: string;
  ariaLabel: string;
  /** Rótulo de la columna de la diferencia, que nombra el orden de la resta. */
  rotuloDiferencia: string;
  /** Prueba de horarios: la hora de cada grupo en ese público (los de oficina tienen otra). */
  conHoras?: boolean;
};

type Fila = FilaDeComparacion & { esTotal: boolean };

function Tasa({ x, n, pct, brazo }: { x: number; n: number; pct: number | null; brazo: "a" | "b" }) {
  return (
    <span className={`rec-seg-tasa is-${brazo}`}>
      <b>{formatoPct(pct ?? (n > 0 ? (100 * x) / n : null))}</b>
      <small>{formatoConteo(x)} de {formatoConteo(n)}</small>
    </span>
  );
}

/** El intervalo de la diferencia en una escala simétrica: el cero al medio. */
export function IntervaloDibujado({ fila, escala }: { fila: Pick<FilaDeComparacion, "dif_pp" | "dif_li" | "dif_ls" | "veredicto">; escala: number }) {
  if (fila.dif_pp == null) return null;
  const li = posicionEnEscala(fila.dif_li ?? fila.dif_pp, escala);
  const ls = posicionEnEscala(fila.dif_ls ?? fila.dif_pp, escala);
  const punto = posicionEnEscala(fila.dif_pp, escala);
  const ganador = fila.veredicto === "A" ? "a" : fila.veredicto === "B" ? "b" : "neutro";
  return (
    <span className="rec-seg-intervalo" role="img" aria-label={`Diferencia ${diferenciaConIntervalo(fila)}`}>
      <span className="rec-seg-intervalo-cero" />
      <span className="rec-seg-intervalo-tramo" style={{ left: `${li}%`, width: `${Math.max(ls - li, 0.5)}%` } as CSSProperties} />
      <span className={`rec-seg-intervalo-punto is-${ganador}`} style={{ left: `${punto}%` } as CSSProperties} />
    </span>
  );
}

export function TablaDeComparacion({ filas, total, nombreA, nombreB, ariaLabel, rotuloDiferencia, conHoras = false }: Props) {
  const todas: Fila[] = [
    ...filas.map((f) => ({ ...f, esTotal: false })),
    ...(total && filas.length > 1 ? [{ ...total, publico: "Total", esTotal: true }] : []),
  ];
  const escala = escalaDeIntervalos(todas);
  const columnas: PulsoTableColumna<Fila>[] = [
    { id: "publico", encabezado: "Público", ancho: 190, celda: (f) => (f.esTotal ? <b>{f.publico}</b> : f.publico) },
    ...(conHoras ? [{
      id: "horas", encabezado: "Horas (A y B)", ancho: 190,
      celda: (f: Fila) => (f.horaA && f.horaB ? `${f.horaA} y ${f.horaB}` : ""),
    }] : []),
    { id: "a", encabezado: nombreA, ancho: 155, tipo: "cifra", celda: (f) => <Tasa x={f.xA} n={f.nA} pct={f.pctA} brazo="a" />, valor: (f) => tasaConBase(f.xA, f.nA, f.pctA) },
    { id: "b", encabezado: nombreB, ancho: 155, tipo: "cifra", celda: (f) => <Tasa x={f.xB} n={f.nB} pct={f.pctB} brazo="b" />, valor: (f) => tasaConBase(f.xB, f.nB, f.pctB) },
    {
      // Sin la columna de veredicto, la diferencia toma su ancho: 800 px declarados en total.
      id: "dif", encabezado: rotuloDiferencia, ancho: 300,
      celda: (f) => (
        <span className="rec-seg-dif" title={diferenciaConIntervalo(f)}>
          <IntervaloDibujado fila={f} escala={escala} />
          <span className="rec-seg-dif-texto">
            <b>{formatoPuntos(f.dif_pp)}</b>
            {f.dif_li != null && f.dif_ls != null ? <small>{formatoPuntos(f.dif_li).replace(" puntos", "")} a {formatoPuntos(f.dif_ls).replace(" puntos", "")}</small> : null}
          </span>
        </span>
      ),
    },
  ];
  return (
    <PulsoTable
      ariaLabel={ariaLabel}
      columnas={columnas}
      filas={todas}
      idDeFila={(f) => (f.esTotal ? "__total__" : f.publico)}
      vacio="Sin públicos que comparar."
    />
  );
}
