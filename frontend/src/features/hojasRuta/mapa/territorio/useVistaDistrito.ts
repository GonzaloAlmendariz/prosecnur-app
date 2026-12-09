import { useEffect, useMemo, useRef } from "react";
import { useDistrito } from "../../../../lib/navegacion/useDistrito";
import { agruparVias, cajaDentroDelDistrito, claveDeVia, fraccionesDentro, recortarAlDistrito, type GrupoVias } from "../lienzo/calles";
import type { PiezaVia } from "../lienzo/piezas";
import { distritoEnPunto } from "./puntoEnDistrito";
import type { ContornoDistrito } from "../lienzo/capas";
import type { Caja } from "../lienzo/camara";
import { unirCajas } from "../lienzo/piezas";
import { useLienzoHojasRuta } from "../store";
import { capaDentroVigente, causaSinCalles, type CapaDentro, type SinCalles } from "./capaDentro";
import { ciudadDeUbigeo } from "./ciudades";
import { cajaDelFoco, claveFoco } from "./focoDistrito";
import { useGeometriaDistrito } from "./useGeometriaDistrito";
import { useContornosDelDepartamento, useIndiceDistritosPeru } from "./distritosSinCiudad";
import type { DistritoPeru } from "../../../../api/hojasRutaCentrosPoblados";
import { puntosDeZona, tonosDeZonas } from "./zonasDistrito";

type Entrada = {
  enTerritorio: boolean;
  enAtlas: boolean;
  /** La ciudad abierta por `foco` ("lima" o provincia); null en el atlas. */
  ciudadAbierta: string | null;
  /** La ciudad enfocada en el atlas (store). */
  ciudadEnfocada: string | null;
  setCiudadEnfocada: (codigo: string | null) => void;
  contornos: readonly ContornoDistrito[];
  /** Si todavía llegan contornos de alguna región. */
  regionesCargando: boolean;
};

/** En qué punto está la lectura de `distrito=` en el atlas: recién llegado, esperando que su ciudad se enfoque, o ya visto con ella. */
export type LecturaDistrito = "nuevo" | "esperando" | "confirmado";

/**
 * Regla de alcance del distrito en la URL, pura para poder probarla: qué hacer con `distrito=` según dónde se mira.
 * - En la ciudad abierta, un distrito de otra ciudad sobra y se quita.
 * - En el atlas, al leerlo por primera vez (recarga o enlace) enfoca su ciudad y espera a verla enfocada; recién
 *   después, si la ciudad enfocada cambia a otra (o a ninguna, "Todo el Perú"), el distrito se quita. La espera
 *   importa: el efecto puede correr dos veces antes de que la ciudad llegue al store (StrictMode lo hace siempre).
 */
export function decidirAlcance(e: { distrito: string; ciudadAbierta: string | null; ciudadEnfocada: string | null; lectura: LecturaDistrito; rural?: boolean | null }): { accion: "quitar" | "enfocar-ciudad" | "nada"; lectura: LecturaDistrito } {
  const suya = ciudadDeUbigeo(e.distrito);
  // Fuera de las ciudades del atlas: vale si el índice nacional lo trae (`rural`), se espera mientras llega
  // (`null`) y se abre desde el atlas sin ciudad enfocada; su "ciudad" es ninguna.
  if (!suya && e.rural === null) return { accion: "nada", lectura: e.lectura };
  if (!suya && e.rural !== true) return { accion: "quitar", lectura: "nuevo" };
  if (e.ciudadAbierta) return { accion: suya === e.ciudadAbierta ? "nada" : "quitar", lectura: "confirmado" };
  if (e.ciudadEnfocada === suya) return { accion: "nada", lectura: "confirmado" };
  if (e.lectura === "nuevo") return { accion: "enfocar-ciudad", lectura: "esperando" };
  if (e.lectura === "esperando") return { accion: "nada", lectura: "esperando" };
  return { accion: "quitar", lectura: "nuevo" };
}

