import { useEffect, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Database, FileText, Send, FileSpreadsheet, Users } from "../../../../vendor/lucide-react";

import type { MonitoreoPortadaPdf } from "../../../../api/monitoreo";
import { EstadoChip } from "../../../../components/EstadoChip";
import { AccionPrincipal, TarjetaAccionable } from "../../../../components/TarjetaAccionable";
import { useFocoMonitoreo } from "../../useMonitoreoDireccion";
import { BloqueDeMonitoreo } from "../../core/BloqueDeMonitoreo";
import { NotaDelModo } from "../../core/NotaDelModo";
import { EnsayoPublicacionDialog } from "../EnsayoPublicacionDialog";
import type { MonitoreoOutputsWorkbenchProps } from "../MonitoreoOutputsWorkbench";
import { audienceLabel, type OutputAudience } from "../motorDeSalidasModelo";
import { AccionDeLaBaseFinal } from "./accionesDeSalida/AccionDeLaBaseFinal";
import { AccionDelPdfDeAvance, AccionDeProduccion } from "./accionesDeSalida/AccionesDelPdf";
import { AccionDelSheets } from "./accionesDeSalida/AccionDelSheets";
import { useEntregaDeProcesamiento } from "./accionesDeSalida/useEntregaDeProcesamiento";
import { useMotorDeSalidas, type EntradaDelMotor } from "./accionesDeSalida/useMotorDeSalidas";
import {
  bajadaDeSalida,
  filaElegida,
  filasDeSalidas,
  panelFueraDeLaVista,
  pestanasPublicadas,
  type FamiliaDeSalidas,
  type FilaDeSalida,
  type VistaDeSalida,
} from "./filasDeSalidas";
import { ConMetasEnLaHoja } from "./HojaDelCliente";
import { LecturaDeTemas, TemasDelCorte } from "./temasDelCorte/TemasDelCorte";
import { useTemasDelCorte } from "./temasDelCorte/useTemasDelCorte";
import "./salidasDeMonitoreo.css";
import "./accionesDeSalida/accionesDeSalida.css";

/**
 * El panel de la mesa anterior ("PDF y cliente"). Ya no es destino: un enlace guardado que lo pide vuelve a la
 * portada con su primera salida elegida, y la dirección se reescribe sin él.
 */
export const PANEL_HERRAMIENTAS_DE_SALIDAS = "herramientas";

const ICONOS: Record<string, typeof FileText> = {
  "pdf-cliente": FileText,
  "pdf-produccion": Users,
  "sheets-cliente": Send,
  "sheets-interno": FileSpreadsheet,
  "base-final": Database,
};

/** Una salida que sólo tiene este modo (el cierre del campo en acreditación), con su panel. */
export type FilaPropia = FilaDeSalida & { icono?: typeof FileText; panel?: ReactNode; vista?: VistaDeSalida };

/**
 * Quita `panel=herramientas` de la dirección (con `replace`, sin entrada nueva en el historial) y el `foco` que lo
 * acompañaba: la portada abre en su primera salida. Lo usan los cuatro modos.
 */
export function useSinPanelDeHerramientas() {
  const ubicacion = useLocation();
  const navegar = useNavigate();
  const pide = new URLSearchParams(ubicacion.search).get("panel") === PANEL_HERRAMIENTAS_DE_SALIDAS;
  useEffect(() => {
    if (!pide) return;
    const siguiente = new URLSearchParams(ubicacion.search);
    siguiente.delete("panel");
    siguiente.delete("foco");
    const query = siguiente.toString();
    navegar({ pathname: ubicacion.pathname, search: query ? `?${query}` : "" }, { replace: true });
  }, [pide, ubicacion.pathname, ubicacion.search, navegar]);
}

