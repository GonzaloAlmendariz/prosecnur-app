// pilaConResorte.ts — mueve los sobres de una pila con un resorte casi crítico, sin React.
//
// Cada sobre tiene un objetivo (x, y) y se acerca con un resorte (rigidez 440, amortiguación 0.9 de la crítica):
// llega rápido y sin rebote visible, y si el objetivo cambia a mitad de camino sigue desde donde va, sin saltos.
// Solo escribe `transform`. Con movimiento reducido, cada sobre salta a su objetivo.

export type Resorte = { pos: number; vel: number };

const RIGIDEZ = 440;
const AMORTIGUACION = 2 * Math.sqrt(RIGIDEZ) * 0.9;

/** Un paso del resorte hacia `objetivo` en `dt` segundos. */
export function pasoDeResorte(r: Resorte, objetivo: number, dt: number): Resorte {
  const vel = r.vel + (RIGIDEZ * (objetivo - r.pos) - AMORTIGUACION * r.vel) * dt;
  return { pos: r.pos + vel * dt, vel };
}

const quieto = (r: Resorte, objetivo: number) => Math.abs(objetivo - r.pos) < 0.05 && Math.abs(r.vel) < 0.05;

type Estado = { el: HTMLElement; x: Resorte; y: Resorte; tx: number; ty: number; desde: number };

export class PilaConResorte {
  private estados = new Map<string, Estado>();
  private raf = 0;
  private ultimo = 0;

  constructor(private readonly reducido: () => boolean) {}

  /**
   * Fija el objetivo de un sobre. Uno nuevo entra desde `entrada` (desplazado) y, si lleva `espera`, arranca
   * esos milisegundos después: así una ronda entra escalonada.
   */
  fijar(clave: string, el: HTMLElement, tx: number, ty: number, opciones: { entrada?: { dx: number; dy: number }; espera?: number } = {}): void {
    const ahora = performance.now();
    let e = this.estados.get(clave);
    if (!e || e.el !== el) {
      const dx = opciones.entrada?.dx ?? 0;
      const dy = opciones.entrada?.dy ?? 0;
      e = { el, x: { pos: tx + dx, vel: 0 }, y: { pos: ty + dy, vel: 0 }, tx, ty, desde: ahora + (opciones.espera ?? 0) };
      this.estados.set(clave, e);
    } else if (opciones.entrada) {
      e.x = { pos: tx + opciones.entrada.dx, vel: 0 };
      e.y = { pos: ty + opciones.entrada.dy, vel: 0 };
      e.desde = ahora + (opciones.espera ?? 0);
    }
    e.tx = tx;
    e.ty = ty;
    if (this.reducido()) {
      e.x = { pos: tx, vel: 0 };
      e.y = { pos: ty, vel: 0 };
    }
    this.escribir(e);
    this.arrancar();
  }

  olvidar(clave: string): void {
    this.estados.delete(clave);
  }

  detener(): void {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.ultimo = 0;
  }

  private escribir(e: Estado): void {
    e.el.style.transform = `translate3d(${e.x.pos.toFixed(2)}px, ${e.y.pos.toFixed(2)}px, 0)`;
  }

  private arrancar(): void {
    if (!this.raf) this.raf = requestAnimationFrame(this.paso);
  }

  private paso = (t: number): void => {
    this.raf = 0;
    const dt = this.ultimo ? Math.min(1 / 30, (t - this.ultimo) / 1000) : 1 / 60;
    this.ultimo = t;
    let enMovimiento = false;
    for (const e of this.estados.values()) {
      if (t < e.desde) { enMovimiento = true; continue; }
      if (quieto(e.x, e.tx) && quieto(e.y, e.ty)) {
        e.x = { pos: e.tx, vel: 0 };
        e.y = { pos: e.ty, vel: 0 };
      } else {
        e.x = pasoDeResorte(e.x, e.tx, dt);
        e.y = pasoDeResorte(e.y, e.ty, dt);
        enMovimiento = true;
      }
      this.escribir(e);
    }
    if (enMovimiento) this.arrancar();
    else this.ultimo = 0;
  };
}
