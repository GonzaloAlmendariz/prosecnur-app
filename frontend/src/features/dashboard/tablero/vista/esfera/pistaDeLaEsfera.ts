/**
 * Dónde va la causa de una herramienta apagada (prototipo, `menu-radial.js`, la pista): junto a ella, sin tapar el
 * nombre de ninguna otra herramienta y dentro del contenedor. Se prueba primero del lado contrario a su nombre, después
 * del otro, después a sus costados, y luego lo mismo un poco más lejos; si en ninguno queda libre, donde menos tapa.
 *
 * Archivo puro: lo prueba `pistaDeLaEsfera.test.ts`.
 */

import type { Caja } from "./posicionDeLaEsfera";

const enCaja = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const area = (a: Caja, b: Caja) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

/**
 * La esquina de arriba a la izquierda de la pista. `circulo`: el de la herramienta; `nombreArriba`: su nombre va arriba
 * (la pista prefiere abajo); `ocupados`: los círculos y nombres de las demás herramientas y la esfera.
 */
export function lugarDeLaPista(pista: { w: number; h: number }, circulo: Caja, nombreArriba: boolean, contenedor: Caja, ocupados: readonly Caja[], separacion = 8): { x: number; y: number } {
  const cx = circulo.x + circulo.w / 2;
  const cy = circulo.y + circulo.h / 2;
  const abajo = { x: cx - pista.w / 2, y: circulo.y + circulo.h + separacion };
  const arriba = { x: cx - pista.w / 2, y: circulo.y - separacion - pista.h };
  const derecha = { x: circulo.x + circulo.w + separacion, y: cy - pista.h / 2 };
  const izquierda = { x: circulo.x - separacion - pista.w, y: cy - pista.h / 2 };
  const cerca = nombreArriba ? [abajo, arriba, derecha, izquierda] : [arriba, abajo, derecha, izquierda];
  // Si junto a ella todo está ocupado, un poco más lejos en la misma dirección (fuera del arco), hasta tres pasos.
  const lejos = (p: { x: number; y: number }, k: number) => ({ x: p.x + (p === derecha ? k * 24 : p === izquierda ? -k * 24 : 0), y: p.y + (p === abajo ? k * 24 : p === arriba ? -k * 24 : 0) });
  const candidatos = [1, 2, 3].reduce((l, k) => [...l, ...cerca.map((p) => lejos(p, k))], cerca);
  const dentro = (p: { x: number; y: number }) => ({ x: enCaja(p.x, contenedor.x + 6, contenedor.x + contenedor.w - pista.w - 6), y: enCaja(p.y, contenedor.y + 4, contenedor.y + contenedor.h - pista.h - 4) });
  let mejor: { x: number; y: number; tapa: number } | null = null;
  for (const c of candidatos) {
    const p = dentro(c);
    const caja = { x: p.x, y: p.y, w: pista.w, h: pista.h };
    // La propia herramienta tampoco se tapa.
    const tapa = [circulo, ...ocupados].reduce((t, o) => t + area(caja, o), 0);
    if (tapa === 0) return p;
    if (!mejor || tapa < mejor.tapa) mejor = { ...p, tapa };
  }
  return mejor ? { x: mejor.x, y: mejor.y } : dentro(candidatos[0]);
}
