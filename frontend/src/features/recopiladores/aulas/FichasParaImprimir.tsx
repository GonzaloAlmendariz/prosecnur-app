// Aulas › Salida a campo › Paquetes: elegir qué fichas se imprimen y en qué forma (ADR 0170). Una fila por aula del plan
// con su lugar en la muestra, la fecha, el aula y el aplicador que tiene en Monitoreo, y si su ficha ya se generó. Se
// imprime lo marcado o, sin marcas, todo lo que muestran los filtros.
//
// Contrato de Superficie: el panel es miembro del grupo de la pestaña (C1), contiene su carga, su error y su vacío
// (C3), y la tabla es dueña de su scroll con tope (C4).

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";

import { apiFichasImprimibles, type FichasImprimibles } from "../../../api/materialFichas";
import type { CollectionUnit } from "../../../api/recopiladores";
import { CargaDeBloque } from "../../../components/CargaDeBloque";
import { mensajeDeError } from "../../../components/errorPresentation";
import { GlidingRadioGroup } from "../../../components/GlidingRadioGroup";
import { Panel } from "../../../components/Panel";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoInput } from "../../../components/PulsoInput";
import { PulsoSelect } from "../../../components/PulsoSelect";
import { PulsoTable, type PulsoTableColumna } from "../../../components/PulsoTable";
import { CasillaDeSeleccion } from "../../../components/seleccion/CasillaDeSeleccion";
import { useSeleccionDeFilas } from "../../../components/seleccion/useSeleccionDeFilas";
import { fechaConHora, fechaDia } from "../../../lib/formatoFecha";
import { formatoConteo } from "../../../lib/formatoNumero";
import { FileText, Printer } from "../../../vendor/lucide-react";
import { capitalizarDelMarco } from "../textoDelMarco";
import {
  causaDelCambio, DESDE_HOY, enOrden, filasDeImpresion, filtrarFilas, opcionesDeFiltro, POR_APLICAR, porActualizar, rotuloDeImprimir, TITULAR, TODAS, VISITA,
  type Entrega, type FilaDeImpresion, type FiltrosDeImpresion,
} from "./modeloImpresion";
import { PaquetePorFacultad } from "./PaquetePorFacultad";
import "./fichasParaImprimir.css";

const ORDENES = [[false, "Por código"], [true, "Por fecha y hora"]] as const;
const ENTREGAS: ReadonlyArray<{ id: Entrega; label: string }> = [
  { id: "pdf", label: "Un PDF" },
  { id: "facultad", label: "Carpetas por facultad" },
  { id: "aplicador", label: "PDF por aplicador" },
];

function EstadoDeLaFicha({ fila, sinFicha }: { fila: FilaDeImpresion; sinFicha: string }) {
  if (fila.estado === "sin_generar") return <span className="rec-aul-imp-estado">{sinFicha}</span>;
  if (fila.estado === "cambio") return <span className="rec-aul-imp-estado" data-estado="cambio">{causaDelCambio(fila)}</span>;
  return <span className="rec-aul-imp-estado" data-estado="al_dia">{fechaConHora(fila.generadaEn)}</span>;
}

export type PedidoDeImpresion = { entrega: Entrega; unitRefs: string[]; aplicadores: number };

type Props = {
  /** En Seguimiento solo entran las que ya tienen fecha y no tienen ficha, y las que cambiaron después de generarse. */
  soloPorActualizar?: boolean;
  unidades: readonly CollectionUnit[];
  plantilla: string;
  /** Sin accesos preparados la ficha no tiene enlace: el motivo va en el aviso de la pestaña y en el botón. */
  motivoBloqueo: string | null;
  generando: boolean;
  /** Resuelve a `true` cuando el archivo quedó generado. */
  onGenerar: (pedido: PedidoDeImpresion) => Promise<boolean>;
  /** El archivo, su espera y su error. */
  children?: ReactNode;
};

