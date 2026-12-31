import { memo, useMemo, type ReactNode } from "react";
import { BookOpenCheck, FileSpreadsheet, FileText, Info, ListChecks, Send } from "lucide-react";

import type { MonitoreoAulasConfig, MonitoreoLastSheetsPublication } from "../../../../../api/monitoreo";
import { Dialog } from "../../../../../components/Dialog";
import { PulsoButton } from "../../../../../components/PulsoButton";
import { PANEL_REVISAR_LIBRO } from "../../../../../lib/navegacion/manifiesto";
import { usePanelDireccionable } from "../../../../../lib/navegacion/paneles";
import { useFocoMonitoreo } from "../../../useMonitoreoDireccion";
import { useTablasDeAvance } from "../useTablasDeAvance";
import type { Vacio } from "./porFacultadModelo";
import { tonoDeEstadoChip } from "../tonoDeEstadoChip";
import {
  construirSalidas,
  readinessDeSalidas,
  type FilaDeHoja,
  type QueTocaPublicar,
  type Salida,
  type VistaPrevia,
} from "./salidasModelo";
import { corteDeLaHoja } from "../../../core/barraComun";
import { construirCorte } from "../../../corte/corteContract";
import { HojaDelCliente, type TablaDelCliente } from "../../../salidas/estandar/HojaDelCliente";
import { filaElegida, pestanasPublicadas } from "../../../salidas/estandar/filasDeSalidas";
import {
  PestanasPublicadas,
  PortadaDeSalidas,
  useAccionesDeSalidas,
  useSinPanelDeHerramientas,
} from "../../../salidas/estandar/SalidasDeMonitoreo";
import { LecturaDeTemas, TemasDelCorte } from "../../../salidas/estandar/temasDelCorte/TemasDelCorte";
import { useTemasDelCorte } from "../../../salidas/estandar/temasDelCorte/useTemasDelCorte";
import type { MonitoreoOutputsWorkbenchProps } from "../../../salidas/MonitoreoOutputsWorkbench";
import { EntregaEnBloque } from "../../../entregas/EntregaEnBloque";
import { useEntrega } from "../../../entregas/useEntrega";
import type { LibroGenerado } from "../entregasDeAulas";
import "./salidas.css";

/** Lo que Salidas necesita de la página: el estado del corte y sus acciones. */
export type ContextoDeSalidas = {
  config: MonitoreoAulasConfig | null | undefined;
  corte: string;
  clientSheets: MonitoreoLastSheetsPublication | null | undefined;
  ocupado: boolean;
  /** R13: lleva a Material › Traspaso a Monitoreo, donde se construyen las tablas del Sheets. */
  irAMaterial: () => void;
  /** Pide el libro en Excel; lo entrega el contenedor del kit en el panel de la salida. */
  generarLibro: () => Promise<LibroGenerado>;
  /**
   * El motor de salidas de cursos-horario (el corte canónico, la configuración del monitoreo y los dos Sheets):
   * con él, el PDF de avance y el Sheets del cliente se generan y se publican desde su panel. Sin él, el panel
   * muestra la vista previa y dice que la acción no está disponible.
   */
  motor?: MonitoreoOutputsWorkbenchProps;
  /** Ya no se usa: la mesa anterior ("PDF y cliente") dejó de ser destino (16 nov 2026). */
  hrefHerramientas?: string;
};

const ICONOS: Record<Salida["clave"], typeof FileText> = {
  libro: BookOpenCheck,
  pdf: FileText,
  cliente: Send,
  excel: FileSpreadsheet,
};

/** A quién llega cada salida de cursos-horario. */
const BAJADAS: Record<Salida["clave"], string> = {
  libro: "Destino: equipo",
  pdf: "Destino: cliente",
  cliente: "Destino: cliente",
  excel: "Destino: equipo",
};

/** El motor de reserva mientras la página no pasa el suyo: sin corte, ninguna acción se habilita. */
const MOTOR_SIN_CORTE: MonitoreoOutputsWorkbenchProps = {
  family: "aulas",
  routeLabel: "Cursos-horario",
  corte: construirCorte({ ingesta: 0, procesable: null, oficial: null, meta: null, hasSnapshot: false }),
};

/**
 * Avance › Salidas de cursos-horario sobre el estándar de Salidas (ficha A5, `docs/qa/revamp-monitoreo/aulas.md`;
 * acciones en el panel, 16 nov 2026). A la izquierda, las cuatro salidas del corte; la fila entera elige
 * (`foco=<salida>`). A la derecha, el panel de la elegida: el libro del operativo con lo que toca Publicar hoja
 * por hoja, el PDF de avance y el Sheets del cliente con su acción del motor, y el libro en Excel. "Revisar
 * cambios" no escribe: las tablas se construyen en Material (R13).
 */
