// Columna derecha de la pestaña Láminas (F6.1; dirección F6 §4.1 "Inspector"). Decisión GI4 (19-12): el panel se abre
// según lo seleccionado en la lámina. Un clic en un gráfico abre el panel de ese gráfico; un clic en el fondo (o Escape,
// o "Lámina" en su cabecera) abre el de la lámina. Ya no hay pestañas Lámina y Gráfico ni el selector Izquierda o
// Derecha: el gráfico se elige en la lámina o en la lista "Gráficos de la lámina" del panel de la lámina.
// "Cambiar lámina" (cabecera) abre "¿Qué lámina?"; "Cambiar forma" del gráfico, el catálogo de gráficos (F6.2).

import { useLayoutEffect, useRef } from "react";
import { escapeDeComboboxAbierto } from "./useSideoverModal";
import { ArrowLeft, BarChart3 } from "../../../vendor/lucide-react";
import type { GraficadorRef, Slide } from "../../../api/graficos";
import { CabeceraPanel } from "../../../components/CabeceraPanel";
import { PulsoButton } from "../../../components/PulsoButton";
import { avisoDentroDeLamina } from "./avisoEnLamina";
import { faltaEnLamina } from "./faltaLamina";
import { DatosGrafico } from "./DatosGrafico";
import { EnZona, useMesa } from "./editorGrafico/mesaEdicion";
import { ResumenDelGrafico } from "./editorGrafico/ResumenDelGrafico";
import { AvisosLamina } from "./AvisosLamina";
import { UnaLaminaSalida, vaEnUnaLamina } from "./UnaLaminaSalida";
import { PestanaLamina } from "./tarjetaLamina/PestanaLamina";
import { nombreSlot } from "./selectores/etiquetas";
import { graficadorDisplayName } from "../graficadorDisplay";
import { nombreTipo } from "../catalogoGraficos";
import { llevaFormaDeDibujo } from "./tarjetaGrafico/formaDeDibujo";
import { nombreEnCatalogo } from "./selectores/tiposGrafico";
import { conSlideMeta, leerSlideMeta } from "../slideMeta";
import { IconoTipo } from "../iconos/IconoTipo";
import { GlifoGrafico } from "../iconos/GlifoGrafico";
import { presentacionDeGrafico, ROTULO_CLASE } from "./selectores/intencionesContar";
import { SLIDE_GRAF_SLOTS, usePlanStore } from "../store";
import { useGraficosRegistry } from "../useGraficosRegistry";
import { usePlanValidator } from "../usePlanValidator";
import { estadoDeLamina, motivoDeEstado, type LaminaVisor } from "./estadoLamina";
import type { LaminaEnEstructura } from "./modeloEstructura";
import { useLaminasUi } from "./laminasStore";
import { useSeccion } from "../../../lib/navegacion/useDireccion";
import { LAMINA_RESUMEN_PUBLICO } from "./resumenPublico/modeloResumenPublico";
import { ResumenPublico } from "./resumenPublico/ResumenPublico";
import { llevaSugerencias } from "./sugerencia/modeloSugerencia";
import { SugerenciaGrafico, SugerenciaSiNo } from "./sugerencia/SugerenciaGrafico";
import { useInventarioPublicos } from "./sugerencia/useInventarioPublicos";
import "./inspectorLamina.css";
import "./panelGrafico.css";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { formatoConteo } from "../../../lib/formatoNumero";
import { toast } from "../../../components/toasterStore";
import { fichaRetirado, reemplazoDirecto } from "../retirados";
import { RanuraRetirada } from "./retirados/RanuraRetirada";
import { RasgosDelFormato } from "../formato/RasgosDelFormato";
import { useFormatoVigente } from "../formato/useFormatos";
import { nBaseDeLamina } from "./modeloMaqueta";
import { useNBaseFiltrada } from "./maqueta/useNBaseFiltrada";
import { useVariables } from "../useVariables";
import { NombreConAyuda } from "./AyudaGlobo";
import { guiaEnTexto } from "./selectores/GuiaDeUsoFilas";

