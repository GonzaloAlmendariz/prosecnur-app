// Lo que un enlace de otra pestaña pide al llegar, sin escribirlo en la dirección: abrir el selector de archivo de
// la lista de Personas, o un paso concreto de Envío por Mailchimp. Viaja en el `state` de la navegación (react-router),
// así la dirección sigue siendo la canónica y recargar la página no repite el pedido.
//
// El paso de la ruta no va en `foco` porque en la campaña de correo el foco es el bloque del editor (ver
// EnvioPorMailchimp.tsx, C4).

import { useContext, useEffect } from "react";
import { UNSAFE_LocationContext, UNSAFE_NavigationContext } from "react-router-dom";

import type { IdDePaso } from "./ruta/modeloRuta";

export type Llegada = {
  /** Abrir el selector de archivo de la lista de destinatarios (Personas) apenas esté disponible. */
  abrirSelectorDeLista?: boolean;
  /** Paso de Envío por Mailchimp que se abre al llegar, en vez del primero que falta. */
  pasoDeLaRuta?: IdDePaso;
  /** Envío que se elige al llegar a Revisión › Lista de prueba desde el editor (M2). */
  envioDePrueba?: string;
};

const PASOS: readonly IdDePaso[] = ["conexion", "audiencia", "remitente", "contactos", "encuesta", "revision", "carga", "envios", "respuestas"];

/** Lee la llegada del `state` de la navegación, descartando lo que no es de este contrato. */
export function leerLlegada(state: unknown): Llegada {
  if (!state || typeof state !== "object") return {};
  const s = state as Record<string, unknown>;
  const llegada: Llegada = {};
  if (s.abrirSelectorDeLista === true) llegada.abrirSelectorDeLista = true;
  if (typeof s.pasoDeLaRuta === "string" && (PASOS as readonly string[]).includes(s.pasoDeLaRuta)) {
    llegada.pasoDeLaRuta = s.pasoDeLaRuta as IdDePaso;
  }
  if (typeof s.envioDePrueba === "string" && s.envioDePrueba.trim()) llegada.envioDePrueba = s.envioDePrueba.trim();
  return llegada;
}

/** Une el basename del router con un pathname relativo a él, como hace useNavigate. */
export function conBasename(basename: string, pathname: string): string {
  if (!basename || basename === "/") return pathname;
  return `${basename.replace(/\/+$/, "")}${pathname === "/" ? "" : pathname}` || "/";
}

/**
 * Consume una parte de la llegada: cuando `listo` es verdadero y la llegada trae la clave, llama `alLlegar` una vez y
 * la borra del historial (replace, misma dirección), para que volver atrás o recargar no la repita.
 */
export function useConsumirLlegada<K extends keyof Llegada>(
  clave: K,
  listo: boolean,
  alLlegar: (valor: NonNullable<Llegada[K]>) => void,
): void {
  // Fuera de un router (paneles pintados sueltos en tests y vistas previas) no hay llegada: se leen los contextos
  // directamente en vez de useLocation/useNavigate, que lanzarían.
  const location = useContext(UNSAFE_LocationContext)?.location ?? null;
  const navegacion = useContext(UNSAFE_NavigationContext);
  const navigator = navegacion?.navigator ?? null;
  // El pathname del contexto ya viene sin el basename (VITE_BASE_PATH); navigator.replace no lo agrega, así que se
  // vuelve a poner, o con una base que no es "/" la llegada sacaría a la app de su ruta.
  const basename = navegacion?.basename ?? "/";
  const valor = location ? leerLlegada(location.state)[clave] : undefined;
  useEffect(() => {
    if (!listo || valor === undefined || !location) return;
    alLlegar(valor as NonNullable<Llegada[K]>);
    const resto = { ...(location.state as Record<string, unknown>) };
    delete resto[clave];
    navigator?.replace({ pathname: conBasename(basename, location.pathname), search: location.search, hash: location.hash }, Object.keys(resto).length ? resto : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- alLlegar cambia en cada render; el pedido se consume una vez por llegada
  }, [listo, valor, clave, location?.key]);
}
