/**
 * Lo que dejó "Grabar escena" (auditoría del editor, K4; sección Dirección, "Del bloque a la escena"): una tarjeta
 * bajo el botón con la miniatura de la escena tal como queda en el guion, el recorrido de destino (se puede cambiar) y
 * "Deshacer". Reemplaza al aviso del kit, que no mostraba qué se grabó ni dónde y seguía en pantalla al cambiar de
 * sección.
 *
 * - La miniatura es la del guion de Armar: el escenario real, quieto (`Escenario` con `mini`).
 * - Se cierra sola al cabo de `DURACION_CON_ACCION`, salvo con el puntero o el foco dentro; con su botón; con Esc
 *   desde dentro; al salir de Diseño (la monta el botón de la barra); y en cuanto el último paso de deshacer deja de
 *   ser la grabación, para que "Deshacer" nunca deshaga otra cosa.
 * - Al abrirse por una grabación, la copia del bloque grabado viaja del lienzo a la miniatura y queda en ella
 *   (`editor/guion/viajeAlGuion.ts`, K8 de la auditoría).
 * - No toma el foco al abrirse: quien graba sigue en el lienzo con su selección. El texto se anuncia en una región
 *   viva. No es un diálogo (no atrapa el foco ni es modal): es un grupo con nombre, como la vista previa de Acomodar.
 */

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";

import { BotonCerrar } from "../../../../components/BotonCerrar";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoSelect, type PulsoSelectOption } from "../../../../components/PulsoSelect";
import { CheckCircle2, Undo2 } from "../../../../vendor/lucide-react";
import { escenasDelRecorrido } from "../escenas/entradas";
import { Escenario } from "../escenas/Escenario";
import { DURACION_CON_ACCION } from "../estado/avisos";
import { useFuenteDeEscenasEnVivo } from "../estado/useCargasEnVivo";
import { useTableroStore } from "../estado/useTableroStore";
import type { EtiquetasDeCategorias, ListasDePreguntas } from "../modelo/contratoVista";
import type { GeoDelTablero } from "../modelo/geo";
import { tableroVacio } from "../modelo/normalizar";
import { volarAlGuion } from "../editor/guion/viajeAlGuion";
import { DESTINO_NUEVO } from "./accionesDeEscenas";
import { direccionDeLaEscena } from "./presentarDesdeDiseno";
import { useFichaDelEstudio } from "./useFichaDelEstudio";
import { cerrarGrabacion, deshacerGrabacion, moverGrabacion, sigueVigente, useEscenaGrabada, type Grabacion } from "./useEscenaGrabada";

/** Lo que la miniatura necesita de la vista de Diseño para dibujar la escena con sus cifras. */
export type VistaDeLaMiniatura = {
  rotulo: (variable: string) => string;
  activa: string | null;
  categorias?: EtiquetasDeCategorias;
  imagenes?: Readonly<Record<string, string>>;
  geo?: GeoDelTablero | null;
  errorDeGeo?: string;
  listas?: ListasDePreguntas;
};

/** "Escena 3 grabada" o, si una escala larga se partió en dos, "Escenas 3 y 4 grabadas". */
export function tituloDeLaGrabacion(g: Pick<Grabacion, "numero" | "escenas">): string {
  return g.escenas.length > 1 ? `Escenas ${g.numero} y ${g.numero + 1} grabadas` : `Escena ${g.numero} grabada`;
}

/** El recorrido de destino: los del tablero y uno nuevo al final. */
export function opcionesDeDestino(recorridos: readonly { id: string; nombre: string }[]): PulsoSelectOption[] {
  return [
    ...recorridos.map((r) => ({ value: r.id, label: r.nombre.trim() || "Recorrido sin nombre" })),
    { value: DESTINO_NUEVO, label: "Recorrido nuevo" },
  ];
}

function Miniatura({ g, vista }: { g: Grabacion; vista: VistaDeLaMiniatura }) {
  const tablero = useTableroStore((s) => s.documento);
  const guardado = useTableroStore((s) => s.guardado);
  const fuente = useTableroStore((s) => s.fuente);
  const { ficha, estudio } = useFichaDelEstudio(fuente);
  const recorrido = tablero?.recorridos.find((r) => r.id === g.recorrido) ?? null;
  const enunciados = useMemo(() => Object.fromEntries((fuente?.variables ?? []).map((v) => [v.variable, v.etiqueta])), [fuente]);
  const escenasFuente = useFuenteDeEscenasEnVivo({
    tablero: tablero ?? SIN_TABLERO,
    guardado,
    recorrido: tablero ? recorrido : null,
    estudio,
    ficha,
    rotulo: vista.rotulo,
    activa: vista.activa,
    categorias: vista.categorias,
    imagenes: vista.imagenes,
    geo: vista.geo,
    errorDeGeo: vista.errorDeGeo,
    listas: vista.listas,
    enunciados,
  });
  const escenas = useMemo(() => (tablero && recorrido ? escenasDelRecorrido(tablero, recorrido) : []), [tablero, recorrido]);
  const indice = recorrido ? recorrido.pasos.findIndex((p) => p.id === g.escena) : -1;
  if (!escenasFuente || indice < 0) return <span className="tablero-grabada-mini is-esperando" aria-hidden="true" />;
  return (
    <span className="tablero-grabada-mini" aria-hidden="true">
      <Escenario fuente={escenasFuente} escenas={escenas.slice(0, indice + 1)} indice={indice} movimientoReducido quieto mini />
    </span>
  );
}

