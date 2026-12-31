// Paneles direccionables: el quinto nivel de la jerarquía.
//
// Un panel es cualquier superficie superpuesta —popover, sideover, drawer,
// diálogo, inspector— que antes solo se podía abrir con un click y por lo
// tanto no se podía enlazar ni auditar. Con este módulo un panel se abre con
// `?panel=<id>` y, al abrirse por click, escribe ese param él solo: el enlace
// que ves en la barra de direcciones siempre reproduce lo que estás viendo.
//
// Reglas:
// - El `id` es estable y ASCII (`novedades`, `filtros`, `estilo-global`). No
//   se deriva de la etiqueta visible, justamente para que renombrar el copy no
//   rompa un enlace ni una corrida de QA.
// - El panel se registra al montarse, así el inspector puede enumerar qué
//   paneles existen de verdad en la vista actual y detectar deriva contra el
//   catálogo declarado.
// - Cerrar un panel borra el param; no ensucia el historial (`replace`).

import { useCallback, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { PARAMS_DIRECCION } from "./direccion";

/** Forma legacy de abrir un panel, previa a `?panel=`. */
export type AliasPanelLegacy = {
  param: string;
  /** Si se omite, cualquier valor presente abre el panel. */
  valor?: string;
};

export type PanelDeclarado = {
  id: string;
  label: string;
  /** Tipo de superficie; el QA visual lo usa para saber qué esperar. */
  clase: "dialogo" | "sideover" | "popover" | "inspector";
  alias?: readonly AliasPanelLegacy[];
  /**
   * El panel se abre sobre un elemento elegido (`foco`: un caso, una manzana, una variable). Sin él, o con uno que ya
   * no está en los datos, se retira de la dirección (`useRetirarPanelSinElemento`). El QA que abre paneles por
   * dirección debe pasarle un `foco` real (B17 de la auditoría estética 2026-12-09).
   */
  requiereElemento?: true;
};

// ---------------------------------------------------------------------------
// Registro en runtime
// ---------------------------------------------------------------------------

type PanelMontado = { id: string; abierto: boolean };

const PANELES_MONTADOS = new Map<string, PanelMontado>();

export function panelesMontados(): PanelMontado[] {
  return [...PANELES_MONTADOS.values()].map((panel) => ({ ...panel }));
}

function registrarPanel(id: string, abierto: boolean) {
  PANELES_MONTADOS.set(id, { id, abierto });
}

function olvidarPanel(id: string) {
  PANELES_MONTADOS.delete(id);
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

function coincideAlias(
  params: URLSearchParams,
  alias: readonly AliasPanelLegacy[] | undefined,
): boolean {
  return (alias ?? []).some(({ param, valor }) => {
    const actual = params.get(param);
    if (actual === null) return false;
    return valor === undefined ? actual.trim() !== "" : actual === valor;
  });
}

// ---------------------------------------------------------------------------
// Lógica pura de params
// ---------------------------------------------------------------------------
//
// Separada del hook a propósito: es la parte que decide si un panel está
// abierto y qué URL produce abrirlo o cerrarlo, y se puede probar sin montar
// React ni un router.

function comoParams(search: string): URLSearchParams {
  return new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
}

function comoSearch(params: URLSearchParams): string {
  const query = params.toString();
  return query ? `?${query}` : "";
}

/** ¿La URL pide este panel? Acepta la forma canónica y los alias legacy. */
export function panelAbiertoEn(search: string, panel: PanelDeclarado): boolean {
  const params = comoParams(search);
  return (
    params.get(PARAMS_DIRECCION.panel) === panel.id ||
    coincideAlias(params, panel.alias)
  );
}

/**
 * URL que abre el panel. Escribe la forma canónica y borra los alias, para que
 * abrir desde un enlace viejo migre la dirección en vez de duplicarla.
 */
export function searchConPanel(search: string, panel: PanelDeclarado): string {
  const params = comoParams(search);
  params.set(PARAMS_DIRECCION.panel, panel.id);
  for (const { param } of panel.alias ?? []) params.delete(param);
  return comoSearch(params);
}

/**
 * URL que abre el panel en su inicio, sin `foco`: el de la dirección es de la
 * vista de atrás (la fila elegida) y el panel lo leería como uno de los suyos.
 */
export function searchConPanelEnInicio(search: string, panel: PanelDeclarado): string {
  const params = comoParams(searchConPanel(search, panel));
  params.delete(PARAMS_DIRECCION.foco);
  return comoSearch(params);
}

/** URL que cierra el panel, preservando todo lo demás. */
export function searchSinPanel(search: string, panel: PanelDeclarado): string {
  const params = comoParams(search);
  params.delete(PARAMS_DIRECCION.panel);
  for (const { param } of panel.alias ?? []) params.delete(param);
  return comoSearch(params);
}

/** La dirección que abre el panel sobre un elemento: `panel` y `foco` en un solo paso. */
export function searchConPanelSobre(search: string, panel: PanelDeclarado, foco: string): string {
  const params = comoParams(searchConPanel(search, panel));
  params.set(PARAMS_DIRECCION.foco, foco);
  return comoSearch(params);
}

/** La que lo cierra: el elemento deja de estar elegido con él. */
export function searchSinPanelNiFoco(search: string, panel: PanelDeclarado): string {
  const params = comoParams(searchSinPanel(search, panel));
  params.delete(PARAMS_DIRECCION.foco);
  return comoSearch(params);
}

export type ControlPanel = {
  abierto: boolean;
  abrir: () => void;
  cerrar: () => void;
  alternar: () => void;
  /** Props a esparcir en la raíz del panel para que el QA lo identifique. */
  props: { "data-pulso-panel": string };
};

/**
 * Conecta un panel a la dirección canónica.
 *
 * `alias` mantiene vivos los enlaces antiguos (`?agregar=1`, `?settings=…`):
 * se leen, pero al abrir por click siempre se escribe la forma canónica.
 */
export function usePanelDireccionable(
  panel: PanelDeclarado,
): ControlPanel & { /** Sin el `foco` de la vista de atrás, para un panel que usa `foco` en lo suyo. */ abrirEnInicio: () => void } {
  const location = useLocation();
  const navigate = useNavigate();

  const abierto = panelAbiertoEn(location.search, panel);

  useEffect(() => {
    registrarPanel(panel.id, abierto);
    return () => olvidarPanel(panel.id);
  }, [panel.id, abierto]);

  // Siempre sobre el pathname ACTUAL: abrir un panel desde dentro de un módulo
  // y cerrarlo no puede devolverte al home.
  const escribir = useCallback(
    (search: string) => {
      navigate({ pathname: location.pathname, search }, { replace: true });
    },
    [location.pathname, navigate],
  );

  const abrir = useCallback(() => {
    escribir(searchConPanel(location.search, panel));
  }, [escribir, location.search, panel]);

  const abrirEnInicio = useCallback(() => {
    escribir(searchConPanelEnInicio(location.search, panel));
  }, [escribir, location.search, panel]);

  const cerrar = useCallback(() => {
    escribir(searchSinPanel(location.search, panel));
  }, [escribir, location.search, panel]);

  const alternar = useCallback(() => {
    if (abierto) cerrar();
    else abrir();
  }, [abierto, abrir, cerrar]);

  return {
    abierto,
    abrir,
    abrirEnInicio,
    cerrar,
    alternar,
    props: { "data-pulso-panel": panel.id },
  };
}

export type ControlPanelSobreElemento = {
  /** El elemento elegido, solo con el panel abierto. */
  elemento: string | null;
  abrir: (elemento: string) => void;
  cerrar: () => void;
  props: ControlPanel["props"];
};

/** Un panel con `requiereElemento`: abrirlo y cerrarlo escriben `panel` y `foco` en la misma navegación. */
export function usePanelSobreElemento(panel: PanelDeclarado): ControlPanelSobreElemento {
  const { abierto, props } = usePanelDireccionable(panel);
  const location = useLocation();
  const navigate = useNavigate();
  const foco = comoParams(location.search).get(PARAMS_DIRECCION.foco)?.trim() || null;
  const escribir = useCallback(
    (search: string) => navigate({ pathname: location.pathname, search }, { replace: true }),
    [location.pathname, navigate],
  );
  const abrir = useCallback((elemento: string) => escribir(searchConPanelSobre(location.search, panel, elemento)), [escribir, location.search, panel]);
  const cerrar = useCallback(() => escribir(searchSinPanelNiFoco(location.search, panel)), [escribir, location.search, panel]);
  return { elemento: abierto ? foco : null, abrir, cerrar, props };
}
