/**
 * Panel "Tipo de gráfico" (prototipo aprobado, `galeria.js`, `TB.Galeria`; captura `22-v18-maq-hab-galeria`): todos
 * los tipos que sirven para la pregunta del bloque, cada uno dibujado con las cifras del bloque, el recomendado
 * marcado y, aparte, los no disponibles con su causa.
 *
 * Es el `Sideover` del kit (contrato L1 de overlays): foco atrapado, Esc, clic fuera, foco de vuelta a quien lo abrió
 * y el acento del módulo en el portal. El prototipo lo abría junto al bloque; aquí va al borde derecho, sobre el
 * inspector, y deja el lienzo a la vista. Es una superficie direccionable (`?panel=tipos`): se abre desde "Todos los
 * tipos" del inspector, desde el menú del bloque y con la tecla T. Donde no hay enrutador (una zona montada suelta)
 * guarda si está abierto en el almacén del panel.
 *
 * Teclado: el foco entra en el tipo elegido; las flechas recorren los tipos que se pueden elegir; Enter o Espacio
 * eligen; T o Esc cierran.
 */

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent as EventoDeTeclado, type ReactNode } from "react";
import { useInRouterContext } from "react-router-dom";

import { Sideover } from "../../../../../components/Sideover";
import { usePanelDireccionable } from "../../../../../lib/navegacion/paneles";
import { ChartColumn } from "../../../../../vendor/lucide-react";
import type { PerfilDePregunta } from "../../modelo/compatibles";
import type { Bloque, TipoBloque, VariableDeFuente } from "../../modelo/tipos";
import { escribeTexto } from "../atajos";
import { CompletarTipo } from "../CompletarTipo";
import { TOPE_DE_PREGUNTAS } from "../../modelo/compatibles";
import { CompletarResumen } from "./CompletarResumen";
import type { ClaveDeResumen, EleccionDeResumen, EntradaDeResumenes, OpcionDeResumen } from "./resumenes";
import { claveDeDistribucion, pedirDistribuciones, useDistribucionesStore } from "../biblioteca/distribuciones";
import { MiniDistribucion } from "../biblioteca/MiniDistribucion";
import { cambiarConContinuidad } from "./continuidadDeTipo";
import { CAJA_DE_LA_MINIATURA, MiniaturaDeTipo } from "./MiniaturaDeTipo";
import { claveDeOpcion, opcionDeResumen, type Galeria, type OpcionDeTipo } from "./modeloGaleria";
import { conVariante, type Variante } from "../../modelo/varianteDeBloque";
import { ATAJO_DE_TIPOS, PANEL_TIPOS_DE_GRAFICO, useGaleriaStore } from "./panelDeTipos";
import { TarjetaDeTipo } from "./TarjetaDeTipo";
import { useCargasDeLaGaleria } from "./useCargasDeLaGaleria";
import "./panel.css";

export type CompletarDesdeLaGaleria = {
  candidatas: readonly VariableDeFuente[];
  rotulo: (v: VariableDeFuente) => string;
  yaTiene: number;
  tope: number;
  alCompletar: (tipo: TipoBloque, variables: string[]) => void;
};

/** Los gráficos de resumen que ofrece el panel y lo que necesita su paso de completar (`resumenes.ts`). */
export type ResumenesDeLaGaleria = {
  entrada: EntradaDeResumenes;
  opciones: readonly OpcionDeResumen[];
  rotulo: (v: VariableDeFuente) => string;
  alAplicar: (eleccion: EleccionDeResumen) => void;
};

export type GaleriaFlotanteProps = {
  bloque: Bloque;
  perfil: PerfilDePregunta;
  galeria: Galeria;
  /** Título del bloque, bajo el nombre del panel. */
  titulo: string;
  /** Base en la que se leen las distribuciones de las preguntas que completan un tipo. */
  base?: string | null;
  alElegir: (tipo: TipoBloque, variante?: Variante | null) => void;
  completar?: CompletarDesdeLaGaleria;
  resumenes?: ResumenesDeLaGaleria;
};

type Control = { abierto: boolean; abrir: () => void; cerrar: () => void };

export function GaleriaFlotante(props: GaleriaFlotanteProps) {
  return useInRouterContext() ? <ConDireccion {...props} /> : <SinDireccion {...props} />;
}