/** Documento de relleno mientras no hay tablero: la fuente de escenas no se usa sin recorrido. */
const SIN_TABLERO = tableroVacio();

/** Arriba a la derecha del botón, en coordenadas de la ventana. Se mide al abrir y al cambiar el tamaño de la ventana. */
function usePosicion(ancla: RefObject<HTMLElement | null>, abierta: boolean): CSSProperties | null {
  const [pos, setPos] = useState<CSSProperties | null>(null);
  useLayoutEffect(() => {
    if (!abierta) return undefined;
    const medir = () => {
      const r = ancla.current?.getBoundingClientRect();
      if (r) setPos({ top: Math.round(r.bottom + 8), right: Math.max(8, Math.round(window.innerWidth - r.right)) });
    };
    medir();
    window.addEventListener("resize", medir);
    return () => window.removeEventListener("resize", medir);
  }, [ancla, abierta]);
  return pos;
}

export function EscenaGrabada({ ancla, vista }: { ancla: RefObject<HTMLElement | null>; vista: VistaDeLaMiniatura }) {
  const g = useEscenaGrabada((s) => s.grabacion);
  const recorridos = useTableroStore((s) => s.documento?.recorridos);
  const cima = useTableroStore((s) => s.historial.atras[s.historial.atras.length - 1] ?? null);
  const navigate = useNavigate();
  const posicion = usePosicion(ancla, g !== null);
  const caja = useRef<HTMLDivElement | null>(null);
  const [retenida, setRetenida] = useState(false);

  // Se cierra al salir de Diseño (el botón que la monta se desmonta).
  useEffect(() => () => cerrarGrabacion(), []);
  // Recién colocada, el bloque grabado viaja a su miniatura. La caja se mide por layout: la tarjeta entra subiendo.
  const vez = g?.vez ?? null;
  const colocada = posicion !== null;
  useLayoutEffect(() => {
    if (vez === null || !colocada) return;
    const tarjeta = caja.current;
    const mini = tarjeta?.querySelector<HTMLElement>(".tablero-grabada-mini");
    if (!tarjeta || !mini) return;
    volarAlGuion({ left: tarjeta.offsetLeft + mini.offsetLeft, top: tarjeta.offsetTop + mini.offsetTop, width: mini.offsetWidth, height: mini.offsetHeight });
  }, [vez, colocada]);
  // Otro cambio o un deshacer por otro camino: "Deshacer" ya no sería esta grabación.
  useEffect(() => {
    if (g && !sigueVigente(g, cima)) cerrarGrabacion();
  }, [g, cima]);
  // Escape también la cierra con el foco en "Grabar escena", donde queda tras grabar: antes solo respondía con el foco
  // dentro de la tarjeta, y quien graba con el teclado no tenía cómo quitarla sin esperar.
  const abierta = g !== null;
  useEffect(() => {
    const boton = ancla.current;
    if (!abierta || !boton) return undefined;
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      e.preventDefault();
      cerrarGrabacion();
    };
    boton.addEventListener("keydown", alTeclear);
    return () => boton.removeEventListener("keydown", alTeclear);
  }, [ancla, abierta]);
  // Se cierra sola, salvo mientras el puntero o el foco están dentro.
  useEffect(() => {
    if (!g || retenida) return undefined;
    const t = window.setTimeout(cerrarGrabacion, DURACION_CON_ACCION);
    return () => window.clearTimeout(t);
  }, [g, retenida]);

  if (!g || !posicion) return null;
  const titulo = tituloDeLaGrabacion(g);
  const opciones = opcionesDeDestino(recorridos ?? []);
  const fueraDeLaCaja = (destino: EventTarget | null) => !(destino instanceof Node && caja.current?.contains(destino));
  return createPortal(
    <div
      ref={caja}
      key={g.vez}
      className="tablero-grabada"
      role="group"
      aria-labelledby="tablero-grabada-titulo"
      style={posicion}
      onPointerEnter={() => setRetenida(true)}
      onPointerLeave={() => setRetenida(document.activeElement instanceof Node && !!caja.current?.contains(document.activeElement))}
      onFocus={() => setRetenida(true)}
      onBlur={(e) => {
        if (fueraDeLaCaja(e.relatedTarget)) setRetenida(false);
      }}
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        e.stopPropagation();
        cerrarGrabacion();
        ancla.current?.focus();
      }}
    >
      <div className="tablero-grabada-cabecera">
        <p id="tablero-grabada-titulo" className="tablero-grabada-titulo">
          <CheckCircle2 size={14} aria-hidden="true" />
          {titulo}
        </p>
        <BotonCerrar aria-label="Cerrar escena grabada" onClick={() => cerrarGrabacion()} />
      </div>
      <span className="pulso-sr-only" role="status">{`${titulo} en ${g.nombre}`}</span>
      <Miniatura g={g} vista={vista} />
      <label className="tablero-grabada-destino">
        <span>Recorrido</span>
        <PulsoSelect size="sm" value={g.recorrido} options={opciones} ariaLabel="Recorrido de la escena" onValueChange={(v) => void moverGrabacion(v)} />
      </label>
      <span className="tablero-grabada-acciones">
        <PulsoButton variant="secondary" size="sm" onClick={() => deshacerGrabacion()}>
          <Undo2 size={14} aria-hidden="true" />
          Deshacer
        </PulsoButton>
        <PulsoButton
          variant="secondary"
          size="sm"
          onClick={() => {
            cerrarGrabacion();
            navigate(direccionDeLaEscena(g));
          }}
        >
          Ver recorrido
        </PulsoButton>
      </span>
    </div>,
    document.body,
  );
}

