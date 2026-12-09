/**
 * Narración de Presentar: el párrafo de la lectura de la escena, en una franja entre la escena y los controles. Es el
 * mismo texto que acompaña a la escena en la Lectura; aquí lo lee el público mientras se presenta o lo dice quien
 * presenta. Se prende y se apaga con la tecla S y en "Más".
 *
 * La franja guarda su lugar aunque la escena no tenga párrafo: la escena no cambia de tamaño al pasar de una a otra.
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

export type NarracionDeSalaProps = {
  /** El párrafo de la escena a la vista; vacío si no tiene o si se salió del guion. */
  texto: string;
  /** Cambia con la escena: el párrafo nuevo entra con su movimiento. */
  clave: string | number;
};

export function NarracionDeSala({ texto, clave }: NarracionDeSalaProps) {
  const t = texto.trim();
  return (
    <div className="tb-narra" data-vacia={t ? undefined : ""}>
      {t ? (
        <p key={clave} className="tb-narra-texto">
          {t}
        </p>
      ) : null}
    </div>
  );
}