/** "Barras" y sus formas de dibujo llevan en el panel el nombre que tienen en el catálogo; los demás tipos, el suyo. */
const nombreDeBarras = (tecnico: string): string | null => (llevaFormaDeDibujo(tecnico) ? nombreEnCatalogo(tecnico) : null);
const nombreEnPanel = (tecnico: string, p: { nombre: string | null; version: string | null } | null): string | null =>
  (p?.version ? p.nombre : nombreDeBarras(tecnico) ?? p?.nombre ?? null);

type Props = {
  slide: Slide;
  lamina: LaminaEnEstructura;
  /** Ranura seleccionada (1-based) desde `foco=<slide.id>:gK`. */
  ranura: number | null;
  onRanura: (ranura: number | null) => void;
  visor: LaminaVisor | null;
  onCerrar: () => void;
  /** Ya no se usa en el Inspector (C32/O3: sus textos no mandan al Editor anterior); queda por compatibilidad. */
  onIrEditorAnterior?: () => void;
  /** Abre "¿Qué lámina?" para cambiar el tipo de esta lámina. */
  onCambiarLamina: () => void;
  /** Abre "¿Qué gráfico?" para la ranura k (1-based). */
  onCambiarGrafico: (k: number) => void;
};

/** La ranura cuyo gráfico se edita, o null si lo seleccionado es la lámina. */
export function ranuraEditada(cuantas: number, ranura: number | null, seccion: string): number | null {
  return ranura !== null && ranura >= 1 && ranura <= cuantas && seccion !== "contenido" && seccion !== "composicion" ? ranura : null;
}