export type VistaDistrito = {
  /** El ubigeo de `distrito=` mientras se mira Territorio; null fuera. */
  distrito: string | null;
  setDistrito: (ubigeo: string | null) => void;
  /** Su contorno, cuando ya llegó y pertenece a la ciudad que se mira. */
  contorno: ContornoDistrito | null;
  geo: ReturnType<typeof useGeometriaDistrito>;
  capa: CapaDentro;
  grupos: GrupoVias[] | null;
  longitudPorClave: ReadonlyMap<string, number>;
  /** Qué fracción de cada tramo cae dentro del distrito: los rótulos de sus vías van antes que los de los vecinos. */
  fracciones: ReadonlyMap<PiezaVia, number> | undefined;
  sinCalles: SinCalles | null;
  /** La caja de la vía encuadrada desde la lista, si hay una: sólo lo que recorre dentro del distrito. */
  cajaVia: Caja | null;
  /** La caja del foco encuadrado desde el panel (zona, manzana o tramo) y su clave para la cámara. */
  cajaFoco: Caja | null;
  puntosZona: ReadonlyMap<string, [number, number]>;
  tonosZona: ReadonlyMap<string, number>;
  claveFoco: string | null;
  /** La vista pedida por URL todavía no está lista (el QA no captura a medio camino). */
  esperando: boolean;
  /** Distrito fuera de las ciudades del atlas: sin manzanas, solo su contorno y sus centros poblados. */
  sinCiudad: DistritoPeru | null;
  /** Con `sinCiudad`: los distritos de su departamento, de fondo. */
  vecinosDepartamento: readonly ContornoDistrito[];
};

/**
 * Vista de distrito de Territorio (Z1): la verdad es `distrito=` en la URL, sobrevive a la recarga y vale tanto en el
 * atlas como en la ciudad abierta (`foco=lima`). Escape la cierra y vuelve a la ciudad.
 */
