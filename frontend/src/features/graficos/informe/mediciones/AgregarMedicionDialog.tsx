// Agregar una medición: su nombre, de dónde salen los resultados y, si salen de otra base, la correspondencia de
// públicos, preguntas y respuestas. La base se lee en un trabajo aparte y no se guarda: al proyecto pasan porcentajes y
// casos. Con `medicion`, vuelve a leer una que ya existe.

import { useCallback, useEffect, useRef, useState } from "react";
import { agregarMedicionLeida, emparejarMedicion, leerMedicion, type EleccionEmparejamiento, type Emparejamiento, type VistaMediciones } from "../../../../api/graficosMediciones";
import { apiUpload } from "../../../../api/estudio";
import { jobResultDomainError } from "../../../../api/jobs";
import { Alert } from "../../../../components/Alert";
import { CargaDeBloque } from "../../../../components/CargaDeBloque";
import { Dialog } from "../../../../components/Dialog";
import { PasosDeDialogo, estadosPorIndice } from "../../../../components/PasosDeDialogo";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoField } from "../../../../components/PulsoField";
import { PulsoInput } from "../../../../components/PulsoInput";
import { toast } from "../../../../components/toasterStore";
import { useJob } from "../../../../hooks/useJob";
import { usePanelDireccionable } from "../../../../lib/navegacion/paneles";
import { CalendarDays } from "../../../../vendor/lucide-react";
import { PANEL_AGREGAR_MEDICION } from "../../panelesGraficos";
import { EmparejarMedicion } from "./EmparejarMedicion";
import { OrigenDeMedicion, type OrigenElegido } from "./OrigenDeMedicion";
import { errorDeNombre, medicionEscrita, nombrePropuesto } from "./modeloMediciones";
import type { ControlMediciones } from "./useMediciones";

const PASOS = [{ id: "origen", rotulo: "Origen" }, { id: "correspondencias", rotulo: "Correspondencias" }] as const;
const mensaje = (e: unknown): string => (e instanceof Error && e.message ? e.message : "El motor no respondió.");

