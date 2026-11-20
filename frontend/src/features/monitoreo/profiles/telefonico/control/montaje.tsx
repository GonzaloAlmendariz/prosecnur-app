import { useMemo } from "react";
import { rotuloDelSegmento } from "../segmentoDeCuotas";
import type { MonitoreoAcreditacionReports, MonitoreoState } from "../../../../../api/client";
import { segmentoDeCuotas } from "../avance/ritmoModel";
import { Barrido } from "./Barrido";
import { construirBarrido, type CuotaDeBarrido } from "./barridoModel";
import { NoBarridos } from "./NoBarridos";
import { criteriosDesdeFiltro } from "../../../filtroEfectiva/criterios";
import { Respuestas, type PasoDeLaCadena, type ReglaQueCuenta } from "./Respuestas";
import { construirRespuestas, mermaDeRepetidos } from "./respuestasModel";
import { formatoConteo } from "../../../../../lib/formatoNumero";
import { DETALLE_DE_EFECTIVAS, PASO_DE_EFECTIVAS } from "../vocabularioDeEfectivas";

/** Segmento de cuota del corte (Sede, Actor…), como en Avance › Cuotas. */
export function segmentoDelCorte(reports: MonitoreoAcreditacionReports | null | undefined) {
  return segmentoDeCuotas(reports);
}

/**
 * Control › Barrido montado sobre el corte y el vocabulario del proyecto. Su
 * sub-vista «No barridos» (`panel=no-barridos`) se monta aquí también: la
 * página llega con la vista interna y no crece por ella.
 */
export function BarridoDeLaHoja({
  reports,
  state,
  cuotas,
  vista = "resumen",
}: {
  reports: MonitoreoAcreditacionReports;
  state: MonitoreoState | null | undefined;
  cuotas: readonly CuotaDeBarrido[];
  vista?: string;
}) {
  const reglas = state?.config?.operational_model?.state_rules;
  const modelo = useMemo(
    () => construirBarrido({ reports, reglas: reglas ?? [], cuotas }),
    [reports, reglas, cuotas],
  );
  if (vista === "no-barridos") return <NoBarridos reports={reports} state={state} />;
  return <Barrido modelo={modelo} segmento={rotuloDelSegmento(segmentoDelCorte(reports))} />;
}

function plural(cantidad: number, uno: string, varios: string) {
  return `${formatoConteo(cantidad)} ${cantidad === 1 ? uno : varios}`;
}

/** Control › Respuestas sobre el corte y el filtro de efectiva del proyecto. */
export function RespuestasDelCorte({
  reports,
  state,
}: {
  reports: MonitoreoAcreditacionReports;
  state: MonitoreoState | null | undefined;
}) {
  const segmento = segmentoDelCorte(reports);
  const modelo = useMemo(() => construirRespuestas({ reports, segmento }), [reports, segmento]);
  const filtro = state?.config?.monitoreo_profile?.platform_effective_filter;
  const criterios = useMemo(() => criteriosDesdeFiltro(filtro), [filtro]);
  const fuentesKobo = new Set((state?.sources ?? []).filter((fuente) => fuente.enabled && fuente.kind === "kobo").map((fuente) => fuente.id));
  const encuestas = Object.values(state?.source_metadata?.surveys ?? {}).filter((encuesta) => fuentesKobo.has(encuesta.source_id));
  const recibidas = encuestas.reduce((suma, encuesta) => suma + (Number(encuesta.response_count) || 0), 0);
  const textoDeCriterios = criterios.map((criterio) => `${criterio.label || criterio.variable}: ${criterio.value_label || criterio.values.join(" o ")}`);

  const cadena: PasoDeLaCadena[] = [
    ...(recibidas ? [{ nombre: PASO_DE_EFECTIVAS.recibidos, valor: recibidas, detalle: encuestas.map((e) => e.title || e.label || "").filter(Boolean).join(" y ") }] : []),
    {
      nombre: PASO_DE_EFECTIVAS.validos,
      valor: modelo.envios.length,
      detalle: textoDeCriterios.join(" y ") || "Filtro de efectiva sin declarar",
      merma: recibidas > modelo.envios.length ? `${plural(recibidas - modelo.envios.length, "queda fuera", "quedan fuera")} del filtro o son de prueba` : undefined,
    },
    {
      nombre: PASO_DE_EFECTIVAS.unicos,
      valor: modelo.unicas,
      detalle: DETALLE_DE_EFECTIVAS.unicos,
      merma: mermaDeRepetidos(modelo),
    },
    {
      nombre: PASO_DE_EFECTIVAS.efectivas,
      valor: modelo.efectivas,
      detalle: DETALLE_DE_EFECTIVAS.efectivas,
      merma: modelo.fueraDeBase ? `${plural(modelo.fueraDeBase, "código", "códigos")} fuera de la base` : undefined,
    },
  ];
  const reglas: ReglaQueCuenta[] = [
    ...textoDeCriterios.map((texto) => ({ texto, tipo: "filtro" as const })),
    { texto: DETALLE_DE_EFECTIVAS.unicos, tipo: "regla" },
    { texto: "Con caso en la base", tipo: "regla" },
    { texto: "Cortas, bajo el umbral del estudio", tipo: "aviso" },
  ];
  return <Respuestas modelo={modelo} cadena={cadena} reglas={reglas} segmento={rotuloDelSegmento(segmento)} />;
}
