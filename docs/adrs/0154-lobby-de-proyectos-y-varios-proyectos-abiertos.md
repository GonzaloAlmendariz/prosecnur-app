# ADR 0154: Lobby de proyectos y varios proyectos abiertos a la vez

- **Estado**: Aceptado
- **Ratificado**: 2026-12-01 (Gonzalo aprobó el prototipo: "Así está bien, hagámoslo en una rama aparte")
- **Ámbito**: arranque de escritorio (`BootGate`, `desktop/main.cjs`, `desktop/preload.cjs`), chrome de la app
- **Fecha**: 2026-12-01
- **Enmienda 2026-12-01**: `warmup.estimacion` se agregó al contrato al integrar, para mostrar la apertura anterior
  en la tarjeta (el renderer del lobby no puede pedirla al backend de otro puerto).
- **Enmienda 2026-12-01 (color)**: cada proyecto declara en la Ficha del estudio uno de doce colores para su isotipo;
  viaja en `manifest.json` y `/api/project/status`, y `ProyectoAbierto` lo lleva en `color`.
- **Prototipo aprobado**: https://claude.ai/artifact/3xtLPjScDT1A8ZYqXpiZST (versión 2, recientes refinados)
- **Relación**: extiende [ADR 0021](0021-arranque-con-proyecto-y-warm-start.md) (arranque con proyecto y warm start);
  conserva el recorrido de carga aprobado el 6 de noviembre (`app/carga/`)

## Contexto

Prosecnur funciona por proyecto: un `.pulso` se abre, se calienta y recién entonces la suite responde rápido. El
calentamiento es el costo: medido el 2026-11-26 con los proyectos de referencia, abrir el archivo tarda menos de
4 s, pero el warmup de `acnur_acg` tarda 228 s y el de `acrconta` 59 s. Mientras tanto la app está tomada por la
pantalla de carga, y para mirar otro proyecto hay que cerrar el actual y pagar otra vez el costo al volver.

Gonzalo pidió poder avanzar un proyecto mientras supervisa otro (por ejemplo, Monitoreo de uno y Formularios de
otro) y que el selector de proyectos sea un lobby: el recorrido de los módulos a un lado y los proyectos al otro.

Restricciones medidas:

- R atiende una petición a la vez. Dos proyectos en el mismo proceso se congelan uno al otro.
- Un proceso R con el paquete cargado ocupa 400 a 700 MB; con tres proyectos de referencia abiertos el total fue
  1.6 GB en una máquina de 16 GB.
- Dos o tres calentamientos en paralelo compiten por el procesador: en julio, tres workers juntos salieron peor que
  en serie (`docs/plan-optimizacion-perf-2026-07.md`, unidad 5.2).

## Decisión

1. **Un proceso R por proyecto abierto.** El proceso principal de Electron lleva un registro de proyectos abiertos
   (`desktop/project-hosts.cjs`). Cada proyecto vive en su propio backend con su puerto, también el primero. El
   backend que arranca con la app sólo sirve el lobby (enmienda del 2026-12-01: cuando además alojaba el primer
   proyecto, un cálculo largo de ese proyecto dejaba "Ir al selector" sin respuesta hasta que R se liberaba).
2. **Hasta tres abiertos.** Con tres, abrir o crear se desactiva y el lobby dice por qué.
3. **Una preparación a la vez.** Abrir el archivo es inmediato; el warmup entra a una cola y corre de a uno. Un
   proyecto en cola se muestra "En espera" con el nombre del que está antes.
4. **Una sola ventana.** La ventana muestra un proyecto o el lobby. Desde dentro, un chip en la barra superior lista
   los abiertos con su estado, permite entrar a otro, abrir otro e ir al selector.
5. **El lobby es el BootGate.** Izquierda: el recorrido de los siete módulos (escenas y orden aprobados). Derecha:
   el selector con "Abrir proyecto", "Crear proyecto", la sección "Abiertos" y la sección "Recientes".
6. **La carga vive en la tarjeta.** El proyecto que se prepara despliega su tarjeta con la fase en curso, la barra,
   el reloj, la apertura anterior y la lista de fases. Los demás abiertos se ven plegados: listo (con "Entrar"),
   preparando (barra pequeña) o en espera.
7. **Dentro de un proyecto no hay pantalla de carga** para los otros: el chip muestra el avance del que se prepara y
   al terminar aparece un aviso con "Entrar".
8. **Entrada automática sólo al primero.** Si el proyecto que termina de prepararse se abrió desde el lobby sin otro
   proyecto abierto, la app entra sola, como hoy. En cualquier otro caso la tarjeta queda "Listo" con "Entrar".
9. **Cerrar un proyecto** pregunta si guardar cuando tiene cambios sin guardar, y apaga su proceso. El backend que
   sirve el lobby nunca se apaga.
10. **Fuera de Electron** (navegador, modo público) el BootGate conserva el flujo de un solo proyecto.

## Contrato

### IPC (`window.prosecnurApi.projects`, preload)

