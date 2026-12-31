import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Termino } from "../../../../../components/Termino";
import { Check, ChevronDown, ClipboardCheck, ClipboardList, Database, ExternalLink, ListChecks, Loader2, Plus, RefreshCw, UsersRound, type LucideIcon } from "../../../../../vendor/lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { AbrirEnModulo } from "../../../../../components/AbrirEnModulo";
import { PulsoSelect } from "../../../../../components/PulsoSelect";
import { PulsoInput } from "../../../../../components/PulsoInput";
import { pedirConfirmacion } from "../../../../../components/ConfirmarAccion";
import { enumerar } from "../../../../../lib/enumerar";
import type { MonitoreoActorUnit } from "../../../../../api/monitoreo";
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
import { canalDeFuente, publicosDelMapa } from "./publicosModelo";
import { basesDelActor, type BasesDelPublico } from "../../../fuentes/rosterDeActores";
import { useEstadoDeCuotas } from "./useEstadoDeCuotas";
import { canalSegunMaterial, firmaDeRecopiladores, publicosParaElegir, fuentesPorPublico, publicoConPadronCompartido, recopiladoresDeLaFuente, TODOS_LOS_PUBLICOS, rutaDeCanalesEnMaterial, type FuenteDelMaestro, type RecopiladorDelDetalle } from "./fuentesModelo";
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
  /** Nombre con que el equipo reconoce al recopilador; vacío vuelve al de la plataforma. */
  onAlias?: (fila: AcreditacionCollectorRow, alias: string) => void;
  onGuardar: () => void;
  pendientes: boolean;
  guardando: boolean;
  mensaje?: { tono: "info" | "error"; texto: string } | null;
  /** El elenco del estudio: los públicos a elegir y sus canales según Material de campo. */
  unidades?: readonly MonitoreoActorUnit[];
  /** Conectar o cambiar el padrón de un público (abre "Conectar fuente" con el público elegido). */
  onConectarPadron?: (publico: string) => void;
  /** Reasignar la encuesta a otro público. */
  onCambiarPublico?: (fuente: MonitoreoSource, publico: string) => Promise<void>;
  /** El salto a los canales del público en Material de campo. */
  enlaceDeCanales?: (unidadId: string | null) => ReactNode;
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

function datosDeFuente(item: FuenteDelMaestro, unidades: readonly MonitoreoActorUnit[]): DatoDeConexion[] {
  const { fuente } = item;
  const datos: DatoDeConexion[] = [
    // Una encuesta muestra sus respuestas: con Kobo cada versión del formulario es otra tarjeta del público, con
    // su propia cifra y su llave, sin tabla de recopiladores (eso solo existe en SurveyMonkey).
    { rotulo: item.papel === "padron" ? "Personas" : item.papel === "respuestas" ? "Respuestas" : "Filas leídas", valor: item.filas == null ? "Sin contar" : fmt(item.filas), cifra: item.filas != null },
    { rotulo: "Última lectura", valor: item.ultimaLectura ? corteCorto(item.ultimaLectura) : "Sin leer", tono: item.ultimaLectura ? undefined : "aviso" },
  ];
  if (item.papel === "respuestas") {
    // El canal lo declara Material de campo por público y ronda; aquí solo se lee.
    // Sin público en el elenco queda el canal con que se conectó la encuesta.
    const material = canalSegunMaterial(item.publico, unidades);
    datos.push(material.unidadId || unidades.length
      ? { rotulo: "Canal", valor: material.texto }
      : { rotulo: "Canal", valor: canalDeFuente(fuente) });
    datos.push({ rotulo: "Llave de la respuesta", valor: fuente.declared_person_code_label || fuente.declared_person_code_var || "La detecta el motor" });
  }
  return datos;
}

