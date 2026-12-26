import type { ReactNode } from "react";
import type { MonitoreoCambiosDelCorte, MonitoreoUltimaActualizacion } from "../../../api/monitoreo";
import { Alert } from "../../../components/Alert";
import { conMayusculaInicial } from "../../../components/EstadoChip";
import type { ChromeStatusTone } from "../../../components/ModuleCommandBar";
import { Popover } from "../../../components/Popover";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoTable, type PulsoTableColumna } from "../../../components/PulsoTable";
import { formatoConteo } from "../../../lib/formatoNumero";
import { corteCorto, respuestasCambiadas, type CorteDelEstado } from "../core/barraComun";

/**
 * Lo que trajo la última lectura, bajo la píldora de estado: una fila por
 * fuente y, si cambiaron respuestas que ya estaban, qué cambió y su efecto en
 * las efectivas.
 */

type FilaDeCambio = MonitoreoCambiosDelCorte["filas"][number];
type FilaDeFuente = MonitoreoUltimaActualizacion["fuentes"][number];

const ROTULO_DE_CAMBIO: Record<FilaDeCambio["clave"], string> = {
  no_aprobadas: "Pasaron a No aprobada",
  estado: "Otro estado de revisión",
  corregidas: "Corregidas",
  eliminadas: "Eliminadas en la plataforma",
  nuevas: "Nuevas",
};

function conSigno(n: number): string {
  return n === 0 ? "Sin cambio" : `${n > 0 ? "+" : "-"}${formatoConteo(Math.abs(n))}`;
}

function resultadoDeLaFuente(fuente: FilaDeFuente): string {
  if (!fuente.leida) return "No se leyó";
  const n = fuente.registros ?? 0;
  if (fuente.modo === "incremental") return n === 0 ? "Sin nuevas" : `${formatoConteo(n)} ${n === 1 ? "registro" : "registros"}`;
  return `${formatoConteo(n)} ${n === 1 ? "leído" : "leídos"}`;
}

const COLUMNAS_DE_FUENTE: PulsoTableColumna<FilaDeFuente>[] = [
  { id: "fuente", encabezado: "Fuente", ancho: 210, celda: (f) => f.nombre, valor: (f) => f.nombre },
  { id: "resultado", encabezado: "Resultado", ancho: 120, celda: resultadoDeLaFuente, valor: resultadoDeLaFuente },
  { id: "lectura", encabezado: "Última lectura", ancho: 130, celda: (f) => corteCorto(f.ultima_lectura) || "Nunca", valor: (f) => f.ultima_lectura ?? "" },
];

function columnasDeCambio(conEfecto: boolean): PulsoTableColumna<FilaDeCambio>[] {
  const base: PulsoTableColumna<FilaDeCambio>[] = [
    { id: "cambio", encabezado: "Cambio", ancho: conEfecto ? 230 : 330, celda: (f) => ROTULO_DE_CAMBIO[f.clave], valor: (f) => ROTULO_DE_CAMBIO[f.clave] },
    { id: "respuestas", encabezado: "Respuestas", ancho: 110, tipo: "cifra", celda: (f) => formatoConteo(f.respuestas), valor: (f) => f.respuestas },
  ];
  if (conEfecto) base.push({ id: "efecto", encabezado: "Efectivas", ancho: 120, tipo: "cifra", celda: (f) => conSigno(f.efecto ?? 0), valor: (f) => f.efecto ?? 0 });
  return base;
}

export function hayDetalleDeLaLectura(lectura: CorteDelEstado | null | undefined): boolean {
  return Boolean(lectura?.ultima_actualizacion?.fuentes?.length) || respuestasCambiadas(lectura) > 0;
}

/** El contenido del panel, sin el disparador. */
export function ContenidoDeLaLectura({ lectura, acciones }: { lectura: CorteDelEstado; acciones?: ReactNode }) {
  const ultima = lectura.ultima_actualizacion;
  const cambios = lectura.cambios_del_corte;
  const hayCambios = respuestasCambiadas(lectura) > 0 && cambios;
  const fallidas = (ultima?.fuentes ?? []).filter((fuente) => !fuente.leida && fuente.motivo);
  const conEfecto = cambios?.efectivas_antes != null && cambios.efectivas_despues != null;
  return (
    <div className="mon-lectura">
      {ultima ? (
        <section className="mon-lectura-bloque">
          <header className="mon-lecturas-cabecera">
            <b>Última actualización</b>
            <span>{corteCorto(ultima.en)}</span>
          </header>
          <PulsoTable columnas={COLUMNAS_DE_FUENTE} filas={ultima.fuentes} idDeFila={(f) => f.id || f.nombre} ariaLabel="Resultado por fuente" densidad="compacta" altoMaximo={220} />
          {fallidas.length ? (
            <Alert kind={ultima.leyo ? "warn" : "error"} acciones={acciones}>
              {fallidas.map((fuente) => <div key={fuente.id || fuente.nombre}><strong>{fuente.nombre}:</strong> {fuente.motivo}</div>)}
              {ultima.leyo ? null : <div>El corte anterior no cambió.</div>}
            </Alert>
          ) : null}
        </section>
      ) : null}
      {lectura.aviso_fuentes_vacias?.tono === "atencion" ? <Alert kind="warn">{lectura.aviso_fuentes_vacias.mensaje}</Alert> : null}
      {hayCambios ? (
        <section className="mon-lectura-bloque">
          <header className="mon-lecturas-cabecera">
            <b>Cambios en respuestas ya leídas</b>
            {conEfecto ? <span>{`Efectivas: de ${formatoConteo(cambios.efectivas_antes ?? 0)} a ${formatoConteo(cambios.efectivas_despues ?? 0)}`}</span> : null}
          </header>
          <PulsoTable columnas={columnasDeCambio(conEfecto)} filas={cambios.filas} idDeFila={(f) => f.clave} ariaLabel="Cambios en respuestas ya leídas" densidad="compacta" />
        </section>
      ) : null}
    </div>
  );
}

/** La píldora de estado como disparador del detalle. */
export function DetalleDeLaLectura({
  rotulo,
  titulo,
  tono,
  lectura,
  onActualizar,
}: {
  rotulo: string;
  /** El estado en una frase completa. */
  titulo: string;
  tono: ChromeStatusTone;
  lectura: CorteDelEstado | null | undefined;
  onActualizar?: () => void;
}) {
  if (!lectura) return null;
  return (
    <Popover
      side="bottom"
      align="end"
      maxWidth={500}
      ariaLabel="Última actualización"
      trigger={(
        <button type="button" className="pulso-chrome-status-chip pulso-estado-chip" data-tone={tono} title={`${titulo}. Ver la última actualización`} aria-haspopup="dialog">
          <span className="pulso-estado-chip-punto" aria-hidden />
          <span className="pulso-estado-chip-rotulo" role="status">{conMayusculaInicial(rotulo)}</span>
        </button>
      )}
    >
      <ContenidoDeLaLectura
        lectura={lectura}
        acciones={onActualizar ? <PulsoButton variant="secondary" size="sm" onClick={onActualizar}>Actualizar</PulsoButton> : undefined}
      />
    </Popover>
  );
}
