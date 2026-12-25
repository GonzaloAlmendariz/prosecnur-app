// Territorial › Salida a campo › Plan de campo: pasar las UMP (o fichas) de una persona a otra con el campo en marcha,
// sin bajar y volver a subir el Excel. Lo que campo ya cerró no se marca de partida.

import { useEffect, useMemo, useState } from "react";

import type { AsignacionTerritorial, UnidadesTerritoriales } from "../../../api/materialTerritorial";
import { avisarConDeshacer } from "../../../components/avisoConDeshacer";
import { Dialog } from "../../../components/Dialog";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoSelect } from "../../../components/PulsoSelect";
import { PulsoTable, type PulsoTableColumna } from "../../../components/PulsoTable";
import { CasillaDeSeleccion } from "../../../components/seleccion/CasillaDeSeleccion";
import { toast } from "../../../components/toasterStore";
import { useSeleccionDeFilas } from "../../../components/seleccion/useSeleccionDeFilas";
import { formatoConteo } from "../../../lib/formatoNumero";
import { ArrowRightLeft } from "../../../vendor/lucide-react";
import { nombreDistrito } from "../../hojasRuta/mapa/nombres";
import { cuerpoConPase, cuerpoGuardado, origenesDelPase, porHacer, type FilaDeAsignacion, type PiezaDePase } from "./modeloAsignacion";
import { ESTADOS_EN_CAMPO, type TableroDeEntrega } from "./modeloTablero";

const ROTULO_ESTADO = new Map<string, string>(ESTADOS_EN_CAMPO.map((e) => [e.id, e.rotulo]));
const SIN_FILAS: PiezaDePase[] = [];

type Props = {
  datos: AsignacionTerritorial | null;
  tablero: TableroDeEntrega;
  unidades: UnidadesTerritoriales;
  guardando: boolean;
  error: string;
  aplicar: (cuerpo: FilaDeAsignacion[]) => Promise<boolean>;
};

export function PasarAOtroEncuestador({ datos, tablero, unidades, guardando, error, aplicar }: Props) {
  const [abierto, setAbierto] = useState(false);
  const origenes = useMemo(() => origenesDelPase(tablero), [tablero]);
  if (!datos || !origenes.length || datos.equipo.length < 2) return null;
  return (
    <>
      <PulsoButton variant="secondary" size="sm" disabled={guardando} onClick={() => setAbierto(true)}>
        <ArrowRightLeft size={14} aria-hidden /> Pasar a otro encuestador
      </PulsoButton>
      {abierto ? (
        <Pase datos={datos} origenes={origenes} unidades={unidades} guardando={guardando} error={error} aplicar={aplicar} onCerrar={() => setAbierto(false)} />
      ) : null}
    </>
  );
}

type PaseProps = Omit<Props, "datos" | "tablero"> & { datos: AsignacionTerritorial; origenes: ReturnType<typeof origenesDelPase>; onCerrar: () => void };