export function InspectorLamina({
  slide, lamina, ranura, onRanura, visor, onCerrar, onCambiarLamina, onCambiarGrafico,
}: Props) {
  const seccionGuardada = useLaminasUi((s) => s.seccionInspector);
  const setSeccion = useLaminasUi((s) => s.setSeccionInspector);
  const { slidesById } = useGraficosRegistry();
  const slots = SLIDE_GRAF_SLOTS[slide.tipo] ?? [];
  const conGraficos = slots.length > 0;
  // GI4: el panel del gráfico sólo con un gráfico seleccionado; "contenido" (un clic en un texto o en el fondo) manda la
  // lámina aunque la dirección siga nombrando la ranura.
  const activo = ranuraEditada(slots.length, ranura, seccionGuardada);
  const mesa = useMesa();
  const { issues } = usePlanValidator();
  // Dentro de la lámina, sin repetir "Lámina N · “título”" ni el mismo aviso dos veces (U4 de CCSS: cuatro casi iguales).
  // H12: dentro de la lámina, sin su rótulo "Lámina N · “…”" ni punto medio (avisoEnLamina.ts).
  const avisos = [...new Set([...issues.filter((i) => i.slideId === slide.id).map((i) => i.detalle ?? i.message), ...(visor?.avisos ?? [])].map(avisoDentroDeLamina))];

  // R9-15: al cambiar de lámina o de lo seleccionado el cuerpo vuelve arriba; conservaba el desplazamiento anterior y lo
  // nuevo se abría a media altura, sin su primer grupo a la vista.
  const cuerpoRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (cuerpoRef.current) cuerpoRef.current.scrollTop = 0;
  }, [slide.id, activo]);

  // UX 20-12: el cambio de lo seleccionado se lee también por la dirección del gesto: el gráfico entra desde la derecha
  // (se baja un nivel) y la lámina desde la izquierda (se vuelve). Y el foco sigue al panel cuando el paso se dio con
  // sus propios botones ("Ajustar" o "Lámina"): va al título del gráfico, o de vuelta al "Ajustar" del mismo gráfico.
  const anteriorRef = useRef<number | null>(activo);
  const pasoDesdePanel = useRef(false);
  const direccion = anteriorRef.current === activo ? "igual" : activo === null ? "atras" : anteriorRef.current === null ? "adelante" : "igual";
  useLayoutEffect(() => {
    const anterior = anteriorRef.current;
    anteriorRef.current = activo;
    // "Volver a la lámina" se desmonta con la mesa de edición y deja el foco en la nada: también se repone.
    const perdido = activo === null && document.activeElement === document.body;
    if (!(pasoDesdePanel.current || perdido) || anterior === activo) return;
    pasoDesdePanel.current = false;
    const raiz = document.getElementById("pulso-f6-inspector");
    const destino = activo !== null
      ? raiz?.querySelector<HTMLElement>("#pulso-f6-inspector-titulo") ?? document.querySelector<HTMLElement>("[data-volver-a-la-lamina]")
      : raiz?.querySelector<HTMLElement>(`[data-ajustar-ranura="${anterior}"]`);
    if (!destino) return;
    if (activo !== null && !destino.matches("button")) destino.setAttribute("tabindex", "-1");
    destino.focus({ preventScroll: true });
  }, [activo]);

  const verLamina = () => { pasoDesdePanel.current = true; setSeccion("contenido"); onRanura(null); };
  const verGrafico = (k: number) => { pasoDesdePanel.current = true; setSeccion("graficos"); onRanura(k); };
  const lugar = activo !== null && slots.length > 1 ? nombreSlot(slots[activo - 1], slidesById[slide.tipo], slide) : null;
  const tituloLamina = `Lámina ${lamina.posicion}: ${lamina.titulo}`;

  return (
    <aside id="pulso-f6-inspector" className="pulso-f6-inspector" aria-label={activo !== null ? "Ajustes del gráfico" : "Ajustes de la lámina"}
      data-panel-de={activo !== null ? "grafico" : "lamina"}
      // UX 20-12: Escape dentro del panel de un gráfico vuelve al de su lámina (como "Lámina"). Una lista abierta dentro
      // del panel atiende su propio Escape; con el panel superpuesto (1024) lo resuelve useSideoverModal antes.
      onKeyDown={(e) => {
        if (e.key !== "Escape" || activo === null || e.defaultPrevented || escapeDeComboboxAbierto(e.target)) return;
        e.preventDefault();
        verLamina();
      }}>
      {/* G4 (hallazgo 17): el título es el de la lámina (o, sin él, el nombre de su tipo), como en la Estructura.
          Acabado W2-A: la cabecera de toda superficie con X es CabeceraPanel; la X cierra el panel y devuelve el foco a
          "Ajustes" (useSideoverModal). GI4: con un gráfico seleccionado la cabecera es la del gráfico, con la lámina
          como antetítulo y "Lámina" para volver a sus ajustes. */}
      {activo !== null && mesa ? null : activo !== null ? (
        <CabeceraPanel
          className="pulso-f6-inspector-cabecera"
          tituloId="pulso-f6-inspector-titulo"
          antetitulo={tituloLamina}
          titulo={lugar ? `Gráfico de ${lugarConArticulo(lugar)}` : "Gráfico"}
          icono={<BarChart3 size={16} aria-hidden="true" />}
          acciones={(
            <PulsoButton variant="secondary" size="sm" className="pulso-f6-inspector-cambiar" data-volver-lamina="" onClick={verLamina}
              aria-label={`Ver los ajustes de la lámina ${lamina.posicion}`}>
              <ArrowLeft size={14} aria-hidden="true" />
              Lámina
            </PulsoButton>
          )}
          onCerrar={onCerrar}
          etiquetaCerrar="Cerrar ajustes"
        />
      ) : (
        <CabeceraPanel
          className="pulso-f6-inspector-cabecera"
          tituloId="pulso-f6-inspector-titulo"
          antetitulo={`Lámina ${lamina.posicion}`}
          titulo={lamina.titulo}
          data-titulo-mayusculas={tituloEnMayusculas(lamina.titulo) ? "" : undefined}
          subtitulo={subtituloLamina(conGraficos, lamina.titulo, lamina.antetituloHeredado)}
          icono={<IconoTipo clase="lamina" tipo={slide.tipo} size={16} />}
          acciones={(
            <PulsoButton variant="secondary" size="sm" className="pulso-f6-inspector-cambiar" onClick={onCambiarLamina}
              aria-label={`Cambiar el tipo de la lámina ${lamina.posicion}`}>
              Cambiar lámina
            </PulsoButton>
          )}
          onCerrar={onCerrar}
          etiquetaCerrar="Cerrar ajustes"
        />
      )}

      {/* H4: los avisos, plegados en un chip que se despliega. */}
      <EnZona zona="avisos"><AvisosLamina avisos={avisos} /></EnZona>

      <div
        ref={cuerpoRef}
        className="pulso-f6-inspector-cuerpo"
        // R8-5 (C1): el cuerpo del inspector es el grupo de sus grupos fijos (Datos, Forma, Detalle, Lo heredado; o los de
        // la lámina): secciones independientes que crecen con lo suyo. Cada grupo declara además su cuerpo (f6-grupo-cuerpo).
        data-qa-geometry-group="graficos/f6-inspector-cuerpo"
        data-qa-geometry-contract="intrinsic"
        tabIndex={0}
        // La animación de entrada se repite al pasar de la lámina a un gráfico y de un gráfico a otro (inspectorLamina.css).
        key={activo === null ? "lamina" : `grafico-${activo}`}
        data-direccion={direccion}
      >
        {activo === null && (
          <PestanaLamina slide={slide} lamina={lamina} ranura={ranura}
            graficos={slide.tipo === LAMINA_RESUMEN_PUBLICO ? <ResumenPublico slide={slide} onElegir={verGrafico} onCambiarGrafico={onCambiarGrafico} />
              : conGraficos ? <GraficosDeLaLamina slide={slide} slots={slots} onElegir={verGrafico} onCambiarGrafico={onCambiarGrafico} /> : null} />
        )}
        {activo !== null && (
          <>
            <SalidaDelGrafico slide={slide} visor={visor} />
            <PanelGrafico slide={slide} slot={slots[activo - 1]} k={activo} lugar={lugar} onCambiarGrafico={onCambiarGrafico} />
          </>
        )}
      </div>
    </aside>
  );
}