const selectorDeLaCelda = (id: string) => `.tablero-celda[data-bloque="${typeof CSS !== "undefined" ? CSS.escape(id) : id}"]`;

function ConDireccion(props: GaleriaFlotanteProps) {
  const panel = usePanelDireccionable(PANEL_TIPOS_DE_GRAFICO);
  const control = { abierto: panel.abierto, abrir: panel.abrir, cerrar: panel.cerrar };
  return (
    <AtenderPedidos control={control}>
      <Sideover panel={PANEL_TIPOS_DE_GRAFICO} {...cromo(props)}>
        {panel.abierto ? <CuerpoDelPanel {...props} alCerrar={panel.cerrar} /> : null}
      </Sideover>
    </AtenderPedidos>
  );
}

const ABRIR_SIN_DIRECCION = () => useGaleriaStore.setState({ abiertoSinDireccion: true });
const CERRAR_SIN_DIRECCION = () => useGaleriaStore.setState({ abiertoSinDireccion: false });

function SinDireccion(props: GaleriaFlotanteProps) {
  const abierto = useGaleriaStore((s) => s.abiertoSinDireccion);
  useEffect(() => CERRAR_SIN_DIRECCION, []);
  return (
    <AtenderPedidos control={{ abierto, abrir: ABRIR_SIN_DIRECCION, cerrar: CERRAR_SIN_DIRECCION }}>
      <Sideover open={abierto} onOpenChange={(si) => (si ? ABRIR_SIN_DIRECCION() : CERRAR_SIN_DIRECCION())} {...cromo(props)}>
        {abierto ? <CuerpoDelPanel {...props} alCerrar={CERRAR_SIN_DIRECCION} /> : null}
      </Sideover>
    </AtenderPedidos>
  );
}

/** Cabecera y marco del panel: lo mismo con dirección y sin ella. */
function cromo({ titulo, bloque }: GaleriaFlotanteProps) {
  return {
    title: "Tipo de gráfico",
    subtitle: titulo || undefined,
    icon: <ChartColumn size={16} aria-hidden="true" />,
    closeLabel: "Cerrar tipos de gráfico" as const,
    className: "tablero-gal-panel",
    bodyClassName: "tablero-gal-cuerpo",
    // Abierto desde el menú del bloque, quien lo abrió ya no existe: el foco vuelve al bloque.
    returnFocusTo: selectorDeLaCelda(bloque.id),
  };
}

/** Atiende los pedidos de abrir (menú del bloque, "Todos los tipos") y la tecla T fuera del panel. */
function AtenderPedidos({ control, children }: { control: Control; children: ReactNode }) {
  const { abierto, abrir, cerrar } = control;
  const pedido = useGaleriaStore((s) => s.pedido);
  useEffect(() => {
    if (!pedido) return;
    useGaleriaStore.setState({ pedido: null });
    if (pedido === "alternar" && abierto) cerrar();
    else abrir();
  }, [pedido, abierto, abrir, cerrar]);

  // T abre el panel del bloque seleccionado. En un campo de texto, T es una letra; sobre otro overlay, no es de aquí.
  const ref = useRef(abrir);
  ref.current = abrir;
  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key.toUpperCase() !== ATAJO_DE_TIPOS) return;
      const objetivo = e.target instanceof Element ? e.target : null;
      if (escribeTexto(objetivo) || objetivo?.closest('[role="menu"], [role="alertdialog"], [aria-modal="true"]')) return;
      e.preventDefault();
      ref.current();
    };
    document.addEventListener("keydown", alTeclear);
    return () => document.removeEventListener("keydown", alTeclear);
  }, []);
  return <>{children}</>;
}

const SELECTOR_DE_TIPO = "[data-gal-tipo]";

