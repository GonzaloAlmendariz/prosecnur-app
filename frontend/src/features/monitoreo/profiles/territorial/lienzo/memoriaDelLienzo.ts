import type { Desliz } from "./deslizDelRotulo";
import type { CajaDeTarjeta } from "./tarjetaEmergente";

/**
 * Lo que el lienzo de la reproducción recuerda de un cuadro al siguiente,
 * para que nada salte mientras se ve:
 *
 * - la tarjeta emergente: su variante (entera o compacta), su lado y su
 *   posición respecto del punto se deciden UNA vez, al aparecer (o antes, al
 *   planear la cámara que acompaña); si la cámara se mueve, la tarjeta sigue
 *   al punto sin volver a decidir. En la UMP 67 a 1024 px la del 9 pasaba de
 *   compacta a entera de un cuadro al siguiente, con un salto de 22 px;
 * - los rótulos de manzana: dónde quedó cada uno respecto de su ancla en
 *   pantalla. Se conserva mientras ese lugar siga libre (histéresis); antes
 *   volvía a buscar desde el centro en cada cuadro y saltaba 18 a 21 px cada
 *   vez que un marcador se acercaba o se alejaba. Cuando el lugar sí queda
 *   tapado, el rótulo se desliza al nuevo (`desliz`, `deslizDelRotulo.ts`).
 */

/** La caja de la tarjeta respecto del punto en pantalla (`dx`, `dy`: su esquina menos el punto). */
export type TarjetaRecordada = Omit<CajaDeTarjeta, "x" | "y"> & { id: string; dx: number; dy: number };

/**
 * Dónde quedó un rótulo respecto de su ancla en pantalla, con su tamaño y su ancla en el mundo; `desliz`, si va
 * camino de ese lugar desde otro.
 */
export type RotuloRecordado = { dx: number; dy: number; w: number; h: number; ancla: readonly [number, number]; desliz?: Desliz | null };

export class MemoriaDelLienzo {
  private tarjeta: TarjetaRecordada | null = null;
  private readonly rotulos = new Map<string, RotuloRecordado>();

  /** La caja recordada de la tarjeta de `id`, puesta junto al punto (x, y); `null` si no se decidió todavía. */
  tarjetaDe(id: string, x: number, y: number): CajaDeTarjeta | null {
    const recordada = this.tarjeta;
    if (!recordada || recordada.id !== id) return null;
    const { w, h, abajo, lado, compacta, libre, visible, dx, dy } = recordada;
    return { x: x + dx, y: y + dy, w, h, abajo, lado, compacta, libre, visible };
  }

  /** Fija la tarjeta de `id` con la caja decidida junto al punto (x, y). */
  fijarTarjeta(id: string, x: number, y: number, caja: CajaDeTarjeta) {
    const { x: cx, y: cy, ...resto } = caja;
    this.tarjeta = { ...resto, id, dx: cx - x, dy: cy - y };
  }

  olvidarTarjeta() {
    this.tarjeta = null;
  }

  rotulo(texto: string): RotuloRecordado | null {
    return this.rotulos.get(texto) ?? null;
  }

  fijarRotulo(texto: string, rotulo: RotuloRecordado) {
    this.rotulos.set(texto, rotulo);
  }

  /** Los rótulos recordados, para que la cámara que acompaña sepa dónde quedarán. */
  rotulosRecordados(): ReadonlyArray<RotuloRecordado & { texto: string }> {
    return [...this.rotulos.entries()].map(([texto, rotulo]) => ({ ...rotulo, texto }));
  }
}