/** "izquierda" → "la izquierda"; "arriba" → "arriba"; los demás lugares con su artículo. */
/** Bajo el título de la lámina: su capítulo cuando lleva gráficos, sin repetirlo si se llama igual que la lámina. */
export function subtituloLamina(conGraficos: boolean, titulo: string, capitulo: string | null | undefined): string | undefined {
  // En las láminas de estructura su papel ya lo dice Reparto, justo debajo ("Apertura de un capítulo; no lleva
  // gráficos."): repetirlo en la cabecera era la misma frase dos veces.
  if (!conGraficos) return undefined;
  if (!capitulo) return "Sin capítulo";
  return capitulo.trim().toLowerCase() === titulo.trim().toLowerCase() ? undefined : `Capítulo: ${capitulo}`;
}

export function lugarConArticulo(lugar: string): string {
  const l = lugar.toLocaleLowerCase("es");
  if (/^(arriba|abajo)\b/.test(l)) return l;
  return /^(izquierda|derecha|parte)/.test(l) ? `la ${l}` : l;
}

/**
 * G4 (pulido): el título se muestra tal como lo escribió el estudio; si viene todo en mayúsculas, la cabecera lo pinta en
 * una tipografía más liviana (inspectorLamina.css) para que no grite. No se transforma el texto.
 */
export function tituloEnMayusculas(t: string): boolean {
  return /\p{L}/u.test(t) && t === t.toLocaleUpperCase("es") && t !== t.toLocaleLowerCase("es");
}

/**
 * GI4: la lista de los gráficos de la lámina, en el panel de la lámina (grupo Reparto). Un clic abre el panel de ese
 * gráfico, como un clic sobre él en la lámina; una ranura vacía va directo al catálogo.
 */
