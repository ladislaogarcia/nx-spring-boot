---
name: crear-mensaje-commit
description: Comando para crear mensajes de commit alineados con Conventional Commits.
---

Genera un mensaje de commit para los cambios que ya están en el stage siguiendo la especificación Conventional Commits:
- Usa el formato: `type(scope): description`
- Tipos: feat, fix, docs, style, refactor, test, chore
- Mantén la línea del asunto por debajo de 72 caracteres
- Añade un cuerpo si el cambio implica múltiples archivos o funcionalidades, o si no se puede entender solo con el asunto del mensaje.

No añadas nada más al stage de Git.

Solo produce el mensaje del commit, nada más.