import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import { usePanelDireccionable, type PanelDeclarado } from "../../../lib/navegacion/paneles";
import { useFocoMonitoreo } from "../useMonitoreoDireccion";
import { escalaDeIntentos, filtrarCola, mensajeDeLaCola, responsablesPorAlerta, ROTULO_DE_CAUSA, type CasoDeCola, type ResponsableDeCola } from "./colaDeInsistenciaModel";
import { useBajasDelCorreo } from "./bajasDelCorreo";
import { useFiltrosDeCola } from "./colaDeInsistenciaStore";
import { FichaDelCaso } from "./colaDeInsistencia/FichaDelCaso";
import { FiltrosDeCola } from "./colaDeInsistencia/FiltrosDeCola";
import { ResponsablesDeCola } from "./colaDeInsistencia/ResponsablesDeCola";
import { TablaDeCola, type ColumnasDeCola } from "./colaDeInsistencia/TablaDeCola";
import { AgendaDeCola } from "./colaDeInsistencia/AgendaDeCola";
import { agendaDeRellamadas, casosDeLaFranja, conteoPorFranja, notaDeLaCita, type FaltantePorCuota } from "./rellamadas/agenda";
import { ETIQUETA_DE_FRANJA, horaDeLaAgenda, type Franja } from "./rellamadas/momentoDeRellamada";
import { useRellamadas } from "./rellamadas/useRellamadas";
import "./colaDeInsistencia/colaDeInsistencia.css";
import { formatoConteo } from "../../../lib/formatoNumero";
import { copiarTexto } from "../../../lib/portapapeles";
import { Clipboard } from "../../../vendor/lucide-react";

/** La ficha del caso es un panel direccionable: `panel=caso&foco=<código>`. */
export const PANEL_CASO: PanelDeclarado = { id: "caso", label: "Ficha del caso", clase: "inspector", requiereElemento: true };

const SIN_FALTANTES: FaltantePorCuota = new Map();

function unicos(valores: readonly string[]) {
  return [...new Set(valores.filter(Boolean))].sort((a, b) => a.localeCompare(b, "es", { numeric: true }));
}

/**
 * Cola de insistencia, común a los modos que tienen barrido telefónico.
 *
 * Tres columnas: responsables (con «Sin asignar» aparte), la cola caso por
 * caso y la ficha del caso. Las columnas propias de un estudio (teléfono en
 * uso, origen) aparecen sólo si la hoja las trae. No hay acciones: Monitoreo
 * lee la hoja del equipo; reasignar o dejar de insistir se hace allá.
 */
