// colaDeLecturas.ts — en qué orden salen las lecturas (GET) hacia el motor.
//
// El motor atiende de a un pedido. Un módulo recién abierto pide todos sus datos a la vez y, si la persona sigue de
// largo, esos pedidos quedaban por delante de los del módulo que sí interesa. Aquí:
//  - van al motor dos lecturas a la vez; las demás esperan en la app, donde todavía se pueden reordenar;
//  - al abrir un módulo, las que siguen a las dos primeras esperan un instante;
//  - al salir de un módulo, sus lecturas sin empezar se retiran de la fila. Se piden si la persona vuelve o cuando el
//    motor queda libre, porque hay piezas compartidas que esperan esa respuesta desde otra vista;
//  - una lectura igual a otra que está en camino usa la misma respuesta.
// Las escrituras no pasan por aquí: un guardado, un cálculo o una exportación nunca espera ni se retira.

export const LECTURAS_A_LA_VEZ = 2;
/** Lo que espera la tercera lectura y las siguientes de un módulo recién abierto. */
export const INSTANTE_AL_ABRIR_MS = 250;
/** Tiempo sin lecturas del módulo abierto antes de pedir las retiradas. */
export const MOTOR_LIBRE_MS = 600;

/** El módulo al que pertenece una lectura. Cambia si otro módulo pide la misma mientras espera. */
type Duenio = { modulo: string };

type Espera = {
  duenio: Duenio;
  salir: () => void;
};

let enElMotor = 0;
let porTurno = true;
/** Cambia al vaciar la cola: una lectura anterior que termina después ya no ocupa un lugar. */
let tanda = 0;
let fila: Espera[] = [];
let moduloVisto: string | null = null;
let abiertoEn = 0;
let ultimaDelModulo = 0;
let reloj: ReturnType<typeof setTimeout> | null = null;

/** Primer tramo de la dirección: cambiar de pestaña no es cambiar de módulo. */
export function moduloDeLaRuta(ruta: string): string {
  return ruta.split("/").filter(Boolean)[0] ?? "";
}

function moduloAbierto(): string {
  const actual = typeof window === "undefined" ? "" : moduloDeLaRuta(window.location?.pathname ?? "");
  if (actual !== moduloVisto) {
    // La primera lectura de la app no es un cambio de módulo.
    abiertoEn = moduloVisto === null ? 0 : Date.now();
    moduloVisto = actual;
  }
  return actual;
}

/**
 * Lecturas que no son de un módulo: el estado de la sesión, del proyecto y de los trabajos en curso las usa toda la
 * app, y una descarga es una exportación. Salen de inmediato.
 */
export function lecturaDeLaApp(ruta: string): boolean {
  const camino = ruta.split("?")[0] ?? ruta;
  return /^\/?api\/(system|session|jobs|files|public)(\/|$)/.test(camino)
    || /(download|descarg|export|status|progress|progreso)/i.test(camino);
}

function avanzar() {
  if (reloj !== null) {
    clearTimeout(reloj);
    reloj = null;
  }
  const modulo = moduloAbierto();
  const ahora = Date.now();
  let volverEn = Infinity;
  const pendientes: Espera[] = [];
  let propias = false;
  for (const espera of fila) {
    if (espera.duenio.modulo !== modulo) {
      pendientes.push(espera);
      continue;
    }
    propias = true;
    const falta = abiertoEn + INSTANTE_AL_ABRIR_MS - ahora;
    if (enElMotor < LECTURAS_A_LA_VEZ && falta <= 0) {
      enElMotor += 1;
      ultimaDelModulo = ahora;
      espera.salir();
    } else {
      pendientes.push(espera);
      if (falta > 0) volverEn = Math.min(volverEn, falta);
    }
  }
  fila = pendientes;
  if (!propias && fila.length > 0 && enElMotor === 0) {
    const falta = Math.max(ultimaDelModulo, abiertoEn) + MOTOR_LIBRE_MS - ahora;
    if (falta <= 0) {
      const primera = fila.shift()!;
      enElMotor += 1;
      primera.salir();
    } else {
      volverEn = Math.min(volverEn, falta);
    }
  }
  if (volverEn !== Infinity) reloj = setTimeout(avanzar, volverEn);
}