function GraficosDeLaLamina({ slide, slots, onElegir, onCambiarGrafico }: {
  slide: Slide;
  slots: string[];
  onElegir: (k: number) => void;
  onCambiarGrafico: (k: number) => void;
}) {
  const { registry, graficadoresById, slidesById } = useGraficosRegistry();
  const payload = slide.payload as Record<string, unknown>;
  // Láminas de perfil: bajo cada gráfico, el que se sugiere para su pregunta. Nada cambia sin Aplicar.
  const sugiere = llevaSugerencias(slide.tipo);
  const inventario = useInventarioPublicos(sugiere, useVariables().scope);
  return (
    <div className="pulso-f6-graficos-lamina" role="group" aria-label="Gráficos de la lámina"
      data-qa-geometry-group="graficos/f6-graficos-lamina" data-qa-geometry-contract="intrinsic">
      <span className="pulso-f6-dato-rotulo">Gráficos de la lámina</span>
      <ul className="pulso-f6-graficos-lista">
        {slots.map((slot, i) => {
          const k = i + 1;
          const v = payload[slot] as GraficadorRef | undefined;
          const tecnico = v?.graficador ?? "";
          const retirado = tecnico ? fichaRetirado(tecnico, registry) : null;
          const nombre = retirado ? retirado.titulo_humano
            : tecnico ? nombreEnPanel(tecnico, presentacionDeGrafico(tecnico, (v?.args ?? {}) as Record<string, unknown>)) ?? graficadorDisplayName(tecnico, graficadoresById[tecnico]) : "Sin gráfico";
          const lugarSlot = slots.length > 1 ? nombreSlot(slot, slidesById[slide.tipo], slide) : "Gráfico";
          return (
            <li key={slot} className="pulso-f6-graficos-item">
              <span className="pulso-f6-ranura-miniatura" aria-hidden="true">{tecnico ? <GlifoGrafico tipo={tecnico} /> : <BarChart3 size={16} />}</span>
              <span className="pulso-f6-ranura-texto">
                <strong>{lugarSlot}</strong>
                <span className="pulso-f6-ranura-clase">{nombre}</span>
              </span>
              <PulsoButton variant="secondary" size="sm" data-ajustar-ranura={k} onClick={() => (tecnico ? onElegir(k) : onCambiarGrafico(k))}
                aria-label={tecnico ? `Ajustar el gráfico ${lugarSlot.toLowerCase()}` : `Elegir el gráfico ${lugarSlot.toLowerCase()}`}>
                {tecnico ? "Ajustar" : "Elegir"}
              </PulsoButton>
              {sugiere && <SugerenciaGrafico slide={slide} slot={slot} inventario={inventario} />}
            </li>
          );
        })}
      </ul>
      {sugiere && <SugerenciaSiNo slide={slide} />}
    </div>
  );
}

