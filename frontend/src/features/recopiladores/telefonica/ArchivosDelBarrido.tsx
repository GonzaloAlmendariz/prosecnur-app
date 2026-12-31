// Telefónica › Salida a campo › Entrega al equipo: lo que se descarga o se imprime. La base de barrido con los casos, la
// plantilla vacía y las fichas de operador, cada una en su fila con lo que contiene y su acción. Antes estaban
// repartidas entre Libro de barrido, Operadores y Asignación.
//
// Contrato de Superficie: un Panel, miembro del grupo `material-campo/telefonica/salida/entrega` (intrinsic) del shell.

import type { ReactNode } from "react";

import {
  apiMaterialTelefonicaBaseBarrido,
  apiMaterialTelefonicaCambios,
  apiMaterialTelefonicaPlantilla,
  type ConfigTelefonica,
  type ResumenBaseDeBarrido,
} from "../../../api/materialTelefonica";
import type { CambiosSinEntregar } from "../../../api/materialTelefonicaCasos";
import { ContenedorEntregable } from "../../../components/entregables/ContenedorEntregable";
import { useGeneracion } from "../../../components/entregables/useGeneracion";
import { Panel } from "../../../components/Panel";
import { PulsoButton } from "../../../components/PulsoButton";
import { fechaCorta } from "../../../lib/formatoFecha";
import { formatoConteo } from "../../../lib/formatoNumero";
import { Download, FileSpreadsheet, Printer } from "../../../vendor/lucide-react";
import { useNombreOficial } from "../../home/useNombreOficial";
import { MODULO_MATERIAL } from "../entregas/modeloEntrega";
import { ImpresionDelGuion } from "../impreso/ImpresionDelGuion";
import { useFichasDeOperador } from "../impreso/useFichasDeOperador";
import { useAsignacionTelefonica } from "./AsignacionTelefonica";
import { textoBaseDeBarrido } from "./BaseDeBarrido";
import { textoSinEntregar } from "./modeloSinEntregar";

type Props = {
  config: ConfigTelefonica;
  campaignId: string;
  resumen: ResumenBaseDeBarrido | null;
  /** Lo que cambió desde la última entrega; `null` si no hay nada por entregar. */
  sinEntregar: CambiosSinEntregar | null;
  /** La base descargada deja su reparto en uso: la campaña se relee. */
  onCambio: () => void;
};

