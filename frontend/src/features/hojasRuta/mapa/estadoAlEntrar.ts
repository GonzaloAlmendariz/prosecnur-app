import { apiHojasRutaState, type HojasRutaState } from "../../../api/hojasRuta";

/**
 * La lectura del estado al montar la página de Hojas de ruta. En el nacional el estado pesa varios MB y R tarda
 * segundos en servirlo; montar dos veces (StrictMode en desarrollo, o salir y volver a entrar antes de que responda)
 * pedía `GET /api/hojas-ruta/state` dos veces y la segunda esperaba en cola detrás de la primera. Mientras haya una
 * lectura en vuelo, quien entra la comparte. Las relecturas después de guardar no pasan por aquí: necesitan el
 * estado posterior al cambio.
 */
let enVuelo: Promise<HojasRutaState> | null = null;

export function leerEstadoAlEntrar(leer: () => Promise<HojasRutaState> = apiHojasRutaState): Promise<HojasRutaState> {
  if (!enVuelo) {
    const lectura = leer();
    enVuelo = lectura;
    const soltar = () => {
      if (enVuelo === lectura) enVuelo = null;
    };
    lectura.then(soltar, soltar);
  }
  return enVuelo;
}
