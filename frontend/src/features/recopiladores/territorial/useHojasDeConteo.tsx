// Territorial por cuotas › impresión de las hojas de conteo: las pendientes en el corte de Monitoreo, con lo logrado y
// lo que falta por perfil, o todas con la cuota completa. Antes del campo, o sin avance por cuota, queda solo "todas".
// Cada vista coloca los botones donde le corresponde; el corte y el archivo generado van debajo.

import { useEffect, useState, type ReactNode } from "react";

import { apiMaterialTerritorialPapel } from "../../../api/materialTerritorial";
import { apiConteoPendiente, type ConteoPendiente } from "../../../api/materialTerritorialPendientes";
import { Alert } from "../../../components/Alert";
import { ContenedorEntregable } from "../../../components/entregables/ContenedorEntregable";
import { useGeneracion } from "../../../components/entregables/useGeneracion";
import { PulsoButton } from "../../../components/PulsoButton";
import { Printer } from "../../../vendor/lucide-react";
import { MODULO_MATERIAL } from "../entregas/modeloEntrega";
import { corteAnterior, notaDelCorte, rotuloDePendientes } from "./modeloConteoPendiente";
import "./cuotasDeclaradas.css";

const SIN_PENDIENTES: readonly string[] = [];

type Opciones = {
  campaignId: string;
  bloqueada: boolean;
  /** El botón que imprime todas cuando no hay hojas pendientes que ofrecer. */
  rotuloTodas: ReactNode;
  /** El de todas junto al de pendientes. */
  rotuloTodasCorto: string;
  varianteTodas?: "primary" | "secondary";
  dimColumnas?: string;
  tamano?: "sm" | "md";
};

export function useHojasDeConteo({ campaignId, bloqueada, rotuloTodas, rotuloTodasCorto, varianteTodas = "secondary", dimColumnas, tamano = "sm" }: Opciones) {
  const [avance, setAvance] = useState<ConteoPendiente | null>(null);
  const generacion = useGeneracion({ titulo: "Hojas de conteo", modulo: MODULO_MATERIAL, formato: "pdf", articulo: "las" });
  const generando = generacion.estado.fase === "en_curso";

  useEffect(() => {
    setAvance(null);
    if (bloqueada) return undefined;
    const corta = new AbortController();
    // Sin esta lectura quedan las hojas de siempre, que no dependen de Monitoreo.
    apiConteoPendiente(campaignId, corta.signal).then((a) => { if (!corta.signal.aborted) setAvance(a); }).catch(() => undefined);
    return () => corta.abort();
  }, [campaignId, bloqueada]);

  const imprimir = (alcance: "todas" | "pendientes") => {
    void generacion.ejecutar(
      () => apiMaterialTerritorialPapel(campaignId, "conteo", { alcance, ...(dimColumnas ? { dim_columnas: dimColumnas } : {}) }),
      { titulo: alcance === "pendientes" ? "Hojas de conteo pendientes" : "Hojas de conteo" },
    );
  };
  const hay = avance?.disponible && avance.pendientes.length > 0 ? avance : null;
  const viejo = hay ? corteAnterior(hay.corte) : false;

  return {
    generando,
    pendientes: hay?.pendientes ?? SIN_PENDIENTES,
    botones: hay ? (
      <span className="rec-terr-conteo-botones">
        <PulsoButton variant="ghost" size={tamano} disabled={bloqueada || generando} onClick={() => imprimir("todas")} ayuda="Con la cuota completa, sin lo logrado">
          {rotuloTodasCorto}
        </PulsoButton>
        <PulsoButton variant="primary" size={tamano} disabled={bloqueada || generando} onClick={() => imprimir("pendientes")}>
          <Printer size={14} aria-hidden /> {rotuloDePendientes(hay)}
        </PulsoButton>
      </span>
    ) : (
      <PulsoButton variant={varianteTodas} size={tamano} disabled={bloqueada || generando} onClick={() => imprimir("todas")}>
        <Printer size={14} aria-hidden /> {rotuloTodas}
      </PulsoButton>
    ),
    detalle: (
      <>
        {!avance?.disponible ? null : viejo ? <Alert kind="warn">{notaDelCorte(avance)}</Alert> : <p className="rec-terr-nota">{notaDelCorte(avance)}</p>}
        <ContenedorEntregable estado={generacion.estado} forma="bloque" onCerrar={generacion.cerrar} />
      </>
    ),
  };
}