export function useVistaDistrito(e: Entrada): VistaDistrito {
  const [crudo, setDistrito] = useDistrito();
  const distrito = e.enTerritorio ? crudo : null;
  const { capaDentro, setViaResaltada, viaEncuadrada, setViaEncuadrada, encuadreDistrito, setResaltadoDistrito, setEncuadreDistrito } = useLienzoHojasRuta();
  const leido = useRef<{ distrito: string; lectura: LecturaDistrito } | null>(null);
  const { enAtlas, ciudadAbierta, ciudadEnfocada, setCiudadEnfocada } = e;
  const fueraDeCiudad = Boolean(distrito && /^\d{6}$/.test(distrito) && !ciudadDeUbigeo(distrito));
  const indice = useIndiceDistritosPeru(fueraDeCiudad);
  const rural: boolean | null = fueraDeCiudad ? (indice ? indice.has(distrito as string) : null) : false;
  const sinCiudad = rural && distrito && indice ? (indice.get(distrito) ?? null) : null;
  const delDepartamento = useContornosDelDepartamento(sinCiudad && enAtlas && !ciudadAbierta ? sinCiudad.ubigeo : null);

  useEffect(() => {
    if (!distrito || (!enAtlas && !ciudadAbierta)) {
      leido.current = null;
      return;
    }
    const previa = leido.current?.distrito === distrito ? leido.current.lectura : "nuevo";
    const { accion, lectura } = decidirAlcance({ distrito, ciudadAbierta, ciudadEnfocada, lectura: previa, rural });
    leido.current = { distrito, lectura };
    if (accion === "quitar") setDistrito(null);
    else if (accion === "enfocar-ciudad") setCiudadEnfocada(ciudadDeUbigeo(distrito));
  }, [distrito, enAtlas, ciudadAbierta, ciudadEnfocada, setCiudadEnfocada, setDistrito, rural]);

  // Otro distrito (o ninguno): la vía señalada en la lista del anterior se suelta.
  useEffect(() => {
    setViaResaltada(null);
    setViaEncuadrada(null);
    setResaltadoDistrito(null);
    setEncuadreDistrito(null);
  }, [distrito, setViaResaltada, setViaEncuadrada, setResaltadoDistrito, setEncuadreDistrito]);

  const ciudadVista = ciudadAbierta ?? ciudadEnfocada;
  const contorno = useMemo(() => {
    if (sinCiudad) return ciudadVista ? null : (delDepartamento?.find((c) => c.ubigeo === (sinCiudad.contorno ?? sinCiudad.ubigeo)) ?? null);
    return distrito && ciudadVista ? (e.contornos.find((c) => c.ubigeo === distrito && ciudadDeUbigeo(c.ubigeo) === ciudadVista) ?? null) : null;
  }, [distrito, ciudadVista, e.contornos, sinCiudad, delDepartamento]);
  const geoCiudad = useGeometriaDistrito(contorno && !sinCiudad ? contorno.ubigeo : null);
  // Sin ciudad no hay manzanas que pedir: los paneles de manzanas dicen la causa (C3).
  const geo = sinCiudad ? { piezas: null, cargando: false, error: "La app trae manzanas solo de las ciudades del atlas." } : geoCiudad;
  const vias = geo.piezas?.vias ?? null;
  // La lista es del distrito: la geometría trae también ejes de los vecinos (su caja ampliada), que sólo se dibujan.
  const grupos = useMemo(() => (vias && contorno ? agruparVias(recortarAlDistrito(vias, (x, y) => distritoEnPunto([contorno], x, y) !== null)) : null), [vias, contorno]);
  const fracciones = useMemo(() => (vias && contorno ? fraccionesDentro(vias, (x, y) => distritoEnPunto([contorno], x, y) !== null) : undefined), [vias, contorno]);
  const longitudPorClave = useMemo(() => new Map((grupos ?? []).flatMap((g) => g.vias.map((v) => [v.clave, v.longitudM] as const))), [grupos]);
  // El encuadre de una vía de la lista abarca lo que recorre dentro del distrito (lo mismo que mide la lista), no los
  // tramos de los vecinos que la geometría también trae.
  const cajaVia = useMemo(() => {
    if (!viaEncuadrada || !vias) return null;
    const adentro = contorno ? cajaDentroDelDistrito(vias, viaEncuadrada, (x, y) => distritoEnPunto([contorno], x, y) !== null) : null;
    return adentro ?? unirCajas(vias.filter((v) => claveDeVia(v.nombre) === viaEncuadrada).map((v) => v.caja));
  }, [viaEncuadrada, vias, contorno]);

  // Dónde rotular cada zona censal (una manzana suya cercana al centro).
  const puntosZona = useMemo(() => puntosDeZona(geo.piezas?.manzanas ?? []), [geo.piezas]);
  // Un tono por zona, distinto del de sus vecinas: bordes, rótulos, tinte de la capa Manzanas y muestras del panel.
  const tonosZona = useMemo(() => tonosDeZonas(geo.piezas?.manzanas ?? []), [geo.piezas]);
  // La zona, manzana o tramo encuadrado desde el panel de la capa.
  const cajaFoco = useMemo(
    // Un centro poblado trae su caja: se encuadra también en un distrito sin manzanas.
    () => (encuadreDistrito?.tipo === "centro" ? encuadreDistrito.caja : encuadreDistrito && geo.piezas ? cajaDelFoco(encuadreDistrito, geo.piezas.manzanas, geo.piezas.zonas) : null),
    [encuadreDistrito, geo.piezas],
  );

  // Escape sube un nivel: del distrito a su ciudad. No sale de la ciudad: eso se pide con la miga.
  useEffect(() => {
    if (!distrito) return;
    const alTeclear = (ev: KeyboardEvent) => {
      if (ev.key !== "Escape" || ev.defaultPrevented) return;
      const foco = ev.target instanceof HTMLElement ? ev.target : null;
      if (foco && (foco.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(foco.tagName) || foco.closest("[role=dialog]"))) return;
      setDistrito(null);
    };
    window.addEventListener("keydown", alTeclear);
    return () => window.removeEventListener("keydown", alTeclear);
  }, [distrito, setDistrito]);

  const pendienteCiudad = Boolean(distrito && enAtlas && ciudadEnfocada !== ciudadDeUbigeo(distrito));
  return {
    distrito,
    setDistrito,
    contorno,
    geo,
    capa: sinCiudad ? "centros" : capaDentroVigente(capaDentro),
    grupos: contorno ? grupos : null,
    longitudPorClave,
    fracciones,
    sinCalles: sinCiudad ? "fuera-de-cobertura" : contorno && !geo.cargando ? causaSinCalles(contorno.ubigeo, geo.piezas ? geo.piezas.vias.length : null) : null,
    cajaVia,
    cajaFoco,
    puntosZona,
    tonosZona,
    claveFoco: encuadreDistrito ? claveFoco(encuadreDistrito) : null,
    esperando: Boolean(distrito && (rural === null || (sinCiudad ? !delDepartamento : pendienteCiudad || (contorno ? geo.cargando : e.regionesCargando)))),
    sinCiudad,
    vecinosDepartamento: sinCiudad ? (delDepartamento ?? []) : [],
  };
}
