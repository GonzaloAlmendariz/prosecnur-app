// Elegir categorías de la pregunta en lugar de escribir códigos (pedido de Gonzalo, 2026-10-15: «no le puedes pedir al
// analista que escriba en comas y en códigos; le tienes que mostrar las categorías una vez que escoja la variable»).
// Sirve a Excluir respuestas, Corte y Excluir grupos. Las categorías salen de /api/graficos/categorias
// (`useCategoriasGrafico`, el mismo de Orden). Sin pregunta se pide elegirla; el campo de texto de códigos queda sólo
// para la pregunta sin lista (oleada I2, ítem 1): con error se dice y se ofrece reintentar.
//
// Para excluir (25-12), las categorías van en lista: interruptor, rótulo, barra y cifra. Para elegir, en fichas.
//
// Oleada I2 del inspector: quien lo monta puede dar la cifra de cada ficha (`cifraDe`), una línea de estado junto al
// resumen (`estado`, «Base 412 → 380») y otra debajo con el efecto de la ficha bajo el cursor o el foco (`efecto`, que
// sigue a `onSondear`).

import type { ReactNode } from "react";
import { AlertTriangle, RefreshCw } from "../../../vendor/lucide-react";
import { codigosATexto, textoACodigos } from "./argsDatosGrafico";
import { useCategoriasGrafico } from "./useCategoriasGrafico";
import { rotuloVisible } from "./rotuloCortoDeLista";
import { useRotulosCortos } from "./useRotulosCortos";
import { formatoConteo } from "../../../lib/formatoNumero";
import { fichaBloqueada, largosDeBarra, marcadas, RESPUESTA, resumenFichas, trasPulsar, type Sustantivo } from "./modeloSelectorCategorias";
import { ChipSeleccion } from "../../../components/ChipSeleccion";
import { PulsoButton } from "../../../components/PulsoButton";
import { InterruptorDeFila } from "./InterruptorDeFila";
import "./respuestasEnLista.css";

type Props = {
  id: string;
  etiqueta: ReactNode;
  /** Pregunta calificada (`base$var`); vacía si aún no se eligió. */
  variable: string;
  scope: "active" | "consolidated";
  graficador: string;
  valor: unknown;
  /** «excluir»: lo marcado se quita del gráfico. «elegir»: lo marcado es lo que cuenta (el corte). «una»: como
   *  «elegir», pero sólo una (la respuesta que cuenta un hallazgo); marcar otra cambia la elegida. */
  modo: "excluir" | "elegir" | "una";
  /** El valor son etiquetas de respuesta, no códigos (`fila` de un hallazgo). Una etiqueta que la pregunta no tiene se
   *  conserva y se nombra. */
  porEtiqueta?: boolean;
  /** «elegir» donde guardar nada significa todos («Niveles que se muestran», H9): arranca con todas marcadas y quitar
   *  una ficha la saca (modeloSelectorCategorias.ts). */
  vacioEsTodos?: boolean;
  /** Con qué sustantivo concuerda el resumen («Ningún nivel elegido»); por defecto, «respuesta». */
  sustantivo?: Sustantivo;
  /** Emite la lista de códigos en el formato que espera el arg (lista o cadena unida por comas). */
  onCambio: (codigos: string[]) => void;
  nota: ReactNode;
  textoRespaldo: ReactNode;
  /** La cifra que lleva cada ficha en lugar de su n (el % de la lámina), o null para dejar el n. */
  cifraDe?: (codigo: string, etiqueta: string, n: number) => { texto: string; vigente: boolean } | null;
  /** La ficha bajo el cursor o con el foco (su clave), o null al salir. */
  onSondear?: (clave: string | null) => void;
  /** Estado junto al resumen. */
  estado?: ReactNode;
  /** Estado bajo las fichas (el efecto de la sondeada). */
  efecto?: ReactNode;
  /** Los filtros de la lámina como texto (`filtrosDeLaLamina`): la cifra de cada ficha sale sobre la base de la lámina. */
  filtros?: string;
  /** Las respuestas valen para varias preguntas: el conteo de la primera no es el del gráfico, y no se dice. */
  variasPreguntas?: boolean;
};

