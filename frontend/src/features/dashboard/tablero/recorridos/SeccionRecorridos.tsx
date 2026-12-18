/**
 * Sección Recorridos del tablero (ADR 0151, etapa E7; prototipo aprobado,
 * `recorridos.js`). El recorrido es una presentación sobre el mismo tablero: láminas
 * 16:9 compuestas con sus bloques reales y las cifras que el motor publica con el filtro
 * de cada paso.
 *
 * Dirección (ADR 0151 §9 y contrato de escenas, sección 5): `pestana` es el id del
 * recorrido (`nuevo` abre los recorridos listos), `foco` el de la escena elegida y
 * `?panel=presentar` la presentación desde la escena de `foco`. `panel=maquetas` se retiró:
 * un enlace guardado con él abre la sección y la dirección se reescribe sin el panel. Cada
 * combinación se escribe en una sola navegación para que dos escrituras no se pisen.
 *
 * Sin recorridos, la sección abre los recorridos listos. Las escenas se arman con la vista
 * de armado (`EditorRecorrido`) y las operaciones de `modelo/operacionesDeEscenas.ts`, con el
 * historial del tablero.
 */

import { useCallback, useEffect, useMemo, useRef } from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "react-router-dom";

import { imagenesDelTablero } from "../../../../api/dashboardTablero";
import { PulsoButton } from "../../../../components/PulsoButton";
import { EmptyState, LoadingBlock } from "../../../../components/States";
import { PANEL_EXPOSITOR_RECORRIDO, PANEL_PRESENTAR_RECORRIDO, PESTANA_RECORRIDO_NUEVO } from "../../../../lib/navegacion/catalogos/dashboard";
import { conFiltroTablero, conNivel, conVistaPreviaTablero } from "../../../../lib/navegacion/direccion";
import { panelAbiertoEn, searchConPanel, searchSinPanel, usePanelDireccionable } from "../../../../lib/navegacion/paneles";
import { useSeccion } from "../../../../lib/navegacion/useDireccion";
import { Presentation } from "../../../../vendor/lucide-react";
import { categoriasDeLaFuente } from "../estado/categoriasDeLaFuente";
import { useGeoDelTablero } from "../estado/geoDelTablero";
import { comoEnLaDireccion, laminaElegida, recorridoElegido, useRecorridosStore } from "../estado/useRecorridosStore";
import { useLimpiarLoEnVivo } from "../estado/useLimpiarLoEnVivo";
import { useTableroStore } from "../estado/useTableroStore";
import { rotuloCorto } from "../modelo/rotulos";
import type { Pagina } from "../modelo/tipos";
import { useAnchoDelTablero } from "../navegacion/useAnchoDelTablero";
import { useAlcanceTablero } from "../navegacion/useAlcanceTablero";
import { explorarDesdeLaEscena } from "../puentes/desdeLaEscena";
import { esPortadaDeRecorridos } from "../puentes/direcciones";
import { PortadaDeRecorridos } from "../puentes/PortadaDeRecorridos";
import { LecturaPorLaminas } from "../vista/LecturaPorLaminas";
import { Presentacion } from "../vista/Presentacion";
import { BarraDelRecorrido } from "../envoltura/BarraDelRecorrido";
import { atributosDeTema } from "../lector/publicado/temaDelTablero";
import { nuevoRecorrido } from "./accionesDeRecorridos";
import { copiarEscena, escenaNueva, moverEscenaA, quitarEscena } from "./accionesDeEscenas";
import { useDeshacerConTeclado } from "./deshacerConTeclado";
import { focoRetirado, sinPanelRetirado } from "./direccionDeRecorridos";
import { ProveedorDeRecorridos, type ContextoDeRecorridos } from "./contextoDeRecorridos";
import { EditorRecorrido } from "./EditorRecorrido";
import { datosDeLaFuente, recorridosListos, tituloCortoDelBloque, type RecorridoListo } from "./laminasDePartida";
import { PestanasDeRecorridos } from "./PestanasDeRecorridos";
import { RecorridosListos } from "./RecorridosListos";
import { olvidarFicha, useFichaDelEstudio } from "./useFichaDelEstudio";
import { useRevisionDeRecorridos } from "./useRevisionDeRecorridos";
import { olvidarVuelta, tomarVuelta } from "./vueltaDeLaPresentacion";
import "./recorridos.css";
import { useBasesDeLaVista } from "../estado/useBases";
import { useFuenteDeEscenasEnVivo } from "../estado/useCargasEnVivo";
import { tableroVacio } from "../modelo/normalizar";
import { capasPredeterminadas, rotulosDelBloque } from "../modelo/bases";

