import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Check, ChevronDown, ClipboardCheck, ClipboardList, Database, ExternalLink, ListChecks, Loader2, UsersRound, type LucideIcon } from "../../../../../vendor/lucide-react";
import { PulsoButton, PulsoButtonEnlace } from "../../../../../components/PulsoButton";
import type { ChromeStatusTone } from "../../../../../components/ModuleCommandBar";
import { ListaDeConexiones, TarjetaDeConexion, type DatoDeConexion } from "../../../fuentes/TarjetaDeConexion";
import { Alert } from "../../../../../components/Alert";
import { Switch } from "../../../../../components/Switch";
import { apiMonitoreoCollectorsConfig, type MonitoreoInternalQueryTotal, type MonitoreoLinkCollector, type MonitoreoSource, type MonitoreoState } from "../../../../../api/client";
import { useFocoMonitoreo } from "../../../useMonitoreoDireccion";
import { enlaceDeFuente } from "../../../fuentes/enlacesDeFuente";
import { corteCorto } from "../../../core/barraComun";
import { fmt, normalizeSourceMatch } from "../formato";
import { useResumenDelCorte } from "../navegacion/resumenDelCorte";
import type { AcreditacionCollectorRow } from "../AcreditacionSourcesModel";
import { canalDeFuente } from "./publicosModelo";
import { useEstadoDeCuotas } from "./useEstadoDeCuotas";
import { firmaDeRecopiladores, fuentesPorPublico, recopiladoresDeLaFuente, type FuenteDelMaestro, type RecopiladorDelDetalle } from "./fuentesModelo";
import "../avance/avance.css";
import "../control/casos/porResolver.css";
import "../control/casos/personas.css";
import "./insumos.css";
import { RepartoDeLaFuente } from "./RepartoDeLaFuente";
import { VacioDeBloque } from "../piezas/AvisoDeTarjeta";

type PropsDeVista = {
  sources: readonly MonitoreoSource[];
  borrador: MonitoreoLinkCollector[];
  totales: readonly MonitoreoInternalQueryTotal[] | null;
  foco: string | null;
  onElegir: (id: string) => void;
  onIncluir: (fila: AcreditacionCollectorRow, incluido: boolean) => void;
  onGuardar: () => void;
  pendientes: boolean;
  guardando: boolean;
  mensaje?: { tono: "info" | "error"; texto: string } | null;
  /** Lo que se declara de cada encuesta (público y canal base), debajo. */
  declaracion?: ReactNode;
  /** Personas de cada padrón por público (clave normalizada), para las fuentes sin contador. */
  personasPorPublico?: ReadonlyMap<string, number> | null;
  /** Repartir el padrón entre públicos o heredar el público del padrón (E10), bajo la ficha. */
  reparto?: (elegida: FuenteDelMaestro) => ReactNode;
};

const ICONO_DE_PAPEL: Record<FuenteDelMaestro["papel"], LucideIcon> = { padron: UsersRound, respuestas: ListChecks, barrido: ClipboardList, control: ClipboardCheck };

function estadoDeFuente(item: FuenteDelMaestro): { texto: string; tono: ChromeStatusTone } {
  if (!item.activa) return { texto: "Apagada", tono: "neutral" };
  if (!item.ultimaLectura) return { texto: "Sin leer", tono: "warn" };
  return { texto: "Leída", tono: "success" };
}

function datosDeFuente(item: FuenteDelMaestro): DatoDeConexion[] {
  const { fuente } = item;
  const datos: DatoDeConexion[] = [
    { rotulo: item.papel === "padron" ? "Personas" : "Filas leídas", valor: item.filas == null ? "Sin contar" : fmt(item.filas), cifra: item.filas != null },
    { rotulo: "Última lectura", valor: item.ultimaLectura ? corteCorto(item.ultimaLectura) : "Sin leer", tono: item.ultimaLectura ? undefined : "aviso" },
  ];
  if (item.papel === "respuestas") {
    datos.push({ rotulo: "Canal base", valor: canalDeFuente(fuente) });
    datos.push({ rotulo: "Llave de la respuesta", valor: fuente.declared_person_code_label || fuente.declared_person_code_var || "La detecta el motor" });
  }
  return datos;
}