function Pase({ datos, origenes, unidades, guardando, error, aplicar, onCerrar }: PaseProps) {
  const [de, setDe] = useState<string | undefined>(() => origenes.find((o) => o.fuera)?.codigo);
  const [a, setA] = useState<string | undefined>();
  const [intentado, setIntentado] = useState(false);
  const origen = origenes.find((o) => o.codigo === de);
  const filas = origen?.piezas ?? SIN_FILAS;
  const claves = useMemo(() => filas.map((f) => f.unitId), [filas]);
  const seleccion = useSeleccionDeFilas(claves);
  const { fijar } = seleccion;
  useEffect(() => { fijar(filas.filter(porHacer).map((f) => f.unitId)); }, [de]); // eslint-disable-line react-hooks/exhaustive-deps
  const conEstado = filas.some((f) => f.enCampo);
  const enCuotas = unidades.kind === "cuotas";
  const cuantas = seleccion.elegidas.length;
  const piezas = (n: number) => `${formatoConteo(n)} ${enCuotas ? (n === 1 ? "ficha" : "fichas") : "UMP"}`;
  const destino = datos.equipo.find((e) => e.codigo === a);
  const rotulo = !de ? "Falta elegir de quién" : !cuantas ? `Falta elegir ${enCuotas ? "una ficha" : "una UMP"}` : !a ? "Falta elegir a quién" : `Pasar ${piezas(cuantas)}`;

  const pasar = () => {
    if (!a || !origen || !cuantas) return;
    const antes = cuerpoGuardado(datos);
    const titularDe = new Map(unidades.units.flatMap((u) => (u.titular_id ? [[u.unit_id, u.titular_id] as const] : [])));
    setIntentado(true);
    void aplicar(cuerpoConPase(datos, seleccion.elegidas, a, titularDe)).then((ok) => {
      if (!ok) return;
      onCerrar();
      // Con alguien fuera de la lista no se ofrece deshacer: Monitoreo ya no admite asignarle nada.
      const mensaje = `${piezas(cuantas)} de ${origen.nombre} ${cuantas === 1 ? "pasó" : "pasaron"} a ${destino?.nombre || a}`;
      if (origen.fuera) toast.exito(mensaje);
      else avisarConDeshacer(mensaje, async () => { if (!(await aplicar(antes))) throw new Error("La asignación cambió después."); });
    });
  };

  const columnas: PulsoTableColumna<PiezaDePase>[] = [
    { id: "elegir", encabezado: "Elegir", ancho: 48, cabecera: <CasillaDeSeleccion seleccion={seleccion} nombre="Elegir todas" />, celda: (f) => <CasillaDeSeleccion seleccion={seleccion} clave={f.unitId} nombre={`Pasar ${f.label}`} /> },
    { id: "pieza", encabezado: enCuotas ? "Ficha" : "UMP", ancho: 120, celda: (f) => <strong>{f.label}</strong>, valor: (f) => f.label },
    { id: "grupo", encabezado: enCuotas ? "Sede o zona" : "Distrito", ancho: 220, celda: (f) => (enCuotas ? f.grupo : nombreDistrito(f.grupo)), valor: (f) => f.grupo },
    ...(conEstado ? [{ id: "estado", encabezado: "Estado en campo", ancho: 150, celda: (f: PiezaDePase) => (f.enCampo ? ROTULO_ESTADO.get(f.enCampo) : ""), valor: (f: PiezaDePase) => (f.enCampo ? ROTULO_ESTADO.get(f.enCampo) ?? "" : "") }] : []),
  ];

  return (
    <Dialog
      size="md"
      alto="fijo"
      open
      onOpenChange={(v) => { if (!v) onCerrar(); }}
      icon={<ArrowRightLeft size={16} aria-hidden />}
      title="Pasar a otro encuestador"
      footer={(
        <>
          <PulsoButton variant="secondary" size="sm" onClick={onCerrar}>Cancelar</PulsoButton>
          <PulsoButton variant="primary" size="sm" disabled={!a || !cuantas || guardando} onClick={pasar}>{guardando ? "Guardando" : rotulo}</PulsoButton>
        </>
      )}
    >
      <div className="rec-asig-pase">
        <div className="rec-asig-pase-personas">
          <div className="rec-terr-campo">
            <span aria-hidden>Encuestador actual</span>
            <PulsoSelect
              size="sm" ariaLabel="Encuestador actual" placeholder="Elegir" value={de}
              options={origenes.map((o) => ({ value: o.codigo, label: o.fuera ? `${o.codigo} (fuera de la lista de Monitoreo)` : `${o.nombre} (${o.codigo})`, textValue: `${o.codigo} ${o.nombre}` }))}
              onValueChange={(v) => { setDe(v); if (v === a) setA(undefined); }}
            />
          </div>
          <div className="rec-terr-campo">
            <span aria-hidden>Encuestador nuevo</span>
            <PulsoSelect
              size="sm" ariaLabel="Encuestador nuevo" placeholder="Elegir" value={a}
              options={datos.equipo.filter((e) => e.codigo !== de).map((e) => ({ value: e.codigo, label: e.nombre ? `${e.nombre} (${e.codigo})` : e.codigo, textValue: `${e.codigo} ${e.nombre}` }))}
              onValueChange={setA}
            />
          </div>
        </div>
        {origen ? <PulsoTable columnas={columnas} filas={filas} idDeFila={(f) => f.unitId} ariaLabel={`Asignadas a ${origen.nombre}`} densidad="compacta" altoMaximo={320} /> : null}
        {origen && !enCuotas ? <p className="rec-terr-nota">Cada reemplazo pasa con su titular.</p> : null}
        {intentado && error ? <p className="rec-terr-error" role="alert">{error}</p> : null}
      </div>
    </Dialog>
  );
}