export function ColaDeInsistencia({
  casos,
  responsables,
  columnas,
  reparto,
  corte,
  corteIso,
  faltantes = SIN_FALTANTES,
  bajoLosResponsables,
  antesDeLosFiltros,
}: {
  casos: readonly CasoDeCola[];
  responsables: readonly ResponsableDeCola[];
  columnas: ColumnasDeCola;
  reparto: { porLlamarAsignados: number; repartidos: number | null; equipo: number };
  /** Fecha del corte, corta («27/07»). */
  corte: string;
  /** El corte completo: con él se decide qué rellamada ya toca. */
  corteIso?: string | null;
  /** Lo que falta en cada cuota: ordena la agenda de rellamadas. */
  faltantes?: FaltantePorCuota;
  /** Panel condicional bajo la lista de responsables (teléfonos por caso). */
  bajoLosResponsables?: ReactNode;
  /**
   * Opcional: lo que comparte fila con la barra de filtros, a su izquierda (el
   * rótulo de la pestaña, §2a-bis). Sin él, la barra se monta igual que siempre.
   */
  antesDeLosFiltros?: ReactNode;
}) {
  const filtros = useFiltrosDeCola((estado) => estado.filtros);
  // A 1280 px o menos la lista de responsables se oculta: el selector dice la causa ("Carla Mendoza (no barre)").
  const causasDeLaCola = useMemo(() => new Map(
    responsablesPorAlerta(responsables.filter((item) => !item.sinAsignar))
      .filter((item) => item.causa)
      .map((item) => [item.nombre, ROTULO_DE_CAUSA[item.causa as NonNullable<typeof item.causa>]] as const),
  ), [responsables]);
  const panel = usePanelDireccionable(PANEL_CASO);
  const [foco, escribirFoco] = useFocoMonitoreo();
  const conBaja = useBajasDelCorreo();
  const ahora = useMemo(() => horaDeLaAgenda(corteIso), [corteIso]);
  const { corregidas, cambiar: cambiarRellamada, error: errorDeRellamada } = useRellamadas(ahora);
  const agenda = useMemo(() => agendaDeRellamadas(casos, corregidas, ahora), [casos, corregidas, ahora]);
  const [franjaElegida, setFranja] = useState<Franja | null>(null);
  const filtrados = useMemo(() => filtrarCola(casos, filtros), [casos, filtros]);
  const totalFiltrados = filtrados.length;
  const franjas = useMemo(() => conteoPorFranja(filtrados, agenda), [filtrados, agenda]);
  // Una franja que se quedó sin casos (se corrigió el último, cambió un filtro) devuelve a la cola entera.
  const franja = franjas.some((f) => f.id === franjaElegida) ? franjaElegida : null;
  const visibles = useMemo(
    () => (franja ? casosDeLaFranja(filtrados, agenda, franja, faltantes) : filtrados),
    [franja, filtrados, agenda, faltantes],
  );
  // Con la ficha cerrada, la columna de la derecha muestra el primer caso de
  // la cola a la vista: es la ficha implícita. Sólo un caso ELEGIDO es
  // dirección; en ventana angosta la ficha es un panel y se abre al elegir.
  const elegido = (panel.abierto && foco ? casos.find((caso) => caso.codigo === foco) : null) ?? null;
  const enFicha = elegido ?? visibles[0] ?? null;
  const nombre = franja ? `Rellamadas, ${ETIQUETA_DE_FRANJA[franja].toLocaleLowerCase("es")}` : "Cola";
  const titulo = filtros.responsable ? `${nombre}${franja ? "," : ""} de ${filtros.responsable}` : nombre;
  const [copia, setCopia] = useState<{ de: string; tono: "exito" | "error"; texto: string } | null>(null);
  const copiarCola = async () => {
    try {
      await copiarTexto(mensajeDeLaCola(titulo, visibles, corte, conBaja, (codigo) => notaDeLaCita(agenda.get(codigo))));
      setCopia({ de: titulo, tono: "exito", texto: "Copiada" });
    } catch {
      setCopia({ de: titulo, tono: "error", texto: "No se pudo copiar" });
    }
  };
  const filtrosDeCola = (
    <FiltrosDeCola
      causas={causasDeLaCola}
      responsables={unicos(casos.map((caso) => caso.responsable))}
      resultados={unicos(casos.map((caso) => caso.status))}
      cuotas={unicos(casos.map((caso) => caso.cuota))}
      etiquetaCuota={columnas.categoria}
      plataforma={columnas.plataforma}
    />
  );

  return (
    <div className="mon-cola" data-ficha-abierta={elegido ? "true" : "false"}>
      {antesDeLosFiltros ? (
        <div className="mon-cola-barra">
          {antesDeLosFiltros}
          {filtrosDeCola}
        </div>
      ) : filtrosDeCola}
      <div className="mon-cola-cuerpo" data-qa-geometry-group="telefonico-control-insistencia" data-qa-geometry-contract="intrinsic">
        <div className="mon-cola-izquierda">
          <ResponsablesDeCola responsables={responsables} reparto={reparto} />
          {bajoLosResponsables}
        </div>
        <section className="mon-cola-panel mon-cola-centro" aria-label="Casos por rellamar, con lo que registra la hoja">
          <header className="mon-cola-centro-cabecera">
            <b>{titulo}</b>
            <span>{escalaDeIntentos(visibles)}</span>
            {/* La app no reparte casos: la cola filtrada por responsable se copia para mandársela. */}
            {visibles.length ? (
              <button type="button" className="mon-cola-copiar" onClick={() => { void copiarCola(); }} title="Un caso por línea, con sus intentos, el último resultado y su fecha">
                <Clipboard size={14} aria-hidden="true" /> Copiar la cola
              </button>
            ) : null}
            {copia && copia.de === titulo ? <em className={`mon-cola-copia is-${copia.tono}`} role="status">{copia.texto}</em> : null}
          </header>
          <AgendaDeCola franjas={franjas} total={totalFiltrados} elegida={franja} onElegir={setFranja} />
          <TablaDeCola
            agenda={agenda}
            faltantes={franja ? faltantes : undefined}
            casos={visibles}
            conBaja={conBaja}
            columnas={columnas}
            elegido={enFicha?.codigo ?? null}
            onElegir={(codigo) => escribirFoco(codigo, { panel: PANEL_CASO.id })}
            vacia={casos.length ? undefined : "La cola está vacía: ningún caso llamado queda por rellamar en este corte."}
          />
          <footer className="mon-cola-centro-pie">
            {formatoConteo(visibles.length)} de {formatoConteo(casos.length)} casos en la cola
          </footer>
        </section>
        <FichaDelCaso
          caso={enFicha}
          conBaja={enFicha ? conBaja(enFicha.codigo) : false}
          cita={enFicha ? agenda.get(enFicha.codigo) ?? null : null}
          ahora={ahora}
          onCambiarFranja={(valor) => { if (enFicha) void cambiarRellamada(enFicha, valor); }}
          errorDeRellamada={errorDeRellamada}
          etiquetaCategoria={columnas.categoria}
          plataforma={columnas.plataforma}
          corte={corte}
          cerrable={Boolean(elegido)}
          onCerrar={() => escribirFoco(null, { panel: null })}
          panelProps={panel.props}
          vacia={casos.length ? "Ningún caso de la cola cumple los filtros." : "Sin casos en la cola."}
        />
      </div>
    </div>
  );
}