/**
 * **Avance › Salidas, igual en los cuatro modos** (estándar de Salidas, 4 nov 2026; acciones en el panel, 16 nov
 * 2026). A la izquierda, una fila por salida con su estado; la fila entera la elige (`foco=<salida>`). A la
 * derecha, el panel de la salida elegida: su acción con sus opciones (generar el PDF, revisar y publicar el
 * Sheets, descargar el paquete) y debajo su vista previa. El motor es uno (`useMotorDeSalidas`): un job sigue
 * corriendo aunque se mire otra salida.
 */
export function SalidasDeMonitoreo({
  vistaPrevia,
  vistaPorFila,
  filasPropias = [],
  ...entrada
}: MonitoreoOutputsWorkbenchProps & {
  /** La hoja del cliente de este modo (`HojaDelCliente`): la vista del PDF de avance y del Sheets del cliente. */
  vistaPrevia: ReactNode;
  /** La vista previa propia de cada salida; sin ella, la del estándar (`vistaEstandar`). */
  vistaPorFila?: (clave: string) => VistaDeSalida;
  /** Salidas que sólo tiene este modo, antes de las comunes. */
  filasPropias?: FilaPropia[];
}) {
  useSinPanelDeHerramientas();
  const [foco, escribirFoco] = useFocoMonitoreo();
  const familia = entrada.family as FamiliaDeSalidas;
  const filas = filasDeSalidas({ familia, corte: entrada.corte, clientSheets: entrada.clientSheets, internalSheets: entrada.internalSheets });
  const todas: FilaPropia[] = [...filasPropias, ...filas];
  const elegida = filaElegida(todas.map((fila) => String(fila.clave)), foco);
  const { motor, accionDe, dialogo } = useAccionesDeSalidas(entrada, elegida === "sheets-interno" ? "internal" : "client");
  const { readiness } = motor;
  // Un corte completo puede dejar temas abiertos: se listan aquí y no impiden generar (05-F4).
  const temas = useTemasDelCorte(familia, readiness.puedePublicarCliente ? entrada.corte.cutAt : "");
  const estadoDelCorte = readiness.puedePublicarCliente
    ? <LecturaDeTemas estado={temas} />
    : <><EstadoChip label="Corte bloqueado" tone="warn" /> {readiness.bloqueos[0]?.mensaje ?? "El corte todavía no puede salir a cliente."}</>;

  const fila = todas.find((f) => String(f.clave) === elegida) ?? null;
  const propia = filasPropias.find((f) => String(f.clave) === elegida);
  const vista = !elegida ? null : propia ? propia.vista ?? null : vistaPorFila ? vistaPorFila(elegida) : vistaEstandar(elegida, vistaPrevia, entrada);
  const accion = !elegida ? null : propia ? propia.panel ?? null : accionDe(elegida);

  return (
    <>
      <PortadaDeSalidas
        rotulo={entrada.rotulo}
        lectura={estadoDelCorte}
        temas={readiness.puedePublicarCliente ? <TemasDelCorte estado={temas} /> : null}
        filas={todas}
        elegida={elegida}
        alElegir={(clave) => escribirFoco(clave)}
        panel={fila ? { titulo: fila.titulo, bajada: vista?.bajada ?? bajadaDeSalida(String(fila.clave)), accion, vista: vista?.contenido ? <ConMetasEnLaHoja value={motor.includeTargets}>{vista.contenido}</ConMetasEnLaHoja> : null } : null}
      />
      {dialogo}
    </>
  );
}

/**
 * Las acciones de las salidas comunes, para una portada: el motor (uno solo, para que un job siga corriendo
 * aunque se mire otra salida), lo que se escribe para cada PDF (que tampoco se pierde al mirar otra) y el
 * diálogo de revisión de la publicación. `audiencia` es el Sheets de la salida elegida.
 */