export function AgregarMedicionDialog({ vista, control, medicion, onCerrar }: {
  vista: VistaMediciones; control: ControlMediciones; medicion: string; onCerrar: () => void;
}) {
  const panel = usePanelDireccionable(PANEL_AGREGAR_MEDICION);
  const previa = vista.anteriores.find((m) => m.id === medicion);
  const [nombre, setNombre] = useState("");
  const [tocado, setTocado] = useState(false);
  const [subiendo, setSubiendo] = useState(false);
  const [job, setJob] = useState<string | null>(null);
  const [lectura, setLectura] = useState("");
  const [eleccion, setEleccion] = useState<EleccionEmparejamiento>({});
  const [pares, setPares] = useState<Emparejamiento | null>(null);
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);
  const pedido = useRef(0);
  const { snapshot, error: errorJob } = useJob<unknown>(job);

  const reiniciar = useCallback(() => {
    pedido.current += 1;
    setSubiendo(false); setJob(null); setLectura(""); setEleccion({}); setPares(null); setError(""); setGuardando(false); setTocado(false);
  }, []);
  const estabaAbierto = useRef(false);
  useEffect(() => {
    if (panel.abierto === estabaAbierto.current) return;
    estabaAbierto.current = panel.abierto;
    reiniciar();
    if (panel.abierto) setNombre(previa?.rotulo ?? nombrePropuesto(vista));
    else onCerrar();
  }, [panel.abierto, previa, vista, reiniciar, onCerrar]);

  const emparejar = useCallback(async (id: string, e: EleccionEmparejamiento) => {
    const mio = ++pedido.current;
    try {
      const r = await emparejarMedicion(id, e);
      if (mio === pedido.current) { setPares(r); setError(""); }
    } catch (x: unknown) {
      if (mio === pedido.current) setError(mensaje(x));
    }
  }, []);

  // La lectura terminó: primero la propuesta de correspondencias del motor.
  useEffect(() => {
    if (!job || !snapshot) return;
    if (snapshot.status === "done") {
      const falla = jobResultDomainError(snapshot.result_data);
      setJob(null);
      if (falla) { setLectura(""); setError(falla.message); } else void emparejar(lectura, {});
    } else if (snapshot.status === "error" || snapshot.status === "cancelled") {
      setJob(null); setLectura("");
      setError(typeof snapshot.error === "string" && snapshot.error ? snapshot.error : "No se pudo leer la base.");
    }
  }, [job, snapshot, lectura, emparejar]);
  useEffect(() => { if (errorJob) { setJob(null); setLectura(""); setError(errorJob); } }, [errorJob]);

  const errorNombre = errorDeNombre(nombre, vista, previa?.rotulo);
  const leyendo = subiendo || !!job || (!!lectura && !pares && !error);

  const elegir = async (o: OrigenElegido) => {
    setTocado(true); setError("");
    if (errorNombre) return;
    if (o.tipo === "escrita") {
      if (await control.cambiar((m) => ({ ...m, anteriores: [...m.anteriores, medicionEscrita(nombre.trim())] }))) panel.cerrar();
      return;
    }
    const mio = pedido.current;
    setSubiendo(true);
    try {
      const r = o.tipo === "sav" ? await leerMedicion({ origen: "sav", file_id: (await apiUpload(o.archivo, "sav")).file_id })
        : o.tipo === "pulso" ? await leerMedicion({ origen: "pulso", path: o.ruta }) : await leerMedicion({ origen: "estudio", base: o.base });
      if (mio !== pedido.current) return;
      setLectura(r.lectura); setJob(r.job_id);
    } catch (e: unknown) {
      if (mio === pedido.current) setError(mensaje(e));
    } finally {
      if (mio === pedido.current) setSubiendo(false);
    }
  };

  const cambiarEleccion = (e: EleccionEmparejamiento) => { setEleccion(e); void emparejar(lectura, e); };
  const nPreguntas = pares?.preguntas.filter((p) => p.con).length ?? 0;
  const hayPublico = !!pares?.publicos.some((p) => p.con);
  const agregar = async () => {
    setGuardando(true); setError("");
    try {
      control.recibir(await agregarMedicionLeida(lectura, eleccion, nombre.trim(), previa?.id));
      toast.exito(previa ? `Medición ${nombre.trim()} actualizada` : `Medición ${nombre.trim()} agregada`);
      panel.cerrar();
    } catch (e: unknown) {
      setError(mensaje(e));
    } finally {
      setGuardando(false);
    }
  };
  const motivo = errorNombre || (!hayPublico ? "Falta la correspondencia de un público" : !nPreguntas ? "Falta la correspondencia de una pregunta" : "");

  return (
    <Dialog panel={PANEL_AGREGAR_MEDICION} size="lg" alto="fijo" title={previa ? `Leer la medición ${previa.rotulo}` : "Agregar una medición"} icon={<CalendarDays size={16} aria-hidden="true" />} dismissible={!guardando}
      stepper={<PasosDeDialogo pasos={PASOS} estados={estadosPorIndice(PASOS, pares ? "correspondencias" : "origen")} etiqueta="Pasos para agregar una medición" />}
      footerStatus={pares && motivo ? motivo : undefined}
      footer={(
        <>
          {pares && <PulsoButton variant="ghost" onClick={reiniciar} disabled={guardando}>Elegir otra base</PulsoButton>}
          <PulsoButton variant="secondary" onClick={panel.cerrar} disabled={guardando}>Cancelar</PulsoButton>
          {pares && <PulsoButton variant="primary" disabled={!!motivo || guardando} onClick={() => { void agregar(); }}>{previa ? "Actualizar medición" : "Agregar medición"}</PulsoButton>}
        </>
      )}>
      <div className="pulso-mediciones-agregar">
        <PulsoField label="Nombre de la medición" error={(tocado || nombre) && errorNombre ? errorNombre : undefined} className="pulso-mediciones-agregar-nombre">
          <PulsoInput value={nombre} maxLength={24} placeholder="2025" onChange={(e) => setNombre(e.target.value)} />
        </PulsoField>
        {error && <Alert kind="error">{error}</Alert>}
        {leyendo ? <CargaDeBloque label="Leyendo la base" />
          : pares ? <EmparejarMedicion pares={pares} eleccion={eleccion} actual={vista.rotulo_actual} anterior={nombre.trim()} onCambiar={cambiarEleccion} />
            : <OrigenDeMedicion bases={vista.bases_del_estudio} conEscrita={!previa} onElegir={(o) => { void elegir(o); }} />}
      </div>
    </Dialog>
  );
}