/** El panel de un gráfico: la forma va como cabeza del grupo Forma; lo heredado, al pie (DatosGrafico). */
function PanelGrafico({ slide, slot, k, lugar, onCambiarGrafico }: {
  slide: Slide;
  slot: string;
  k: number;
  lugar: string | null;
  onCambiarGrafico: (k: number) => void;
}) {
  const { registry, graficadoresById } = useGraficosRegistry();
  const formato = useFormatoVigente();
  const mesa = useMesa();
  const { variables } = useVariables();
  const nFiltrada = useNBaseFiltrada(slide);   // la lámina de un servicio: su base es la del filtro, no la tabla entera
  const nBase = nBaseDeLamina(slide, variables, nFiltrada);
  const setSlot = usePlanStore((s) => s.setSlot);
  const undo = usePlanStore((s) => s.undo);
  const { irA } = useSeccion("procesamiento");
  // R11-3: tras "Cambiar por …" la nota del retirado se desmonta; el foco vuelve al "Cambiar forma" del mismo gráfico.
  const cambiarRef = useRef<HTMLButtonElement | null>(null);
  const payload = slide.payload as Record<string, unknown>;
  const valor = payload[slot] as GraficadorRef | undefined;
  const tecnico = valor?.graficador ?? "";
  // ADR 0137: un tipo retirado se nombra con su ficha y no abre sus datos.
  const retirado = tecnico ? fichaRetirado(tecnico, registry) : null;
  // ADR 0135 §1: el panel dice la clase de lo que hay en la ranura y lo nombra como su ficha del catálogo.
  const presentacion = tecnico && !retirado ? presentacionDeGrafico(tecnico, (valor?.args ?? {}) as Record<string, unknown>) : null;
  const nombre = retirado ? retirado.titulo_humano
    : tecnico ? nombreEnPanel(tecnico, presentacion) ?? graficadorDisplayName(tecnico, graficadoresById[tecnico]) : "Sin gráfico";
  const guia = retirado ? "" : guiaEnTexto(graficadoresById[tecnico]?.guia);
  const rotulo = lugar ? `gráfico de ${lugarConArticulo(lugar)}` : "gráfico";

  // En la mesa de edición el tipo encabeza el panel, sobre sus pestañas.
  const cabezaForma = mesa ? (
    <EnZona zona="tipo">
      {tecnico && <span className="pulso-mesa-tipo-miniatura" aria-hidden="true"><GlifoGrafico tipo={tecnico} /></span>}
      <span className="pulso-mesa-tipo-texto">
        <strong><NombreConAyuda nombre={presentacion?.version ? nombreDeBarras(tecnico) ?? nombreTipo(tecnico) : nombre} rotulo={nombre} detalle={guia} /></strong>
        <ResumenDelGrafico slideId={slide.id} slot={slot} version={presentacion?.version ?? null} />
      </span>
      <PulsoButton ref={cambiarRef} variant="secondary" size="sm" className="pulso-mesa-tipo-cambiar" data-qa="forma-del-grafico" aria-haspopup="dialog"
        aria-label={`Cambiar el tipo del ${rotulo}`} onClick={() => onCambiarGrafico(k)}>
        {tecnico ? "Cambiar" : "Elegir"}
      </PulsoButton>
    </EnZona>
  ) : (
    <div className="pulso-f6-ranura-fila pulso-f6-forma-cabeza" data-qa="forma-del-grafico">
      <div className="pulso-f6-ranura-cabeza">
        {tecnico && <span className="pulso-f6-ranura-miniatura"><GlifoGrafico tipo={tecnico} /></span>}
        <span className="pulso-f6-ranura-texto">
          <strong><NombreConAyuda nombre={nombre} rotulo={nombre} detalle={guia} /></strong>
          {/* En el panel de un gráfico, "Gráfico" no dice nada nuevo: la clase solo se nombra cuando es otra (una lámina). */}
          {presentacion && presentacion.clase !== "grafico" && (
            <span className="pulso-f6-ranura-clase" data-clase-tarjeta={presentacion.clase}>{ROTULO_CLASE[presentacion.clase]}</span>
          )}
        </span>
      </div>
      <PulsoButton
        ref={cambiarRef}
        variant="secondary"
        size="sm"
        className="pulso-f6-ranura-cambiar"
        aria-label={`${tecnico ? "Cambiar la forma" : "Elegir la forma"} del ${rotulo}`}
        onClick={() => onCambiarGrafico(k)}
      >
        {tecnico ? "Cambiar forma" : "Elegir forma"}
      </PulsoButton>
    </div>
  );

  if (!tecnico) {
    return (
      <div className="pulso-f6-pila" data-qa-geometry-group="graficos/f6-graficos" data-qa-geometry-contract="intrinsic">
        {/* UX 20-12: la ranura vacía es un solo estado con su única acción (antes, "Sin gráfico" con "Elegir forma" y
            debajo "Falta el gráfico": dos piezas para decir lo mismo). */}
        <EstadoVacio icono={<BarChart3 size={16} aria-hidden="true" />} titulo="Este lugar de la lámina no tiene gráfico"
          accion={(
            <PulsoButton ref={cambiarRef} variant="primary" size="sm" aria-label={`Elegir el ${rotulo}`} onClick={() => onCambiarGrafico(k)}>
              Elegir gráfico
            </PulsoButton>
          )} />
      </div>
    );
  }
  if (retirado || !valor) {
    return (
      <div className="pulso-f6-pila" data-qa-geometry-group="graficos/f6-graficos" data-qa-geometry-contract="intrinsic">
        {cabezaForma}
        {retirado && (
          <RanuraRetirada id={`${slide.id}-${slot}-retirado`} ficha={retirado} reemplazo={reemplazoDirecto(retirado, graficadoresById)}
            onCambiarPor={(graficador) => {
              // Cambiar descarta los args del tipo retirado (ADR 0137): el nuevo empieza en blanco.
              setSlot(slide.id, slot, { graficador, args: {} });
              window.requestAnimationFrame(() => cambiarRef.current?.focus());
              toast.exito(`${rotulo.charAt(0).toUpperCase()}${rotulo.slice(1)}: ${graficadorDisplayName(graficador, graficadoresById[graficador])}`, {
                detalle: `Reemplaza a "${retirado.titulo_humano}"; sus datos no pasan al nuevo tipo.`,
                accion: { label: "Deshacer", onSelect: () => undo() },
              });
            }} />
        )}
      </div>
    );
  }
  return (
    <DatosGrafico slideId={slide.id} slot={slot} valor={valor} forma={cabezaForma}
      // Revamp del formato (escena 4): cómo dibuja el formato vigente este gráfico, en cuatro rasgos; ahora en Lo heredado.
      rasgos={<RasgosDelFormato f={formato} n={nBase !== null ? formatoConteo(nBase) : null} graficador={tecnico}
        decimalesPropios={[valor.args?.decimales, (valor.args?.overrides as Record<string, unknown> | undefined)?.decimales].some((d) => d !== undefined && d !== null)
          || !!graficadoresById[tecnico]?.args?.some((a) => a.name === "decimales")} />}
      onIrInforme={() => irA("pestana", "reglas")}
      onIrFormato={() => irA("pestana", "identidad")} />
  );
}