export function useAccionesDeSalidas(entrada: EntradaDelMotor, audiencia: OutputAudience) {
  const motor = useMotorDeSalidas(entrada, { audiencia });
  const paquete = useEntregaDeProcesamiento(motor.generateProcessingPackage);
  const [portada, setPortada] = useState<MonitoreoPortadaPdf>({});
  const [tituloProduccion, setTituloProduccion] = useState<string | null>(null);
  const accionDe = (clave: string): ReactNode => {
    if (clave === "pdf-cliente") return <AccionDelPdfDeAvance motor={motor} portada={portada} alCambiarPortada={setPortada} />;
    if (clave === "pdf-produccion") return <AccionDeProduccion motor={motor} titulo={tituloProduccion} alCambiarTitulo={setTituloProduccion} />;
    if (clave === "sheets-cliente" || clave === "sheets-interno") return <AccionDelSheets motor={motor} />;
    if (clave === "base-final") return <AccionDeLaBaseFinal motor={motor} paquete={paquete} />;
    return null;
  };
  // La revisión de la publicación es un diálogo con dirección (`panel=revisar-publicacion`): vive fuera del panel
  // para que su fundido no la desmonte, y revisa el Sheets de la salida elegida.
  const dialogo = (
    <EnsayoPublicacionDialog
      destino={audienceLabel(motor.activeAudience).toLowerCase()}
      estado={motor.ensayo ?? { kind: "cargando" }}
      aplicando={motor.publishing === motor.activeAudience}
      onAplicar={() => { void motor.aplicarEnsayo(); }}
      onReintentar={() => { void motor.revisarSheets(); }}
      onElegirDestino={motor.elegirDestino}
      onIrALaCausa={motor.irALaCausa}
    />
  );
  return { motor, accionDe, dialogo };
}

/**
 * La vista previa de una salida cuando el modo no declara la suya: la hoja del cliente para el PDF de avance y el
 * Sheets del cliente; las pestañas publicadas para los dos Sheets. La producción y la base final no tienen vista
 * en estos modos: su panel es la acción.
 */
export function vistaEstandar(
  clave: string,
  hojaDelCliente: ReactNode,
  { clientSheets, internalSheets }: Pick<MonitoreoOutputsWorkbenchProps, "clientSheets" | "internalSheets">,
): VistaDeSalida {
  const bajada = bajadaDeSalida(clave);
  if (clave === "pdf-cliente") return { bajada, contenido: hojaDelCliente };
  if (clave === "sheets-cliente" || clave === "sheets-interno") {
    const cliente = clave === "sheets-cliente";
    const pestanas = <PestanasPublicadas pestanas={pestanasPublicadas(cliente ? clientSheets : internalSheets)} />;
    return { bajada, contenido: cliente ? <>{pestanas}{hojaDelCliente}</> : pestanas };
  }
  return { bajada, contenido: null };
}

/** Las pestañas que escribió la última publicación de un Sheets. */
export function PestanasPublicadas({ pestanas }: { pestanas: readonly string[] }) {
  return (
    <section className="mon-sal-pestanas" aria-label="Pestañas publicadas">
      <h4>Pestañas publicadas</h4>
      {pestanas.length
        ? <ul className="mon-sal-hoja-pestanas">{pestanas.map((pestana) => <li key={pestana}>{pestana}</li>)}</ul>
        : <NotaDelModo tono="neutro">Todavía no se publica.</NotaDelModo>}
    </section>
  );
}

/** Una fila de la portada: la salida y, si no es de las comunes, su ícono. */
export type FilaDePortada = FilaDeSalida & { icono?: typeof FileText };

/** El panel de la salida elegida: su nombre, a quién llega, su acción y su vista previa. */
export type PanelDeSalida = { titulo: string; bajada: string; accion: ReactNode; vista: ReactNode };

const ID_VISTA = "mon-sal-vista";

/**
 * La portada de Salidas, sólo presentación: la lista a la izquierda (la fila entera elige) y el panel de la salida
 * elegida a la derecha. `SalidasDeMonitoreo` la arma con las filas comunes; cursos-horario, con las suyas.
 */
