/**
 * Un elemento de la capa de presentación en el grupo Elementos (contrato de escenas, 1.5; prototipo aprobado,
 * `armar.js`, `grupoElementos`): cifra destacada (de una opción o una agrupación declarada, en número o
 * pictograma), anotación anclada por código, cita con autor, imagen de los logos del tablero y forma. Cada uno se
 * quita con su botón; el que se eligió en el escenario va marcado.
 */

import type { ReactNode } from "react";

import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoField, PulsoFieldRow } from "../../../../components/PulsoField";
import { PulsoSelect } from "../../../../components/PulsoSelect";
import { ArrowUpRight, Hash, Image, MessageSquare, Quote, X, type LucideIcon } from "../../../../vendor/lucide-react";
import { rotuloDeItem } from "../bloques/FilaCifras";
import { Segmentado } from "../editor/controles/Segmentado";
import { CampoDeTexto } from "../editor/inspector/CampoDeTexto";
import { claveDeEntrada } from "../escenas/entradas";
import { useRecorridosStore } from "../estado/useRecorridosStore";
import { rotulosDelBloque } from "../modelo/bases";
import { FIGURAS, type Figura } from "../modelo/composiciones";
import { cambiarElemento, quitarElemento, type ParcheDeElemento } from "../modelo/operacionesDeEscenas";
import { TIPOS_ANOTACION, type ElementoDeEscena, type TipoAnotacion } from "../modelo/tipos";
import { useArmado } from "./armado";
import { CampoLargo } from "./CampoLargo";
import { useContextoDeRecorridos } from "./contextoDeRecorridos";
import { agrupacionesDelBloque, opcionesDeCifra, opcionesDelResultado } from "./modeloDelArmado";
import { cargaEn } from "../escenas/EscenaDibujada";

export const NOMBRES_DE_ELEMENTO: Readonly<Record<ElementoDeEscena["tipo"], string>> = {
  cifra: "Cifra destacada",
  anotacion: "Anotación",
  cita: "Cita",
  imagen: "Imagen",
  forma: "Forma",
};
export const ICONOS_DE_ELEMENTO: Readonly<Record<ElementoDeEscena["tipo"], LucideIcon>> = { cifra: Hash, anotacion: MessageSquare, cita: Quote, imagen: Image, forma: ArrowUpRight };
const NOMBRES_DE_ESTILO: Readonly<Record<TipoAnotacion, string>> = { llamada: "Llamada", corchete: "Corchete", referencia: "Línea de referencia" };
const NOMBRES_DE_FIGURA: Readonly<Record<Figura, string>> = { rectangulo: "Rectángulo", elipse: "Elipse", linea: "Línea", flecha: "Flecha" };
const PRINCIPAL = "__principal";

