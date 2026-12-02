// "Avance por segmento" en la acción del PDF de avance de acreditación: de qué
// públicos van los cortes de Avance › Por segmento, como sección adicional del
// PDF, y el mismo informe en Excel. Los cortes se eligen en esa pestaña; aquí
// solo se decide cuáles salen.

import { useEffect, useMemo, useState } from "react";

import { apiMonitoreoSegmentos, apiMonitoreoSegmentosExcel, type SegmentosEstado } from "../../../../../api/monitoreoSegmentos";
import { PulsoButton } from "../../../../../components/PulsoButton";
import { PulsoSwitch } from "../../../../../components/PulsoSwitch";
import { formatoConteo } from "../../../../../lib/formatoNumero";
import { Download } from "../../../../../vendor/lucide-react";
import { EntregaEnBloque } from "../../../entregas/EntregaEnBloque";
import { useEntrega } from "../../../entregas/useEntrega";

export type PublicoConCortes = { actor: string; cortes: number };

/** Públicos que tienen al menos un corte calculable, en el orden en que llegan. */
export function publicosConCortes(estado: Pick<SegmentosEstado, "cortes"> | null): PublicoConCortes[] {
  const out: PublicoConCortes[] = [];
  for (const corte of estado?.cortes ?? []) {
    if (corte.aviso) continue;
    const hit = out.find((item) => item.actor === corte.actor);
    if (hit) hit.cortes += 1;
    else out.push({ actor: corte.actor, cortes: 1 });
  }
  return out;
}

/** Avisos de los cortes que no tienen tabla y por eso no entran al PDF ni al Excel. */
export function cortesFueraDelInforme(estado: Pick<SegmentosEstado, "cortes"> | null): string[] {
  return (estado?.cortes ?? []).flatMap((corte) => (corte.aviso ? [corte.aviso] : []));
}

/** Lee los cortes del estudio y guarda qué públicos van al PDF. */
export function useSegmentosDelPdf(activo: boolean) {
  const [estado, setEstado] = useState<SegmentosEstado | null>(null);
  const [elegidos, setElegidos] = useState<string[]>([]);
  useEffect(() => {
    if (!activo) return;
    let vivo = true;
    apiMonitoreoSegmentos().then((siguiente) => { if (vivo) setEstado(siguiente); }).catch(() => { if (vivo) setEstado(null); });
    return () => { vivo = false; };
  }, [activo]);
  const publicos = useMemo(() => publicosConCortes(estado), [estado]);
  const fuera = useMemo(() => cortesFueraDelInforme(estado), [estado]);
  const vigentes = elegidos.filter((actor) => publicos.some((item) => item.actor === actor));
  const alternar = (actor: string) => setElegidos((actual) => (actual.includes(actor) ? actual.filter((item) => item !== actor) : [...actual, actor]));
  return { publicos, fuera, elegidos: vigentes, alternar, leido: estado !== null };
}

export function OpcionDeSegmentos({ segmentos, deshabilitado }: {
  segmentos: ReturnType<typeof useSegmentosDelPdf>;
  deshabilitado: boolean;
}) {
  const excel = useEntrega("Avance por segmento", { formato: "xlsx", articulo: "el" });
  if (!segmentos.leido) return null;
  const fuera = segmentos.fuera.map((aviso) => (
    <p key={aviso} className="mon-sal-acc-nota">Fuera del informe. {aviso}</p>
  ));
  if (!segmentos.publicos.length) {
    if (fuera.length) return <>{fuera}</>;
    return <p className="mon-sal-acc-nota">Sin cortes por segmento: se agregan en Avance › Por segmento.</p>;
  }
  return (
    <fieldset className="mon-sal-acc-segmentos">
      <legend>Avance por segmento</legend>
      <div className="mon-sal-acc-segmentos-lista">
        {segmentos.publicos.map((item) => (
          <PulsoSwitch
            key={item.actor}
            size="sm"
            checked={segmentos.elegidos.includes(item.actor)}
            onCheckedChange={() => segmentos.alternar(item.actor)}
            disabled={deshabilitado}
            label={`${item.actor} (${formatoConteo(item.cortes)} ${item.cortes === 1 ? "corte" : "cortes"})`}
          />
        ))}
      </div>
      {segmentos.elegidos.length ? (
        <div className="mon-sal-acc-botones">
          <PulsoButton
            variant="secondary"
            size="sm"
            disabled={deshabilitado || excel.enCurso}
            onClick={() => { void excel.ejecutar(() => apiMonitoreoSegmentosExcel(segmentos.elegidos)); }}
          >
            <Download size={14} aria-hidden="true" /> Excel por segmento
          </PulsoButton>
        </div>
      ) : null}
      {fuera}
      <EntregaEnBloque entrega={excel} />
    </fieldset>
  );
}
