// =============================================================================
// DashboardRuta: la ruta de admin del módulo Dashboard
// =============================================================================
// Desde el 2026-11-27 (ADR 0151, ítem 13) la ruta solo monta el tablero nuevo, `TableroModulo`, cargado
// aparte con `lazyWithReload`. El "Tablero anterior" salió de la navegación: `DashboardPage` sigue
// existiendo para el artefacto público que ya estaba publicado, pero la ruta de admin no lo monta.
//
// Una dirección que no nombra una sección del tablero (la entrada limpia `/tablero` y las direcciones
// viejas del tablero anterior) aterriza en Diseño si el tablero ya tiene una página con bloques, o en
// Datos si no (`tablero/navegacion/aterrizaje.ts`). Mientras se lee el documento se muestra la carga.
// =============================================================================

import { Suspense, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import { LoadingBlock } from "../../components/States";
import { lazyWithReload } from "../../lib/lazyWithReload";
import { necesitaAterrizaje, searchDeAterrizaje, useAterrizaje } from "./tablero/navegacion/aterrizaje";

const TableroModulo = lazyWithReload(() => import("./tablero/TableroModulo"), "dashboard-tablero");

export default function DashboardRuta() {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const aterrizaje = useAterrizaje(necesitaAterrizaje(pathname, search));
  useEffect(() => {
    if (aterrizaje === "diseno" || aterrizaje === "datos") {
      navigate(`${pathname}${searchDeAterrizaje(search, aterrizaje)}`, { replace: true });
    }
  }, [aterrizaje, navigate, pathname, search]);
  if (aterrizaje !== null) return <LoadingBlock label="Abriendo el tablero" />;
  return (
    <Suspense fallback={<LoadingBlock label="Abriendo el tablero" />}>
      <TableroModulo />
    </Suspense>
  );
}