function CuerpoDelPanel({ bloque, perfil, galeria, base = null, alElegir, completar, resumenes, alCerrar }: GaleriaFlotanteProps & { alCerrar: () => void }) {
  const caja = useRef<HTMLDivElement | null>(null);
  const [paso, setPaso] = useState<TipoBloque | null>(null);
  const [pasoDeResumen, setPasoDeResumen] = useState<ClaveDeResumen | null>(null);
  const idNoDisponibles = useId();
  const idResumenes = useId();
  const deResumen = useMemo(() => (resumenes?.opciones ?? []).map(opcionDeResumen), [resumenes]);
  const resumenEnPaso = pasoDeResumen ? resumenes?.opciones.find((o) => o.clave === pasoDeResumen && o.estado === "disponible") : undefined;

  const elegibles = useMemo(() => galeria.disponibles.filter((o) => o.estado !== "incompleta").map((o) => o.tipo), [galeria]);
  const { porTipo, contexto } = useCargasDeLaGaleria(bloque, elegibles, perfil.tipo, true);
  const enPaso = paso ? galeria.disponibles.find((o) => o.tipo === paso && o.estado === "incompleta") : undefined;

  // La escala de las miniaturas sale del ancho que mide una.
  useLayoutEffect(() => {
    const el = caja.current;
    const mini = el?.querySelector<HTMLElement>(".tablero-gal-mini");
    if (el && mini && mini.clientWidth > 0) el.style.setProperty("--tablero-gal-escala", String(mini.clientWidth / CAJA_DE_LA_MINIATURA.ancho));
  }, [paso, pasoDeResumen, galeria]);

  // El foco entra en el tipo elegido (o en el primero) y, en el paso de completar, en su primer interruptor. Va en el
  // cuadro siguiente: el overlay del kit pone su foco inicial después de montar su contenido.
  useEffect(() => {
    const cuadro = requestAnimationFrame(() => {
      const el = caja.current;
      if (!el) return;
      const destino =
        paso || pasoDeResumen
          ? el.querySelector<HTMLElement>('.tablero-completar [role="combobox"], .tablero-completar [role="switch"]')
          : (el.querySelector<HTMLElement>(`${SELECTOR_DE_TIPO}[tabindex="0"]`) ?? el.querySelector<HTMLElement>(SELECTOR_DE_TIPO));
      destino?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(cuadro);
  }, [paso, pasoDeResumen]);

  // Las preguntas que completan un tipo se dibujan con su distribución, como en la biblioteca.
  const candidatas = completar?.candidatas;
  useEffect(() => {
    if ((enPaso || resumenEnPaso?.pide === "preguntas" || resumenEnPaso?.clave === "brecha") && candidatas?.length) pedirDistribuciones(base, candidatas.map((v) => ({ variable: v.variable, tipo: v.tipo })));
  }, [enPaso, resumenEnPaso, candidatas, base]);
  const leidas = useDistribucionesStore((s) => s.leidas);

  const elegir = (o: OpcionDeTipo) => {
    if (o.estado === "apagada") return;
    if (o.estado === "elegida") return alCerrar();
    if (o.resumen) return setPasoDeResumen(o.resumen);
    if (o.estado === "incompleta") return setPaso(o.tipo);
    alCerrar();
    cambiarConContinuidad(bloque.id, () => alElegir(o.tipo, o.variante ?? null));
  };

  const alTeclear = (e: EventoDeTeclado<HTMLDivElement>) => {
    if (e.key.toUpperCase() === ATAJO_DE_TIPOS && !e.metaKey && !e.ctrlKey && !e.altKey && !escribeTexto(e.target as Element)) {
      e.preventDefault();
      e.stopPropagation();
      alCerrar();
      return;
    }
    const el = caja.current;
    if (!el) return;
    const tipos = [...el.querySelectorAll<HTMLElement>(SELECTOR_DE_TIPO)];
    const i = tipos.indexOf(document.activeElement as HTMLElement);
    if (i < 0) return;
    const primera = tipos[0].closest(".tablero-gal-tipo")?.getBoundingClientRect().top;
    const columnas = Math.max(1, tipos.filter((t) => t.closest(".tablero-gal-tipo")?.getBoundingClientRect().top === primera).length);
    const salto = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: columnas, ArrowUp: -columnas }[e.key];
    const destino = e.key === "Home" ? 0 : e.key === "End" ? tipos.length - 1 : salto === undefined ? null : i + salto;
    if (destino === null) return;
    e.preventDefault();
    e.stopPropagation();
    const siguiente = tipos[Math.max(0, Math.min(tipos.length - 1, destino))];
    for (const t of tipos) t.tabIndex = t === siguiente ? 0 : -1;
    siguiente.focus();
  };

  const conFoco = (() => {
    const o = galeria.disponibles.find((x) => x.estado === "elegida") ?? galeria.disponibles[0];
    return o ? claveDeOpcion(o) : null;
  })();
  const miniatura = (o: OpcionDeTipo) => {
    const m = porTipo.get(o.tipo);
    const b = m?.candidato.bloque ?? bloque;
    // Cada tarjeta se dibuja con su forma: la variante o, en la del tipo, la de partida.
    const conSuForma = { ...b, aspecto: conVariante(b.aspecto, o.tipo, o.variante ?? null) };
    return <MiniaturaDeTipo tipo={o.tipo} bloque={conSuForma} carga={m?.carga ?? null} contexto={contexto} apagada={o.estado === "apagada"} />;
  };

  return (
    <div ref={caja} className="tablero-gal-contenido" data-paso={paso || pasoDeResumen ? "completar" : "tipos"} data-qa-geometry-capacity="owned" onKeyDown={alTeclear}>
      {resumenEnPaso && resumenes ? (
        <CompletarResumen
          key={resumenEnPaso.clave}
          opcion={resumenEnPaso}
          entrada={resumenes.entrada}
          rotulo={resumenes.rotulo}
          candidatas={completar?.candidatas ?? []}
          tope={completar?.tope ?? TOPE_DE_PREGUNTAS}
          distribucion={(v) => <MiniDistribucion tipo={v.tipo} leida={leidas[claveDeDistribucion(base, v.variable)]} />}
          alCancelar={() => setPasoDeResumen(null)}
          alAplicar={(eleccion) => {
            alCerrar();
            cambiarConContinuidad(bloque.id, () => resumenes.alAplicar(eleccion));
          }}
        />
      ) : enPaso && completar ? (
        <CompletarTipo
          key={enPaso.tipo}
          tipo={enPaso.tipo}
          faltan={enPaso.faltan ?? 1}
          yaTiene={completar.yaTiene}
          tope={completar.tope}
          candidatas={completar.candidatas}
          rotulo={completar.rotulo}
          distribucion={(v) => <MiniDistribucion tipo={v.tipo} leida={leidas[claveDeDistribucion(base, v.variable)]} />}
          alCancelar={() => setPaso(null)}
          alAplicar={(variables) => {
            alCerrar();
            cambiarConContinuidad(bloque.id, () => completar.alCompletar(enPaso.tipo, variables));
          }}
        />
      ) : (
        <>
          <div className="tablero-gal-rejilla" role="radiogroup" aria-label="Tipo de gráfico" data-qa-geometry-group={`tablero/galeria/tipos/${bloque.id}`} data-qa-geometry-contract="equal">
            {galeria.disponibles.map((o) => (
              <TarjetaDeTipo key={claveDeOpcion(o)} opcion={o} miniatura={miniatura(o)} conFoco={claveDeOpcion(o) === conFoco} alElegir={elegir} />
            ))}
          </div>
          {deResumen.length ? (
            <>
              <h3 className="tablero-gal-sub" id={idResumenes}>
                Gráficos de resumen
              </h3>
              <div className="tablero-gal-rejilla" role="radiogroup" aria-labelledby={idResumenes} data-qa-geometry-group={`tablero/galeria/resumenes/${bloque.id}`} data-qa-geometry-contract="equal">
                {deResumen.map((o) => (
                  <TarjetaDeTipo key={o.resumen} opcion={o} miniatura={<MiniaturaDeTipo tipo={o.tipo} bloque={bloque} carga={null} contexto={null} apagada={o.estado === "apagada"} />} conFoco={false} alElegir={elegir} />
                ))}
              </div>
            </>
          ) : null}
          {galeria.noDisponibles.length ? (
            <>
              <h3 className="tablero-gal-sub" id={idNoDisponibles}>
                No disponibles
              </h3>
              <div className="tablero-gal-rejilla is-apagada" role="list" aria-labelledby={idNoDisponibles} data-qa-geometry-group={`tablero/galeria/no-disponibles/${bloque.id}`} data-qa-geometry-contract="equal">
                {galeria.noDisponibles.map((o) => (
                  <TarjetaDeTipo key={claveDeOpcion(o)} opcion={o} miniatura={miniatura(o)} conFoco={false} alElegir={elegir} />
                ))}
              </div>
            </>
          ) : null}
        </>
      )}
    </div>
  );
}
