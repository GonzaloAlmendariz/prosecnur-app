// =============================================================================
// DashboardRuta — la pestaña del tablero vive en la URL, en la ruta de admin
// =============================================================================
// `tabActiva` vivía sólo en el store, así que `/tablero?pestana=relaciones` no
// abría nada y `__pulsoNav.ir()` se negaba a entrar (las cuatro pestañas eran
// las últimas del manifiesto sin `direccionPublicada`). El recorrido del QA
// visual llegaba a Resumen y a ninguna otra.
//
// Por qué un wrapper y no un hook dentro de `DashboardPage`: el artefacto
// público monta la misma página **fuera** del `BrowserRouter` (`App.tsx`
// devuelve antes de montarlo), así que cualquier `useLocation` dentro de
// `DashboardPage` reventaría en la publicación. Los hooks no se pueden llamar
// condicionalmente, y sincronizar store y URL en los dos sentidos es la clase
// de bucle que preferimos no tener. Así hay una sola fuente por montaje: la
// URL en admin, el store en la publicación.
//
// Desde la etapa E1 del tablero nuevo (ADR 0151), la ruta tiene dos ramas: si la
// sección es Datos, Diseño, Recorridos o Publicación monta `TableroModulo`, cargado
// aparte con `lazyWithReload` para que el Dashboard actual no lo arrastre; si no,
// monta `DashboardPage` como siempre (decisión C1: el módulo sigue abriendo ahí).
//
// Una entrada limpia (`/tablero` sin ningún nivel en la query) abre Diseño si el
// tablero nuevo ya tiene una página con bloques (`tablero/navegacion/aterrizaje.ts`).
// Mientras se lee el documento se muestra la carga, no el tablero anterior.
// =============================================================================

import { Suspense, useEffect, useMemo } from "react";
import { useLocation } from "react-router-dom";

import { LoadingBlock } from "../../components/States";
import { lazyWithReload } from "../../lib/lazyWithReload";
import { esSeccionTablero } from "../../lib/navegacion/catalogos/dashboard";
import { usePanelDireccionable } from "../../lib/navegacion/paneles";
import { useSeccion } from "../../lib/navegacion/useDireccion";
import { PANEL_FUENTE, PANEL_PALETAS, PANEL_PERSONALIZAR, PANEL_PUBLICAR } from "./panelesDashboard";
import { resolverPestanaDashboard } from "./pestanaDashboard";
import DashboardPage from "./DashboardPage";
import { esEntradaLimpia, useAterrizaje } from "./tablero/navegacion/aterrizaje";
import { SeccionesDelTablero } from "./tablero/navegacion/SeccionesDelTablero";

const TableroModulo = lazyWithReload(() => import("./tablero/TableroModulo"), "dashboard-tablero");

export default function DashboardRuta() {
  const { seccion, irA } = useSeccion("dashboard");
  const { pathname, search } = useLocation();
  const aterrizaje = useAterrizaje(esEntradaLimpia(pathname, search));
  useEffect(() => {
    if (aterrizaje === "diseno") irA("seccion", "diseno", { replace: true });
  }, [aterrizaje, irA]);
  if (aterrizaje !== "anterior") return <LoadingBlock label="Abriendo el tablero" />;
  if (esSeccionTablero(seccion)) {
    return (
      <Suspense fallback={<LoadingBlock label="Abriendo el tablero" />}>
        <TableroModulo />
      </Suspense>
    );
  }
  return <DashboardAnterior />;
}

/** La sección "Tablero anterior": el Dashboard actual, con sus pestañas y paneles en la dirección. */
function DashboardAnterior() {
  const { pestana, irA } = useSeccion("dashboard");
  const activa = useMemo(() => resolverPestanaDashboard(pestana), [pestana]);
  // El editor de personalización también vive en la URL (`?panel=personalizar`), por el mismo motivo: aquí sí
  // hay Router.
  const personalizar = usePanelDireccionable(PANEL_PERSONALIZAR);
  const paletas = usePanelDireccionable(PANEL_PALETAS);
  const publicar = usePanelDireccionable(PANEL_PUBLICAR);
  const fuente = usePanelDireccionable(PANEL_FUENTE);

  return (
    <DashboardPage
      pestana={activa}
      onPestana={(id) => irA("pestana", id)}
      personalizar={personalizar}
      paletas={paletas}
      publicar={publicar}
      fuente={fuente}
      secciones={<SeccionesDelTablero />}
    />
  );
}