function terminar(deModulo: string, deTanda: number) {
  if (deTanda !== tanda) return;
  enElMotor -= 1;
  if (deModulo === moduloVisto) ultimaDelModulo = Date.now();
  avanzar();
}

function turno(duenio: Duenio, signal: AbortSignal | null | undefined): Promise<void> | null {
  if (enElMotor < LECTURAS_A_LA_VEZ && !fila.some((e) => e.duenio.modulo === duenio.modulo)) {
    enElMotor += 1;
    ultimaDelModulo = Date.now();
    return null;
  }
  return new Promise<void>((resolver, rechazar) => {
    const alAbortar = () => {
      fila = fila.filter((e) => e !== espera);
      rechazar(signal?.reason ?? new DOMException("Lectura retirada", "AbortError"));
    };
    const espera: Espera = {
      duenio,
      salir: () => {
        signal?.removeEventListener("abort", alAbortar);
        resolver();
      },
    };
    if (signal?.aborted) {
      alAbortar();
      return;
    }
    signal?.addEventListener("abort", alAbortar, { once: true });
    fila.push(espera);
    avanzar();
  });
}

/** `pedir` recibe si la lectura esperó en la fila: para entonces el proyecto abierto puede ser otro. */
export type Pedir = (espero: boolean) => Promise<Response>;

async function enFila(pedir: Pedir, duenio: Duenio, signal: AbortSignal | null | undefined): Promise<Response> {
  const espera = turno(duenio, signal);
  if (espera) await espera;
  const mia = tanda;
  try {
    return await pedir(espera !== null);
  } finally {
    terminar(duenio.modulo, mia);
  }
}

type EnCamino = { promesa: Promise<Response>; lectores: number; duenio: Duenio };
const enCamino = new Map<string, EnCamino>();

function pedirCompartida(clave: string, pedir: Pedir, duenio: Duenio): EnCamino {
  const nueva: EnCamino = {
    duenio,
    lectores: 0,
    promesa: enFila(pedir, duenio, null).finally(() => {
      if (enCamino.get(clave) === nueva) enCamino.delete(clave);
    }),
  };
  enCamino.set(clave, nueva);
  return nueva;
}

/**
 * Pide una lectura por la fila. `clave` identifica a las que son iguales (dirección, sesión y escrituras hechas); sin
 * clave, la lectura no se comparte.
 */
export function leerPorTurno(
  clave: string | null,
  pedir: Pedir,
  signal?: AbortSignal | null,
): Promise<Response> {
  if (!porTurno) return pedir(false);
  const modulo = moduloAbierto();
  if (clave === null) return enFila(pedir, { modulo }, signal);
  const ya = enCamino.get(clave);
  const esta: EnCamino = ya ?? pedirCompartida(clave, pedir, { modulo });
  if (ya) {
    esta.duenio.modulo = modulo;
    avanzar();
  }
  esta.lectores += 1;
  // Cada lector consume su propia copia del cuerpo.
  return esta.promesa.then((res) => (esta.lectores > 1 && typeof res?.clone === "function" ? res.clone() : res));
}

/** Solo para pruebas. */
export function estadoDeLaCola() {
  return { enElMotor, enFila: fila.length };
}

/** Solo para pruebas: cada lectura sale en cuanto se pide, para fijar qué pide una pantalla y en qué orden. */
export function sacarLecturasSinTurno() {
  porTurno = false;
}

/** Solo para pruebas. */
export function vaciarCola() {
  porTurno = true;
  if (reloj !== null) clearTimeout(reloj);
  reloj = null;
  tanda += 1;
  fila = [];
  enCamino.clear();
  enElMotor = 0;
  moduloVisto = null;
  abiertoEn = 0;
  ultimaDelModulo = 0;
}