function SalidasAulasImpl({ contexto }: { contexto: ContextoDeSalidas }) {
  useSinPanelDeHerramientas();
  const { tablas, error, sinPlan } = useTablasDeAvance();
  const modelo = useMemo(
    () => construirSalidas({
      config: contexto.config,
      corte: contexto.corte,
      clientSheets: contexto.clientSheets,
      tablas,
      errorTablas: error,
      sinPlanTablas: sinPlan,
    }),
    [contexto.config, contexto.corte, contexto.clientSheets, tablas, error, sinPlan],
  );
  const revisar = usePanelDireccionable(PANEL_REVISAR_LIBRO);
  const libroExcel = useEntrega("Libro en Excel", { formato: "xlsx", articulo: "el" });
  const libro = modelo.salidas.find((s) => s.clave === "libro");
  const [foco, escribirFoco] = useFocoMonitoreo();
  const elegida = filaElegida(modelo.salidas.map((s) => s.clave), foco) as Salida["clave"] | null;
  const { motor, accionDe, dialogo } = useAccionesDeSalidas(contexto.motor ?? MOTOR_SIN_CORTE, "client");
  const salida = modelo.salidas.find((s) => s.clave === elegida) ?? null;
  const conCorte = Boolean(contexto.motor) && motor.readiness.puedePublicarCliente;
  const temas = useTemasDelCorte("aulas", conCorte ? contexto.corte : "");
  const hoja = <VistaPreviaDelAvance vista={modelo.vistaPrevia} corte={contexto.corte} />;

  const panelDe = (clave: Salida["clave"]): { accion: ReactNode; vista: ReactNode } => {
    if (clave === "libro") {
      return {
        accion: (
          <div className="mon-sal-acc" data-salida-accion="libro">
            {libro ? <p className="mon-sal-acc-texto">{libro.detalle}</p> : null}
            <div className="mon-sal-acc-botones">
              <PulsoButton variant="primary" size="sm" disabled={contexto.ocupado} onClick={contexto.irAMaterial}>Construir en Material</PulsoButton>
              <PulsoButton variant="secondary" size="sm" disabled={contexto.ocupado} onClick={revisar.abrir}>Revisar cambios</PulsoButton>
            </div>
          </div>
        ),
        vista: <QueTocaPublicarEnElLibro queToca={modelo.queToca} />,
      };
    }
    if (clave === "excel") {
      return {
        accion: (
          <div className="mon-sal-acc" data-salida-accion="excel">
            <div className="mon-sal-acc-botones">
              <PulsoButton
                variant="primary"
                size="sm"
                disabled={contexto.ocupado || libroExcel.enCurso}
                onClick={() => { void libroExcel.ejecutar(() => contexto.generarLibro()); }}
              >
                Generar libro
              </PulsoButton>
            </div>
            <EntregaEnBloque entrega={libroExcel} />
          </div>
        ),
        vista: modelo.queToca.tipo === "hojas" && modelo.queToca.equipo.length
          ? <HojasDelGrupo titulo="Hojas del equipo" filas={modelo.queToca.equipo} />
          : null,
      };
    }
    if (clave === "pdf" && salida?.acciones.some((a) => a.accion === "metas")) {
      return {
        accion: (
          <div className="mon-sal-acc" data-salida-accion="pdf">
            <p className="mon-sal-acc-texto">{salida.detalle}</p>
            <div className="mon-sal-acc-botones">
              <PulsoButton variant="primary" size="sm" nav onClick={() => escribirFoco(null, { seccion: "modelo", pestana: "metas", panel: null })}>Abrir Metas</PulsoButton>
            </div>
          </div>
        ),
        vista: null,
      };
    }
    const comun = clave === "pdf" ? "pdf-cliente" : "sheets-cliente";
    const accion = contexto.motor
      ? accionDe(comun)
      : <p className="mon-sal-acc-motivo">El corte del monitoreo todavía no llega a esta vista: la acción no está disponible.</p>;
    return {
      accion,
      vista: clave === "cliente"
        ? <><PestanasPublicadas pestanas={pestanasPublicadas(motor.published.client ? { spreadsheet_id: motor.published.client.spreadsheetId, tabs: motor.published.client.tabs } : contexto.clientSheets)} />{hoja}</>
        : hoja,
    };
  };
  const panel = salida ? panelDe(salida.clave) : null;

  // Estándar de Salidas: la misma portada que los otros tres modos, con las salidas propias de cursos-horario.
  return (
    <>
      <PortadaDeSalidas
        readiness={readinessDeSalidas(modelo)}
        lectura={conCorte ? <LecturaDeTemas estado={temas} /> : undefined}
        temas={conCorte ? <TemasDelCorte estado={temas} /> : null}
        filas={modelo.salidas.map((s) => ({
          clave: s.clave,
          titulo: s.titulo,
          estado: s.estado,
          tono: tonoDeEstadoChip(s.tono),
          detalle: s.detalle,
          icono: ICONOS[s.clave],
        }))}
        elegida={elegida}
        alElegir={(clave) => escribirFoco(clave)}
        panel={salida && panel ? { titulo: salida.titulo, bajada: BAJADAS[salida.clave], accion: panel.accion, vista: panel.vista } : null}
      />
      {contexto.motor ? dialogo : null}
      <Dialog
        panel={PANEL_REVISAR_LIBRO}
        size="md"
        icon={<ListChecks size={18} />}
        title="Revisar cambios del libro"
        subtitle="Qué escribe en el Sheets del equipo construir las tablas. Revisar no escribe nada: las tablas se construyen en Material."
        dismissible={!contexto.ocupado}
        footer={
          <PulsoButton
            variant="primary"
            disabled={contexto.ocupado}
            title="Material › Traspaso a Monitoreo construye las tablas con el mismo motor"
            onClick={() => {
              revisar.cerrar();
              contexto.irAMaterial();
            }}
          >
            Construir en Material
          </PulsoButton>
        }
      >
        <div className="aulas-sl-revision">
          {libro ? <p className="aulas-sl-revision-estado">{libro.estado}. {libro.detalle}</p> : null}
          <ListaDeHojas queToca={modelo.queToca} />
          <p className="aulas-sl-pie">
            Antes de escribir, construir las tablas lee las hojas del equipo y la de los aplicadores: lo que cambiaron a mano manda.
          </p>
        </div>
      </Dialog>
    </>
  );
}