/** R7-12: una categoría sin casos lo dice así, no con un «0» suelto junto a otras cifras. */
export const SIN_CASOS = "0 casos";
const textoCasos = (n: number) => `${formatoConteo(n)} ${n === 1 ? "caso" : "casos"}`;

export function SelectorCategorias({
  id, etiqueta, variable, scope, graficador, valor, modo, porEtiqueta = false, vacioEsTodos = false, sustantivo = RESPUESTA, onCambio, nota, textoRespaldo,
  cifraDe, onSondear, estado: estadoCifra, efecto, filtros = "", variasPreguntas = false,
}: Props) {
  const estado = useCategoriasGrafico(variable, scope, graficador, filtros);
  // U14: con el rótulo corto del estudio la ficha dice lo que dirá la lámina; el completo queda en el title.
  const cortos = useRotulosCortos();
  // Una etiqueta puede llevar comas («Sí, siempre»): por etiqueta no se parte el texto.
  // Un código también puede llevarlas ("Letras, Artes y Diseño"): en una lista, el que ya es un código no se parte.
  const codigos = new Set(estado.fase === "lista" ? estado.datos.categorias.map((c) => c.codigo) : []);
  const elegidos = new Set(porEtiqueta
    ? (Array.isArray(valor) ? valor : [valor]).map((v) => (typeof v === "string" || typeof v === "number" ? String(v) : "")).filter(Boolean)
    : Array.isArray(valor) ? valor.flatMap((v) => (codigos.has(String(v)) ? [String(v)] : textoACodigos(String(v)))) : textoACodigos(codigosATexto(valor)));
  if (!variable) {
    return (
      <div className="pulso-f6-dato is-apilado">
        {etiqueta}
        <span className="pulso-f6-dato-ayuda">{modo === "excluir" ? "Sin pregunta: no hay categorías que excluir." : "Sin pregunta: no hay categorías que elegir."}</span>
      </div>
    );
  }
  if (estado.fase === "cargando") {
    return <div className="pulso-f6-dato is-apilado">{etiqueta}<span className="pulso-f6-dato-ayuda" role="status">Leyendo las categorías de la pregunta</span></div>;
  }
  if (estado.fase === "error") {
    return (
      <div className="pulso-f6-dato is-apilado">
        {etiqueta}
        <span className="pulso-f6-orden-estado is-error" role="alert">
          <AlertTriangle size={13} aria-hidden="true" />
          <span>No se pudieron leer las categorías: {estado.mensaje}</span>
          <PulsoButton variant="secondary" size="sm" onClick={estado.reintentar}>
            <RefreshCw size={12} aria-hidden="true" /> Reintentar
          </PulsoButton>
        </span>
      </div>
    );
  }
  if (estado.fase !== "lista" || !estado.datos.categorias.length) return <>{textoRespaldo}</>;
  // Un ordenamiento guarda todos los lugares en una celda: sus opciones no tienen un conteo propio y la cifra no se dice.
  const conCasos = estado.datos.tipo !== "rank" && !variasPreguntas;
  const cats = estado.datos.categorias.map((c) => (conCasos ? c : { ...c, n: Number.NaN }));
  const claveDe = (c: (typeof cats)[number]) => (porEtiqueta ? c.etiqueta || c.codigo : c.codigo);
  const claves = cats.map(claveDe);
  const todos = vacioEsTodos && modo === "elegir";
  const visibles = marcadas(elegidos, claves, todos);
  const alternar = (clave: string) => {
    if (fichaBloqueada(clave, visibles, todos)) return;
    onCambio(trasPulsar(clave, elegidos, claves, modo, todos));
  };
  const n = cats.filter((c) => elegidos.has(claveDe(c))).length;
  const ajenas = porEtiqueta ? [...elegidos].filter((e) => !cats.some((c) => claveDe(c) === e)) : [];
  const resumen = resumenFichas(n, cats.length, modo, sustantivo, todos);
  const filas = cats.map((c) => {
    const activo = visibles.has(claveDe(c));
    const bloqueada = fichaBloqueada(claveDe(c), visibles, todos);
    const r = rotuloVisible(cortos, c.etiqueta || c.codigo);
    const detalle = `Código ${c.codigo}${Number.isFinite(c.n) ? `, ${c.n} casos` : ""}${bloqueada ? `. Al menos ${sustantivo.femenino ? "una" : "uno"} queda` : ""}`;
    return { c, activo, bloqueada, rotulo: r.texto, title: r.completo ? `${r.completo}. ${detalle}` : detalle, cifra: cifraDe?.(c.codigo, c.etiqueta, c.n) ?? null };
  });
  const largos = modo === "excluir" ? largosDeBarra(filas.map((f) => ({ fuera: f.activo, n: f.c.n, cifra: f.cifra?.texto ?? null }))) : [];
  return (
    <div className="pulso-f6-dato is-apilado">
      <span className="pulso-f6-cats-cabeza">{etiqueta}<span className="pulso-f6-cats-resumen">{resumen}{estadoCifra}</span></span>
      <div id={id} className={`pulso-f6-cats is-${modo === "una" ? "elegir" : modo}`} role="group"
        data-qa-geometry-group="graficos/f6-cats" data-qa-geometry-contract="intrinsic"
        onMouseLeave={onSondear ? () => onSondear(null) : undefined}
        onBlur={onSondear ? (e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) onSondear(null); } : undefined}>
        {filas.map(({ c, activo, bloqueada, rotulo, title, cifra }, i) => {
          const sondear = onSondear ? () => onSondear(claveDe(c)) : undefined;
          const cola = cifra ? cifra.texto : Number.isFinite(c.n) ? (c.n === 0 ? SIN_CASOS : modo === "excluir" ? textoCasos(c.n) : formatoConteo(c.n)) : null;
          // Lo que se quita del gráfico se ve en lista: el interruptor encendido es lo que sale, con su cifra y su barra.
          if (modo === "excluir") return (
            <button key={c.codigo} type="button" role="switch" aria-checked={!activo} className={`pulso-lr-fila${c.residual ? " is-residual" : ""}`}
              title={title} onClick={() => alternar(claveDe(c))} onMouseEnter={sondear} onFocus={sondear}>
              <InterruptorDeFila />
              <span className="pulso-lr-rotulo">{rotulo}</span>{" "}
              {cola !== null && <span className="pulso-lr-pista" aria-hidden="true"><span style={{ width: `${largos[i]}%` }} /></span>}
              {cola !== null && <span className={`pulso-lr-cifra${cifra && !cifra.vigente ? " is-anterior" : ""}`} data-qa={cifra ? "cifra-ficha" : undefined}>{cola}</span>}
            </button>
          );
          return (
            // W3: la ficha es ChipSeleccion del kit (cifra o n en la cola, discontinua si es residual, bloqueada pero
            // enfocable si es la última que queda, rótulo que parte línea).
            <ChipSeleccion key={c.codigo} etiqueta={rotulo} activo={activo} onAlternar={() => alternar(claveDe(c))}
              residual={c.residual} bloqueado={bloqueada} envuelve onMouseEnter={sondear} onFocus={sondear} title={title}
              cifra={cola ?? undefined} cifraAnterior={cifra ? !cifra.vigente : false} cifraQa={cifra ? "cifra-ficha" : undefined} />
          );
        })}
      </div>
      {efecto}
      {ajenas.length > 0 && (
        <span className="pulso-f6-dato-ayuda is-aviso" role="note">
          {ajenas.map((e) => `"${e}"`).join(", ")} no {ajenas.length === 1 ? "está" : "están"} entre las respuestas de la pregunta; se conserva.
        </span>
      )}
      {nota}
    </div>
  );
}