export function ElementoDelPanel({ elemento: el, nombreDe }: { elemento: ElementoDeEscena; nombreDe: (id: string) => string }) {
  const a = useArmado();
  const c = useContextoDeRecorridos();
  const elegido = useRecorridosStore((s) => s.eleccion?.paso === a.paso.id && s.eleccion.tipo === "elemento" && s.eleccion.clave === el.id);
  const cambiar = (parche: ParcheDeElemento) => a.editar((e) => cambiarElemento(e, el.id, parche));
  const Icono = ICONOS_DE_ELEMENTO[el.tipo];
  const comparacion = a.escena.composicion === "comparacion";
  const conColumna = a.escena.composicion === "uno-texto";
  const entradas = a.resuelta.entradas.filter((x) => x.original?.consulta);
  const opcionDeEntrada = (x: (typeof entradas)[number]) => ({
    value: x.clave,
    label: `${nombreDe(x.entrada.bloque)}${comparacion ? (x.entrada.lado === "b" ? " (derecha)" : " (izquierda)") : ""}`,
  });
  const lugar = conColumna && (el.tipo === "cifra" || el.tipo === "cita") ? (
    <PulsoField label="Lugar" group>
      <Segmentado valor={el.lugar ?? "texto"} opciones={[["texto", "Junto al gráfico"], ["franja", "Al pie"]] as const} alCambiar={(v) => cambiar({ lugar: v === "texto" ? null : v })} etiqueta="Lugar del elemento" />
    </PulsoField>
  ) : null;

  let cuerpo: ReactNode = null;
  let resumen = "";
  if (el.tipo === "cifra") {
    const x = a.resuelta.entradas.find((y) => y.entrada.bloque === el.bloque && (!comparacion || y.entrada.lado === el.lado));
    const original = x?.original ?? null;
    const variable = original?.consulta?.variables.length === 1 ? original.consulta.variables[0] : null;
    // Las opciones con el rótulo del resultado publicado (el que dibuja la escena); sin él todavía, las de la fuente.
    const resuelta = a.resuelta.cifras.find((y) => y.elemento.id === el.id);
    const carga = resuelta ? cargaEn(a.cargas.porGrupo, resuelta.carga) : null;
    const delResultado = carga && carga.estado === "listo" && carga.resultado ? opcionesDelResultado(carga.resultado) : [];
    const deLaFuente = variable ? (c.variables?.get(variable)?.opciones ?? []) : [];
    const opciones = opcionesDeCifra(delResultado.length ? delResultado : deLaFuente, original ? agrupacionesDelBloque(a.tablero, x?.pagina ?? null, original, c.activa) : []);
    const items = original?.tipo === "fila_cifras" ? (original.consulta?.items ?? []) : [];
    resumen = opciones.find((o) => o.codigo === el.codigo)?.rotulo ?? "";
    cuerpo = (
      <PulsoFieldRow geometryGroup="tablero/armado-elemento" className="tablero-arm-pila">
        <PulsoField label="Gráfico">
          <PulsoSelect
            size="sm"
            value={claveDeEntrada(el)}
            options={entradas.map(opcionDeEntrada)}
            onValueChange={(clave) => {
              const y = entradas.find((z) => z.clave === clave);
              if (y) cambiar({ bloque: y.entrada.bloque, lado: y.entrada.lado, codigo: null, item: null });
            }}
          />
        </PulsoField>
        {items.length && original ? (
          <PulsoField label="Cifra">
            <PulsoSelect size="sm" value={el.item ?? items[0].id} options={items.map((it) => ({ value: it.id, label: rotuloDeItem(original, it, null, rotulosDelBloque(a.tablero, x?.pagina ?? null, original)) }))} onValueChange={(item) => cambiar({ item })} />
          </PulsoField>
        ) : (
          <PulsoField label="Opción">
            <PulsoSelect
              size="sm"
              value={el.codigo ?? PRINCIPAL}
              options={opciones.map((o) => ({ value: o.codigo ?? PRINCIPAL, label: o.agrupacion ? `${o.rotulo} (agrupación)` : o.rotulo }))}
              onValueChange={(v) => cambiar({ codigo: v === PRINCIPAL ? null : v })}
            />
          </PulsoField>
        )}
        <PulsoField label="Se muestra" group>
          <Segmentado valor={el.vista} opciones={[["numero", "Número"], ["pictograma", "Pictograma"]] as const} alCambiar={(vista) => cambiar({ vista })} etiqueta="Forma de la cifra" />
        </PulsoField>
        <CampoDeTexto key={`txt-${el.id}`} rotulo="Texto" valor={el.texto} partida={resumen || undefined} alCambiar={(texto) => cambiar({ texto: texto.slice(0, 300) })} />
        {lugar}
      </PulsoFieldRow>
    );
  } else if (el.tipo === "anotacion") {
    const clave = claveDeEntrada(el);
    const anclas = a.anclas.get(clave) ?? [];
    const conAnclas = entradas.filter((x) => (a.anclas.get(x.clave) ?? []).length > 0);
    const valores = anclas.map((o) => ({ value: o.codigo, label: o.rotulo }));
    resumen = anclas.find((o) => o.codigo === el.ancla)?.rotulo ?? "";
    cuerpo = (
      <PulsoFieldRow geometryGroup="tablero/armado-elemento" className="tablero-arm-pila">
        <PulsoField label="Gráfico">
          <PulsoSelect
            size="sm"
            value={clave}
            options={(conAnclas.some((x) => x.clave === clave) ? conAnclas : [...conAnclas, ...entradas.filter((x) => x.clave === clave)]).map(opcionDeEntrada)}
            onValueChange={(k) => {
              const y = entradas.find((z) => z.clave === k);
              const primera = (a.anclas.get(k) ?? [])[0]?.codigo;
              if (y && primera) cambiar({ bloque: y.entrada.bloque, lado: y.entrada.lado, ancla: primera, ancla_fin: null, dx: 0, dy: 0 });
            }}
          />
        </PulsoField>
        <PulsoField label="Estilo">
          <PulsoSelect
            size="sm"
            value={el.estilo}
            options={TIPOS_ANOTACION.map((t) => ({ value: t, label: NOMBRES_DE_ESTILO[t] }))}
            onValueChange={(v) => {
              const estilo = v as TipoAnotacion;
              const i = anclas.findIndex((o) => o.codigo === el.ancla);
              cambiar({ estilo, ancla_fin: estilo === "corchete" ? (anclas[i + 1]?.codigo ?? anclas[Math.max(0, i - 1)]?.codigo ?? null) : null });
            }}
          />
        </PulsoField>
        {el.estilo === "corchete" ? (
          <PulsoFieldRow geometryGroup="tablero/armado-corchete" className="tablero-arm-par">
            <PulsoField label="Desde">
              <PulsoSelect size="sm" value={anclas.some((o) => o.codigo === el.ancla) ? el.ancla : undefined} placeholder="Elige una opción" options={valores} onValueChange={(ancla) => cambiar({ ancla })} />
            </PulsoField>
            <PulsoField label="Hasta">
              <PulsoSelect size="sm" value={el.ancla_fin && anclas.some((o) => o.codigo === el.ancla_fin) ? el.ancla_fin : undefined} placeholder="Elige una opción" options={valores} onValueChange={(ancla_fin) => cambiar({ ancla_fin })} />
            </PulsoField>
          </PulsoFieldRow>
        ) : (
          <PulsoField label="Opción">
            <PulsoSelect size="sm" value={anclas.some((o) => o.codigo === el.ancla) ? el.ancla : undefined} placeholder="Elige una opción" options={valores} onValueChange={(ancla) => cambiar({ ancla, dx: 0, dy: 0 })} />
          </PulsoField>
        )}
        <CampoDeTexto key={`txt-${el.id}`} rotulo="Texto" valor={el.texto} alCambiar={(texto) => cambiar({ texto: texto.slice(0, 300) })} />
      </PulsoFieldRow>
    );
  } else if (el.tipo === "cita") {
    resumen = el.autor.trim();
    cuerpo = (
      <PulsoFieldRow geometryGroup="tablero/armado-elemento" className="tablero-arm-pila">
        <CampoLargo key={`txt-${el.id}`} rotulo="Cita" valor={el.texto} filas={2} largoMaximo={500} alCambiar={(texto) => cambiar({ texto })} />
        <CampoDeTexto key={`aut-${el.id}`} rotulo="Autor" valor={el.autor} alCambiar={(autor) => cambiar({ autor: autor.slice(0, 120) })} />
        {lugar}
      </PulsoFieldRow>
    );
  } else if (el.tipo === "imagen") {
    const logos = a.tablero.identidad.logos;
    resumen = logos.find((l) => l.id === el.imagen)?.alt.trim() ?? "";
    cuerpo = (
      <PulsoFieldRow geometryGroup="tablero/armado-elemento" className="tablero-arm-pila">
        <PulsoField label="Logo">
          <PulsoSelect size="sm" value={el.imagen} options={logos.map((l, i) => ({ value: l.id, label: l.alt.trim() || `Logo ${i + 1}` }))} onValueChange={(imagen) => cambiar({ imagen })} />
        </PulsoField>
        <CampoDeTexto key={`alt-${el.id}`} rotulo="Descripción de la imagen" valor={el.alt} alCambiar={(alt) => cambiar({ alt: alt.slice(0, 300) })} />
      </PulsoFieldRow>
    );
  } else {
    resumen = NOMBRES_DE_FIGURA[el.figura];
    cuerpo = (
      <PulsoFieldRow geometryGroup="tablero/armado-elemento" className="tablero-arm-pila">
        <PulsoField label="Figura">
          <PulsoSelect size="sm" value={el.figura} options={FIGURAS.map((f) => ({ value: f, label: NOMBRES_DE_FIGURA[f] }))} onValueChange={(v) => cambiar({ figura: v as Figura })} />
        </PulsoField>
        <PulsoField label="Color" group>
          <Segmentado valor={el.color} opciones={[["acento", "Acento"], ["texto", "Texto"], ["tenue", "Tenue"]] as const} alCambiar={(color) => cambiar({ color })} etiqueta="Color de la forma" />
        </PulsoField>
      </PulsoFieldRow>
    );
  }
  return (
    <li className={`tablero-arm-tarjeta${elegido ? " is-elegida" : ""}`} data-qa-geometry-member data-elemento={el.id}>
      <div className="tablero-arm-tarjeta-cab">
        <Icono size={15} strokeWidth={1.75} aria-hidden="true" />
        <button type="button" className="tablero-arm-tarjeta-boton" aria-pressed={elegido} onClick={() => useRecorridosStore.getState().elegirEnEscena(elegido ? null : { paso: a.paso.id, tipo: "elemento", clave: el.id })}>
          <b>{NOMBRES_DE_ELEMENTO[el.tipo]}</b>
          {resumen ? <span title={resumen}>{resumen}</span> : null}
        </button>
        <PulsoButton variant="icon" size="sm" aria-label={`Quitar ${NOMBRES_DE_ELEMENTO[el.tipo].toLocaleLowerCase("es")}`} ayuda="Quitar" onClick={() => a.editar((e) => quitarElemento(e, el.id))}>
          <X size={14} aria-hidden="true" />
        </PulsoButton>
      </div>
      {cuerpo}
    </li>
  );
}
