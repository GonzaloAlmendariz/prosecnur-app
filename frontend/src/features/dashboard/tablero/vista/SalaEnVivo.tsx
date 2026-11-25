/**
 * La sala de Presentar con el gráfico en foco: la monta la app (`EscenarioConVivo.tsx`, con sus piezas de responder en
 * vivo) y el tablero publicado (`visor-tablero/vivoDelPaquete.tsx`, sin ellas). Es un solo componente: lo que cambia es
 * de dónde salen las cifras y lo que cada uno ofrece (la capacidad en vivo de su fuente).
 *
 * Sin `piezas` (el publicado) no hay "Preguntar", ni menú de una opción, ni tarjeta de diferencias abierta en vivo, ni
 * "Respuestas", ni guardar: el archivo publicado no tiene motor que calcule una cifra nueva ni documento donde guardar. Esas
 * piezas las trae la app (`piezasDeLaApp.tsx`) y aquí no se nombran. Lo demás es lo mismo, con los mismos componentes y el
 * mismo movimiento.
 *
 * El escenario de Presentar cuando la app ofrece responder en vivo (contrato de escenas, 4.1; prototipo aprobado,
 * `presentar.js`; capturas `en-vivo/01` a `12`). Sobre la escena que está en pantalla y sin salir a otra vista:
 *
 * - "Preguntar" (botón de la barra, teclas P o /) abre el buscador: filtrar, comparar por, traer un gráfico.
 * - Clic, toque o teclado en una opción de un gráfico: abre su menú (`opcion/MenuDeOpcion.tsx`); filtrar los demás
 *   gráficos es una de sus acciones. Comparar abre la tarjeta de diferencias en una columna a la derecha de la escena
 *   (`escenas/TarjetaDeDiferencias.tsx`) y los gráficos se reacomodan en lo que queda.
 * - Gráfico en foco (botón "Foco", tecla Z, tocar el cuerpo del gráfico o pellizcar): el gráfico crece, los demás van a la
 *   repisa y arriba queda el hilo de pasos. Cada cosa hecha es un paso: se deshace, se rehace y se retoma.
 * - En foco y en dos gráficos, un toque en un vacío del gráfico (fondo, entre filas, pista) o Intro abren el menú de esfera
 *   con sus herramientas (`esfera/`); en el guion, ese toque sigue llevando al foco.
 * - La barra de la sala (`BarraDeSala.tsx`), el teclado (`useTecladoDeSala.ts`) y los gestos (`useGestos.ts`) son suyos:
 *   Presentar le deja el lugar de la barra y sus mandos.
 * - Un aviso dice que la escena se guardó o por qué el motor no pudo responder; la escena queda como estaba.
 *
 * El estado vive en la app (`estado/useVivoStore.ts`) y llega por la capacidad en vivo de la fuente: este componente
 * no importa ningún store y el visor nunca lo carga (solo lo nombra `estado/useCargasEnVivo.ts`).
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { claveDeEntrada } from "../escenas/entradas";
import { Escenario } from "../escenas/Escenario";
import type { AccionesDeTarjeta, ControlDelVivo, FocoDibujado, OpcionDeEscena, PropsDelVivo } from "../escenas/fuente";
import type { LateralDeEscena } from "../escenas/lateral";
import type { Rect } from "./opcion/colocacion";
import type { HechoDelMenu, ModeloDelMenu } from "./opcion/modeloDelMenu";
import { MenuDeOpcion } from "./opcion/MenuDeOpcion";
import type { RepartoEnVivo } from "../modelo/consultasEnVivo";
import type { AccionDelBuscador } from "./accionesDelBuscador";
import { BarraDeSala } from "./BarraDeSala";
import type { BuscadorEnVivo } from "./BuscadorEnVivo";
import { FichasDeFoco } from "./fichas/FichasDeFoco";
import { CAUSA_COMPARACION_DE_LA_ESCENA, CAUSA_NO_SE_COMPARA, condicionesDeLasFichas } from "./fichas/modeloDeFichas";
import { CAUSA_GEMELO_SIN_PREGUNTA } from "../modelo/exploracion";
import { HiloDePasos } from "./HiloDePasos";
import { useEsferaDelFoco } from "./esfera/useEsferaDelFoco";
import { ProveedorDelSenalar } from "./DatoAlSenalar";
import type { PanelDeRespuestas, RespuestasFinales } from "./respuestas/Respuestas";
import { useGestos } from "./useGestos";
import { useTecladoDeSala } from "./useTecladoDeSala";
import "./vivo.css";
import "./sala.css";

/** Un valor dentro de un selector de atributo entre comillas dobles. */
const escaparAtributo = (v: string) => v.replace(/["\\]/g, "\\$&");

/** Lo que dura a la vista el aviso de una escena guardada y el de un error. */
const AVISO_MS = { guardada: 3600, aviso: 3600, error: 6500 } as const;

export const SIN_GRAFICO_EN_FOCO = "Esta escena no tiene un gráfico que se pueda poner en foco.";

/** El menú de una opción del gráfico: su modelo, la opción pulsada y lo que hace. */
export type PropsDelMenuDeLaOpcion = {
  menu: ModeloDelMenu;
  origen: { elemento: Element; punto: { x: number; y: number } | null } | null;
  alElegir: (h: HechoDelMenu) => void;
  alCerrar: (devolverFoco: boolean) => void;
};

/** La pregunta antes de declarar un filtro al guardar. */
export type PropsDeDeclarar = { texto: string; alAceptar: () => void; alCancelar: () => void };

/** La tarjeta de diferencias abierta en vivo y lo que hace falta para ponerla en la columna lateral de la escena. */
export type TarjetaEnLaSala = { tarjeta: NonNullable<ControlDelVivo["tarjeta"]>; enFoco: boolean; alFicha: ControlDelVivo["alFicha"]; alCerrar: () => void };

/**
 * Lo que solo la app trae a la sala: el buscador de "Preguntar", el panel y la lista final de "Respuestas", el menú de una
 * opción, la tarjeta de diferencias abierta en vivo, la pregunta de declarar un filtro y el nombre de la acción de guardar.
 * Llegan como componentes para que el tablero publicado, que no los ofrece, no los cargue.
 */
export type PiezasDeLaApp = {
  Buscador: typeof BuscadorEnVivo;
  Respuestas: typeof PanelDeRespuestas;
  RespuestasFinales: typeof RespuestasFinales;
  MenuDeLaOpcion: (p: PropsDelMenuDeLaOpcion) => ReactNode;
  Declarar: (p: PropsDeDeclarar) => ReactNode;
  lateralDeLaTarjeta: (t: TarjetaEnLaSala) => LateralDeEscena;
  /** El nombre de la acción que guarda lo que se ve como una escena. */
  guardarComoEscena: string;
};

export type PropsDeLaSala = PropsDelVivo & { piezas?: PiezasDeLaApp };

export function SalaEnVivo({ vivo, fuente, escenas, indice, movimientoReducido, mapa, sala, barra, ranuraFinal, mandos, alGuardada, alCambiar, alEsperar, alListo, piezas, desdeFuera = null }: PropsDeLaSala) {
  const c = vivo.usar({ fuente, escenas, indice, activa: vivo.activa });
  // Sin las piezas de la app (el tablero publicado) no se pregunta, no se abre el menú de una opción ni se guarda.
  const deLaApp = piezas !== undefined;
  /** La pregunta antes de declarar un filtro y su acción al aceptarla. */
  const [declarar, setDeclarar] = useState<{ texto: string; hacer: () => void } | null>(null);
  /** La ficha cuya lista está abierta. */
  const [lista, setLista] = useState<string | null>(null);
  const listaRef = useRef(lista);
  listaRef.current = lista;
  const [panel, setPanel] = useState(false);
  const panelRef = useRef(panel);
  panelRef.current = panel;
  const control = useRef(c);
  control.current = c;
  const mandosRef = useRef(mandos);
  mandosRef.current = mandos;
  const [negro, setNegro] = useState(false);
  const negroRef = useRef(negro);
  negroRef.current = negro;
  const [mas, setMas] = useState(false);
  const masRef = useRef(mas);
  masRef.current = mas;
  const declararRef = useRef(declarar);
  declararRef.current = declarar;

  // La opción pulsada (para colocar su menú y devolverle el foco) y la de la tarjeta abierta.
  const origen = useRef<{ elemento: Element; punto: { x: number; y: number } | null } | null>(null);
  const origenDeLaTarjeta = useRef<Element | null>(null);
  const devolverALaTarjeta = useRef(false);
  const enfocar = (el: Element | null) => {
    if (el instanceof HTMLElement || el instanceof SVGElement) {
      if (el.isConnected) el.focus({ preventScroll: true });
    }
  };
  const alOpcion = (op: OpcionDeEscena) => {
    origen.current = { elemento: op.elemento, punto: op.punto };
    c.alOpcion(op);
  };
  const cerrarMenu = (devolverFoco: boolean) => {
    const el = origen.current?.elemento ?? null;
    c.cerrarMenu();
    if (devolverFoco) enfocar(el);
  };
  const capa = () => document.querySelector<HTMLElement>(".tb-esc-vivo .tb-esc-capa:not(.is-saliendo)");
  // La opción de la tarjeta que se ve: quien la abrió o, en una tarjeta guardada, su marca en el gráfico.
  const opcionDeLaTarjeta = useRef<ControlDelVivo["opcionDeLaTarjeta"]>(null);
  if (c.opcionDeLaTarjeta) opcionDeLaTarjeta.current = c.opcionDeLaTarjeta;
  const enfocarLaOpcion = () => {
    const o = opcionDeLaTarjeta.current;
    const abrio = origenDeLaTarjeta.current;
    if (abrio?.isConnected) return enfocar(abrio);
    if (!o) return undefined;
    const bloque = `[data-esc-clave="${escaparAtributo(claveDeEntrada(o))}"]`;
    const ancla = `[data-ancla="${escaparAtributo(o.codigo)}"]`;
    return enfocar(capa()?.querySelector(`${bloque} ${ancla}[data-marca="si"][tabindex], ${bloque} ${ancla} [data-marca="si"][tabindex]`) ?? null);
  };
  const cerrarTarjeta = () => {
    devolverALaTarjeta.current = true;
    c.cerrarTarjeta();
  };
  // La guardada se cierra en vivo con su botón: el foco también vuelve a la opción.
  const { guardada } = c;
  const accionesDeLaGuardada = useMemo(
    (): AccionesDeTarjeta | null =>
      guardada
        ? {
            alFicha: (por, otra) => {
              origenDeLaTarjeta.current = null;
              guardada.alFicha(por, otra);
            },
            alCerrar: () => {
              origenDeLaTarjeta.current = null;
              devolverALaTarjeta.current = true;
              guardada.alCerrar();
            },
          }
        : null,
    [guardada],
  );
  // Al cerrarse la tarjeta, el foco vuelve a la opción que se estaba comparando.
  const hayTarjeta = c.opcionDeLaTarjeta !== null;
  const enfocarOpcionRef = useRef(enfocarLaOpcion);
  enfocarOpcionRef.current = enfocarLaOpcion;
  useEffect(() => {
    if (hayTarjeta || !devolverALaTarjeta.current) return;
    devolverALaTarjeta.current = false;
    enfocarOpcionRef.current();
  }, [hayTarjeta]);
  // Al abrirse desde el menú (que tenía el foco y se cerró), el foco va a la tarjeta: a la ficha del grupo elegido. Si
  // la respuesta no se pudo mostrar, vuelve a la opción.
  const enfocarTarjeta = useRef(false);
  useEffect(() => {
    if (!enfocarTarjeta.current || c.calculando || c.menu) return;
    enfocarTarjeta.current = false;
    const tarj = c.tarjeta ? capa()?.querySelector<HTMLElement>(".tb-tarj") : null;
    if (tarj) enfocar(tarj.querySelector('.tb-tarj-ficha[aria-pressed="true"]') ?? tarj);
    else enfocar(origen.current?.elemento ?? null);
  });

  const fichaAbierta = lista === null ? null : (c.exploracion.fichas.find((f) => f.clave === lista) ?? null);
  // El menú de esfera: lo abre un vacío del gráfico en foco o Intro (`esfera/useEsferaDelFoco.tsx`).
  const guardarRef = useRef<() => void>(() => undefined);
  const esfera = useEsferaDelFoco({
    control,
    fuente: c.fuente,
    sala,
    indice,
    movimientoReducido,
    guardar: piezas ? { rotulo: piezas.guardarComoEscena, hacer: () => guardarRef.current() } : null,
    preguntas: c.preguntas ?? null,
    conDiferencias: deLaApp,
    antesDeAbrir: () => {
      control.current.cerrarMenu();
      setLista(null);
      setPanel(false);
    },
  });
  const conEsfera = esfera.nodo !== null;
  const menuAbierto = c.menu !== null || fichaAbierta !== null || conEsfera;
  const cambiar = useRef(alCambiar);
  cambiar.current = alCambiar;
  useEffect(() => {
    // La reproducción automática se detiene fuera del guion, con un menú abierto y con la pantalla en negro.
    cambiar.current(c.enVivo || c.calculando || menuAbierto || mas || negro || panel);
  }, [c.enVivo, c.calculando, menuAbierto, mas, negro, panel]);

  // Un toque fuera del menú lo cierra y no hace nada más (no avanza la escena); sobre otra opción, abre el suyo. El
  // clic llega después de que el menú se cerró: lo atiende un oyente que no depende de que el menú siga abierto.
  const tragar = useRef(false);
  useEffect(() => {
    const alClic = (e: MouseEvent) => {
      if (!tragar.current) return;
      tragar.current = false;
      e.stopPropagation();
      e.preventDefault();
    };
    // Cada toque empieza sin nada pendiente: uno que cerró algo y no llegó a ser clic no se come el siguiente.
    const alEmpezar = (e: PointerEvent) => {
      if (e.button >= 0) tragar.current = false;
    };
    window.addEventListener("click", alClic, true);
    window.addEventListener("pointerdown", alEmpezar, true);
    return () => {
      window.removeEventListener("click", alClic, true);
      window.removeEventListener("pointerdown", alEmpezar, true);
    };
  }, []);
  useEffect(() => {
    if (!menuAbierto) return undefined;
    const alBajar = (e: PointerEvent) => {
      const t = e.target instanceof Element ? e.target : null;
      if (e.button < 0 || t?.closest(".tb-menu, .tb-esf")) return;
      // Un toque fuera de la esfera la cierra (ella misma, con su salida) y no hace nada más; si llega justo después del
      // toque que la abrió, es un doble toque: la escena completa, como antes de la esfera.
      if (esferaRecien.current()) control.current.exploracion.escenaCompleta();
      tragar.current = esferaAbierta.current() || !t?.closest('.tb-esc-vivo [data-marca="si"]');
      control.current.cerrarMenu();
      setLista(null);
    };
    const alCambiarTamano = () => {
      control.current.cerrarMenu();
      setLista(null);
      cerrarEsfera.current();
    };
    document.addEventListener("pointerdown", alBajar, true);
    window.addEventListener("resize", alCambiarTamano);
    return () => {
      document.removeEventListener("pointerdown", alBajar, true);
      window.removeEventListener("resize", alCambiarTamano);
    };
  }, [menuAbierto]);
  const esperar = useRef(alEsperar);
  esperar.current = alEsperar;
  useEffect(() => {
    esperar.current(c.calculando);
  }, [c.calculando]);
  useEffect(() => () => esperar.current(false), []);

  // Otra escena: la pregunta de declarar un filtro, la lista y la esfera abiertas ya no valen.
  const esferaAbierta = useRef(esfera.abierta);
  esferaAbierta.current = esfera.abierta;
  const esferaRecien = useRef(esfera.recienAbierta);
  esferaRecien.current = esfera.recienAbierta;
  const cerrarEsfera = useRef(esfera.cerrar);
  cerrarEsfera.current = esfera.cerrar;
  useEffect(() => {
    setDeclarar(null);
    setLista(null);
    cerrarEsfera.current();
  }, [indice]);
  // Con el menú de una opción o el buscador abiertos, la lista de una ficha se cierra.
  const hayOtro = c.menu !== null || c.buscador;
  useEffect(() => {
    if (hayOtro) setLista(null);
    if (hayOtro) setPanel(false);
  }, [hayOtro]);

  // El aviso se va solo.
  const { mensaje, callar } = c;
  useEffect(() => {
    if (!mensaje) return undefined;
    const t = window.setTimeout(callar, AVISO_MS[mensaje.tipo]);
    return () => window.clearTimeout(t);
  }, [mensaje, callar]);

  const { exploracion } = c;
  const enfocarRef = useRef(enfocar);
  enfocarRef.current = enfocar;
  // Cuándo cambió la pantalla por última vez: el segundo toque de un doble toque se ignora.
  const cambioEn = useRef(-Infinity);
  const escenaALaVista = c.escenas[Math.max(0, Math.min(c.escenas.length - 1, indice))].id;
  useEffect(() => {
    cambioEn.current = performance.now();
  }, [escenaALaVista]);

  // Al entrar a foco el botón pulsado deja de estar: el teclado sigue en el hilo. De vuelta, en el botón de ese gráfico.
  const ultimoFoco = useRef<string | null>(null);
  const claveEnFoco = exploracion.foco?.claves[0] ?? null;
  useEffect(() => {
    const perdido = document.activeElement === null || document.activeElement === document.body;
    if (claveEnFoco !== null) {
      ultimoFoco.current = claveEnFoco;
      // El mapa del tablero es solo de la escena.
      if (mandosRef.current.mapa) mandosRef.current.alternarMapa(false);
      if (perdido) enfocarRef.current(capa()?.querySelector(".tb-esc-hilo-paso[aria-current]") ?? null);
    } else if (ultimoFoco.current !== null) {
      const boton = perdido ? capa()?.querySelector(`[data-esc-clave="${escaparAtributo(ultimoFoco.current)}"] .tb-esc-foco`) : null;
      ultimoFoco.current = null;
      enfocarRef.current(boton ?? null);
    }
  }, [claveEnFoco, sala]);

  const fichaEnPantalla = (clave: string) => capa()?.querySelector<HTMLElement>(`.tb-esc-cond[data-ficha="${escaparAtributo(clave)}"]`) ?? null;
  const cerrarLista = (devolverFoco: boolean) => {
    const el = listaRef.current === null ? null : fichaEnPantalla(listaRef.current);
    setLista(null);
    if (devolverFoco) enfocar(el);
  };
  // Elegir en una lista la cierra; el teclado sigue en su ficha o, si ya no está, en la que ocupa su lugar.
  const lugarDelFoco = useRef<number | null>(null);
  const elegirDeLaLista = (h: HechoDelMenu) => {
    lugarDelFoco.current = c.exploracion.fichas.findIndex((f) => f.clave === lista);
    cerrarLista(true);
    c.exploracion.hacer(h);
  };
  const { fichas: fichasVigentes } = exploracion;
  useEffect(() => {
    const i = lugarDelFoco.current;
    if (i === null || c.calculando) return;
    lugarDelFoco.current = null;
    if (document.activeElement !== null && document.activeElement !== document.body) return;
    const f = fichasVigentes[Math.max(0, Math.min(i, fichasVigentes.length - 1))];
    enfocarRef.current(f ? fichaEnPantalla(f.clave) : null);
  }, [fichasVigentes, c.calculando]);
  const alPulsarFicha = useCallback((clave: string) => {
    const k = control.current;
    const f = k.exploracion.fichas.find((x) => x.clave === clave);
    if (!f) return;
    if (f.causa !== null && (!f.llena || f.lista === null)) k.avisar(f.causa);
    else if (f.lista) {
      k.cerrarMenu();
      setLista((v) => (v === clave ? null : clave));
    } else if (f.hecho) k.exploracion.hacer(f.hecho);
  }, []);
  /** Cierra lo último abierto. `false` si no había nada que cerrar. */
  const cerrarCapa = (): boolean => {
    const k = control.current;
    const m = mandosRef.current;
    const ya = k.ahora();
    if (masRef.current) setMas(false);
    else if (esferaAbierta.current()) cerrarEsfera.current();
    else if (listaRef.current !== null) cerrarLista(true);
    else if (ya.menu) cerrarMenu(true);
    else if (declararRef.current) setDeclarar(null);
    else if (ya.buscador) k.cerrarBuscador();
    else if (panelRef.current) setPanel(false);
    else if (m.atajos) m.alternarAtajos(false);
    else if (m.rejilla) m.alternarRejilla(false);
    else if (m.mapa) m.alternarMapa(false);
    else return false;
    return true;
  };
  /** Un paso atrás; al cerrarse una tarjeta, el foco vuelve a la opción que se comparaba. */
  const pasoAtras = (): boolean => {
    devolverALaTarjeta.current = control.current.opcionDeLaTarjeta !== null;
    return control.current.exploracion.atras();
  };
  const enfocarGrafico = (clave: string | null) => {
    const { enfocables, enfocar: poner } = control.current.exploracion;
    const k = clave && enfocables.includes(clave) ? clave : enfocables[0];
    if (k) poner(k);
    else control.current.avisar(SIN_GRAFICO_EN_FOCO);
  };
  // "Foco" desde un bloque de la página: la sala entra con ese gráfico en foco (el vuelo sale de la página directo a él).
  const focoAlAbrir = useRef(desdeFuera?.foco ? desdeFuera.bloque : null);
  const hayEnfocables = exploracion.enfocables.length > 0;
  useEffect(() => {
    const b = focoAlAbrir.current;
    if (b === null || !hayEnfocables) return;
    focoAlAbrir.current = null;
    const x = control.current.exploracion;
    const clave = x.enfocables.find((k) => k.slice(k.indexOf("~") + 1) === b) ?? null;
    if (clave) x.enfocar(clave);
  }, [hayEnfocables]);
  // C alterna comparar por la última pregunta con que se comparó en esta sala (prototipo de comparar, `Acciones.tecla`).
  const ultimaPregunta = useRef<string | null>(null);
  const comparaAhora = condicionesDeLasFichas(exploracion.fichas)?.comparar ?? null;
  if (comparaAhora) ultimaPregunta.current = comparaAhora;
  const alternarComparar = () => {
    const k = control.current;
    const x = k.exploracion;
    const f = x.fichas.find((y) => y.clave === "comparar");
    if (!f) return k.avisar(CAUSA_NO_SE_COMPARA);
    const lista = f.lista?.() ?? null;
    if (f.llena) {
      const quitar = lista?.grupos.find((g) => g.clave === "quitar")?.acciones.find((a) => a.clave === "quitar");
      if (quitar?.hecho && quitar.causa === null) x.hacer(quitar.hecho);
      else k.avisar(quitar?.causa ?? CAUSA_COMPARACION_DE_LA_ESCENA);
      return;
    }
    if (f.causa !== null || !lista) return k.avisar(f.causa ?? CAUSA_NO_SE_COMPARA);
    const v = ultimaPregunta.current;
    if (!v) return k.avisar(CAUSA_GEMELO_SIN_PREGUNTA);
    const a = lista.grupos.flatMap((g) => g.acciones).find((y) => y.hecho?.tipo === "estado" && y.hecho.estado.comparar === v);
    if (!a?.hecho) return k.avisar(CAUSA_GEMELO_SIN_PREGUNTA);
    if (a.causa !== null) return k.avisar(a.causa);
    x.hacer(a.hecho);
  };
  useTecladoDeSala({
    comparar: alternarComparar,
    ahora: () => {
      const m = mandosRef.current;
      const ya = control.current.ahora();
      return { nivel: ya.nivel, negro: negroRef.current, capa: m.rejilla || m.mapa || ya.buscador || ya.menu || declararRef.current !== null || masRef.current || listaRef.current !== null || panelRef.current || esferaAbierta.current(), total: m.total };
    },
    // Intro sobre el gráfico en foco: sus herramientas, en el sitio más despejado de su cuerpo.
    herramientas: (objetivo) => abrirEsfera.current(objetivo?.closest<HTMLElement>("[data-esc-clave]")?.dataset.escClave ?? null, null, objetivo ?? document.activeElement),
    quitarNegro: () => setNegro(false),
    cerrar: () => cerrarCapa() || pasoAtras(),
    terminar: () => mandosRef.current.terminar(),
    irA: (i) => mandosRef.current.ir(i),
    hacer: (a, objetivo) => {
      const k = control.current;
      const m = mandosRef.current;
      const x = k.exploracion;
      // En el fin del recorrido no hay escena que explorar.
      if (m.fin && (a === "foco" || a === "retomar" || a === "rehacer" || a === "total")) return;
      const acciones: Record<typeof a, () => unknown> = {
        "escena-siguiente": m.siguiente,
        "escena-anterior": m.anterior,
        primera: () => m.ir(0),
        ultima: () => m.ir(m.total - 1),
        "volver-al-guion": x.volverAlGuion,
        "paso-atras": pasoAtras,
        rehacer: x.rehacer,
        retomar: x.retomar,
        foco: () => enfocarGrafico(objetivo?.closest<HTMLElement>("[data-esc-clave]")?.dataset.escClave ?? null),
        "escena-completa": x.escenaCompleta,
        total: () => {
          const causa = x.alternarTotal();
          if (causa) k.avisar(causa);
        },
        "grafico-siguiente": () => x.otroGrafico(1),
        "grafico-anterior": () => x.otroGrafico(-1),
        negro: () => setNegro(true),
        preguntar: () => (deLaApp && k.disponible && !k.buscador && !m.fin ? k.abrirBuscador() : undefined),
        escenas: () => m.alternarRejilla(),
        mapa: () => m.alternarMapa(),
        automatica: m.alternarAutomatica,
        expositor: () => m.alternarExpositor?.(),
        atajos: () => m.alternarAtajos(),
        "pantalla-completa": m.alternarPantallaCompleta,
      };
      acciones[a]();
    },
  });
  useGestos({
    sala,
    ahora: () => ({
      nivel: control.current.ahora().nivel,
      activo: !mandosRef.current.rejilla && !negroRef.current && !mandosRef.current.fin,
      hayVecino: control.current.exploracion.hayVecino,
      movimientoReducido,
    }),
    cambio: () => cambioEn.current,
    // Un toque fuera del buscador, de "Más" o de los atajos los cierra y no hace nada más (el menú de una opción ya se cerró).
    cierra: (objetivo) => {
      if (tragar.current) return true;
      if (negroRef.current) {
        tragar.current = true;
        setNegro(false);
        return true;
      }
      const m = mandosRef.current;
      const ya = control.current.ahora();
      // En la barra el botón tocado también hace lo suyo; fuera de ella, el clic que sigue al toque no hace nada.
      const enLaBarra = objetivo?.closest(".tb-pres-ctl") != null;
      if (masRef.current && !objetivo?.closest(".tb-sala-mas-lugar")) {
        setMas(false);
        tragar.current = !enLaBarra;
        return true;
      }
      if (objetivo?.closest(".tb-vivo-buscador, .tb-vivo-declarar, .tb-menu, .tb-pres-atajos, .tb-pres-ctl, .tb-resp")) return false;
      if (ya.buscador) control.current.cerrarBuscador();
      else if (panelRef.current) setPanel(false);
      else if (m.atajos) m.alternarAtajos(false);
      else return false;
      tragar.current = true;
      return true;
    },
    hacer: (a, clave, punto) => {
      // Abrir la esfera no cambia la pantalla: el toque que sigue puede ser el segundo de un doble toque.
      if (a === "esfera") return void abrirEsfera.current(clave, punto, document.activeElement);
      // Desde ya: el segundo toque llega antes de que se dibuje el cambio.
      cambioEn.current = performance.now();
      const x = control.current.exploracion;
      const m = mandosRef.current;
      if (a === "foco") enfocarGrafico(clave);
      else if (a === "escena-completa") x.escenaCompleta();
      else if (a === "escena-siguiente") m.siguiente();
      else if (a === "escena-anterior") m.anterior();
      else if (a === "grafico-siguiente") x.otroGrafico(1);
      else if (a === "grafico-anterior") x.otroGrafico(-1);
      else if (a === "paso-atras") pasoAtras();
    },
  });

  const abrirEsfera = useRef(esfera.abrir);
  abrirEsfera.current = esfera.abrir;
  const guardar = (conDeclarar = false) => {
    const r = c.guardar(conDeclarar);
    if (r.tipo === "declarar") {
      c.cerrarBuscador();
      setDeclarar({ texto: r.texto, hacer: () => guardar(true) });
      return;
    }
    setDeclarar(null);
    if (r.tipo === "guardada") alGuardada(r.indice);
    else c.avisar(r.causa);
  };
  // Respuestas: reabrir una lleva a su escena; guardar las elegidas las suma al guion.
  const abrirRespuesta = (clave: string) => {
    const i = c.respuestas.abrir(clave);
    setPanel(false);
    if (i !== null && (i !== mandos.indice || mandos.fin)) mandos.ir(i);
  };
  const guardarRespuestas = (claves: readonly string[], conDeclarar = false): boolean => {
    const r = c.respuestas.guardar(claves, conDeclarar);
    setDeclarar(r.tipo === "declarar" ? { texto: r.texto, hacer: () => void guardarRespuestas(claves, true) } : null);
    if (r.tipo === "no_se_puede") c.avisar(r.causa);
    return r.tipo === "guardadas";
  };
  guardarRef.current = () => guardar();
  const elegir = (a: AccionDelBuscador) => {
    if (a.hecho.tipo === "guardar") guardar();
    else c.hacer(a.hecho);
  };
  const elegirDelMenu = (h: HechoDelMenu) => {
    if (h.tipo === "tarjeta") {
      origenDeLaTarjeta.current = origen.current?.elemento ?? null;
      enfocarTarjeta.current = true;
    }
    if (h.tipo === "guardar") {
      c.cerrarMenu();
      guardar();
    } else c.elegirDelMenu(h);
  };

  // El gráfico en foco, con su marco.
  const enFoco = exploracion.foco !== null;
  const { enfocar: ponerEnFoco, alLado, fichas, volverAlGuion, irAlPaso, pasos, foco: focoVigente } = exploracion;
  const foco: FocoDibujado | null = useMemo(
    () =>
      focoVigente
        ? {
            ...focoVigente,
            alFoco: ponerEnFoco,
            alLado,
            marco: (
              <>
                <HiloDePasos escena={indice + 1} pasos={pasos} titulo={focoVigente.titulo} alGuion={volverAlGuion} alPaso={irAlPaso} />
                <FichasDeFoco fichas={fichas} abierta={lista} alPulsar={alPulsarFicha} />
              </>
            ),
          }
        : null,
    [focoVigente, ponerEnFoco, alLado, indice, pasos, volverAlGuion, irAlPaso, fichas, lista, alPulsarFicha],
  );
  const enfocables = useMemo(() => new Set(exploracion.enfocables), [exploracion.enfocables]);
  // El reparto entre gráfico y tabla va en las condiciones del paso (entra al hilo y se deshace) mientras hay un gráfico a
  // la vista; en la escena completa lo guarda cada gráfico.
  const condiciones = useMemo(() => condicionesDeLasFichas(fichas), [fichas]);
  const pedidoDeReparto = condiciones?.reparto ?? null;
  const conReparto = condiciones !== null;
  const fuenteDeLaSala = esfera.fuente;
  const fuenteConReparto = useMemo(() => {
    const formas = fuenteDeLaSala.formas;
    if (!formas || !conReparto) return fuenteDeLaSala;
    const elegir = (r: RepartoEnVivo) => {
      const x = control.current.exploracion;
      const cc = condicionesDeLasFichas(x.fichas);
      if (cc && (cc.reparto ?? null) !== r) x.hacer({ tipo: "estado", estado: { ...cc, reparto: r } });
    };
    return { ...fuenteDeLaSala, formas: { ...formas, reparto: { pedido: pedidoDeReparto, elegir } } };
  }, [fuenteDeLaSala, conReparto, pedidoDeReparto]);
  const ponerNegro = useCallback(() => setNegro(true), []);

  // La tarjeta abierta, en la columna lateral de la escena.
  const cerrarTarjetaRef = useRef(cerrarTarjeta);
  cerrarTarjetaRef.current = cerrarTarjeta;
  const { tarjeta, alFicha } = c;
  const lateral: LateralDeEscena | null = useMemo(
    () => (tarjeta && piezas ? piezas.lateralDeLaTarjeta({ tarjeta, enFoco, alFicha, alCerrar: () => cerrarTarjetaRef.current() }) : null),
    [tarjeta, alFicha, enFoco, piezas],
  );

  // La lista de una ficha, debajo de ella.
  const lugarDeLaLista = (() => {
    const el = fichaAbierta ? fichaEnPantalla(fichaAbierta.clave) : null;
    const contenedor = el?.closest(".tb-pres-lamina");
    const marco = el?.closest(".tb-esc-marco");
    if (!el || !contenedor || !marco) return null;
    const r = (e: Element): Rect => {
      const x = e.getBoundingClientRect();
      return { left: x.left, top: x.top, right: x.right, bottom: x.bottom };
    };
    return { ancla: r(el), limite: r(marco), contenedor: r(contenedor) };
  })();
  const modeloDeLaLista = useMemo(() => fichaAbierta?.lista?.() ?? null, [fichaAbierta]);

  return (
    <>
      <ProveedorDelSenalar activo={(exploracion.nivel === "foco" || exploracion.nivel === "dos") && !menuAbierto && !negro} sala={sala} minimo={fuenteConReparto.tablero.minimo_casos}>
      <Escenario
        fuente={fuenteConReparto}
        escenas={c.escenas}
        indice={indice}
        movimientoReducido={movimientoReducido}
        mapa={mapa}
        alOpcion={c.disponible && deLaApp ? alOpcion : undefined}
        esperan={c.calculando ? c.esperan : undefined}
        resaltados={c.resaltados}
        lateral={lateral}
        foco={foco}
        alFoco={ponerEnFoco}
        enfocables={enfocables}
        accionesDeTarjeta={accionesDeLaGuardada}
        alListo={alListo}
        className="tb-esc-vivo"
        desdeFuera={desdeFuera}
      />
      </ProveedorDelSenalar>
      {esfera.nodo}
      {piezas && c.menu ? <piezas.MenuDeLaOpcion menu={c.menu} origen={origen.current} alElegir={elegirDelMenu} alCerrar={cerrarMenu} /> : null}
      {modeloDeLaLista && lugarDeLaLista ? (
        <MenuDeOpcion
          key={lista}
          modelo={modeloDeLaLista}
          numerado={lista === "comparar"}
          ancla={lugarDeLaLista.ancla}
          limite={lugarDeLaLista.limite}
          contenedor={lugarDeLaLista.contenedor}
          punto={null}
          alElegir={elegirDeLaLista}
          alCerrar={cerrarLista}
        />
      ) : null}
      {piezas && panel && c.respuestas.total > 0 ? <piezas.Respuestas lista={c.respuestas.listar()} alAbrir={abrirRespuesta} alAnclar={c.respuestas.anclar} alCerrar={() => setPanel(false)} /> : null}
      {piezas && c.buscador ? <piezas.Buscador acciones={c.acciones} alElegir={elegir} alCerrar={c.cerrarBuscador} /> : null}
      {piezas && declarar ? <piezas.Declarar texto={declarar.texto} alAceptar={declarar.hacer} alCancelar={() => setDeclarar(null)} /> : null}
      <div className={`tb-vivo-aviso${c.mensaje ? " is-visible" : ""}${c.mensaje?.tipo === "error" ? " is-error" : ""}`} role="status" aria-live="polite">
        {c.mensaje?.texto ?? ""}
      </div>
      {barra ? createPortal(<BarraDeSala mandos={mandos} alNegro={ponerNegro} mas={mas} alMas={setMas} sala={sala} vivo={piezas ? { control: c, guardar: { rotulo: piezas.guardarComoEscena, hacer: () => guardar() }, respuestas: panel, alRespuestas: setPanel } : { control: c }} />, barra) : null}
      {piezas && ranuraFinal && c.respuestas.total > 0 ? createPortal(<piezas.RespuestasFinales lista={c.respuestas.listar()} alGuardar={guardarRespuestas} alAbrir={abrirRespuesta} />, ranuraFinal) : null}
      <p className="tb-pres-anuncio" aria-live="polite">{focoVigente?.titulo ?? ""}</p>
      {negro && sala ? createPortal(<div className="tb-pres-negro" role="status" aria-label="Pantalla en negro" />, sala) : null}
    </>
  );
}
