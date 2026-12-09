import { useEffect } from "react";
import { useValidacionStore } from "../features/validacion/store";
import { useAnaliticaStore } from "../features/analitica/store";
import { usePlanStore } from "../features/graficos/store";
import { clearHojasRutaWorkspaceSnapshot } from "../features/hojasRuta/configSnapshot";
import { olvidarCifrasVistas } from "../components/CifraQueCuenta";

// Listener global que se dispara cuando `client.ts` emite
// `pulso:session-changed` (ocurre al abrir un .pulso distinto, o cuando
// `apiCreateSession({ fresh: true })` regenera el sid). Resetea todos los
// stores Zustand globales a sus defaults para que la UI no muestre
// configuración del proyecto anterior mientras los autosaves
// (useAnaliticaAutosave, useGraficosAutosave) hacen
// su re-fetch contra el backend del nuevo sid.
//
// Sin este reset central, al cambiar de proyecto los stores que guardan
// estado de exploración (filtros, tab activa, etc.) NO se invalidaban.
//
// Importante: usamos `getState()` para no suscribir el componente a los
// stores — solo dispatcheamos acciones, no leemos valores.
export function useStoreResetOnSessionChange() {
  useEffect(() => {
    function onSessionChanged() {
      useValidacionStore.getState().resetForSession();
      // analitica y graficos: marcamos no-hidratado y limpiamos config
      // a defaults. Sus autosaves harán re-hydrate del backend nuevo.
      useAnaliticaStore.setState({ hydrated: false, dirty: false });
      usePlanStore.setState({ hydrated: false, dirty: false });
      clearHojasRutaWorkspaceSnapshot();
      // Las cifras que cuentan recuerdan su último valor por sesión: con otro proyecto, cuentan desde cero.
      olvidarCifrasVistas();
    }
    window.addEventListener("pulso:session-changed", onSessionChanged);
    return () => {
      window.removeEventListener("pulso:session-changed", onSessionChanged);
    };
  }, []);
}
