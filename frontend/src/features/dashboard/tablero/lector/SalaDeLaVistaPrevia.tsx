/**
 * Del tablero al foco y de vuelta en la Vista previa de la app (prototipo aprobado del foco, `tablero.js` y
 * `presentar.js`; inventario de recorridos, filas 3.28 y 3.29). Cada bloque que una escena encuadra ofrece "Foco" y
 * "Presentar desde aquí": la presentación se abre sobre la página, el bloque sale de su rectángulo y vuela a la lámina y,
 * al terminar o al explorar el tablero, regresa a su lugar.
 *
 * Dirección: la Vista previa con `panel=presentar` y `foco=<bloque>` (el bloque por el que se abrió, la entidad de la
 * dirección). Atrás en el navegador la cierra. "Foco" y "Presentar" se distinguen solo al pulsar: un enlace guardado abre
 * la escena del bloque en su guion.
 *
 * "Explorar el tablero" vuelve a la página y conserva lo hecho en la sala (sus hilos de pasos): "Volver a la escena" la
 * abre en el mismo paso. "Terminar" lo olvida.
 */

import { useCallback, useMemo, useState, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "react-router-dom";

import { imagenesDelTablero } from "../../../../api/dashboardTablero";
import { PANEL_PRESENTAR_RECORRIDO } from "../../../../lib/navegacion/catalogos/dashboard";
import { conNivel } from "../../../../lib/navegacion/direccion";
import { panelAbiertoEn, searchConPanel, searchSinPanel, usePanelDireccionable } from "../../../../lib/navegacion/paneles";
import { useSeccion } from "../../../../lib/navegacion/useDireccion";
import { categoriasDeLaFuente } from "../estado/categoriasDeLaFuente";
import { useGeoDelTablero } from "../estado/geoDelTablero";
import { useBasesDeLaVista } from "../estado/useBases";
import { listasDeLaVista } from "../modelo/contratoVista";
import { useFuenteDeEscenasEnVivo } from "../estado/useCargasEnVivo";
import { useRecorridosStore } from "../estado/useRecorridosStore";
import { useTableroStore } from "../estado/useTableroStore";
import { useVivoStore } from "../estado/useVivoStore";
import { capasPredeterminadas } from "../modelo/bases";
import { rotuloCorto } from "../modelo/rotulos";
import type { Pagina, Recorrido, Tablero } from "../modelo/tipos";
import { useFichaDelEstudio } from "../recorridos/useFichaDelEstudio";
import { Presentacion } from "../vista/Presentacion";
import { bloqueParaLaSala, escenaDelBloque, type EscenaDeLaSala, type PaginaBajoLaSala, type SalidaALaSala } from "../vista/salaDesdeLaPagina";
import { useSalaSobreLaPagina } from "../vista/useSalaSobreLaPagina";
import { VueltaALaEscena } from "../vista/VueltaALaEscena";

const ES_MAPA = new Set(["mapa_cobertura", "mapa_resultado", "areas"]);

type SalaProps = {
  tablero: Tablero;
  recorrido: Recorrido;
  indice: number;
  pagina: PaginaBajoLaSala;
  movimientoReducido: boolean;
  alCambiar: (indice: number) => void;
  alExplorar: (indice: number) => void;
  alTerminar: () => void;
};

/** La presentación sobre la página, con las cifras del motor en vivo (las mismas que en Recorridos). */
function SalaSobreLaVistaPrevia({ tablero, recorrido, indice, pagina, movimientoReducido, alCambiar, alExplorar, alTerminar }: SalaProps) {
  const guardado = useTableroStore((s) => s.guardado);
  const fuente = useTableroStore((s) => s.fuente);
  const bases = useBasesDeLaVista(tablero);
  const categorias = useMemo(() => categoriasDeLaFuente(fuente), [fuente]);
  const enunciados = useMemo(() => Object.fromEntries((fuente?.variables ?? []).map((v) => [v.variable, v.etiqueta])), [fuente]);
  const rotulos = useMemo(() => capasPredeterminadas(tablero, bases.activa).rotulos, [tablero, bases.activa]);
  const rotulo = useCallback(
    (v: string) => {
      const enunciado = fuente?.variables.find((x) => x.variable === v)?.etiqueta;
      return rotulos[v] ?? (enunciado ? rotuloCorto(enunciado) : v);
    },
    [rotulos, fuente],
  );
  const logos = tablero.identidad.logos;
  const imagenes = useMemo(() => imagenesDelTablero(logos), [logos]);
  const { ficha, estudio } = useFichaDelEstudio(fuente);
  const paginaDeMapas = useMemo((): Pagina | null => {
    const mapas = tablero.paginas.flatMap((p) => p.bloques.filter((b) => ES_MAPA.has(b.tipo)));
    return mapas.length ? { id: "mapas-del-tablero", nombre: "", icono: "", base_datos: null, filtro: null, bloques: mapas } : null;
  }, [tablero.paginas]);
  const { geo, errorDeGeo } = useGeoDelTablero(guardado ? capasPredeterminadas(guardado, bases.activa).territorio : null, paginaDeMapas, bases.activa);
  const escenas = useFuenteDeEscenasEnVivo({
    tablero,
    guardado,
    recorrido,
    estudio,
    ficha,
    rotulo,
    activa: bases.activa,
    categorias,
    imagenes,
    geo,
    errorDeGeo,
    listas: listasDeLaVista(bases),
    enunciados,
  });
  if (!escenas) return null;
  return createPortal(
    <Presentacion
      recorrido={recorrido}
      desde={indice}
      movimientoReducido={movimientoReducido}
      escenas={escenas}
      pagina={pagina}
      notaDe={(i) => recorrido.pasos[i]?.nota ?? ""}
      alCambiar={(i) => {
        const id = recorrido.pasos[i]?.id;
        if (id) useRecorridosStore.getState().recordarLamina(recorrido.id, id);
        alCambiar(i);
      }}
      alExplorar={alExplorar}
      alSalir={() => {
        useVivoStore.getState().reiniciar();
        alTerminar();
      }}
    />,
    document.body,
  );
}

export type SalaDeLaVistaPrevia = { aLaSala: SalidaALaSala | null; nodo: ReactNode };

/**
 * Lo que la Vista previa necesita para llevar un bloque a la sala: lo que ofrece cada bloque (`aLaSala`, para
 * `PaginaRender`) y la sala abierta o la barra de vuelta (`nodo`). `contenedor` es el de la página.
 */
export function useSalaDeLaVistaPrevia(o: { activo: boolean; tablero: Tablero | null; pagina: Pagina | null; contenedor: RefObject<HTMLElement | null>; movimientoReducido: boolean }): SalaDeLaVistaPrevia {
  const { activo, tablero, pagina, contenedor, movimientoReducido } = o;
  usePanelDireccionable(PANEL_PRESENTAR_RECORRIDO);
  const { search, pathname } = useLocation();
  const navigate = useNavigate();
  const { foco } = useSeccion("dashboard");
  const { fuera, bajoLaSala } = useSalaSobreLaPagina(contenedor);
  /** Lo pulsado: el bloque, si entra en foco y la escena (la de la exploración, al volver). */
  const [pedido, setPedido] = useState<{ bloque: string; foco: boolean; escena: EscenaDeLaSala } | null>(null);
  const [explorando, setExplorando] = useState<(EscenaDeLaSala & { bloque: string }) | null>(null);
  const [vista, setVista] = useState<EscenaDeLaSala | null>(null);

  const conSala = useMemo(() => new Set(activo && tablero && pagina ? pagina.bloques.filter((b) => bloqueParaLaSala(tablero, b)).map((b) => b.id) : []), [activo, tablero, pagina]);
  const abrir = useCallback(
    (bloque: string, enFoco: boolean) => {
      if (!tablero) return;
      const desdeAqui = explorando && explorando.bloque === bloque ? explorando : null;
      const escena = desdeAqui ?? escenaDelBloque(tablero, bloque, vista);
      if (!escena) return;
      // Otro bloque: lo hecho en la sala era de otra escena.
      if (!desdeAqui) useVivoStore.getState().reiniciar();
      setExplorando(null);
      setPedido({ bloque, foco: enFoco, escena });
      navigate(`${pathname}${conNivel(searchConPanel(search, PANEL_PRESENTAR_RECORRIDO), "foco", bloque)}`);
    },
    [tablero, explorando, vista, navigate, pathname, search],
  );
  const cerrar = useCallback(() => navigate(`${pathname}${conNivel(searchSinPanel(search, PANEL_PRESENTAR_RECORRIDO), "foco", null)}`, { replace: true }), [navigate, pathname, search]);
  const aLaSala = useMemo((): SalidaALaSala | null => (conSala.size ? { ofrece: (b) => conSala.has(b.id), alFoco: (b) => abrir(b, true), alPresentar: (b) => abrir(b, false), fuera } : null), [conSala, abrir, fuera]);

  // La sala abierta es la de la dirección: el bloque de `foco` en esta página, con la escena pedida o la que lo encuadra.
  const abierta = activo && tablero && pagina && foco && conSala.has(foco) && panelAbiertoEn(search, PANEL_PRESENTAR_RECORRIDO) ? foco : null;
  const escena = abierta && tablero ? (pedido?.bloque === abierta ? pedido.escena : escenaDelBloque(tablero, abierta, vista)) : null;
  const recorrido = escena && tablero ? (tablero.recorridos.find((r) => r.id === escena.recorrido) ?? null) : null;
  const enFoco = pedido?.bloque === abierta ? pedido.foco : false;
  const bajo = useMemo(() => (abierta ? bajoLaSala({ bloque: abierta, foco: enFoco }) : null), [abierta, enFoco, bajoLaSala]);

  let nodo: ReactNode = null;
  if (abierta && escena && recorrido && bajo && tablero) {
    nodo = (
      <SalaSobreLaVistaPrevia
        key={`${recorrido.id}|${abierta}`}
        tablero={tablero}
        recorrido={recorrido}
        indice={escena.indice}
        pagina={bajo}
        movimientoReducido={movimientoReducido}
        alCambiar={(i) => setVista({ recorrido: recorrido.id, indice: i })}
        alExplorar={(i) => {
          setExplorando({ recorrido: recorrido.id, indice: i, bloque: abierta });
          setPedido(null);
          cerrar();
        }}
        alTerminar={() => {
          setPedido(null);
          cerrar();
        }}
      />
    );
  } else if (activo && explorando) {
    nodo = <VueltaALaEscena escena={explorando.indice + 1} alVolver={() => abrir(explorando.bloque, false)} />;
  }
  return { aLaSala, nodo };
}