export function ArchivosDelBarrido({ config, campaignId, resumen, sinEntregar, onCambio }: Props) {
  const cambios = useGeneracion({ titulo: "Cambios de la base", modulo: MODULO_MATERIAL, formato: "xlsx", articulo: "los" });
  const base = useGeneracion({ titulo: "Base de barrido", modulo: MODULO_MATERIAL, formato: "xlsx", articulo: "la" });
  const plantilla = useGeneracion({ titulo: "Plantilla vacía", modulo: MODULO_MATERIAL, formato: "xlsx", articulo: "la" });
  const fichas = useFichasDeOperador(campaignId);
  const estudio = useNombreOficial()?.trim() ?? "";
  const { datos, error } = useAsignacionTelefonica(campaignId, config.revision);
  const reparto = datos?.reparto ?? null;
  const conCasos = (reparto?.disponible ? reparto.por_operador : []).filter((p) => p.total > 0);
  const cuotas = reparto?.cuotas.map((q) => q.valor) ?? [];
  const filas = config.muestra + config.backup;
  return (
    <Panel
      className="rec-tel-tarjeta rec-tel-archivos"
      data-entra="sube"
      data-qa-geometry-member
      title={<><FileSpreadsheet size={16} aria-hidden /> Archivos e impresos</>}
    >
      <ul className="rec-tel-archivos-lista">
        {sinEntregar ? (
          <Fila titulo={`Cambios desde el ${fechaCorta(sinEntregar.desde)}`} detalle={`${textoSinEntregar(sinEntregar)}. Se pasan a la hoja del equipo sin borrar lo anotado`}>
            <PulsoButton variant="primary" size="sm" aria-label="Descargar los cambios" disabled={cambios.estado.fase === "en_curso"}
              ayuda="Después de descargarlo, estos cambios cuentan como entregados."
              onClick={() => { void cambios.ejecutar(() => apiMaterialTelefonicaCambios(campaignId)).then(onCambio); }}>
              <Download size={14} aria-hidden /> Descargar Excel
            </PulsoButton>
          </Fila>
        ) : null}
        <Fila titulo="Base de barrido" detalle={!resumen ? "Leyendo los casos" : resumen.disponible ? textoBaseDeBarrido(resumen) : resumen.motivo}>
          <PulsoButton variant="secondary" size="sm" aria-label="Descargar la base de barrido"
            disabled={resumen?.disponible !== true || base.estado.fase === "en_curso"}
            onClick={() => { void base.ejecutar(() => apiMaterialTelefonicaBaseBarrido(campaignId)).then(onCambio); }}>
            <Download size={14} aria-hidden /> Descargar Excel
          </PulsoButton>
        </Fila>
        <Fila titulo="Plantilla vacía" detalle={`${formatoConteo(filas || 2000)} filas con las columnas del libro, sin casos`}>
          <PulsoButton variant="secondary" size="sm" aria-label="Descargar la plantilla vacía"
            disabled={plantilla.estado.fase === "en_curso"}
            onClick={() => { void plantilla.ejecutar(() => apiMaterialTelefonicaPlantilla(campaignId)); }}>
            <Download size={14} aria-hidden /> Descargar Excel
          </PulsoButton>
        </Fila>
        <Fila titulo="Fichas de operador" detalle={detalleDeFichas(conCasos.length, reparto === null && !error, error || (reparto && !reparto.disponible ? reparto.causa : ""))}>
          <PulsoButton variant="secondary" size="sm" aria-label="Imprimir las fichas de operador"
            disabled={!conCasos.length || fichas.ocupado} onClick={() => { void fichas.imprimir(); }}>
            <Printer size={14} aria-hidden /> Imprimir
          </PulsoButton>
        </Fila>
      </ul>
      {fichas.error ? <p className="rec-terr-error" role="alert">{fichas.error}</p> : null}
      <ContenedorEntregable estado={cambios.estado} forma="bloque" onCerrar={cambios.cerrar} />
      <ContenedorEntregable estado={base.estado} forma="bloque" onCerrar={base.cerrar} />
      <ContenedorEntregable estado={plantilla.estado} forma="bloque" onCerrar={plantilla.cerrar} />
      {fichas.guion ? (
        <ImpresionDelGuion
          campana={fichas.guion.campana}
          estudio={estudio}
          borrador={fichas.guion}
          config={config}
          variableDeCuota={datos?.asignacion.variable_cuota}
          operadores={conCasos.map((p) => ({ nombre: p.operador, casos: p.total, cuotas: cuotas.map((q) => ({ valor: q, casos: p.casos[q] ?? 0 })) }))}
          alTerminar={fichas.terminar}
        />
      ) : null}
    </Panel>
  );
}

/** "10 fichas en A4, una por operador, con sus casos por cuota, el guion y los estados". */
export function detalleDeFichas(operadores: number, leyendo: boolean, causa: string): string {
  if (leyendo) return "Leyendo el reparto";
  if (!operadores) return causa || "Ningún operador tiene casos asignados";
  return operadores === 1
    ? "1 ficha en A4 con los casos por cuota, el guion y los estados"
    : `${formatoConteo(operadores)} fichas en A4, una por operador, con sus casos por cuota, el guion y los estados`;
}

function Fila({ titulo, detalle, children }: { titulo: string; detalle: string; children: ReactNode }) {
  return (
    <li className="rec-tel-archivo">
      <span className="rec-tel-archivo-texto"><strong>{titulo}</strong><span>{detalle}</span></span>
      {children}
    </li>
  );
}
