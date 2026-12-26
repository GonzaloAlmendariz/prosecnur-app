import { memo, useMemo, useState } from "react";
import { ArrowRight, Loader2, MapPin, Scale } from "lucide-react";
import { EstadoVacio } from "../../../../../components/EstadoVacio";
import { EstadoChip } from "../../../../../components/EstadoChip";
import { Skeleton, etiquetaDeCarga } from "../../../../../components/Skeleton";
import type { MonitoreoTerritorialDashboard, MonitoreoTerritorialOperationalAdjustment, MonitoreoTerritorialPhase } from "../../../../../api/client";
import { useFocoMonitoreo } from "../../../useMonitoreoDireccion";
import { diaYMes, fmt } from "../rotulos";
import { MapaDeMovimientos, type MovimientoEnfocado } from "./MapaDeMovimientos";
import { ajusteParaAplicar, construirSubsanaciones, lugarDelPaquete, type PaqueteSugerido } from "./subsanacionesModel";
import { useRechazos } from "./useRechazos";
import { avisarConDeshacer } from "../../../../../components/avisoConDeshacer";
import { RotuloDePestana } from "../navegacion/RotuloDePestana";
import { ReservaDeSiluetas, SiluetaDeDistrito } from "../avance/SiluetaDeDistrito";
import "./subsanaciones.css";
import { PulsoButton } from "../../../../../components/PulsoButton";
import { BloqueDeMonitoreo } from "../../../core/BloqueDeMonitoreo";
import { useEnvioPorCuotas } from "../navegacion/envioPorCuotas";

type Aviso = { tono: "ok" | "error"; texto: string } | null;

/**
 * Control › Subsanaciones (territorial.md §3.11). Arriba, en columnas, las
 * celdas con déficit por UMP, el paquete que sugiere el motor (el coordinador
 * lo aplica con una nota que queda en el historial con autor y fecha) y su
 * mapa; debajo, a todo el ancho, las activas, las revertidas y el historial,
 * con "Revertir" (W9).
 *
 * «Rechazar» guarda la decisión con su nota, autor y fecha
 * (`monitoreo_territorial_rechazos.R`); si el motor vuelve a sugerir el mismo
 * paquete, se marca como ya rechazado. `foco=<UMP>` (desde Faltante por UMP)
 * pone primero el paquete de esa UMP.
 */
