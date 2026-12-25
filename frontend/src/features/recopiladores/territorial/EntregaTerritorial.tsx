// Territorial › Entrega (ADR 0155 §1): en Plan de campo, el tablero de la asignación (quién lleva cada UMP o
// ficha) y el panel para asignarla desde el Excel que llena la coordinadora de campo; en Traspaso a Monitoreo,
// qué recibe Monitoreo de esta campaña. Etapas 9 y 10: los supervisores de mesa y de campo (SupervisoresDelPlan) y, en
// cuotas sin fichas, el encuestador de cada zona con su selector.
//
// Sin Plan de campo (Gonzalo, 16/11/2026: los encuestadores hacen lo que pueden cada día y no hay una cuota diaria;
// la meta se cumple al cierre del campo, y eso lo sigue Monitoreo). El componente y sus motores quedan
// en el repo hasta retirarlos con su ADR.
//
// Contrato de Superficie: una tarjeta con título (C1), su vacío propio sin
// muestra (C3) y el scroll del panel de la sección (C4).

import { useMemo } from "react";
import { Users } from "../../../vendor/lucide-react";
import { Link } from "react-router-dom";
import { serializarDireccion } from "../../../lib/navegacion/direccion";

import type { UnidadesTerritoriales } from "../../../api/materialTerritorial";
import { BarraAsignacion, useAsignacionEquipo } from "./AsignacionEquipo";
import "./asignacion.css";
import { AvisoDesactualizada, VacioSinFuente } from "./UnidadesTerritoriales";
import { PulsoButton } from "../../../components/PulsoButton";
import { Panel } from "../../../components/Panel";
import { CargaDeBloque } from "../../../components/CargaDeBloque";
import { TableroDeEntrega, VOCABULARIO_FICHAS } from "./TableroDeEntrega";
import { armarTableroCuotas } from "./modeloTableroCuotas";
import { armarTablero } from "./modeloTablero";
import { ZonasAsignadas, type AsignarZona } from "./ZonasAsignadas";
import { PasarAOtroEncuestador } from "./PasarAOtroEncuestador";
import { SupervisoresDelPlan } from "./SupervisoresDelPlan";
import { cuerpoConZona, motivoDeBloqueo } from "./modeloAsignacion";
import { AbrirEnModulo } from "../../../components/AbrirEnModulo";
import { TraspasoAMonitoreo } from "../campanas/TraspasoAMonitoreo";
import { A_MONITOREO_TERRITORIAL, PROPIO_TERRITORIAL, coberturaDeAsignacion, filasDelTraspasoTerritorial } from "../campanas/filasDelTraspaso";
import "./paquetes.css";
import "./tableroEntrega.css";
import "./unidades.css";

/** Donde Monitoreo cruza lo asignado con lo observado. */
const A_MONITOREO_EQUIPO = serializarDireccion({ modulo: "monitoreo", modo: "territorial", seccion: "control", pestana: "equipo" });

type Props = {
  unidades: UnidadesTerritoriales | null;
  /** ADR 0155 §1: Entrega › Plan de campo (la asignación) o Entrega › Traspaso a Monitoreo. */
  vista: "plan" | "traspaso";
  /** Lleva a una UMP en Origen de la muestra, con su inspector abierto. */
  hrefDeUmp?: (id: string) => string;
  /** Lo que campo declaró en el Excel de asignación, por UMP o ficha (vacío si no lo subió). */
  estadoDeCampo?: ReadonlyMap<string, string>;
};

const SIN_ESTADOS: ReadonlyMap<string, string> = new Map();

export function EntregaTerritorial({ unidades, vista, hrefDeUmp, estadoDeCampo = SIN_ESTADOS }: Props) {
  const { releer, ...asignacion } = useAsignacionEquipo(unidades?.campaign_id || null);
  const tablero = useMemo(() => armarTablero(unidades, asignacion.datos, estadoDeCampo), [unidades, asignacion.datos, estadoDeCampo]);
  // En cuotas con fichas, el mismo tablero con las fichas por sede o zona (sólo con la asignación ya leída).
  const deCuotas = useMemo(() => (asignacion.datos ? armarTableroCuotas(unidades, asignacion.datos, estadoDeCampo) : null), [unidades, asignacion.datos, estadoDeCampo]);
  if (!unidades) {
    return (
      <div className="rec-terr-seccion" data-qa-geometry-capacity="owned">
        <VacioSinFuente mensaje={null} />
      </div>
    );
  }
  const conFoto = unidades.units.length > 0;
  const enCuotas = unidades.kind === "cuotas";
  // ADR 0155 §3: lo que Monitoreo consulta de esta entrega, contado sobre la unidad que se asigna en el envío.
  const cobertura = coberturaDeAsignacion(unidades, asignacion.datos);
  const lectura = asignacion.datos ?? (asignacion.error ? "error" as const : null);
  return (
    <div className="rec-terr-seccion">
      {unidades.stale ? <AvisoDesactualizada enviadoAt={unidades.enviado_at} /> : null}
      {/* ADR 0155 §3: el traspaso con la misma tabla que aulas y telefónica, en su propia pestaña. */}
      {vista === "traspaso" ? (
        <TraspasoAMonitoreo
          modo="territorial"
          filas={filasDelTraspasoTerritorial(unidades, lectura, cobertura)}
          accionDeFila={(fila) => (fila.accion === "reintentar" ? <PulsoButton variant="secondary" size="sm" onClick={releer}>Reintentar</PulsoButton> : null)}
          propio={PROPIO_TERRITORIAL}
          accion={<AbrirEnModulo modulo="monitoreo" ruta={A_MONITOREO_TERRITORIAL} variant="primary" />}
        />
      ) : null}
      {vista === "plan" ? <PlanDeLaEntrega unidades={unidades} asignacion={asignacion} tablero={tablero} deCuotas={deCuotas} conFoto={conFoto} enCuotas={enCuotas} hrefDeUmp={hrefDeUmp} /> : null}
    </div>
  );
}

