// Telefónica › Entrega › Asignación a operadores (ADR 0155 §4, etapa 5; vista `telefonica.entrega.asignacion`
// del prototipo aprobado): qué operadores atienden cada cuota (OperadoresPorCuota), con qué carga
// (CargaDeOperadores) y cuántos casos recibe cada uno (RepartoPorCuota). "Asignar" arma la base de barrido
// con la columna Responsable llena con este reparto.
//
// La pestaña lee y guarda la asignación con su propio módulo de API (materialTelefonicaReparto): la
// configuración del shell no trae `asignacion` ni `reparto`. Las cifras son las del backend; mientras un
// cambio viaja, la vista muestra los operadores y las cargas pedidas y la tabla conserva el último reparto
// confirmado (aria-busy). Un PUT a la vez: lleva la revisión que dejó el anterior y lo que se pide mientras
// tanto espera; como el PUT reemplaza la asignación entera, de lo que espera sólo sale lo último. Si R lo
// rechaza, se descarta lo que esperaba, el error queda a la vista y la configuración se relee.
//
// Con un reparto en uso (la base ya se descargó o Monitoreo leyó la hoja), un cambio no se guarda al hacerlo: queda en
// CambioDeReparto con los casos que cambian de operador y se aplica o se cancela.
//
// Contrato de Superficie: los dos bloques son miembros del grupo `material-campo/telefonica/entrega/asignacion`
// (intrinsic, declarado en el shell); Reparto va a todo el ancho. Mientras se lee
// la configuración, CargaDeBloque (kit) detiene el QA; con el dato o el error, la marca desaparece. C5: sin selección de Cálculo, el vacío
// dice la causa del backend (vacío legítimo).

import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import { apiMaterialTelefonicaBaseBarrido, type ConfigTelefonica } from "../../../api/materialTelefonica";
import {
  apiMaterialTelefonicaGuardarAsignacion,
  apiMaterialTelefonicaReparto,
  type AsignacionTelefonica as Asignacion,
  type ConfigDelReparto,
} from "../../../api/materialTelefonicaReparto";
import { apiVolverAlRepartoAnterior } from "../../../api/materialTelefonicaRepartoVigente";
import { CargaDeBloque } from "../../../components/CargaDeBloque";
import { ContenedorEntregable } from "../../../components/entregables/ContenedorEntregable";
import { errorLegible } from "../../../components/entregables/generacionModelo";
import { useGeneracion } from "../../../components/entregables/useGeneracion";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { Panel } from "../../../components/Panel";
import { PulsoButton } from "../../../components/PulsoButton";
import { LayoutGrid, Users } from "../../../vendor/lucide-react";
import { MODULO_MATERIAL } from "../entregas/modeloEntrega";
import {
  avisoSinOperadores,
  cambiarCarga,
  cambiarVariable,
  cargaDe,
  cuotasDeLaVista,
  filasDelReparto,
  hayCasosAsignados,
  marcarOperador,
  mismaAsignacion,
  operadoresEfectivos,
  otraSemilla,
  quitarOperador,
} from "./modeloAsignacion";
import { OperadoresPorCuota } from "./OperadoresPorCuota";
import { useNombreOficial } from "../../home/useNombreOficial";
import { ImpresionDelGuion } from "../impreso/ImpresionDelGuion";
import { useFichasDeOperador } from "../impreso/useFichasDeOperador";
import { CambioDeReparto } from "./CambioDeReparto";
import { tituloDelCambio } from "./modeloCambioDeReparto";
import { useRepartoPrevio } from "./useRepartoPrevio";
import { VueltaAlReparto } from "./VueltaAlReparto";
import { RepartoDeLaHojaAviso } from "./RepartoDeLaHojaAviso";
import { RepartoPorCuota } from "./RepartoPorCuota";
import "./asignacion.css";

type Props = {
  config: ConfigTelefonica;
  /** Origen › Operadores de esta misma campaña. */
  hrefOperadores: string;
  /** Relee la configuración del shell tras guardar, así las otras pestañas parten de la revisión nueva. */
  onCambio?: () => void;
};

function mensaje(e: unknown, porDefecto: string): string {
  return e instanceof Error ? errorLegible(e).causa : porDefecto;
}