function TablaDeRecopiladores({ recopiladores, onIncluir, guardando }: { recopiladores: RecopiladorDelDetalle[]; onIncluir: PropsDeVista["onIncluir"]; guardando: boolean }) {
  return (
    <div className="acr-pr-cola-marco acr-in-recopiladores" data-qa-geometry-capacity="owned">
      <table className="acr-pub-tabla">
        <thead>
          <tr>
            <th scope="col">Recopilador</th>
            <th scope="col">Tipo</th>
            <th scope="col" className="is-num">Respuestas</th>
            <th scope="col" className="is-num">Efectivas</th>
            <th scope="col">Canal</th>
            <th scope="col">Incluir</th>
          </tr>
        </thead>
        <tbody>
          {recopiladores.map((item) => (
            <tr key={item.fila.key} className={item.incluido ? undefined : "is-excluida"}>
              <th scope="row">{item.nombre}</th>
              <td>{item.tipo}</td>
              <td className="is-num" title={item.ambiguo ? "Otra encuesta tiene un recopilador con el mismo nombre; el cruce no los distingue." : undefined}>{item.respuestas == null ? "—" : fmt(item.respuestas)}</td>
              <td className="is-num">{item.efectivas == null ? "—" : fmt(item.efectivas)}</td>
              <td>{item.canal}</td>
              <td>
                <Switch checked={item.incluido} onToggle={() => onIncluir(item.fila, !item.incluido)} ariaLabel={`Incluir ${item.nombre}`} disabled={guardando} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Lo que se abre bajo la tarjeta elegida: reparto del padrón, recopiladores y su guardado. */
function DetalleDeFuente({ elegida, recopiladores, totales, onIncluir, onGuardar, pendientes, guardando, mensaje, reparto }: {
  elegida: FuenteDelMaestro;
  recopiladores: RecopiladorDelDetalle[];
  totales: PropsDeVista["totales"];
  onIncluir: PropsDeVista["onIncluir"];
  onGuardar: () => void;
  pendientes: boolean;
  guardando: boolean;
  mensaje: PropsDeVista["mensaje"];
  reparto: PropsDeVista["reparto"];
}) {
  const conRecopiladores = elegida.fuente.kind === "surveymonkey";
  const repartoDeLaFuente = reparto ? reparto(elegida) : null;
  if (!conRecopiladores && !repartoDeLaFuente && !mensaje) return null;
  return (
    <div className="acr-in-detalle">
      {repartoDeLaFuente}
      {mensaje ? <Alert kind={mensaje.tono === "error" ? "error" : "info"}>{mensaje.texto}</Alert> : null}
      {conRecopiladores && recopiladores.length ? (
        <section className="acr-in-detalle-bloque" aria-label={`Recopiladores de ${elegida.nombre}`}>
          <header className="acr-in-detalle-cabecera">
            <strong>Recopiladores <span className="acr-av-tenue acr-av-num">{fmt(recopiladores.length)}</span></strong>
            <PulsoButton variant="primary" size="sm" onClick={onGuardar} disabled={guardando || !pendientes}>
              {guardando ? <Loader2 size={14} className="pulso-spin" aria-hidden="true" /> : <Check size={14} aria-hidden="true" />} Guardar
            </PulsoButton>
          </header>
          {totales ? null : <Alert kind="info">Las respuestas y efectivas de cada recopilador llegan con el corte de Control.</Alert>}
          <TablaDeRecopiladores recopiladores={recopiladores} onIncluir={onIncluir} guardando={guardando} />
        </section>
      ) : conRecopiladores ? (
        <Alert kind="warn">Faltan los nombres de los recopiladores: actualiza la fuente para traerlos de SurveyMonkey.</Alert>
      ) : null}
    </div>
  );
}

export function FuentesVista({ sources, borrador, totales, foco, onElegir, onIncluir, onGuardar, pendientes, guardando, mensaje, declaracion, personasPorPublico = null, reparto }: PropsDeVista) {
  const grupos = useMemo(() => fuentesPorPublico(sources, borrador, personasPorPublico), [sources, borrador, personasPorPublico]);
  const todas = grupos.flatMap((grupo) => grupo.fuentes);
  const elegida = todas.find((item) => item.id === foco) ?? todas[0] ?? null;
  const recopiladores = elegida && elegida.papel === "respuestas" ? recopiladoresDeLaFuente(elegida.fuente, borrador, totales, sources) : [];
  if (!todas.length) {
    return (
      <div className="acr-in-fuentes" data-vacio="legitimo">
        <section className="acr-av-panel" aria-label="Fuentes del estudio">
          <header className="acr-av-panel-cabecera"><h3>Fuentes</h3></header>
          <VacioDeBloque icono={<Database size={15} />} titulo="El estudio todavía no tiene fuentes conectadas." descripcion='Cada encuesta se declara abajo; el padrón y el barrido, con "Conectar fuente".' />
        </section>
        {declaracion ? <section className="acr-av-panel acr-in-declaracion" aria-label="Declaración de las encuestas">{declaracion}</section> : null}
      </div>
    );
  }
  const leidas = todas.filter((item) => item.activa && item.ultimaLectura).length;
  return (
    <div className="acr-in-fuentes">
      <ListaDeConexiones
        titulo="Fuentes"
        ariaLabel="Fuentes del estudio"
        className="acr-in-conexiones"
        resumen={`${conteo(todas.length, "fuente", "fuentes")} en ${conteo(grupos.length, "público", "públicos")}, ${conteo(leidas, "leída", "leídas")}`}
      >
        {grupos.map((grupo) => (
          <section key={grupo.publico} className="acr-in-grupo" aria-label={`Fuentes de ${grupo.publico}`}>
            <h4 className="acr-in-grupo-rotulo">{grupo.publico} <span className="acr-av-num">{fmt(grupo.fuentes.length)}</span></h4>
            {grupo.fuentes.map((item) => {
              const esLaElegida = elegida?.id === item.id;
              const enlace = enlaceDeFuente(item.fuente);
              return (
                <TarjetaDeConexion
                  key={item.id}
                  clave={item.id}
                  icono={ICONO_DE_PAPEL[item.papel]}
                  papel={item.papelRotulo}
                  servicio={item.servicio}
                  nombre={item.nombre}
                  estado={estadoDeFuente(item)}
                  datos={datosDeFuente(item)}
                  apagada={!item.activa}
                  elegida={esLaElegida}
                  acciones={(
                    <>
                      {enlace.estado === "enlace" ? (
                        <PulsoButtonEnlace variant="ghost" size="sm" href={enlace.href} target="_blank" rel="noreferrer" title={enlace.titulo}>
                          <ExternalLink size={14} aria-hidden="true" /> Abrir en {item.servicio}
                        </PulsoButtonEnlace>
                      ) : null}
                      {esLaElegida ? null : (
                        <PulsoButton variant="secondary" size="sm" aria-expanded={false} onClick={() => onElegir(item.id)}>
                          <ChevronDown size={14} aria-hidden="true" /> Ver detalle
                        </PulsoButton>
                      )}
                    </>
                  )}
                >
                  {esLaElegida ? (
                    <DetalleDeFuente
                      elegida={item}
                      recopiladores={recopiladores}
                      totales={totales}
                      onIncluir={onIncluir}
                      onGuardar={onGuardar}
                      pendientes={pendientes}
                      guardando={guardando}
                      mensaje={mensaje}
                      reparto={reparto}
                    />
                  ) : null}
                </TarjetaDeConexion>
              );
            })}
          </section>
        ))}
      </ListaDeConexiones>
      {declaracion ? <section className="acr-av-panel acr-in-declaracion" aria-label="Declaración de las encuestas">{declaracion}</section> : null}
    </div>
  );
}

function conteo(n: number, uno: string, varios: string): string {
  return `${fmt(n)} ${n === 1 ? uno : varios}`;
}

/**
 * Insumos › Fuentes (ficha I2): una tarjeta por fuente, agrupadas por público;
 * la elegida (`foco=<fuente>`) abre debajo su reparto, sus recopiladores con las
 * cifras del cruce y el switch "Incluir". Se guarda con el mismo contrato de
 * siempre (`apiMonitoreoCollectorsConfig`); la declaración de cada encuesta
 * sigue debajo.
 */
export function Fuentes({
  sources,
  linkCollectors,
  configDeRecopilador,
  onStateChange,
  declaracion,
}: {
  sources: readonly MonitoreoSource[];
  linkCollectors: MonitoreoLinkCollector[];
  configDeRecopilador: (fila: AcreditacionCollectorRow, cambio: Partial<MonitoreoLinkCollector>) => MonitoreoLinkCollector;
  onStateChange?: (state: MonitoreoState) => void;
  declaracion?: ReactNode;
}) {
  const [foco, escribirFoco] = useFocoMonitoreo();
  const totales = useResumenDelCorte((estado) => estado.recopiladores);
  const { estado: cuotas } = useEstadoDeCuotas();
  const personasPorPublico = useMemo(() => {
    if (!cuotas?.publicos.length) return null;
    return new Map(cuotas.publicos.filter((item) => item.universo != null).map((item) => [normalizeSourceMatch(item.actor), Number(item.universo)]));
  }, [cuotas]);
  const [borrador, setBorrador] = useState<MonitoreoLinkCollector[]>(linkCollectors);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState<{ tono: "info" | "error"; texto: string } | null>(null);
  const firmaGuardada = firmaDeRecopiladores(linkCollectors);
  // Lo guardado manda cuando cambia; la firma lo resume sin depender de identidades.
  const guardadosRef = useRef(linkCollectors);
  guardadosRef.current = linkCollectors;
  useEffect(() => {
    setBorrador(guardadosRef.current);
  }, [firmaGuardada]);

  function incluir(fila: AcreditacionCollectorRow, incluido: boolean) {
    const siguiente = configDeRecopilador(fila, { enabled: incluido });
    setMensaje(null);
    setBorrador((actual) => [
      ...actual.filter((item) => `${item.source_id}::${item.collector_id}` !== `${siguiente.source_id}::${siguiente.collector_id}`),
      siguiente,
    ]);
  }

  async function guardar() {
    setGuardando(true);
    setMensaje(null);
    try {
      const result = await apiMonitoreoCollectorsConfig(borrador);
      onStateChange?.(result.state);
      setMensaje({ tono: "info", texto: "Recopiladores guardados." });
    } catch (e) {
      setMensaje({ tono: "error", texto: (e as Error).message });
    } finally {
      setGuardando(false);
    }
  }

  return (
    <FuentesVista
      sources={sources}
      borrador={borrador}
      totales={totales}
      foco={foco}
      onElegir={(id) => escribirFoco(id)}
      onIncluir={incluir}
      onGuardar={() => { void guardar(); }}
      pendientes={firmaDeRecopiladores(borrador) !== firmaGuardada}
      guardando={guardando}
      mensaje={mensaje}
      declaracion={declaracion}
      personasPorPublico={personasPorPublico}
      reparto={(elegida) => (
        <RepartoDeLaFuente
          key={elegida.id}
          elegida={elegida}
          variables={cuotas?.publicos.find((item) => normalizeSourceMatch(item.actor) === normalizeSourceMatch(elegida.publico))?.variables ?? []}
          onStateChange={onStateChange}
        />
      )}
    />
  );
}