export function FichasParaImprimir({ soloPorActualizar = false, unidades, plantilla, motivoBloqueo, generando, onGenerar, children }: Props) {
  const [lectura, setLectura] = useState<FichasImprimibles | null>(null);
  const [error, setError] = useState("");
  const [filtros, setFiltros] = useState<FiltrosDeImpresion>({ rol: soloPorActualizar ? TODAS : TITULAR, facultad: TODAS, dia: "", estado: "", busqueda: "" });
  const [entrega, setEntrega] = useState<Entrega>("pdf");
  const [porFecha, setPorFecha] = useState(soloPorActualizar);

  const leer = useCallback(() => apiFichasImprimibles()
    .then((r) => { setLectura(r); setError(""); })
    .catch((e: unknown) => setError(mensajeDeError(e, "No se pudo leer la agenda de las aulas."))), []);
  useEffect(() => { void leer(); }, [leer, unidades]);

  const filas = useMemo(() => {
    const todas = filasDeImpresion(unidades, lectura?.fichas ?? []);
    return soloPorActualizar ? todas.filter(porActualizar) : todas;
  }, [lectura, soloPorActualizar, unidades]);
  const opciones = useMemo(() => opcionesDeFiltro(filas), [filas]);
  // Sin una fecha elegida, Seguimiento empieza por las aulas que faltan visitar.
  const dia = filtros.dia || (soloPorActualizar && opciones.dia.some((o) => o.value === DESDE_HOY) ? DESDE_HOY : TODAS);
  // Paquetes empieza por las aulas que faltan aplicar: una ficha de un aula ya aplicada o reemplazada no se imprime.
  const estado = filtros.estado || (opciones.estado.some((o) => o.value === POR_APLICAR) ? POR_APLICAR : TODAS);
  const vistas = useMemo(() => filtrarFilas(filas, { ...filtros, dia, estado }), [dia, estado, filas, filtros]);
  const conVisita = vistas.some((f) => f.visita);
  const seleccion = useSeleccionDeFilas(useMemo(() => vistas.map((f) => f.id), [vistas]));
  const conAgenda = lectura?.con_agenda ?? false;
  const conReparto = lectura?.con_reparto ?? false;
  const elegidas = useMemo(() => {
    const marcadas = new Set(seleccion.elegidas);
    return marcadas.size ? vistas.filter((f) => marcadas.has(f.id)) : vistas;
  }, [seleccion.elegidas, vistas]);
  const sinAplicador = elegidas.filter((f) => !f.aplicador).length;
  const nadieAplica = entrega === "aplicador" && elegidas.length > 0 && sinAplicador === elegidas.length;
  const unidadesElegidas = useMemo(() => {
    const ids = new Set(elegidas.map((f) => f.id));
    return unidades.filter((u) => ids.has(u.unit_id));
  }, [elegidas, unidades]);

  const cambiar = (k: keyof FiltrosDeImpresion) => (v: string) => setFiltros((f) => ({ ...f, [k]: v }));
  const filtrado = filtros.rol !== TODAS || filtros.facultad !== TODAS || dia !== TODAS || estado !== TODAS || filtros.busqueda.trim() !== "";
  const generar = () => {
    const aplicadores = new Set(elegidas.map((f) => f.aplicador)).size;
    void onGenerar({ entrega, unitRefs: enOrden(elegidas, entrega === "pdf" && conAgenda && porFecha), aplicadores })
      .then((ok) => { if (ok) { seleccion.limpiar(); void leer(); } });
  };

  const titulo = soloPorActualizar ? "Fichas por actualizar" : "Fichas para imprimir";
  const vacio = filas.length && filtrado ? "Ninguna ficha coincide con los filtros."
    : !soloPorActualizar ? "El plan no tiene aulas."
    : conAgenda ? "Todas las aulas por visitar tienen su ficha al día."
    : "Ninguna ficha cambió, y Monitoreo todavía no tiene fechas de visita.";

  const columnas: PulsoTableColumna<FilaDeImpresion>[] = [
    {
      id: "elegir", encabezado: "Elegir", ancho: 48,
      cabecera: <CasillaDeSeleccion seleccion={seleccion} nombre="Elegir todas las fichas a la vista" />,
      celda: (f) => <CasillaDeSeleccion seleccion={seleccion} clave={f.id} nombre={`Elegir la ficha ${f.codigo}`} />,
    },
    { id: "codigo", encabezado: "Código", ancho: 84, celda: (f) => <strong>{f.codigo}</strong>, valor: (f) => f.codigo },
    { id: "ficha", encabezado: soloPorActualizar ? "Motivo" : "Ficha generada", ancho: 150, celda: (f) => <EstadoDeLaFicha fila={f} sinFicha={soloPorActualizar ? "Sin ficha" : "No"} />, valor: (f) => (f.estado === "cambio" ? causaDelCambio(f) : f.estado === "al_dia" ? f.generadaEn : "") },
    { id: "curso", encabezado: "Curso", ancho: 160, celda: (f) => capitalizarDelMarco(f.curso), valor: (f) => capitalizarDelMarco(f.curso) },
    { id: "facultad", encabezado: "Facultad", ancho: 160, celda: (f) => f.facultad, valor: (f) => f.facultad },
    { id: "rol", encabezado: "Muestra", ancho: 160, celda: (f) => (f.reemplazaA ? `${f.rol} de ${f.reemplazaA}` : f.rol), valor: (f) => (f.reemplazaA ? `${f.rol} de ${f.reemplazaA}` : f.rol) },
    ...(conVisita ? [{ id: "visita", encabezado: "Visita", ancho: 104, celda: (f: FilaDeImpresion) => VISITA[f.visita], valor: (f: FilaDeImpresion) => VISITA[f.visita] }] : []),
    ...(conAgenda ? [{ id: "fecha", encabezado: "Fecha", ancho: 136, celda: (f: FilaDeImpresion) => (f.fecha ? `${fechaDia(f.fecha)}${f.hora ? `, ${f.hora}` : ""}` : ""), valor: (f: FilaDeImpresion) => `${f.fecha} ${f.hora}`.trim() }] : []),
    { id: "aula", encabezado: "Aula", ancho: 110, celda: (f) => f.aula || <span className="rec-aul-imp-estado">Por confirmar</span>, valor: (f) => f.aula },
    ...(conReparto ? [{ id: "aplicador", encabezado: "Aplicador", ancho: 150, celda: (f: FilaDeImpresion) => f.aplicador, valor: (f: FilaDeImpresion) => f.aplicador }] : []),
  ];

  return (
    <>
      <Panel
        data-qa-geometry-member
        aria-label={titulo}
        title={<><FileText size={16} aria-hidden /> {soloPorActualizar ? "Fichas pendientes de impresión" : titulo}</>}
        hint={`Plantilla: ${plantilla}`}
        className="rec-aul-imp"
      >
        {error ? (
          <div className="rec-aul-imp-fila">
            <p className="rec-inline-error" role="alert">{error}</p>
            <PulsoButton variant="secondary" size="sm" onClick={() => { void leer(); }}>Volver a leer</PulsoButton>
          </div>
        ) : null}
        {!lectura && !error ? <CargaDeBloque label="Leyendo las fichas y la agenda" /> : (
          <>
            <div className="rec-aul-imp-filtros" role="group" aria-label="Filtros">
              <PulsoSelect size="sm" ariaLabel="Muestra" value={filtros.rol} onValueChange={cambiar("rol")} options={opciones.rol} />
              {opciones.facultad.length > 2 ? <PulsoSelect size="sm" ariaLabel="Facultad" value={filtros.facultad} onValueChange={cambiar("facultad")} options={opciones.facultad} /> : null}
              {conAgenda ? <PulsoSelect size="sm" ariaLabel="Fecha" value={dia} onValueChange={cambiar("dia")} options={opciones.dia} /> : null}
              {soloPorActualizar ? null : <PulsoSelect size="sm" ariaLabel="Estado de la ficha" value={estado} onValueChange={cambiar("estado")} options={opciones.estado} />}
              <PulsoInput type="search" size="sm" aria-label="Buscar una ficha" placeholder="Buscar código, curso o aplicador" value={filtros.busqueda} onChange={(ev) => cambiar("busqueda")(ev.target.value)} />
            </div>
            <PulsoTable
              columnas={columnas}
              filas={vistas}
              idDeFila={(f) => f.id}
              ariaLabel={titulo}
              densidad="compacta"
              altoMaximo={332}
              vacio={vacio}
            />
            <div className="rec-aul-imp-entrega" data-qa-geometry-group="material-campo/aulas/paquetes/entrega" data-qa-geometry-contract="intrinsic">
              <div className="rec-aul-imp-campo">
                <span aria-hidden>Archivo</span>
                <GlidingRadioGroup
                  value={entrega}
                  options={ENTREGAS}
                  getOptionValue={(o) => o.id}
                  onValueChange={setEntrega}
                  className="rec-aul-seg"
                  aria-label="Archivo"
                  getOptionProps={(o) => ({ disabled: generando || (o.id === "aplicador" && !conReparto) })}
                >
                  {(o) => <span>{o.label}</span>}
                </GlidingRadioGroup>
              </div>
              {entrega === "pdf" && conAgenda ? (
                <div className="rec-aul-imp-campo">
                  <span aria-hidden>Orden</span>
                  <GlidingRadioGroup value={porFecha} options={ORDENES} getOptionValue={(o) => o[0]} onValueChange={setPorFecha} className="rec-aul-seg" aria-label="Orden de las fichas" getOptionProps={() => ({ disabled: generando })}>
                    {(o) => <span>{o[1]}</span>}
                  </GlidingRadioGroup>
                </div>
              ) : null}
              <PulsoButton variant="primary" title={motivoBloqueo ?? undefined} disabled={Boolean(motivoBloqueo) || generando || !elegidas.length || nadieAplica} onClick={generar}>
                <Printer size={14} aria-hidden /> {rotuloDeImprimir(entrega, elegidas.length)}
              </PulsoButton>
              {seleccion.elegidas.length ? <PulsoButton variant="ghost" onClick={seleccion.limpiar}>Quitar la selección</PulsoButton> : null}
            </div>
            {lectura && !conReparto ? <p className="rec-aul-nota">El PDF por aplicador necesita el reparto de Monitoreo, que sale de la disponibilidad del equipo.</p> : null}
            {entrega === "aplicador" && conReparto ? (
              <p className="rec-aul-nota" role="status">
                {nadieAplica ? "Ninguna de las fichas elegidas tiene aplicador en Monitoreo."
                  : `Cada PDF empieza con la relación de entrega.${sinAplicador ? ` ${formatoConteo(sinAplicador)} de ${formatoConteo(elegidas.length)} fichas no ${sinAplicador === 1 ? "tiene" : "tienen"} aplicador y van en un PDF aparte.` : ""}`}
              </p>
            ) : null}
          </>
        )}
        {children}
      </Panel>
      {entrega === "facultad" ? <PaquetePorFacultad unidades={unidadesElegidas} /> : null}
    </>
  );
}