export function PortadaDeSalidas({
  rotulo, lectura, temas, filas, elegida, alElegir, panel, readiness = "monitoreo-salidas",
}: {
  rotulo?: ReactNode;
  lectura?: ReactNode;
  /** Lo que el corte deja abierto, sobre la lista de salidas. */
  temas?: ReactNode;
  filas: FilaDePortada[];
  /** La salida cuyo panel se muestra. */
  elegida: string | null;
  alElegir: (clave: string) => void;
  panel: PanelDeSalida | null;
  /** La marca de `data-audit-ready` (la del modo, si ya la declara). */
  readiness?: string;
}) {
  return (
    <section
      className="mon-sal is-navegable"
      aria-label="Salidas del corte"
      data-audit-ready={readiness}
      data-qa-geometry-group="monitoreo-salidas"
      data-qa-geometry-contract="intrinsic"
    >
      <div className="mon-sal-izquierda" data-qa-geometry-member="salidas">
        <BloqueDeMonitoreo marco="kit" className="mon-sal-lista" antetitulo={rotulo} titulo="Salidas del corte" lectura={lectura}>
          {temas}
          <ul className="mon-sal-filas" data-qa-geometry-group="monitoreo-salidas-filas" data-qa-geometry-contract="intrinsic">
            {filas.map((fila) => (
              <FilaElegible
                key={fila.clave}
                fila={fila}
                elegida={elegida === fila.clave}
                alElegir={() => {
                  alElegir(String(fila.clave));
                  llevarElPanelALaVista();
                }}
              />
            ))}
          </ul>
        </BloqueDeMonitoreo>
      </div>
      <BloqueDeMonitoreo
        marco="kit"
        className="mon-sal-vista"
        titulo={panel?.titulo ?? "Salidas del corte"}
        bajada={panel?.bajada}
        data-qa-geometry-member="vista"
        id={ID_VISTA}
      >
        {/* La `key` de la salida reinicia el fundido sin mover el marco: cambia lo de dentro, no la caja. */}
        <div key={elegida ?? ""} className="mon-sal-vista-cuerpo" data-entra="aparece">
          {panel?.accion ? <div className="mon-sal-vista-accion">{panel.accion}</div> : null}
          {panel?.vista ?? null}
        </div>
      </BloqueDeMonitoreo>
    </section>
  );
}

/** En una columna, el panel de la salida elegida baja a la vista después de pintarse con la salida nueva. */
function llevarElPanelALaVista() {
  if (typeof window === "undefined") return;
  window.requestAnimationFrame(() => {
    const panel = document.getElementById(ID_VISTA);
    if (!panel || !panelFueraDeLaVista(panel.getBoundingClientRect().top, window.innerHeight)) return;
    const reducido = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    panel.scrollIntoView({ block: "start", behavior: reducido ? "auto" : "smooth" });
  });
}

/**
 * Una salida cuya fila entera la elige: la acción principal es el nombre y se estira sobre la fila
 * (`TarjetaAccionable`), así el clic en cualquier punto la elige y el teclado la alcanza con Tab y Enter.
 */
function FilaElegible({ fila, elegida, alElegir }: { fila: FilaDePortada; elegida: boolean; alElegir: () => void }) {
  const Icono = fila.icono ?? ICONOS[String(fila.clave)] ?? FileText;
  return (
    <TarjetaAccionable as="li" variante="fila" seleccionada={elegida} className="mon-sal-fila is-elegible" data-qa-geometry-member>
      <span className="mon-sal-icono" aria-hidden="true"><Icono size={18} /></span>
      <div className="mon-sal-texto">
        <div className="mon-sal-nombre">
          <AccionPrincipal className="mon-sal-elegir" data-estilo-propio aria-pressed={elegida} aria-controls={ID_VISTA} onClick={alElegir}>
            <b>{fila.titulo}</b>
          </AccionPrincipal>
          <EstadoChip label={fila.estado} tone={fila.tono} />
        </div>
        <p>{fila.detalle}</p>
      </div>
    </TarjetaAccionable>
  );
}