```ts
type EstadoProyectoAbierto = "abriendo" | "espera" | "preparando" | "listo" | "error";

type ProyectoAbierto = {
  id: string;                 // estable mientras esté abierto
  path: string;               // ruta absoluta del .pulso
  nombre: string;             // project_name del manifest o, si falta, el nombre del archivo
  color: string;              // clave del color del proyecto declarado en la Ficha (enmienda 2026-12-01)
  estado: EstadoProyectoAbierto;
  port: number;               // puerto de su backend
  sid: string | null;         // sesión del proyecto en su backend
  alojaLobby: boolean;        // es el backend que arrancó con la app
  abiertoEn: number;          // epoch ms
  warmup: {
    jobId: string | null;
    inicioMs: number | null;
    progress: unknown | null; // progreso crudo de GET /api/jobs/<id> (lo interpreta el renderer)
    result: unknown | null;   // resultado crudo cuando termina
    estimacion: unknown | null; // cuerpo de POST /api/project/warmup (ultima_apertura, tareas_ms): "Apertura anterior"
  };
  error: string | null;
  autoEntrar: boolean;        // regla 8
};

projects: {
  list(): Promise<ProyectoAbierto[]>;
  onChange(cb: (lista: ProyectoAbierto[]) => void): () => void;
  open(path?: string): Promise<{ ok: true; id: string } | { ok: false; code: "E_TOPE" | "E_CANCELADO" | "E_APERTURA"; message: string }>;
  create(): Promise<same as open>;       // diálogo de guardar + proyecto nuevo
  enter(id: string): Promise<void>;      // la ventana pasa a ese proyecto
  close(id: string): Promise<{ ok: boolean; cancelado?: boolean }>;
  current(): Promise<ProyectoAbierto | null>; // el proyecto que aloja esta ventana, o null si está en el lobby
  showLobby(): Promise<void>;            // la ventana vuelve al lobby sin cerrar nada
  refresh(id: string): Promise<{ ok: boolean }>; // relee nombre y color tras guardar la Ficha (enmienda)
  tope: 3;
}
```

### Cómo entra la ventana a un proyecto

- **Empaquetado**: cada backend sirve el SPA en su origen. `enter(id)` carga `http://127.0.0.1:<port>/` en la
  ventana. El renderer lee `projects.current()` al arrancar, guarda su `sid` en `localStorage` y entra directo a la
  suite sin pantalla de carga.
- **Desarrollo (Vite)**: el origen es el de Vite. `enter(id)` fija la cookie `pulso_backend=<port>` en el origen de
  Vite y recarga; el proxy de `/api` en `vite.config.ts` enruta por esa cookie (sólo puertos locales válidos; sin
  cookie va al puerto por defecto).
- **Lobby**: `showLobby()` vuelve a cargar el renderer en el origen del backend que aloja el lobby (empaquetado) o
  borra la cookie (desarrollo). El renderer, al ver `current() === null`, muestra el lobby.

### Qué hace el proceso principal

- `open(path)`: valida el tope, elige backend (siempre uno nuevo; el del lobby no aloja proyectos), llama
  `POST /api/project/open` con `path`, guarda el `sid` del header `X-Pulso-Session`, encola el warmup
  (`POST /api/project/warmup` con `mode: "full"`) y sondea `GET /api/jobs/<id>` cada segundo mientras corre.
  Cada cambio se emite por `projects:changed`.
- `close(id)`: `GET /api/project/status` para saber si hay cambios; si los hay, diálogo "Guardar", "No guardar",
  "Cancelar"; "Guardar" llama `POST /api/project/save`. Luego apaga el backend (o, si aloja el lobby,
  `POST /api/project/close`).
- Al salir de la app se apagan todos los backends.

## Consecuencias

- Abrir un segundo proyecto cuesta el arranque de un proceso R (unos 10 s) más su warmup, pero no bloquea al primero.
- La memoria crece con cada proyecto abierto; el tope de tres la acota. El backend del lobby queda en reposo aparte:
  un proceso R más a cambio de que el selector responda siempre.
- En empaquetado, cada origen tiene su propia caché y su propio `localStorage`: lo que se recuerda por origen
  (preferencias de vista) no se comparte entre proyectos. Los recientes viven en el proceso principal y sí se
  comparten.
- Volver al lobby desmonta la suite; al regresar al proyecto la suite se monta de nuevo con el estado del backend.

## Cumplimiento

- `desktop/project-hosts.cjs` tiene pruebas de la cola (una preparación a la vez), del tope y de la entrada
  automática.
- El BootGate en Electron usa sólo `prosecnurApi.projects` para abrir, crear y cerrar; fuera de Electron, el flujo de
  un proyecto no cambia.
- El chip de proyectos se cuelga de la barra superior y no duplica la navegación de módulos.

## Notas

Cuantificación del 2026-11-26 (proyectos de referencia, un proceso R): abrir el `.pulso` toma menos de 4 s; el
warmup de `acnur_acg` 228 s y el de `acrconta` 59 s; tres proyectos abiertos ocupan 1.6 GB. Checklist de la
implementación: [checklist-lobby-multiproyecto-2026-12-01](../qa/checklist-lobby-multiproyecto-2026-12-01.md).