const ES_MAPA = new Set(["mapa_cobertura", "mapa_resultado", "areas"]);
/** Documento de relleno mientras se abre el tablero: la fuente de escenas no se usa sin recorrido. */
const SIN_DOCUMENTO = tableroVacio();

export function SeccionRecorridos({ onIrADiseno }: { onIrADiseno: () => void }) {
  const documento = useTableroStore((s) => s.documento);
  const guardado = useTableroStore((s) => s.guardado);
  const fuente = useTableroStore((s) => s.fuente);
  const { pestana, foco } = useSeccion("dashboard");
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  // Registra los paneles de la sección (el inspector de la dirección los enumera).
  usePanelDireccionable(PANEL_PRESENTAR_RECORRIDO);
  usePanelDireccionable(PANEL_EXPOSITOR_RECORRIDO);
  const conExpositor = panelAbiertoEn(search, PANEL_EXPOSITOR_RECORRIDO);
  const presentando = panelAbiertoEn(search, PANEL_PRESENTAR_RECORRIDO) || conExpositor;
  // Vista previa en Recorridos: la lectura por láminas (prototipo, `22-v14-rec-lectura`).
  const { vistaPrevia: enLectura } = useAlcanceTablero();
  const ultimaLamina = useRecorridosStore((s) => s.ultimaLamina);
  const { movimientoReducido } = useAnchoDelTablero();

  // `panel=maquetas` (retirado): el enlace abre la sección sin panel y la dirección queda sin él.
  useEffect(() => {
    const limpia = sinPanelRetirado(search);
    if (limpia !== null) navigate(`${pathname}${limpia}`, { replace: true });
  }, [search, pathname, navigate]);

  const categorias = useMemo(() => categoriasDeLaFuente(fuente), [fuente]);
  const variables = useMemo(() => new Map((fuente?.variables ?? []).map((v) => [v.variable, v])), [fuente]);
  const datos = useMemo(() => datosDeLaFuente(fuente), [fuente]);
  const enunciados = useMemo(() => Object.fromEntries((fuente?.variables ?? []).map((v) => [v.variable, v.etiqueta])), [fuente]);
  const bases = useBasesDeLaVista(documento);
  const rotulos = useMemo(() => (documento ? capasPredeterminadas(documento, bases.activa).rotulos : undefined), [documento, bases.activa]);
  const rotulo = useCallback(
    (v: string) => {
      const enunciado = fuente?.variables.find((x) => x.variable === v)?.etiqueta;
      return rotulos?.[v] ?? (enunciado ? rotuloCorto(enunciado) : v);
    },
    [rotulos, fuente],
  );
  const listas = bases.listas?.[bases.activa ?? ""];
  const logos = documento?.identidad.logos;
  const imagenes = useMemo(() => imagenesDelTablero(logos ?? []), [logos]);
  const { ficha, estudio } = useFichaDelEstudio(fuente);
  const revision = useRevisionDeRecorridos(guardado);
  // Contornos del mapa solo si el tablero tiene un mapa: una página hecha de sus mapas.
  const paginas = documento?.paginas;
  const paginaDeMapas = useMemo((): Pagina | null => {
    const mapas = (paginas ?? []).flatMap((p) => p.bloques.filter((b) => ES_MAPA.has(b.tipo)));
    return mapas.length ? { id: "mapas-del-tablero", nombre: "", icono: "", base_datos: null, filtro: null, bloques: mapas } : null;
  }, [paginas]);
  const { geo, errorDeGeo } = useGeoDelTablero(guardado ? capasPredeterminadas(guardado, bases.activa).territorio : null, paginaDeMapas, bases.activa);

  const enNuevo = pestana === PESTANA_RECORRIDO_NUEVO;
  // Sin recorrido en la dirección, la sección abre su portada (integración sin fusión, `puentes/`).
  const enPortada = esPortadaDeRecorridos(documento, pestana, presentando) && !enLectura;
  const { recorrido, retirado } = documento ? recorridoElegido(documento, enNuevo ? null : pestana) : { recorrido: null, retirado: false };
  const paso = laminaElegida(recorrido, foco, recorrido ? ultimaLamina[recorrido.id] : null);
  const indice = recorrido && paso ? recorrido.pasos.indexOf(paso) : -1;
  // Mientras se presenta, el armado (tapado por la sala) se queda en la escena de la que se partió: seguir cada paso
  // debajo de la sala lo volvía a ajustar y hacía lento el avance. Al salir, la dirección lo lleva a la última escena.
  const deLaQueSePartio = useRef<string | null>(null);
  if (!presentando || deLaQueSePartio.current === null) deLaQueSePartio.current = paso?.id ?? null;
  const pasoDelArmado = (presentando && recorrido?.pasos.find((p) => p.id === deLaQueSePartio.current)) || paso;

  useEffect(() => {
    // La portada no abre ningún recorrido: no cambia el último abierto (destino de "Grabar escena" en Diseño).
    if (recorrido && paso && !enPortada) useRecorridosStore.getState().recordarLamina(recorrido.id, paso.id);
  }, [recorrido, paso, enPortada]);
  // La escena que la lectura tiene a la vista: Presentar parte de ella.
  const enLaLectura = useRef<number | null>(null);
  // Las escenas que esta sesión ya mostró: un foco que era una de ellas lo borró un deshacer, no es un enlace viejo.
  const vistas = useRef(new Set<string>());
  for (const p of recorrido?.pasos ?? []) vistas.current.add(comoEnLaDireccion(p.id));
  const sinEscena = !!recorrido && focoRetirado(foco, recorrido.pasos, vistas.current);
  // De vuelta en Recorridos (por la barra o por otro camino), ya no se explora desde una lámina.
  useEffect(() => {
    useRecorridosStore.getState().explorar(null);
  }, []);
  useLimpiarLoEnVivo(presentando);
  // La vuelta a Diseño vale para la presentación que la pidió: cerrada por otro camino, se olvida.
  useEffect(() => {
    if (!presentando) olvidarVuelta();
  }, [presentando]);
  // Otro proyecto o sesión: lo recordado de los recorridos y la ficha del estudio ya no valen.
  useEffect(() => {
    const alCambiar = () => {
      useRecorridosStore.getState().reiniciar();
      olvidarFicha();
    };
    window.addEventListener("pulso:session-changed", alCambiar);
    return () => window.removeEventListener("pulso:session-changed", alCambiar);
  }, []);
  const enListos = !!documento && documento.paginas.length > 0 && (enNuevo || !documento.recorridos.length);
  // Cmd o Ctrl Z en la vista de armado; no mientras se presenta ni en la lectura.
  useDeshacerConTeclado(!!recorrido && !!paso && !enListos && !presentando && !enLectura);
  useEffect(() => {
    if (enListos || enPortada || !documento?.paginas.length) useRecorridosStore.getState().ponerCalculando(false);
  }, [enListos, enPortada, documento?.paginas.length]);

  /** Una sola escritura de la dirección: recorrido, lámina y panel. */
  const ir = useCallback(
    (cambios: { pestana?: string | null; foco?: string | null; presentar?: boolean; expositor?: boolean }, replace = true) => {
      let s = search;
      if (cambios.pestana !== undefined) s = conNivel(s, "pestana", cambios.pestana);
      if (cambios.foco !== undefined) s = conNivel(s, "foco", cambios.foco);
      if (cambios.presentar !== undefined) {
        // La vista del expositor es la presentación con su panel: abrir una o la otra, y cerrar las dos.
        s = searchSinPanel(searchSinPanel(s, PANEL_PRESENTAR_RECORRIDO), PANEL_EXPOSITOR_RECORRIDO);
        if (cambios.presentar) s = searchConPanel(s, cambios.expositor ? PANEL_EXPOSITOR_RECORRIDO : PANEL_PRESENTAR_RECORRIDO);
      }
      if (s !== search) navigate(`${pathname}${s}`, { replace });
    },
    [navigate, pathname, search],
  );

  // Presentar y la Lectura dibujan escenas completas con el escenario, con las cifras del motor en vivo.
  const escenas = useFuenteDeEscenasEnVivo({
    tablero: documento ?? SIN_DOCUMENTO,
    guardado,
    recorrido: documento ? recorrido : null,
    estudio,
    ficha,
    rotulo,
    activa: bases.activa,
    categorias,
    imagenes,
    geo,
    errorDeGeo,
    listas,
    enunciados,
  });

  const contexto = useMemo((): ContextoDeRecorridos | null => {
    if (!documento) return null;
    return { tablero: documento, guardado, estudio, ficha, categorias, imagenes, geo, errorDeGeo, listas, movimientoReducido, rotulo, datos, enunciados, revision, variables, rotulos, activa: bases.activa };
  }, [documento, guardado, estudio, ficha, categorias, imagenes, geo, errorDeGeo, listas, movimientoReducido, rotulo, datos, enunciados, revision, variables, rotulos, bases.activa]);

  const listos = useMemo(() => (documento && enListos ? recorridosListos(documento, datos) : []), [documento, enListos, datos]);

  // Al abrir la lectura (y al volver de presentar), el texto baja a la escena de la dirección (`foco`), como en el
  // tablero publicado (`visor-tablero/RecorridoDelVisor.tsx`). Una vez por apertura, con las escenas ya dibujadas; en un
  // efecto pasivo, después de que la presentación devuelve el foco a su botón.
  const lectura = useRef<HTMLDivElement | null>(null);
  const bajada = useRef(false);
  const lecturaAbierta = enLectura && !!recorrido && !!recorrido.pasos.length && !enListos && !presentando;
  const desdeLaDireccion = Math.max(0, indice);
  const conEscenas = !!escenas;
  useEffect(() => {
    if (!lecturaAbierta) {
      bajada.current = false;
      return;
    }
    if (bajada.current || !conEscenas) return;
    const item = lectura.current?.querySelectorAll<HTMLElement>(".tb-lectura-rec-item")[desdeLaDireccion];
    if (!item) return;
    bajada.current = true;
    if (desdeLaDireccion > 0) item.scrollIntoView?.({ block: "start" });
  }, [lecturaAbierta, desdeLaDireccion, conEscenas]);

  /**
   * "Explorar el tablero" desde una lámina: abre la Vista previa de su página con su filtro y deja dicho a dónde
   * se vuelve (la lámina y, si se presentaba, la presentación). La barra "Volver a la lámina" lo dice en Diseño.
   */
  const explorar = (i: number, origen: "editor" | "presentacion" | "lectura") => {
    if (!documento || !recorrido) return;
    const destino = explorarDesdeLaEscena(documento, recorrido, i, { pathname, search }, origen, conExpositor);
    if (destino) navigate(destino);
  };

  if (!documento || !contexto) return <LoadingBlock label="Abriendo los recorridos" />;
  if (!documento.paginas.length) {
    return (
      <div className="tablero-construccion">
        <EmptyState
          icon={<Presentation size={22} aria-hidden="true" />}
          title="El tablero todavía no tiene páginas"
          hint="Las escenas muestran los bloques del tablero: ármalo primero en el Dashboard."
          cta={<PulsoButton variant="secondary" size="sm" onClick={onIrADiseno}>Ir al Dashboard</PulsoButton>}
        />
      </div>
    );
  }

  const crear = (listo?: RecorridoListo) => {
    const id = nuevoRecorrido(datos, listo);
    if (id) ir({ pestana: id, foco: null }, false);
  };

  let cuerpo;
  if (enPortada) {
    cuerpo = (
      <PortadaDeRecorridos
        tablero={documento}
        alArmar={(id) => ir({ pestana: id, foco: null }, false)}
        alPresentar={(id) => {
          const primera = documento.recorridos.find((r) => r.id === id)?.pasos[0];
          if (primera) ir({ pestana: id, foco: primera.id, presentar: true }, false);
        }}
        alNuevo={() => ir({ pestana: PESTANA_RECORRIDO_NUEVO, foco: null }, false)}
      />
    );
  } else if (enLectura && recorrido && recorrido.pasos.length && !enListos) {
    // La lectura es la del tablero publicado: su barra (volver al tablero) y el texto sin "Explorar el tablero", que queda
    // en Presentar y en el armado (inventario a tres bandas, A2). "Presentar" no se repite en la barra de la lectura: es
    // una posición del control de modo y parte de la escena a la vista, que se escribe en `foco` al leer.
    const desde = Math.max(0, indice);
    cuerpo = (
      <div ref={lectura} className="tb-env-recorrido-abierto" {...atributosDeTema(documento.tema)}>
        <BarraDelRecorrido alVolver={() => navigate(`${pathname}${conVistaPreviaTablero(conNivel("", "seccion", "diseno"), true)}`)} />
        <LecturaPorLaminas
          recorrido={recorrido}
          escenas={escenas ?? undefined}
          movimientoReducido={movimientoReducido}
          desde={desde}
          alActiva={(i) => {
            if (enLaLectura.current === i) return;
            enLaLectura.current = i;
            // La escena a la vista queda en la dirección: "Presentar" del control de modo parte de ella.
            const id = recorrido.pasos[i]?.id;
            if (id) ir({ pestana: recorrido.id, foco: id });
          }}
        />
      </div>
    );
  } else if (enListos || !recorrido || !paso) {
    cuerpo = (
      <RecorridosListos
        listos={listos}
        alElegir={(l) => crear(l)}
        alBlanco={() => crear()}
        alVolver={documento.recorridos.length ? () => ir({ pestana: documento.recorridos[0].id, foco: null }) : undefined}
      />
    );
  } else {
    const titularDe = (bloque: string): string => {
      for (const pagina of documento.paginas) {
        const b = pagina.bloques.find((x) => x.id === bloque);
        if (b) return tituloCortoDelBloque({ pagina, bloque: b }, rotulosDelBloque(documento, pagina, b));
      }
      return "";
    };
    // La fila de pestañas va dentro de la rejilla del armado, como la de las páginas en Diseño (mismo marco).
    const pestanas = (
      <PestanasDeRecorridos
        tablero={documento}
        recorrido={recorrido}
        onRecorrido={(id) => ir({ pestana: id, foco: null }, false)}
        onNuevo={() => ir({ pestana: PESTANA_RECORRIDO_NUEVO, foco: null }, false)}
      />
    );
    cuerpo = (
      <>
        {escenas ? null : pestanas}
        {retirado ? <p className="tablero-diseno-aviso" role="status">El recorrido del enlace ya no existe en el tablero; se abrió el primero.</p> : null}
        {!retirado && sinEscena ? <p className="tablero-diseno-aviso" role="status">{`La escena del enlace ya no existe en el recorrido; se abrió la escena ${indice + 1}.`}</p> : null}
        {escenas ? (
          <EditorRecorrido
            recorrido={recorrido}
            paso={pasoDelArmado ?? paso}
            fuente={escenas}
            conPestanas={documento.recorridos.length > 1}
            fila={pestanas}
            alElegir={(id) => ir({ pestana: recorrido.id, foco: id })}
            alMover={(id, hacia) => moverEscenaA(recorrido.id, id, hacia)}
            alDuplicar={(id) => {
              const copia = copiarEscena(recorrido.id, id);
              if (copia) ir({ pestana: recorrido.id, foco: copia });
            }}
            alBorrar={(id) => {
              const queda = quitarEscena(recorrido.id, id, recorrido.pasos.findIndex((x) => x.id === id) + 1);
              // Borrada otra escena desde su tarjeta, la elegida sigue siendo la misma.
              if (id === paso.id) ir({ pestana: recorrido.id, foco: queda });
            }}
            alNueva={() => {
              const id = escenaNueva(recorrido.id, paso.id, titularDe);
              if (id) ir({ pestana: recorrido.id, foco: id });
            }}
            alPresentar={(como) => ir({ pestana: recorrido.id, foco: como === "inicio" ? (recorrido.pasos[0]?.id ?? paso.id) : paso.id, presentar: true, expositor: como === "expositor" })}
            alExplorar={() => explorar(indice, "editor")}
          />
        ) : null}
      </>
    );
  }

  return (
    <ProveedorDeRecorridos valor={contexto}>
      <div className="tablero-recorridos">{cuerpo}</div>
      {presentando && recorrido && recorrido.pasos.length && !enListos
        ? createPortal(
            <Presentacion
              recorrido={recorrido}
              desde={Math.max(0, indice)}
              movimientoReducido={movimientoReducido}
              escenas={escenas ?? undefined}
              alSalir={(i) => {
                // Empezó en Diseño: se vuelve a Diseño, como de "Explorar el tablero".
                const vuelta = tomarVuelta();
                if (vuelta) navigate(vuelta, { replace: true });
                else ir({ pestana: recorrido.id, foco: recorrido.pasos[i]?.id ?? null, presentar: false });
              }}
              alCambiar={(i) => {
                const id = recorrido.pasos[i]?.id;
                if (!id) return;
                useRecorridosStore.getState().recordarLamina(recorrido.id, id);
                // La dirección sigue a la escena a la vista: un enlace o una recarga vuelven a esta escena.
                ir({ pestana: recorrido.id, foco: id });
              }}
              notaDe={(i) => recorrido.pasos[i]?.nota ?? ""}
              expositor={conExpositor}
              alExpositor={(abierta) => ir({ presentar: true, expositor: abierta })}
              alExplorar={(i) => explorar(i, "presentacion")}
            />,
            document.body,
          )
        : null}
    </ProveedorDeRecorridos>
  );
}