function Nota({ vacio }: { vacio: Vacio }) {
  return (
    <p className="aulas-sl-nota" data-qa-geometry-empty={vacio.clase}>
      <Info size={14} aria-hidden="true" />
      <span>{vacio.causa}</span>
    </p>
  );
}

function VistaPreviaDelAvance({ vista, corte }: { vista: VistaPrevia; corte: string }) {
  const tabla: TablaDelCliente | null = vista.tipo === "tabla"
    ? {
      cabecera: vista.cabecera,
      numericas: vista.numericas,
      filas: vista.filas.map((fila) => ({ clave: fila[0], celdas: fila })),
      total: vista.total ?? undefined,
    }
    : null;
  const vacio = vista.tipo === "cargando" ? "Armando la vista previa…" : vista.tipo === "vacio" ? vista.vacio.causa : "";
  return (
    <HojaDelCliente encabezado="Monitoreo de cursos-horario" corte={corte ? corteDeLaHoja(corte) : ""} titulo="Avance de campo" tabla={tabla} vacio={vacio}>
      {vista.tipo === "tabla" && vista.sub ? <p className="aulas-sl-nota">{vista.sub}</p> : null}
    </HojaDelCliente>
  );
}

function HojasDelGrupo({ titulo, filas }: { titulo: string; filas: FilaDeHoja[] }) {
  if (!filas.length) return null;
  return (
    <div className="aulas-sl-grupo" data-qa-geometry-member>
      <h4>{titulo}</h4>
      <ul className="aulas-sl-hojas">
        {filas.map((f) => (
          <li key={f.hoja} title={f.titulo}>
            <span>{f.hoja}{f.condicional ? <small className="aulas-sl-condicional">Condicional</small> : null}</span>
            <span className="aulas-sl-regla" data-tono={f.tono}>{f.regla}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ListaDeHojas({ queToca }: { queToca: QueTocaPublicar }) {
  if (queToca.tipo === "vacio") return <Nota vacio={queToca.vacio} />;
  return (
    <>
      <HojasDelGrupo titulo="Hojas de la app" filas={queToca.app} />
      <HojasDelGrupo titulo="Hojas del equipo" filas={queToca.equipo} />
    </>
  );
}

/** Lo que toca Publicar en el libro, hoja por hoja: la vista del libro del operativo. */
function QueTocaPublicarEnElLibro({ queToca }: { queToca: QueTocaPublicar }) {
  return (
    <section
      className="aulas-sl-que-toca"
      aria-label="Publicación en el libro"
      data-qa-geometry-group="aulas-salidas-que-toca"
      data-qa-geometry-contract="intrinsic"
    >
      <h4 className="aulas-sl-que-toca-titulo">Publicación en el libro</h4>
      {queToca.tipo === "hojas" ? <p className="aulas-sl-nota">{queToca.sub}</p> : null}
      <ListaDeHojas queToca={queToca} />
    </section>
  );
}

export const SalidasAulas = memo(SalidasAulasImpl);
