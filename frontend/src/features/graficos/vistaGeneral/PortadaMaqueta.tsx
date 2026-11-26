// Maquetas de la portada (W3) y de la apertura de capítulo (W4) del Word, con lo que pinta el motor (`datosPortada`,
// espejo de `.word_portada`; `.word_apertura`). Las usan Informe › Word y Word › «Así queda».

import { DOCUMENTO_WORD_FORMATO_DEFAULT } from "../../../api/graficosConfigNormalizer";
import { usePlanStore } from "../store";
import { datosPortada, fichaPortada } from "../word/modeloPortadaWord";
import { contactoEfectivo } from "../word/modeloCierreWord";

export function PortadaMaqueta({ titulo, sub, fecha }: { titulo: string; sub: string; fecha: string }) {
  const dw = usePlanStore((s) => s.documentoWord);
  const d = datosPortada({ titulo, sub, fecha }, dw);
  const texto = (<>
    {d.ante && <span className="pulso-f6-vg-pag-k">{d.ante}</span>}
    <span className="pulso-f6-vg-pag-t">{d.titulo}</span>
    {d.variante !== "B" && <span className="pulso-f6-vg-pag-regla" />}
    {d.sub && <span className="pulso-f6-vg-pag-sub">{d.sub}</span>}
  </>);
  return (<>
    <LogosMaqueta />
    {d.variante === "B" && <span className="pulso-f6-vg-pag-banda" aria-hidden="true" />}
    <span className={`pulso-f6-vg-pag-portada is-${d.variante.toLowerCase()}`}>
      {texto}
      {d.variante === "C" ? (
        <span className="pulso-f6-vg-pag-ficha">
          {fichaPortada(d).map((f) => <span key={f.k}><span>{f.k}</span><b>{f.v}</b></span>)}
        </span>
      ) : (
        <span className="pulso-f6-vg-pag-quien"><b>{d.por}</b>{d.fecha && <span>{d.fecha}</span>}</span>
      )}
    </span>
  </>);
}

/** ¿El Word sale en el formato Original? (`documento_word.formato`; ausente es el de fábrica). */
export const useFormatoOriginal = () => usePlanStore((s) => (s.documentoWord.formato ?? DOCUMENTO_WORD_FORMATO_DEFAULT) === "original");

/** Los dos logos del encabezado: en la portada y, en el formato Original, en todas las páginas. */
export function LogosMaqueta() {
  return <span className="pulso-f6-vg-pag-logos"><span>PUCP</span><span>PULSO PUCP</span></span>;
}

/** Apertura de capítulo. Formato Original: "N. Título" y la entrada (`.word_apertura_original`). Moderno, como
 *  `.word_apertura`: B, el número grande en azul claro; A, "CAPÍTULO N". */
export function AperturaMaqueta({ numero, titulo, entrada }: { numero: number; titulo: string; entrada: string }) {
  const variante = usePlanStore((s) => s.documentoWord.apertura) ?? "B";
  const original = useFormatoOriginal();
  if (original) {
    return (
      <span className="pulso-f6-vg-pag-apertura is-original">
        <span className="pulso-f6-vg-pag-h1">{numero}. {titulo}</span>
        {entrada && <span className="pulso-f6-vg-pag-ap-ent">{entrada}</span>}
      </span>
    );
  }
  return (
    <span className={`pulso-f6-vg-pag-apertura is-${variante.toLowerCase()}`}>
      {variante === "B" ? <span className="pulso-f6-vg-pag-ap-num">{numero}</span> : <span className="pulso-f6-vg-pag-ap-k">Capítulo {numero}</span>}
      <span className="pulso-f6-vg-pag-h1">{titulo}</span>
      {entrada && <span className="pulso-f6-vg-pag-ap-ent">{entrada}</span>}
    </span>
  );
}

/** Contraportada como `.word_contraportada`: el logo de PULSO PUCP (o el propio) al centro y el contacto debajo. */
export function ContraportadaMaqueta() {
  const contacto = usePlanStore((s) => s.documentoWord.contacto);
  return (
    <span className="pulso-f6-vg-pag-contra">
      <b className="pulso-f6-vg-pag-contra-logo">PULSO PUCP</b>
      <span className="pulso-f6-vg-pag-contra-datos">{contactoEfectivo(contacto).map((d) => <span key={d}>{d}</span>)}</span>
    </span>
  );
}