function TablaDeRecopiladores({ recopiladores, onIncluir, onAlias, guardando }: { recopiladores: RecopiladorDelDetalle[]; onIncluir: PropsDeVista["onIncluir"]; onAlias?: PropsDeVista["onAlias"]; guardando: boolean }) {
  return (
    <div className="acr-pr-cola-marco acr-in-recopiladores" data-qa-geometry-capacity="owned">
      <table className="acr-pub-tabla">
        <thead>
          <tr>
            <th scope="col">Recopilador</th>
            <th scope="col">Alias</th>
            <th scope="col">Tipo</th>
            <th scope="col" className="is-num">Respuestas</th>
            <th scope="col" className="is-num"><Termino>Efectivas</Termino></th>
            <th scope="col">Canal</th>
            <th scope="col">Incluir</th>
          </tr>
        </thead>
        <tbody>
          {recopiladores.map((item) => (
            <tr key={item.fila.key} className={item.incluido ? undefined : "is-excluida"}>
              <th scope="row">{item.fila.platformName || item.nombre}</th>
              <td>
                {onAlias ? (
                  <PulsoInput
                    size="sm"
                    className="acr-in-alias"
                    value={item.fila.alias && item.fila.alias !== item.fila.platformName ? item.fila.alias : ""}
                    placeholder="Sin alias"
                    aria-label={`Alias de ${item.fila.platformName || item.nombre}`}
                    disabled={guardando}
                    onChange={(evento) => onAlias(item.fila, evento.target.value)}
                  />
                ) : (item.fila.alias && item.fila.alias !== item.fila.platformName ? item.fila.alias : "Sin alias")}
              </td>
              <td>{item.tipo}</td>
              <td className="is-num" title={item.ambiguo ? "Otra encuesta tiene un recopilador con el mismo nombre; el cruce no los distingue." : undefined}>{item.respuestas == null ? "Sin dato" : fmt(item.respuestas)}</td>
              <td className="is-num">{item.efectivas == null ? "Sin dato" : fmt(item.efectivas)}</td>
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

/**
 * El público de una encuesta, que se puede reasignar, y su canal, que viene de
 * Material de campo. Reemplaza a las fichas de "Encuestas en plataforma", que
 * repetían la encuesta y declaraban un "Canal base" propio de Monitoreo.
 */
function PublicoYCanal({ elegida, unidades, publicos, onCambiarPublico, enlaceDeCanales }: {
  elegida: FuenteDelMaestro;
  unidades: readonly MonitoreoActorUnit[];
  /** El elenco visible: los públicos declarados más los que solo viven en fuentes. */
  publicos: readonly string[];
  onCambiarPublico?: PropsDeVista["onCambiarPublico"];
  enlaceDeCanales?: PropsDeVista["enlaceDeCanales"];
}) {
  const actual = elegida.publico === "Sin público" || elegida.publico === TODOS_LOS_PUBLICOS ? "" : elegida.publico;
  const [publico, setPublico] = useState(actual);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const opciones = useMemo(() => {
    const nombres = [...new Set([...publicos, actual].filter(Boolean))];
    return nombres.sort((a, b) => a.localeCompare(b, "es")).map((nombre) => ({ value: nombre, label: nombre }));
  }, [publicos, actual]);
  const material = canalSegunMaterial(publico || actual, unidades);
  async function guardar() {
    if (!onCambiarPublico || !publico) return;
    const respuestas = elegida.filas == null ? "sus respuestas" : `sus ${fmt(elegida.filas)} ${elegida.filas === 1 ? "respuesta" : "respuestas"}`;
    const confirmada = await pedirConfirmacion({
      titulo: "Cambiar el público de la encuesta",
      causa: `${elegida.nombre} pasa de ${actual || "sin público"} a ${publico}. Al actualizar el corte, ${respuestas} cuentan en ${publico}: cambian las efectivas y el avance de los dos públicos. Se puede volver a elegir ${actual || "otro público"} aquí mismo.`,
      accion: "Cambiar el público",
      tono: "modulo",
    });
    if (!confirmada) return;
    setGuardando(true);
    setError("");
    try {
      await onCambiarPublico(elegida.fuente, publico);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setGuardando(false);
    }
  }
  return (
    <section className="acr-in-detalle-bloque" aria-label={`Público y canal de ${elegida.nombre}`}>
      <div className="acr-in-publico-canal">
        <div className="acr-in-campo">
          <span className="acr-in-campo-rotulo">Público</span>
          <div className="acr-in-campo-control">
            <PulsoSelect
              value={publico}
              onValueChange={(valor) => setPublico(valor)}
              options={opciones}
              placeholder="Elige el público"
              size="sm"
              disabled={guardando || !onCambiarPublico}
              ariaLabel={`Público de ${elegida.nombre}`}
            />
            {onCambiarPublico ? (
              <PulsoButton variant="secondary" size="sm" onClick={() => { void guardar(); }} disabled={guardando || !publico || publico === actual}>
                {guardando ? <Loader2 size={14} className="pulso-spin" aria-hidden="true" /> : <Check size={14} aria-hidden="true" />} Guardar
              </PulsoButton>
            ) : null}
          </div>
        </div>
        <div className="acr-in-campo">
          <span className="acr-in-campo-rotulo">Canal</span>
          <div className="acr-in-campo-control">
            <span className="acr-in-campo-valor">{material.texto}{material.declarado ? null : <small> (sin rondas en Material)</small>}</span>
            {enlaceDeCanales ? enlaceDeCanales(material.unidadId) : null}
          </div>
        </div>
      </div>
      {error ? <Alert kind="error">{error}</Alert> : null}
    </section>
  );
}

/** Lo que se abre bajo la tarjeta elegida: público y canal, reparto del padrón, recopiladores y su guardado. */
function DetalleDeFuente({ elegida, recopiladores, totales, onIncluir, onAlias, onGuardar, pendientes, guardando, mensaje, reparto, unidades, publicos, onCambiarPublico, enlaceDeCanales }: {
  elegida: FuenteDelMaestro;
  recopiladores: RecopiladorDelDetalle[];
  totales: PropsDeVista["totales"];
  onIncluir: PropsDeVista["onIncluir"];
  onAlias?: PropsDeVista["onAlias"];
  onGuardar: () => void;
  pendientes: boolean;
  guardando: boolean;
  mensaje: PropsDeVista["mensaje"];
  reparto: PropsDeVista["reparto"];
  unidades: readonly MonitoreoActorUnit[];
  publicos: readonly string[];
  onCambiarPublico?: PropsDeVista["onCambiarPublico"];
  enlaceDeCanales?: PropsDeVista["enlaceDeCanales"];
}) {
  const conRecopiladores = elegida.fuente.kind === "surveymonkey";
  const esEncuesta = elegida.papel === "respuestas";
  const repartoDeLaFuente = reparto ? reparto(elegida) : null;
  if (!esEncuesta && !conRecopiladores && !repartoDeLaFuente && !mensaje) return null;
  return (
    <div className="acr-in-detalle">
      {esEncuesta ? <PublicoYCanal key={elegida.id} elegida={elegida} unidades={unidades} publicos={publicos} onCambiarPublico={onCambiarPublico} enlaceDeCanales={enlaceDeCanales} /> : null}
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
          <TablaDeRecopiladores recopiladores={recopiladores} onIncluir={onIncluir} onAlias={onAlias} guardando={guardando} />
        </section>
      ) : conRecopiladores ? (
        <Alert kind="warn">Faltan los nombres de los recopiladores: actualiza la fuente para traerlos de SurveyMonkey.</Alert>
      ) : null}
    </div>
  );
}

/**
 * Las bases que le faltan a un público, según lo que pide su canal (`basesQueNecesita`): el padrón si se le
 * escribe o se le visita, el barrido si se le llama. A quien solo se llama no se le pide padrón: su barrido lo cubre.
 */
export function faltantesDelGrupo(fuentes: readonly FuenteDelMaestro[], bases: BasesDelPublico, padronCompartido = false) {
  // Un padrón compartido (por columna o repartido) ya trae a este público.
  const tiene = (papel: FuenteDelMaestro["papel"]) => (papel === "padron" && padronCompartido) || fuentes.some((item) => item.papel === papel);
  const faltan: Array<{ papel: "padron" | "barrido"; rotulo: string; nombre: string; detalle: string; accion: string }> = [];
  if (bases.padron && !tiene("padron")) {
    faltan.push({ papel: "padron", rotulo: "Padrón", nombre: "Sin padrón", detalle: "Sin padrón el avance de este público no tiene contra qué medirse.", accion: "Conectar padrón" });
  }
  if (bases.barrido && !tiene("barrido")) {
    faltan.push({
      papel: "barrido",
      rotulo: "Barrido",
      nombre: "Sin barrido",
      detalle: bases.padron
        ? "Tiene una ronda telefónica: el barrido trae el estado de cada llamada."
        : "Solo se llama: el barrido trae el estado de cada llamada y es la base de su avance, sin padrón aparte.",
      accion: "Conectar barrido",
    });
  }
  return faltan;
}

export function FuentesVista({ sources, borrador, totales, foco, onElegir, onIncluir, onAlias, onGuardar, pendientes, guardando, mensaje, unidades = [], onConectarPadron, onCambiarPublico, enlaceDeCanales, personasPorPublico = null, reparto }: PropsDeVista) {
  const grupos = useMemo(() => fuentesPorPublico(sources, borrador, personasPorPublico), [sources, borrador, personasPorPublico]);
  const publicos = useMemo(() => publicosParaElegir(unidades, sources), [unidades, sources]);
  const todas = grupos.flatMap((grupo) => grupo.fuentes);
  const elegida = todas.find((item) => item.id === foco) ?? todas[0] ?? null;
  const recopiladores = elegida && elegida.papel === "respuestas" ? recopiladoresDeLaFuente(elegida.fuente, borrador, totales, sources) : [];
  if (!todas.length) {
    return (
      <div className="acr-in-fuentes" data-vacio="legitimo">
        <section className="acr-av-panel" aria-label="Fuentes del estudio">
          <header className="acr-av-panel-cabecera"><h3>Fuentes</h3></header>
          <VacioDeBloque icono={<Database size={15} />} titulo="El estudio todavía no tiene fuentes conectadas." descripcion='El padrón, las encuestas y el barrido se conectan con "Conectar fuente".' />
        </section>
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
        resumen={`${conteo(todas.length, "fuente", "fuentes")}, ${conteo(leidas, "leída", "leídas")}`}
      >
        {grupos.map((grupo) => (
          <section key={grupo.publico} className="acr-in-grupo" aria-label={`Fuentes de ${grupo.publico}`}>
            <h4 className="acr-in-grupo-rotulo">{grupo.publico} <span className="acr-av-num">{fmt(grupo.fuentes.length)}</span></h4>
            {grupo.publico === "Sin público" || grupo.publico === TODOS_LOS_PUBLICOS ? null : faltantesDelGrupo(
              grupo.fuentes,
              basesDelActor(unidades, grupo.publico),
              publicoConPadronCompartido(grupo.publico, sources),
            ).map((falta) => (
              <TarjetaDeConexion
                key={falta.papel}
                clave={`sin-${falta.papel}-${grupo.publico}`}
                icono={ICONO_DE_PAPEL[falta.papel]}
                papel={falta.rotulo}
                nombre={falta.nombre}
                detalle={falta.detalle}
                estado={{ texto: "Pendiente", tono: "warn" }}
                datos={[]}
                acciones={onConectarPadron ? (
                  <PulsoButton variant="secondary" size="sm" onClick={() => onConectarPadron(grupo.publico)}>
                    <Plus size={14} aria-hidden="true" /> {falta.accion}
                  </PulsoButton>
                ) : null}
              />
            ))}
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
                  detalle={item.papel === "padron" ? detalleDelPadron(item) : undefined}
                  datos={datosDeFuente(item, unidades)}
                  apagada={!item.activa}
                  elegida={esLaElegida}
                  acciones={(
                    <>
                      {enlace.estado === "enlace" ? (
                        <PulsoButtonEnlace variant="ghost" size="sm" href={enlace.href} target="_blank" rel="noreferrer" title={enlace.titulo}>
                          <ExternalLink size={14} aria-hidden="true" /> Abrir en {item.servicio}
                        </PulsoButtonEnlace>
                      ) : null}
                      {item.papel === "padron" && onConectarPadron ? (
                        <PulsoButton variant="ghost" size="sm" onClick={() => onConectarPadron(item.publico)}>
                          <RefreshCw size={14} aria-hidden="true" /> Cambiar
                        </PulsoButton>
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
                      onAlias={onAlias}
                      onGuardar={onGuardar}
                      pendientes={pendientes}
                      guardando={guardando}
                      mensaje={mensaje}
                      reparto={reparto}
                      unidades={unidades}
                      publicos={publicos}
                      onCambiarPublico={onCambiarPublico}
                      enlaceDeCanales={enlaceDeCanales}
                    />
                  ) : null}
                </TarjetaDeConexion>
              );
            })}
          </section>
        ))}
      </ListaDeConexiones>
    </div>
  );
}

/** La pestaña de la hoja y, si el padrón se reparte, los públicos que alimenta. */
function detalleDelPadron(item: FuenteDelMaestro): string | undefined {
  const hoja = item.fuente.sheet_binding?.sheet_name ?? "";
  const publicos = publicosDelMapa(item.fuente);
  const partes = [hoja ? `Pestaña ${hoja}` : "", publicos.length ? `Alimenta a ${publicos.join(", ")}` : ""].filter(Boolean);
  return partes.length ? partes.join(". ") : undefined;
}

/** Qué cambia al guardar los recopiladores, dicho con nombres, para la confirmación. */
export function textoDeCambiosDeRecopiladores(guardados: readonly MonitoreoLinkCollector[], borrador: readonly MonitoreoLinkCollector[]): string {
  const clave = (item: MonitoreoLinkCollector) => `${item.source_id}::${item.collector_id}`;
  const antes = new Map(guardados.map((item) => [clave(item), item]));
  const nombre = (item: MonitoreoLinkCollector) => item.collector_name || item.collector_id;
  const salen: string[] = [];
  const entran: string[] = [];
  const renombrados: string[] = [];
  for (const item of borrador) {
    const previo = antes.get(clave(item));
    const incluidoAntes = previo ? previo.enabled !== false : true;
    if (incluidoAntes && item.enabled === false) salen.push(nombre(item));
    if (!incluidoAntes && item.enabled !== false) entran.push(nombre(item));
    if (previo && previo.collector_name !== item.collector_name) renombrados.push(nombre(item));
  }
  const partes = [
    salen.length ? `${enumerar(salen)} ${salen.length === 1 ? "deja" : "dejan"} de contar: sus respuestas salen del avance al actualizar el corte.` : "",
    entran.length ? `${enumerar(entran)} ${entran.length === 1 ? "vuelve" : "vuelven"} a contar en el avance al actualizar el corte.` : "",
    renombrados.length ? `Cambia el alias de ${enumerar(renombrados)}; las cifras no cambian.` : "",
  ].filter(Boolean);
  return partes.length ? partes.join(" ") : "Se guarda la configuración de los recopiladores tal como está.";
}

function conteo(n: number, uno: string, varios: string): string {
  return `${fmt(n)} ${n === 1 ? uno : varios}`;
}

/**
 * Insumos › Fuentes (ficha I2): una tarjeta por fuente, agrupadas por público;
 * la elegida (`foco=<fuente>`) abre debajo su reparto, sus recopiladores con las
 * cifras del cruce y el switch "Incluir". Se guarda con el mismo contrato de
 * siempre (`apiMonitoreoCollectorsConfig`). Es el único lugar de los padrones y
 * las encuestas: el público de cada encuesta se elige en su tarjeta y el canal
 * se lee de Material de campo.
 */
export function Fuentes({
  sources,
  linkCollectors,
  configDeRecopilador,
  onStateChange,
  unidades = [],
  onCambiarPublico,
}: {
  sources: readonly MonitoreoSource[];
  linkCollectors: MonitoreoLinkCollector[];
  configDeRecopilador: (fila: AcreditacionCollectorRow, cambio: Partial<MonitoreoLinkCollector>) => MonitoreoLinkCollector;
  onStateChange?: (state: MonitoreoState) => void;
  unidades?: readonly MonitoreoActorUnit[];
  onCambiarPublico?: (fuente: MonitoreoSource, publico: string) => Promise<void>;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  // "Conectar fuente" es la puerta única: se abre con el público ya elegido (`?foco=`).
  function conectarPadron(publico: string) {
    const params = new URLSearchParams(location.search);
    params.set("panel", "conectar-fuente");
    params.set("foco", publico);
    navigate({ pathname: location.pathname, search: params.toString() }, { replace: true });
  }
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

  function cambiarAlias(fila: AcreditacionCollectorRow, alias: string) {
    const siguiente = configDeRecopilador(fila, { collector_name: alias.trim() ? alias : fila.platformName || fila.collectorId });
    setMensaje(null);
    setBorrador((actual) => [
      ...actual.filter((item) => `${item.source_id}::${item.collector_id}` !== `${siguiente.source_id}::${siguiente.collector_id}`),
      siguiente,
    ]);
  }

  function incluir(fila: AcreditacionCollectorRow, incluido: boolean) {
    const siguiente = configDeRecopilador(fila, { enabled: incluido });
    setMensaje(null);
    setBorrador((actual) => [
      ...actual.filter((item) => `${item.source_id}::${item.collector_id}` !== `${siguiente.source_id}::${siguiente.collector_id}`),
      siguiente,
    ]);
  }

  async function guardar() {
    const confirmada = await pedirConfirmacion({
      titulo: "Guardar los recopiladores",
      causa: textoDeCambiosDeRecopiladores(linkCollectors, borrador),
      accion: "Guardar los recopiladores",
      tono: "modulo",
    });
    if (!confirmada) return;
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
      onAlias={cambiarAlias}
      onGuardar={() => { void guardar(); }}
      pendientes={firmaDeRecopiladores(borrador) !== firmaGuardada}
      guardando={guardando}
      mensaje={mensaje}
      unidades={unidades}
      onConectarPadron={conectarPadron}
      onCambiarPublico={onCambiarPublico}
      enlaceDeCanales={(unidadId) => (
        <AbrirEnModulo modulo="material-campo" ruta={rutaDeCanalesEnMaterial(unidadId)} vista="los canales" variant="link" />
      )}
      personasPorPublico={personasPorPublico}
      reparto={(elegida) => (
        <RepartoDeLaFuente
          key={elegida.id}
          elegida={elegida}
          variables={cuotas?.publicos.find((item) => normalizeSourceMatch(item.actor) === normalizeSourceMatch(elegida.publico))?.variables ?? []}
          personasPorPublico={personasPorPublico}
          onStateChange={onStateChange}
        />
      )}
    />
  );
}
