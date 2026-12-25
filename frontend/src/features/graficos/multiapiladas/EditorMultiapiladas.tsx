// Editor de las multiapiladas, dentro del panel del gráfico y con la lámina a la vista. Un gráfico es uno o más bloques;
// en cada uno se decide qué es cada barra y con qué lista. Los cuatro modos del plan se escriben solos (modeloBloques.ts).

import { useRef, type ReactNode } from "react";
import { useSession } from "../../../lib/SessionContext";
import { nBasesPrincipalesDeEstado } from "../../../lib/tablasDependientes";
import { CargaDeBloque } from "../../../components/CargaDeBloque";
import { PulsoButton } from "../../../components/PulsoButton";
import { Plus } from "../../../vendor/lucide-react";
import { processingBaseScopePresentation } from "../../procesamiento/baseScopeModel";
import { leerTwoBox } from "../laminas/tarjetaGrafico/twoBox";
import { mergeMultiApiladasArgsPatch } from "../multiApiladasExtraBarModel";
import { usePlanStore } from "../store";
import { textoPlano } from "../textoPlano";
import { useVariables } from "../useVariables";
import { ConteoBarrasMultiapiladas } from "./ConteoBarras";
import { EditorBloque } from "./EditorBloque";
import { accionesDeOrden, MenuDeFila } from "../laminas/editorGrafico/ListaDeBarras";
import { describeScale } from "../multiApiladasScale";
import { guardarLectura, olvidarLecturas, recuperarLectura } from "./memoriaLecturas";
import {
  argsConBloques, bloqueParaLista, bloquesDe, bloqueVacio, conTipo, esMultilista, preguntasDeBloque, separarPorEscala, tieneContenido, tipoDeBloque,
  type Bloque, type Registro, type TipoBarra,
} from "./modeloBloques";
import { buscar } from "./temasPublicos";
import { conteoBarrasMultiapiladas, cupoBarras, MOTIVO_TOPE } from "./topeBarras";
import { useSugerenciasDeMatriz } from "./useSugerenciasDeMatriz";
import { problemasDeBloque } from "./validarBloques";
import "./multiapiladas.css";

type Props = {
  args: Registro;
  /** Los args completos con el cambio aplicado. */
  onArgs: (args: Registro) => void;
  /** Lámina y ranura: cada bloque recuerda lo que tenía al cambiar de tipo. */
  memoriaKey: string;
  /** Lo que va tras los bloques y antes del pie: el filtro de casos. */
  children?: ReactNode;
};

const GRUPO_CON_VARIOS = "La división por grupos requiere un solo bloque.";
const BLOQUE_CON_GRUPOS = "Un gráfico dividido por grupos lleva un solo bloque.";