function SubsanacionesTabImpl({
  reports,
  phase,
  onApply,
  onRevert,
}: {
  reports: MonitoreoTerritorialDashboard | null;
  phase: MonitoreoTerritorialPhase;
  onApply?: (adjustment: MonitoreoTerritorialOperationalAdjustment) => Promise<MonitoreoTerritorialOperationalAdjustment>;
  onRevert?: (id: string, reason?: string) => Promise<unknown>;
}) {
  const { rechazos, rechazar } = useRechazos(phase);
  const modelo = useMemo(() => construirSubsanaciones(reports, rechazos), [rechazos, reports]);
  const [foco, escribirFoco] = useFocoMonitoreo();
  const porCuotas = useEnvioPorCuotas();
  const [notas, setNotas] = useState<Record<string, string>>({});
  const [enCurso, setEnCurso] = useState<string | null>(null);
  const [aviso, setAviso] = useState<Aviso>(null);
  // El paquete que encuadra el mapa (M6): el elegido en la lista o, si no hay, el primero.
  const [elegido, setElegido] = useState<string | null>(null);
  const sugerencias = useMemo(() => {
    const ump = String(foco ?? "").replace(/^UMP\s*/i, "");
    return [...modelo.sugerencias].sort((a, b) => Number(b.destino.ump === ump) - Number(a.destino.ump === ump));
  }, [foco, modelo.sugerencias]);

  const paqueteEnMapa = sugerencias.find((paquete) => paquete.id === elegido) ?? sugerencias[0] ?? null;
  const enfocado: MovimientoEnfocado | null = paqueteEnMapa
    ? {
      origen: String(paqueteEnMapa.ajuste.source_block_id),
      destino: String(paqueteEnMapa.ajuste.target_block_id),
      umpOrigen: paqueteEnMapa.origen.ump,
      umpDestino: paqueteEnMapa.destino.ump,
      casos: paqueteEnMapa.casos,
      distancia: paqueteEnMapa.distancia,
    }
    : null;

  if (!modelo.disponible) {
    return (
      <section className="mon-sub mon-sub--vacio" data-audit-ready="vacio:sin-subsanaciones-en-el-corte" aria-label="Subsanaciones">
        <div className="mon-sub-panel">
          <RotuloDePestana />
          <EstadoVacio
            tamano="normal"
            icono={<Scale size={18} />}
            titulo="Este corte no trae las subsanaciones"
            descripcion={<span title="El corte de Consultas es el que calcula las subsanaciones">"Actualizar" pide el corte de Consultas</span>}
          />
        </div>
      </section>
    );
  }

  // N52: por cuotas no hay UMP entre las que mover casos; sin nada que mostrar, la pestaña lo dice una vez.
  if ((porCuotas || modelo.sinManzanas) && !modelo.umps.length && !modelo.sugerencias.length && !modelo.historial.length) {
    return (
      <section className="mon-sub mon-sub--vacio" data-audit-ready="vacio:subsanaciones-sin-ump" aria-label="Subsanaciones">
        <div className="mon-sub-panel">
          <RotuloDePestana />
          <EstadoVacio
            tamano="normal"
            icono={<Scale size={18} />}
            titulo="No se aplica: el estudio no tiene manzanas"
            accion={(
              <PulsoButton variant="secondary" size="sm" nav onClick={() => escribirFoco(null, { seccion: "avance", pestana: "faltante", panel: null })}>
                Abrir Faltante
              </PulsoButton>
            )}
          />
        </div>
      </section>
    );
  }

  const aplicar = async (paquete: PaqueteSugerido) => {
    if (!onApply) return;
    setEnCurso(paquete.id);
    setAviso(null);
    try {
      const aplicada = await onApply(ajusteParaAplicar(paquete, notas[paquete.id] ?? ""));
      const { id } = aplicada;
      if (id && onRevert) {
        avisarConDeshacer(`Subsanación aplicada de la UMP ${paquete.origen.ump} a la UMP ${paquete.destino.ump}`, () => onRevert(id, "Deshecha al aplicar"));
      }
      setAviso({ tono: "ok", texto: `Paquete aplicado: UMP ${paquete.origen.ump} → UMP ${paquete.destino.ump}. El avance se recalculó.` });
    } catch (error) {
      setAviso({ tono: "error", texto: error instanceof Error ? error.message : String(error) });
    } finally {
      setEnCurso(null);
    }
  };

  const rechazarPaquete = async (paquete: PaqueteSugerido) => {
    setEnCurso(`rechazo:${paquete.id}`);
    setAviso(null);
    try {
      await rechazar(paquete.ajuste, notas[paquete.id] ?? "");
      setAviso({ tono: "ok", texto: `Paquete rechazado: UMP ${paquete.origen.ump} → UMP ${paquete.destino.ump}. Queda en el historial.` });
    } catch (error) {
      setAviso({ tono: "error", texto: error instanceof Error ? error.message : String(error) });
    } finally {
      setEnCurso(null);
    }
  };

  const revertir = async (id: string) => {
    if (!onRevert) return;
    setEnCurso(id);
    setAviso(null);
    try {
      await onRevert(id, "Revertida desde Control › Subsanaciones");
      setAviso({ tono: "ok", texto: "Subsanación revertida y avance recalculado" });
      const ajuste = reports?.operational_adjustments?.applied?.find((item) => item.id === id);
      if (ajuste && onApply) {
        avisarConDeshacer("Subsanación revertida", () => onApply({ ...ajuste, id: undefined, status: undefined, created_at: undefined, reverted_at: undefined }));
      }
    } catch (error) {
      setAviso({ tono: "error", texto: error instanceof Error ? error.message : String(error) });
    } finally {
      setEnCurso(null);
    }
  };

  return (
    <section
      className="mon-sub"
      aria-label="Subsanaciones"
      data-audit-ready="monitoreo-territorial-control-subsanaciones"
      data-qa-geometry-group="territorial-subsanaciones"
      data-qa-geometry-contract="intrinsic"
    >
      <BloqueDeMonitoreo
        marco="kit"
        className="mon-sub-panel mon-sub-deficit"
        aria-labelledby="mon-sub-deficit"
        data-qa-geometry-member="deficit"
        antetitulo={<RotuloDePestana />}
        titulo="Celdas con déficit"
        tituloId="mon-sub-deficit"
        bajada={<>{fmt(modelo.celdas)} {modelo.celdas === 1 ? "celda" : "celdas"} en {fmt(modelo.umps.length)} UMP</>}
      >
        {modelo.umps.some((item) => !item.elegible) ? (
          <p className="mon-sub-base">"Sin excedente compatible": ninguna UMP cercana tiene casos de más en esas celdas para moverlos; se completan con entrevistas nuevas en la UMP.</p>
        ) : null}
        {modelo.umps.length ? (
          <ul className="mon-sub-lista" data-entra="aparece" data-qa-geometry-capacity="owned" data-qa-geometry-group="territorial-subsanaciones-deficit" data-qa-geometry-contract="intrinsic">
            <ReservaDeSiluetas distritos={modelo.umps.map((u) => u.distrito)}>{modelo.umps.map((item) => (
              <li key={`${item.ump}-${item.manzana}`} className={item.elegible ? "is-elegible" : "is-bloqueada"}>
                <SiluetaDeDistrito distrito={item.distrito} tono="falta" lado={36} />
                <div className="mon-sub-ump">
                  <b>UMP {item.ump}</b>
                  <span>{item.distrito}{item.manzana ? `, manzana ${item.manzana}` : ""}</span>
                </div>
                <span className="mon-sub-chips">
                  <EstadoChip label={item.elegible ? "Con excedente compatible" : "Sin excedente compatible"} tone={item.elegible ? "info" : "warn"} />
                  {/* N41: píldora sólo para el estado; la cifra en texto y las celdas en una lista corta. */}
                  <span className="mon-sub-cifra">{item.falta === 1 ? "Falta" : "Faltan"} {fmt(item.falta)} en {fmt(item.celdas.length)} {item.celdas.length === 1 ? "celda" : "celdas"}</span>
                </span>
                <ul className="mon-sub-celdas" aria-label={`Celdas que faltan en la UMP ${item.ump}`}>
                  {item.celdas.map((celda) => (
                    <li key={celda.texto}><span>{mayusculaInicial(celda.texto)}</span><b>{fmt(celda.falta)}</b></li>
                  ))}
                </ul>
              </li>
            ))}</ReservaDeSiluetas>
          </ul>
        ) : (
          <p className="mon-sub-base">Ninguna celda con déficit.</p>
        )}
      </BloqueDeMonitoreo>

      <BloqueDeMonitoreo
        marco="kit"
        className={sugerencias.length ? "mon-sub-panel" : "mon-sub-panel is-vacio"}
        aria-labelledby="mon-sub-paquetes"
        data-qa-geometry-member="paquetes"
        titulo="Paquetes sugeridos"
        tituloId="mon-sub-paquetes"
        bajada={`${fmt(sugerencias.length)} ${sugerencias.length === 1 ? "paquete" : "paquetes"}`}
      >
        {aviso ? <p className={`mon-sub-aviso is-${aviso.tono}`} role={aviso.tono === "error" ? "alert" : "status"}>{aviso.texto}</p> : null}
        {sugerencias.length ? (
          <ul className="mon-sub-paquetes" data-entra="aparece" data-qa-geometry-capacity="owned">
            {sugerencias.map((paquete) => (
              <li key={paquete.id} className={String(foco ?? "").replace(/^UMP\s*/i, "") === paquete.destino.ump ? "is-enfocado" : ""}>
                <button
                  data-estilo-propio
                  type="button"
                  className="mon-sub-ruta"
                  aria-pressed={paqueteEnMapa?.id === paquete.id}
                  aria-controls="mon-sub-mapa"
                  title="Ver en el mapa"
                  onClick={() => setElegido(paquete.id)}
                >
                  <span><b>UMP {paquete.origen.ump}</b> {lugarDelPaquete(paquete.origen)}</span>
                  <ArrowRight size={14} aria-label="cede a" />
                  <span><b>UMP {paquete.destino.ump}</b> {lugarDelPaquete(paquete.destino)}</span>
                  <MapPin size={14} className="mon-sub-ruta-mapa" aria-hidden="true" />
                </button>
                <p className="mon-sub-base">
                  {fmt(paquete.casos)} {paquete.casos === 1 ? "caso" : "casos"}: {paquete.movimientos.map((m) => m.celda).join(", ")}, a {paquete.distancia}
                </p>
                {paquete.origenReservado ? (
                  <p className="mon-sub-ya-rechazado">Los casos de origen están reservados para subsanación: vienen de una manzana que su UMP ya no usa.</p>
                ) : null}
                {paquete.rechazo ? (
                  <p className="mon-sub-ya-rechazado">
                    Ya rechazado el {diaYMes(paquete.rechazo.fecha) || "—"} por {paquete.rechazo.autor}
                    {paquete.rechazo.nota ? `: "${paquete.rechazo.nota}"` : "."} El motor lo vuelve a sugerir.
                  </p>
                ) : null}
                <label className="mon-sub-nota">
                  <span>Nota de la decisión</span>
                  <textarea
                    rows={2}
                    value={notas[paquete.id] ?? ""}
                    placeholder="Queda en el historial con autor y fecha"
                    onChange={(event) => {
                      const valor = event.currentTarget.value;
                      setNotas((previas) => ({ ...previas, [paquete.id]: valor }));
                    }}
                  />
                </label>
                <span className="mon-sub-acciones">
                  <button data-estilo-propio type="button" className="mon-sub-boton" disabled={enCurso != null} onClick={() => { void rechazarPaquete(paquete); }}>
                    {enCurso === `rechazo:${paquete.id}` ? <Loader2 size={14} className="pulso-spin" aria-hidden="true" /> : null}
                    Rechazar
                  </button>
                  <button data-estilo-propio type="button" className="mon-sub-boton is-primario" disabled={!onApply || enCurso != null} onClick={() => { void aplicar(paquete); }}>
                    {enCurso === paquete.id ? <Loader2 size={14} className="pulso-spin" aria-hidden="true" /> : null}
                    Aplicar paquete
                  </button>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mon-sub-base">Ninguna UMP cercana tiene casos de más en las celdas que faltan.</p>
        )}
      </BloqueDeMonitoreo>

      {/* M6: el mapa muestra solo el paquete elegido en la lista; sin paquete sugerido no hay nada que mostrar. */}
      {enfocado ? (
        <div className="mon-sub-derecha" data-qa-geometry-member="mapa">
          <BloqueDeMonitoreo
            marco="kit"
            className="mon-sub-panel mon-sub-movimientos"
            aria-labelledby="mon-sub-movimientos"
            titulo="Mapa del paquete"
            tituloId="mon-sub-movimientos"
          >
            <MapaDeMovimientos movimiento={enfocado} />
          </BloqueDeMonitoreo>
        </div>
      ) : null}

      {/* W9: las aplicadas y su historial van a todo el ancho, bajo las columnas, y desplazan con la página. */}
      <BloqueDeMonitoreo
        marco="kit"
        className="mon-sub-panel mon-sub-aplicadas"
        data-qa-geometry-member="aplicadas"
        aria-labelledby="mon-sub-activas"
        titulo="Subsanaciones aplicadas"
        tituloId="mon-sub-activas"
        bajada={<>{fmt(modelo.activas)} activas, {fmt(modelo.revertidas)} revertidas y {fmt(modelo.rechazadas)} {modelo.rechazadas === 1 ? "paquete rechazado" : "paquetes rechazados"}</>}
      >
        {modelo.activasPorDistrito.length ? (
          <ul className="mon-sub-distritos">
            {modelo.activasPorDistrito.map((item) => <li key={item.distrito}><span>{item.distrito}</span><b>{fmt(item.casos)}</b></li>)}
          </ul>
        ) : null}
        <h4 className="mon-sub-subtitulo">Historial</h4>
        {modelo.historial.length ? (
          <ol className="mon-sub-historial" data-entra="aparece" data-qa-geometry-group="territorial-subsanaciones-historial" data-qa-geometry-contract="intrinsic">
            {modelo.historial.map((entrada) => (
              <li key={entrada.id} className={`is-${entrada.estado}`}>
                <small>{entrada.cuando}</small>
                <span>{entrada.texto}</span>
                {entrada.nota ? <em>"{entrada.nota}"</em> : null}
                {entrada.estado === "activa" && onRevert ? (
                  <button data-estilo-propio type="button" className="mon-sub-boton" disabled={enCurso != null} onClick={() => { void revertir(entrada.id); }}>
                    {enCurso === entrada.id ? <Loader2 size={14} className="pulso-spin" aria-hidden="true" /> : null}
                    Revertir
                  </button>
                ) : null}
              </li>
            ))}
          </ol>
        ) : (
          <p className="mon-sub-base">Todavía no se aplicó ninguna subsanación.</p>
        )}
      </BloqueDeMonitoreo>
    </section>
  );
}

export const SubsanacionesTab = memo(SubsanacionesTabImpl);

const UNO_A = (n: number) => Array.from({ length: n }, (_, indice) => indice);

/**
 * La espera de Control › Subsanaciones (M12): las tres columnas con sus marcos
 * y títulos, y piezas del kit con la forma de las celdas, los paquetes, el mapa
 * y el historial. La vista monta encima sin mover los marcos. Sin
 * `data-audit-ready` (la marca es de la vista con datos, `Skeleton.tsx`).
 */
export function EsqueletoDeSubsanaciones() {
  return (
    <section className="mon-sub mon-sub--esqueleto" aria-label="Subsanaciones" aria-busy="true" data-esqueleto="subsanaciones">
      <span className="pulso-sr-only" role="status">{etiquetaDeCarga("las subsanaciones")}</span>
      <BloqueDeMonitoreo marco="kit" className="mon-sub-panel mon-sub-deficit" antetitulo={<RotuloDePestana />} titulo="Celdas con déficit">
        <ul className="mon-sub-lista">
          {UNO_A(5).map((indice) => (
            <li key={indice}>
              <Skeleton forma="card" ancho={36} alto={36} />
              <div className="mon-sub-ump">
                <Skeleton forma="texto" ancho="8ch" alto="1lh" />
                <Skeleton forma="texto" ancho="60%" alto="1lh" />
              </div>
              <span className="mon-sub-chips">
                <Skeleton forma="texto" ancho={150} alto={22} className="pulso-skeleton--pastilla" />
                <Skeleton forma="texto" ancho={120} alto={22} className="pulso-skeleton--pastilla" />
              </span>
            </li>
          ))}
        </ul>
      </BloqueDeMonitoreo>
      <BloqueDeMonitoreo marco="kit" className="mon-sub-panel" titulo="Paquetes sugeridos">
        <ul className="mon-sub-paquetes">
          {UNO_A(2).map((indice) => (
            <li key={indice}>
              <Skeleton forma="fila" alto={44} />
              <Skeleton forma="texto" ancho="70%" alto="1lh" />
              <Skeleton forma="texto" alto={56} />
              <span className="mon-sub-acciones">
                <Skeleton forma="texto" ancho={86} alto={30} className="pulso-skeleton--pastilla" />
                <Skeleton forma="texto" ancho={124} alto={30} className="pulso-skeleton--pastilla" />
              </span>
            </li>
          ))}
        </ul>
      </BloqueDeMonitoreo>
      <div className="mon-sub-derecha">
        <BloqueDeMonitoreo marco="kit" className="mon-sub-panel mon-sub-movimientos" titulo="Mapa del paquete">
          <div className="mon-sub-mapa">
            <Skeleton forma="texto" ancho="72%" alto="1lh" />
            <Skeleton forma="grafico" alto={200} />
          </div>
        </BloqueDeMonitoreo>
      </div>
      <BloqueDeMonitoreo marco="kit" className="mon-sub-panel mon-sub-aplicadas" titulo="Subsanaciones aplicadas">
        <h4 className="mon-sub-subtitulo">Historial</h4>
        <ol className="mon-sub-historial">
          {UNO_A(3).map((indice) => (
            <li key={indice}>
              <Skeleton forma="texto" ancho="12ch" alto="1lh" />
              <Skeleton forma="texto" ancho="80%" alto="1lh" />
            </li>
          ))}
        </ol>
      </BloqueDeMonitoreo>
    </section>
  );
}

function mayusculaInicial(texto: string): string {
  return texto ? texto.charAt(0).toLocaleUpperCase("es") + texto.slice(1) : texto;
}