/**
 * Sólo cuando el gráfico NO sale editable: dice por qué y, si fue una elección guardada en un plan viejo
 * (`meta.motor_nativo = FALSE`), ofrece volver al editable. Ya no se ofrece pasar a imagen (G14: "el motor ya lo hace mejor").
 */
function SalidaDelGrafico({ slide, visor }: { slide: Slide; visor: LaminaVisor | null }) {
  const updatePayload = usePlanStore((s) => s.updateSlidePayload);
  const apagado = leerSlideMeta(slide).motor_nativo === false;
  const { graficadoresById } = useGraficosRegistry();
  // Q4-2: mientras falte un dato obligatorio (la pregunta que divide, los grupos) no se sabe cómo sale.
  const estado = visor && !faltaEnLamina(slide, graficadoresById) ? estadoDeLamina(visor) : null;
  const partida = !!(estado && visor && visor.partes.length > 1);
  // Varios gráficos que no caben juntos: sale partida y el analista puede dejarla en una (UnaLaminaSalida).
  const varios = (SLIDE_GRAF_SLOTS[slide.tipo]?.length ?? 0) >= 2;
  const unaLamina = vaEnUnaLamina(slide, partida);
  if (!apagado && estado !== "ruta_anterior" && !partida && !(varios && unaLamina)) return null;
  return (
    <div className="pulso-f6-pila" data-qa-geometry-group="graficos/f6-salida" data-qa-geometry-contract="intrinsic">
      {(estado === "ruta_anterior" || apagado) && (
        <div className="pulso-f6-tarjeta is-ruta">
          <div>
            <strong>Sale como imagen</strong>
            <p>{motivoDeEstado(estado ?? "ruta_anterior", apagado, (visor?.avisos.length ?? 0) > 0)}</p>
            {apagado && (
              <PulsoButton variant="secondary" size="sm"
                onClick={() => updatePayload(slide.id, { meta: conSlideMeta(slide, { motor_nativo: undefined }).payload.meta })}>
                Volver a editable
              </PulsoButton>
            )}
          </div>
        </div>
      )}
      {estado && visor && visor.partes.length > 1 && (
        <p className="pulso-f6-ayuda-texto">
          Sale en {formatoConteo(visor.partes.length)} láminas: {visor.partes.map((p) => `${p.indice}${p.continuacion ? " (cont.)" : ""}`).join(", ")}.
        </p>
      )}
      {varios && (partida || unaLamina) && <UnaLaminaSalida slide={slide} partida={partida} />}
    </div>
  );
}
