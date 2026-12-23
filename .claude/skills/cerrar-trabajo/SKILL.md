---
name: cerrar-trabajo
description: Convierte los cambios sin guardar en commits ordenados y comprobados. Usar cuando se pida "cierra esto" o "commitea", o al terminar una sesión con cambios.
---

# Cerrar trabajo

1. `git status --short` y `git diff --stat`. Lo que pertenece a otra sesión se deja fuera y se dice cuál es.
2. Las comprobaciones de la tabla de `CLAUDE.md` para lo que cambió, una vez. Si algo queda en rojo, no se commitea y se muestra el fallo.
3. El borrado de una pantalla o un módulo sin ADR ni pedido se consulta antes. Lo demás sigue.
4. Un commit por tema, con sus archivos por nombre y sus pruebas. Las salidas generadas quedan fuera.
5. Cierre: los commits, las comprobaciones con su resultado y los pendientes. Se empuja solo si se pidió.
