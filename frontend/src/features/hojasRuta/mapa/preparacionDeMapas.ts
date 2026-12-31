import { useSyncExternalStore } from "react";
import { apiEstadoDeMapas, apiPrepararMapas, type EstadoDeMapas } from "../../../api/hojasRutaMapas";

/**
 * La espera de los mapas que el motor prepara en segundo plano.
 *
 * Un mapa sin preparar se construía al pedirlo, en el proceso que atiende al
 * resto de la app. Quien va a leer la cartografía de un distrito espera aquí a
 * que esté escrita; los pedidos de todas las vistas comparten una sola cola.
 */
export type AvanceDeMapas = { listos: number; total: number; pausada: boolean };

type Pedido = { ubigeo: string; detalle: boolean; resolver: () => void };

const POR_PEDIDO = 60;
const CADA_MS = 1200;
/** Si el trabajo no arranca tras estos intentos, el mapa se pide como antes. */
const INTENTOS = 3;

const NADA: AvanceDeMapas = { listos: 0, total: 0, pausada: false };
let pendientes: Pedido[] = [];
/** Lo que se pidió en esta tanda, por distrito y nivel. */
let pedidos = new Set<string>();
let terminados = new Set<string>();
let frente: string[] = [];
let avance = NADA;
let reloj: ReturnType<typeof setTimeout> | null = null;
let enCurso = false;
let sinArrancar = 0;
let hayNuevos = false;
const oyentes = new Set<() => void>();

const clave = (ubigeo: string, detalle: boolean) => `${ubigeo}:${detalle ? "calles" : "base"}`;

/** Un distrito cuenta como listo cuando llegó todo lo que se le pidió. */
function contar() {
  const distritos = new Set([...pedidos].map((k) => k.slice(0, 6)));
  for (const k of pedidos) if (!terminados.has(k)) distritos.delete(k.slice(0, 6));
  return { listos: distritos.size, total: new Set([...pedidos].map((k) => k.slice(0, 6))).size };
}

/** La cola: la base de unos distritos y las calles de los que se miran de cerca, el último primero. */
function cola() {
  const de = (detalle: boolean) => [...new Set(pendientes.filter((p) => p.detalle === detalle).map((p) => p.ubigeo))];
  const calles = de(true);
  const alFrente = [...frente.filter((u) => calles.includes(u)), ...calles.filter((u) => !frente.includes(u))].slice(0, POR_PEDIDO / 2);
  return { base: de(false).slice(0, POR_PEDIDO / 2), calles: alFrente };
}

function publicar(pausada = avance.pausada) {
  const siguiente = pendientes.length || pausada
    ? { ...contar(), pausada: pausada && pendientes.length > 0 }
    : NADA;
  if (!pendientes.length) pedidos = new Set();
  if (siguiente.listos === avance.listos && siguiente.total === avance.total && siguiente.pausada === avance.pausada) return;
  avance = siguiente;
  oyentes.forEach((f) => f());
}

function programar(ms: number) {
  if (reloj) clearTimeout(reloj);
  reloj = setTimeout(() => void consultar(), ms);
}

function aplicar(estado: EstadoDeMapas) {
  estado.listos.forEach((u) => terminados.add(clave(u, false)));
  estado.conCalles.forEach((u) => terminados.add(clave(u, true)));
  const siguen: Pedido[] = [];
  for (const pedido of pendientes) {
    const fallo = (pedido.detalle ? estado.sinCalles : estado.fallidos).includes(pedido.ubigeo);
    const listo = terminados.has(clave(pedido.ubigeo, pedido.detalle));
    // Con una capa sin cartografía se sigue igual: el pedido directo trae las otras y dice cuál falta.
    if (listo || fallo) pedido.resolver();
    else siguen.push(pedido);
  }
  pendientes = siguen;
}

function soltarTodos() {
  const antes = pendientes;
  pendientes = [];
  antes.forEach((pedido) => pedido.resolver());
}

async function consultar() {
  reloj = null;
  if (enCurso || !pendientes.length) return;
  enCurso = true;
  const { base, calles } = cola();
  const pedir = hayNuevos;
  hayNuevos = false;
  try {
    const estado = pedir ? await apiPrepararMapas(base, calles, avance.pausada) : await apiEstadoDeMapas([...new Set([...calles, ...base])]);
    aplicar(estado);
    if (pendientes.length && !estado.trabajando && !estado.pausada) {
      sinArrancar += 1;
      hayNuevos = true;
      if (sinArrancar > INTENTOS) soltarTodos();
    } else if (estado.trabajando) sinArrancar = 0;
    publicar(estado.pausada);
  } catch {
    // Sin la cola, el mapa se pide directo: tarda más, pero llega.
    soltarTodos();
    publicar(false);
  }
  enCurso = false;
  if (pendientes.length) programar(hayNuevos ? 50 : CADA_MS);
  else sinArrancar = 0;
}

/** Espera a que esté escrita la base del distrito (manzanas, zonas y contexto) o, con `detalle`, sus calles, que pasan al frente. */
export function esperarMapa(ubigeo: string, detalle = false): Promise<void> {
  const codigo = ubigeo.trim();
  if (!/^\d{6}$/.test(codigo) || terminados.has(clave(codigo, detalle))) return Promise.resolve();
  return new Promise((resolver) => {
    pendientes.push({ ubigeo: codigo, detalle, resolver });
    pedidos.add(clave(codigo, detalle));
    if (detalle) frente = [codigo, ...frente.filter((u) => u !== codigo)];
    hayNuevos = true;
    publicar();
    programar(0);
  });
}

/** Detiene la cola al terminar el distrito en curso, o la continúa. */
export async function pausarMapas(pausar: boolean) {
  avance = { ...avance, pausada: pausar };
  oyentes.forEach((f) => f());
  try {
    const { base, calles } = cola();
    await apiPrepararMapas(base, calles, pausar);
  } catch {
    // La siguiente consulta trae el estado que quedó.
  }
  if (pendientes.length) programar(pausar ? CADA_MS : 0);
}

export const avanceDeMapas = () => avance;

export function useAvanceDeMapas(): AvanceDeMapas {
  return useSyncExternalStore(
    (f) => {
      oyentes.add(f);
      return () => oyentes.delete(f);
    },
    avanceDeMapas,
    () => NADA,
  );
}

/** Solo para las pruebas: deja el módulo como recién cargado. */
export function reiniciarPreparacionDeMapas() {
  if (reloj) clearTimeout(reloj);
  reloj = null;
  pendientes = [];
  pedidos = new Set();
  terminados = new Set();
  frente = [];
  avance = NADA;
  enCurso = false;
  hayNuevos = false;
  sinArrancar = 0;
}