/** La asignación de la campaña: lectura, guardado en fila (un PUT a la vez) y la asignación vigente. */
export function useAsignacionTelefonica(campaignId: string, revisionDelShell: number, onCambio?: () => void) {
  const [datos, setDatos] = useState<ConfigDelReparto | null>(null);
  const [error, setError] = useState("");
  const [pendiente, setPendiente] = useState<Asignacion | null>(null);
  const revision = useRef(0);
  const deseada = useRef<{ asignacion: Asignacion; responsables?: readonly string[]; deLaHoja?: boolean } | null>(null);
  const enVuelo = useRef(false);
  const vivo = useRef(true);
  const leida = useRef(false);
  const releerShell = useRef(onCambio);
  releerShell.current = onCambio;

  const aceptar = useCallback((c: ConfigDelReparto) => {
    // Una lectura que llega después de un guardado más nuevo no lo pisa.
    if (!vivo.current || c.revision < revision.current) return;
    revision.current = c.revision;
    setDatos(c);
  }, []);

  const leer = useCallback(async () => {
    try {
      aceptar(await apiMaterialTelefonicaReparto(campaignId));
      if (vivo.current) setError("");
    } catch (e: unknown) {
      if (vivo.current) setError(mensaje(e, "No se pudo leer la asignación de la campaña."));
    }
  }, [aceptar, campaignId]);

  useEffect(() => {
    vivo.current = true;
    return () => { vivo.current = false; };
  }, []);

  // Al abrir, y cuando el shell trae una revisión más nueva que la leída (otra pestaña cambió operadores).
  useEffect(() => {
    if (enVuelo.current) return;
    if (!leida.current || revisionDelShell > revision.current) {
      leida.current = true;
      void leer();
    }
  }, [leer, revisionDelShell]);

  const bombear = useCallback(async (): Promise<void> => {
    if (enVuelo.current || !deseada.current) return;
    const { asignacion, responsables, deLaHoja } = deseada.current;
    deseada.current = null;
    enVuelo.current = true;
    let ok = true;
    try {
      aceptar(await apiMaterialTelefonicaGuardarAsignacion(campaignId, asignacion, revision.current, responsables, deLaHoja));
    } catch (e: unknown) {
      ok = false;
      deseada.current = null;
      if (vivo.current) setError(mensaje(e, "No se pudo guardar la asignación."));
      // Se relee antes de soltar la fila: lo pedido después saldría con la revisión vieja.
      try { aceptar(await apiMaterialTelefonicaReparto(campaignId)); } catch { /* el error del guardado ya explica el fallo */ }
    } finally {
      enVuelo.current = false;
    }
    if (deseada.current) {
      await bombear();
      return;
    }
    if (vivo.current) setPendiente(null);
    if (ok) releerShell.current?.();
  }, [aceptar, campaignId]);

  const pedir = useCallback((asignacion: Asignacion, responsables?: readonly string[], deLaHoja?: boolean) => {
    deseada.current = { asignacion, responsables, deLaHoja };
    setPendiente(asignacion);
    setError("");
    void bombear();
  }, [bombear]);

  /** El reparto de antes del último cambio, con sus operadores y sus cargas. */
  const volver = useCallback(async () => {
    if (enVuelo.current) return;
    enVuelo.current = true;
    setError("");
    try {
      aceptar(await apiVolverAlRepartoAnterior(campaignId, revision.current));
      releerShell.current?.();
    } catch (e: unknown) {
      if (vivo.current) setError(mensaje(e, "No se pudo volver al reparto anterior."));
    } finally {
      enVuelo.current = false;
    }
  }, [aceptar, campaignId]);

  const vigente = pendiente ?? datos?.asignacion ?? null;
  return { datos, vigente, guardando: pendiente !== null, error, pedir, leer, volver };
}

