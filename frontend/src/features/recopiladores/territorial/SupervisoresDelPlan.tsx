// Entrega › Plan de campo, etapa 9 (prototipo v42, `territorial.entrega.plan`): el supervisor de mesa, uno por
// campaña, y el supervisor de campo de cada distrito (UMP) o zona (cuotas), con los ámbitos que deduce el backend de
// la muestra enviada. Se imprimen en la sección A de la ficha y bajo la firma del consolidado; Monitoreo los lee.
// Los nombres se escriben aquí: no hay una lista de supervisores en Monitoreo.
//
// Contrato de Superficie: es miembro del grupo `material-campo/territorial/entrega` (intrinsic), con la tabla del kit
// sin alto fijo; el scroll es del panel de la sección (C4).

import { useEffect, useState } from "react";

import type { AmbitoDeSupervision, AsignacionTerritorial, SupervisoresTerritoriales } from "../../../api/materialTerritorial";
import { CargaDeBloque } from "../../../components/CargaDeBloque";
import { Panel } from "../../../components/Panel";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoInput } from "../../../components/PulsoInput";
import { PulsoTable, type PulsoTableColumna } from "../../../components/PulsoTable";
import { formatoConteo } from "../../../lib/formatoNumero";
import { AlertTriangle, ShieldCheck } from "../../../vendor/lucide-react";
import {
  NOMBRE_MAX,
  avisoFueraDeLaMuestra,
  bloqueoDeSupervisores,
  borradorDeSupervisores,
  cuerpoDeSupervisores,
  hayCambiosDeSupervisores,
  problemaDeSupervisores,
} from "./modeloSupervisores";

type Props = {
  datos: AsignacionTerritorial | null;
  error: string;
  guardando: boolean;
  errorAlGuardar: string;
  guardar: (supervisores: SupervisoresTerritoriales) => Promise<boolean>;
};

const ROTULO_DEL_AMBITO: Record<AmbitoDeSupervision["tipo"], string> = { distrito: "Distrito", zona: "Zona", sede: "Sede" };

export function SupervisoresDelPlan({ datos, error, guardando, errorAlGuardar, guardar }: Props) {
  const [borrador, setBorrador] = useState<SupervisoresTerritoriales>(() => borradorDeSupervisores(datos));
  // Se resiembra cuando cambia lo guardado (otra lectura o el propio guardado), no en cada render.
  const sembrado = datos ? JSON.stringify([datos.supervisores, datos.ambitos_supervision.map((a) => a.clave)]) : "";
  useEffect(() => { setBorrador(borradorDeSupervisores(datos)); }, [sembrado]);

  const ambitos = datos?.ambitos_supervision ?? [];
  const tipos = new Set(ambitos.map((a) => a.tipo));
  const rotuloAmbito = tipos.size === 1 ? ROTULO_DEL_AMBITO[[...tipos][0]] : "Distrito o zona";
  // Cuenta titulares y reemplazos (cada uno lleva ficha): el reparto por distrito cuenta solo titulares.
  const unidad = tipos.has("distrito") ? "UMP y reemplazos" : "Unidades";
  const bloqueo = bloqueoDeSupervisores(datos);
  const cambiado = hayCambiosDeSupervisores(borrador, datos);
  const problema = problemaDeSupervisores(borrador, ambitos);
  const fuera = avisoFueraDeLaMuestra(datos);

  const columnas: PulsoTableColumna<AmbitoDeSupervision>[] = [
    { id: "ambito", encabezado: rotuloAmbito, ancho: 220, celda: (a) => <strong>{a.rotulo}</strong> },
    { id: "unidades", encabezado: unidad, ancho: 90, tipo: "cifra", celda: (a) => formatoConteo(a.unidades) },
    {
      id: "supervisor",
      encabezado: "Supervisor de campo",
      ancho: 260,
      celda: (a) => (
        <PulsoInput
          size="sm"
          aria-label={`Supervisor de campo de ${a.rotulo}`}
          placeholder="Sin asignar"
          maxLength={NOMBRE_MAX}
          value={borrador.campo[a.clave] ?? ""}
          disabled={guardando || Boolean(bloqueo)}
          onChange={(ev) => {
            const valor = ev.target.value;
            setBorrador((b) => ({ ...b, campo: { ...b.campo, [a.clave]: valor } }));
          }}
        />
      ),
    },
  ];

  return (
    <Panel
      data-qa-geometry-member
      className="rec-terr-supervisores"
      title={<><ShieldCheck size={16} aria-hidden /> Supervisores</>}
      hint="Salen impresos en la ficha de cada UMP y en la hoja de consolidados; Monitoreo los lee de aquí."
      actions={datos && !bloqueo ? (
        <PulsoButton
          size="sm"
          variant="primary"
          disabled={!cambiado || Boolean(problema) || guardando}
          onClick={() => { void guardar(cuerpoDeSupervisores(borrador, ambitos)); }}
        >
          {guardando ? "Guardando" : "Guardar supervisores"}
        </PulsoButton>
      ) : null}
    >
      {!datos && error ? <p className="rec-terr-nota" role="alert">{error}</p> : null}
      {!datos && !error ? <CargaDeBloque label="Leyendo los supervisores guardados" /> : null}
      {datos ? (
        <div className="rec-terr-supervisores-cuerpo">
          {bloqueo ? <p className="rec-asig-aviso" role="status"><AlertTriangle size={14} aria-hidden /> {bloqueo}</p> : null}
          <label className="rec-terr-campo rec-terr-supervisor-mesa">
            <span>Supervisor de mesa</span>
            <PulsoInput
              size="sm"
              placeholder="Nombre"
              maxLength={NOMBRE_MAX}
              value={borrador.mesa}
              disabled={guardando || Boolean(bloqueo)}
              onChange={(ev) => { const valor = ev.target.value; setBorrador((b) => ({ ...b, mesa: valor })); }}
            />
          </label>
          {ambitos.length ? (
            <PulsoTable
              columnas={columnas}
              filas={ambitos}
              idDeFila={(a) => a.clave}
              ariaLabel="Supervisor de campo por distrito o zona"
              densidad="compacta"
              altoMaximo={100000}
            />
          ) : (
            <p className="rec-terr-nota">La muestra enviada no trae distritos ni zonas a los que asignar un supervisor de campo.</p>
          )}
          {fuera ? <p className="rec-asig-aviso" role="status"><AlertTriangle size={14} aria-hidden /> {fuera}</p> : null}
          {problema ? <p className="rec-terr-nota" role="alert">{problema}</p> : null}
          {errorAlGuardar ? <p className="rec-terr-nota" role="alert">{errorAlGuardar}</p> : null}
        </div>
      ) : null}
    </Panel>
  );
}