export function EditorMultiapiladas({ args, onArgs, memoriaKey, children }: Props) {
  const { variables, multi, sources, baseActiva, loading } = useVariables();
  const { state } = useSession();
  const presets = usePlanStore((s) => s.presets);
  const lista = useRef<HTMLDivElement>(null);

  const bloques = bloquesDe(args);
  const enLista = esMultilista(args);
  const publicos = sources.map((s) => s.name);
  const conPublicos = multi && publicos.length > 1;
  const matriz = useSugerenciasDeMatriz(conPublicos && bloques.some((b) => tipoDeBloque(b) === "publico"));
  if (loading) return <CargaDeBloque label="Cargando variables del estudio" />;

  const resolver = (ref: string) => (ref ? buscar(variables, ref) : undefined);
  const conteo = conteoBarrasMultiapiladas(args);
  const compartido = processingBaseScopePresentation(state?.estudio_processing_mode, nBasesPrincipalesDeEstado(state)).showSharedReports;
  const sinPublicos = conPublicos ? undefined
    : compartido ? "Un público: disponible en el informe compartido." : "Un público: requiere un estudio con varias bases.";

  const guardar = (patch: Registro) => onArgs(mergeMultiApiladasArgsPatch(args, patch));
  // Editar un bloque de una lista la conserva; solo quitar bloques la devuelve al modo simple.
  const cambiar = (i: number, patch: Registro) => {
    if (!enLista) { guardar(patch); return; }
    guardar({ modo: "multilista", bloques: bloques.map((b, j) => (j === i ? sinNulos(mergeMultiApiladasArgsPatch(b, patch)) : b)) });
  };
  const reemplazar = (siguientes: Bloque[]) => { olvidarLecturas(`${memoriaKey}:`); guardar(argsConBloques(siguientes)); };

  const cambiarTipo = (i: number, tipo: TipoBarra) => {
    const bloque = bloques[i];
    const clave = `${memoriaKey}:${i}`;
    guardarLectura(clave, tipoDeBloque(bloque), bloque);
    const datos = conTipo(bloque, tipo, {
      base: baseActiva ?? publicos[0] ?? null,
      rotulo: (ref) => textoPlano(resolver(ref)?.label ?? ref),
      previo: recuperarLectura(clave, tipo),
    });
    cambiar(i, datos);
  };
  /** Los bloques del gráfico listos para sumar otro: el único toma la columna de Top Two Box que mostraba. */
  const comoLista = (): Bloque[] => enLista ? bloques
    : [bloqueParaLista(args, leerTwoBox("p_barras_multiapiladas", args, presets)?.valor)];
  const agregar = () => {
    reemplazar([...comoLista(), bloqueVacio()]);
    requestAnimationFrame(() => lista.current?.lastElementChild?.scrollIntoView?.({ block: "nearest" }));
  };

  const porGrupos = bloques.some((b) => tipoDeBloque(b) === "grupo");
  const sinPreguntas = bloques.some((b) => !tieneContenido(b));
  const motivoAgregar = porGrupos ? BLOQUE_CON_GRUPOS
    : cupoBarras(conteo) < 1 ? MOTIVO_TOPE
      : sinPreguntas ? "Falta elegir las preguntas del bloque." : null;

  const varios = bloques.length > 1;
  const mover = (i: number, d: -1 | 1) => {
    const siguientes = [...bloques];
    [siguientes[i], siguientes[i + d]] = [siguientes[i + d], siguientes[i]];
    reemplazar(siguientes);
  };
  return (
    <div className="pulso-mapi" data-qa="editor-multiapiladas">
      <div className="pulso-mapi-bloques" ref={lista}>
        {bloques.map((bloque, i) => {
          const partes = porGrupos ? null : separarPorEscala(bloque, resolver);
          const nombre = typeof bloque.titulo === "string" && bloque.titulo.trim() ? bloque.titulo.trim() : `Bloque ${i + 1}`;
          const escala = preguntasDeBloque(bloque).map(resolver).find(Boolean);
          return (
            <section key={i} className="pulso-mapi-bloque" {...(varios ? { "aria-label": nombre } : {})}>
              {varios && (
                <header className="pulso-mapi-bloque-cabeza">
                  <h5>{nombre}</h5>
                  <span className="pulso-mapi-bloque-escala">{escala ? describeScale(escala) : null}</span>
                  <MenuDeFila nombre={nombre} acciones={accionesDeOrden({ i, total: bloques.length, onMover: (d) => mover(i, d), onQuitar: () => reemplazar(bloques.filter((_, j) => j !== i)), quitar: "Quitar bloque" })} />
                </header>
              )}
              <EditorBloque
                bloque={bloque} posicion={i} enLista={enLista}
                onTipo={(t) => cambiarTipo(i, t)}
                onCambio={(patch) => cambiar(i, patch)}
                onSeparar={partes ? () => {
                  const actuales = comoLista();
                  reemplazar([...actuales.slice(0, i), ...(separarPorEscala(actuales[i], resolver) ?? [actuales[i]]), ...actuales.slice(i + 1)]);
                } : undefined}
                onExcluirGrupos={enLista ? undefined : (excluidos) => onArgs({ ...args, excluir_grupos: excluidos.length ? excluidos : null })}
                problemas={problemasDeBloque(bloque, { resolver, varios })}
                motivos={{ ...(sinPublicos ? { publico: sinPublicos } : {}), ...(varios ? { grupo: GRUPO_CON_VARIOS } : {}) }}
                resolver={resolver} publicos={publicos} variables={variables} matriz={matriz} conteo={conteo} argsGrafico={args}
              />
            </section>
          );
        })}
      </div>
      {children}
      {!(porGrupos && !varios) && <div className="pulso-mapi-pie">
        <PulsoButton variant="secondary" size="sm" disabled={!!motivoAgregar} title={motivoAgregar ?? undefined} aria-label="Agregar un bloque con otra escala" onClick={agregar}>
          <Plus aria-hidden="true" /> Agregar bloque
        </PulsoButton>
        {conteo.barras > 0 && <ConteoBarrasMultiapiladas conteo={conteo} />}
        {/* Un bloque vacío ya lo avisa en su lugar. */}
        {motivoAgregar && !sinPreguntas && <p className="pulso-mapi-motivo">{motivoAgregar}</p>}
      </div>}
    </div>
  );
}

const sinNulos = (b: Registro): Bloque => Object.fromEntries(Object.entries(b).filter(([, v]) => v !== null && v !== undefined));