export function AsignacionTelefonica({ config, hrefOperadores, onCambio }: Props) {
  const navigate = useNavigate();
  const campaignId = config.campaign_id;
  const { datos, vigente: guardada, guardando, error, pedir, leer, volver } = useAsignacionTelefonica(campaignId, config.revision, onCambio);
  // Con un reparto en uso, lo que se cambia queda sin aplicar hasta ver qué casos cambian de operador.
  const enUso = Boolean(datos?.en_uso.desde);
  const [borrador, setBorrador] = useState<Asignacion | null>(null);
  const vigente = (enUso ? borrador : null) ?? guardada;
  const cambio = useRepartoPrevio(campaignId, enUso ? borrador : null);
  const gen = useGeneracion({ titulo: "Base de barrido", modulo: MODULO_MATERIAL, formato: "xlsx", articulo: "la" });
  const estudio = useNombreOficial()?.trim() ?? "";
  // Fichas de operador: se lee el guion guardado (o el de partida) y se imprime una hoja por operador con casos.
  const fichas = useFichasDeOperador(campaignId);

  if (config.responsables.length === 0) {
    return (
      <Panel className="rec-tel-tarjeta rec-tel-asg-bloque" data-entra="sube" data-qa-geometry-member title={<><Users size={16} aria-hidden /> Operadores por cuota</>}>
        <EstadoVacio
          icono={<Users size={18} />}
          titulo="Sin operadores"
          descripcion="La lista de operadores de la campaña está vacía."
          accion={<PulsoButton variant="secondary" size="sm" onClick={() => navigate(hrefOperadores)}>Abrir Operadores</PulsoButton>}
        />
      </Panel>
    );
  }

  if (!datos || !vigente || !guardada) {
    return (
      <Panel
        className="rec-tel-tarjeta rec-tel-asg-bloque"
        data-entra="sube"
        data-qa-geometry-member
        title={<><LayoutGrid size={16} aria-hidden /> Operadores por cuota</>}
      >
        {error ? <p className="rec-terr-error" role="alert">{error}</p> : <CargaDeBloque label="Leyendo la asignación" />}
      </Panel>
    );
  }

  const { reparto } = datos;
  const cuotas = cuotasDeLaVista(datos, vigente);
  // Las columnas de la tabla son las cuotas con casos, en el orden del backend.
  const columnas = reparto.cuotas.map((q) => q.valor);
  const bloqueoDeAsignar = !reparto.disponible ? reparto.causa
    : borrador ? "Hay un cambio de reparto sin aplicar."
    : !hayCasosAsignados(reparto) ? "Ninguna cuota tiene operadores marcados."
    : null;
  const editar = (siguiente: Asignacion) => {
    if (enUso) setBorrador(mismaAsignacion(datos, siguiente, guardada) ? null : siguiente);
    else pedir(siguiente);
  };
  const aplicar = (siguiente: Asignacion | null) => { if (siguiente) editar(siguiente); };

  return (
    <>
      <RepartoDeLaHojaAviso campaignId={campaignId} datos={datos} vigente={guardada} guardando={guardando || borrador !== null} pedir={pedir} />
      <OperadoresPorCuota
        cuotas={cuotas}
        responsables={datos.responsables}
        estratos={datos.estratos}
        variable={vigente.variable_cuota}
        causa={reparto.disponible ? null : reparto.causa}
        guardando={guardando}
        onMarcar={(q, o) => aplicar(marcarOperador(datos, vigente, q, o))}
        onQuitar={(q, o) => aplicar(quitarOperador(datos, vigente, q, o))}
        onVariable={(v) => aplicar(cambiarVariable(vigente, v))}
      />
      {error ? <p className="rec-terr-error rec-tel-asg-bloque" role="alert">{error}</p> : null}
      {borrador && enUso ? (
        <CambioDeReparto
          titulo={tituloDelCambio(
            operadoresEfectivos(datos, guardada), operadoresEfectivos(datos, borrador),
            borrador.semilla !== guardada.semilla, borrador.variable_cuota !== guardada.variable_cuota,
          )}
          previa={cambio.previa}
          error={cambio.error}
          aplicando={guardando}
          onCancelar={() => setBorrador(null)}
          onAplicar={() => { pedir(borrador); setBorrador(null); }}
        />
      ) : datos.en_uso.se_puede_volver ? (
        <VueltaAlReparto desde={datos.en_uso.desde} ocupado={guardando} onVolver={() => { void volver(); }} />
      ) : null}
      {fichas.error ? <p className="rec-terr-error rec-tel-asg-bloque" role="alert">{fichas.error}</p> : null}
      <div className="rec-tel-asg-par rec-tel-asg-bloque" data-entra="sube">
        <RepartoPorCuota
          disponible={reparto.disponible}
          cuotas={columnas}
          filas={filasDelReparto(reparto, columnas)}
          aviso={avisoSinOperadores(reparto)}
          semilla={vigente.semilla}
          guardando={guardando}
          bloqueoDeAsignar={bloqueoDeAsignar}
          asignando={gen.estado.fase === "en_curso"}
          cargaDe={(o) => cargaDe(vigente, o)}
          onCarga={(o, c) => aplicar(cambiarCarga(vigente, o, c))}
          onSortear={() => editar(otraSemilla(guardada))}
          onAsignar={() => { void gen.ejecutar(() => apiMaterialTelefonicaBaseBarrido(campaignId)).then(leer); }}
          salida={<ContenedorEntregable estado={gen.estado} forma="bloque" onCerrar={gen.cerrar} />}
          onImprimirFichas={() => { void fichas.imprimir(); }}
          imprimiendo={fichas.ocupado}
        />
      </div>
      {fichas.guion ? (
        <ImpresionDelGuion
          campana={fichas.guion.campana}
          estudio={estudio}
          borrador={fichas.guion}
          config={config}
          variableDeCuota={vigente.variable_cuota}
          operadores={reparto.por_operador.filter((p) => p.total > 0).map((p) => ({
            nombre: p.operador,
            casos: p.total,
            cuotas: columnas.map((q) => ({ valor: q, casos: p.casos[q] ?? 0 })),
          }))}
          alTerminar={fichas.terminar}
        />
      ) : null}
    </>
  );
}