type PartesDelPlan = {
  unidades: UnidadesTerritoriales;
  asignacion: Omit<ReturnType<typeof useAsignacionEquipo>, "releer">;
  tablero: ReturnType<typeof armarTablero>;
  deCuotas: ReturnType<typeof armarTableroCuotas> | null;
  conFoto: boolean;
  enCuotas: boolean;
  hrefDeUmp?: (id: string) => string;
};

/** El tablero de la asignación y el panel para asignarla: Entrega › Plan de campo (o Encuestador por zona). */
function PlanDeLaEntrega({ unidades, asignacion, tablero, deCuotas, conFoto, enCuotas, hrefDeUmp }: PartesDelPlan) {
  const datos = asignacion.datos;
  // Etapa 10: en cuotas sin fichas, cada zona se asigna con su selector y se guarda al elegir (rol zona).
  const asignar: AsignarZona | null = enCuotas && !unidades.fichas.length && datos && !motivoDeBloqueo(datos)
    ? { equipo: datos.equipo, guardando: asignacion.estado === "guardando", onAsignar: (idZona, codigo) => { void asignacion.aplicar(cuerpoConZona(datos, idZona, codigo)); } }
    : null;
  return (
    <>
      {enCuotas && deCuotas ? (
        <TableroDeEntrega
          tablero={deCuotas.tablero}
          vocabulario={VOCABULARIO_FICHAS}
          hrefDeUmp={hrefDeUmp ? (ficha) => hrefDeUmp(deCuotas.unidadDeFicha.get(ficha) ?? "") : undefined}
        />
      ) : null}
      {enCuotas ? <ZonasAsignadas zonas={unidades.zonas} fichas={unidades.fichas} asignacion={asignacion.datos} leyendo={!asignacion.datos && !asignacion.error} sinLectura={!asignacion.datos && Boolean(asignacion.error)} asignar={asignar} /> : null}
      {/* Vista faro (2 nov 2026): la entrega se lee como un tablero —cifras, reparto por distrito y equipo—
          y cada parte vive en su tarjeta con cabecera. */}
      {/* Sin la asignación leída el tablero diría "0 de 25" y "Sin encuestador 150": mientras lee, lo dice; si la
          lectura falla, el error ya va en el panel de asignación. */}
      {!enCuotas && conFoto && asignacion.datos ? <TableroDeEntrega tablero={tablero} hrefDeUmp={hrefDeUmp} /> : null}
      {!enCuotas && conFoto && !asignacion.datos && !asignacion.error ? <CargaDeBloque label="Leyendo la asignación guardada" /> : null}
      <div className="rec-terr-tarjetas" data-qa-geometry-group="material-campo/territorial/entrega" data-qa-geometry-contract="intrinsic">
        {/* R15 del mapa de responsabilidades (2 nov 2026): en territorial no hay Sheets de por medio; Monitoreo
            consulta esta asignación guardada (asignacion-planificada) y la cruza con lo que llega del campo. */}
        <Panel
          data-qa-geometry-member
          title={<><Users size={16} aria-hidden /> Asignación del equipo</>}
          hint={<>Es la que Monitoreo compara con lo que llega del campo, en <Link to={A_MONITOREO_EQUIPO}>Control › Equipo</Link>.</>}
        >
          {/* Material no lleva costos ni precios: de eso se encarga otra persona (Gonzalo, 2026-10-30). */}
          <BarraAsignacion
            {...asignacion}
            unidad={enCuotas ? (unidades.fichas.length ? "ficha" : "zona") : "ump"}
            accion={enCuotas && !deCuotas ? null : (
              <PasarAOtroEncuestador
                datos={datos}
                tablero={deCuotas?.tablero ?? tablero}
                unidades={unidades}
                guardando={asignacion.estado === "guardando"}
                error={asignacion.error}
                aplicar={asignacion.aplicar}
              />
            )}
          />
        </Panel>
      </div>
      {/* Etapa 9: en su propia fila y a todo el ancho; al lado de la asignación, el panel más bajo quedaba con un
          hueco sin dueño (capacity-drift en `entrega`). */}
      <div className="rec-terr-tarjetas" data-qa-geometry-group="material-campo/territorial/entrega/supervisores" data-qa-geometry-contract="intrinsic">
        <SupervisoresDelPlan
          datos={asignacion.datos}
          error={asignacion.error}
          guardando={asignacion.guardandoSupervisores}
          errorAlGuardar={asignacion.errorSupervisores}
          guardar={asignacion.guardarSupervisores}
        />
      </div>
    </>
  );
}
