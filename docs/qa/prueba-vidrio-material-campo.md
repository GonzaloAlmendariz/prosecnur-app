# Prueba de vidrio líquido en Material de campo

Tipo: Guía de prueba local
Fecha: 2026-12-10
Autoridad: Pedido de Gonzalo; él decide si el vidrio sigue

Versión 1, 2026-12-10
Estado: En curso

Rama `claude/project-thread-udkugk`, sobre la de React 19 y Tailwind 4 (PR #110).

## Qué cambia

Todo Material de campo (lista de campañas, aulas, territorial, telefónica, correo, supervisión y seguimiento) queda dentro de `ZonaVidrio`. Ahí, los controles del kit se dibujan con los componentes de [Liquid Glass UI](https://github.com/bilalgursen/liquid-glass) sin cambios, salvo el bisel atenuado de la prueba v8:

| Control del kit | En vidrio | Cuándo no cambia |
|---|---|---|
| `PulsoButton` primario | `GlassButton` teñido con el acento del módulo, 32 px (40 en `lg`) | |
| `PulsoButton` secundario | `GlassButton` claro, 32 px | |
| `PulsoButton` de ícono, fantasma, enlace y peligro | sin cambio | siempre |
| `PulsoSwitch` | `Switch` de la librería, 22 px, acento del módulo | con descripción, cifra o variante chip |
| `PulsoSelect` | `GlassSelect` a 32 px | sin nombre (ni `ariaLabel` ni `PulsoField`) o con placeholder que no es texto |
| Barra de secciones (`SectionPillbar`) | capa de vidrio claro en la pista | |

Paneles, tablas, cifras y diálogos quedan planos, como fijó la prueba v7. El resto de la app no cambia: la librería solo se carga con Material de campo.

## Cómo probar

```bash
git fetch origin claude/project-thread-udkugk
git switch claude/project-thread-udkugk
make install-frontend   # trae @ui-sdk/core y @ui-sdk/react 0.1.0-beta.13
make desktop-fast       # recompila el front si quedó viejo y abre Electron
```

Abrir un proyecto con Material de campo (por ejemplo el de referencia `hsvg2026`, que tiene campaña de aulas) y entrar al módulo. Abajo a la derecha aparece el control de la prueba:

- **Vidrio**: lo enciende o lo apaga en el acto, para comparar con el estilo actual en la misma pantalla.
- **Límite**: cuántos controles pueden llevar vidrio a la vez (4, 8, 16, 32 o sin límite; por defecto 16). Los primeros en montarse lo llevan y el resto queda con el estilo actual.
- **Medir 5 s**: durante cinco segundos cuenta cuadros y tareas largas mientras se usa la pantalla (mover el puntero sobre los botones, abrir una lista, cambiar de pestaña). El resultado queda en el control y en la consola.

También se puede forzar al abrir con `?vidrio=0`, `?vidrio=1` o `?vidrio-limite=8` en la dirección, y desde la consola de Electron (Cmd+Opt+I) con `__pulsoVidrio.estado()`, `__pulsoVidrio.desactivar()`, `__pulsoVidrio.limite(8)` y `await __pulsoVidrio.medir(10)`.

## Qué medir

Para cada pantalla (Aulas > Unidades, Paquetes, Accesos y Entrega; una campaña de correo), medir 5 s con vidrio y 5 s sin vidrio, haciendo lo mismo:

| Pantalla | Vidrio | Controles con vidrio | fps | Cuadro p95 (ms) | Cuadros lentos | Tareas largas (ms) |
|---|---|---|---|---|---|---|
| | sí | | | | | |
| | no | | | | | |

Referencias: 60 fps y cuadro p95 de 16.7 ms es fluido; cuadros lentos son los de más de 33 ms. En este contenedor, sin GPU (SwiftShader), una pantalla de prueba con 8 controles dio 55.1 fps, cuadro p95 de 33.3 ms y ninguna tarea larga.

Si el costo crece con el número de controles, bajar el límite y repetir dice cuántas superficies aguanta el equipo.
