# Convenciones de commits

Aplica a todas las personas y a todos los agentes (Claude, Kiro, Codex…) que hacen commits en los repos de CoBox.

Este archivo existe **idéntico** en los cuatro repos (`cobox-platform-backend`, `-frontend`, `-iac`, `-mobile`), en `docs/commit-conventions.md`. Si cambias uno, cambia los cuatro en el mismo día. Cuando lleguen las prácticas DevOps (commitlint + hooks + CI), la configuración de commitlint será la fuente que se valide automáticamente, y este documento la explicará.

## Formato

```
<type>(<scope>): <subject>

<body>

<footer>
```

- [Conventional Commits 1.0](https://www.conventionalcommits.org/en/v1.0.0/) con los tipos de la convención de **Angular**.
- Todo el mensaje en **inglés**.
- **Cabecera de 65 caracteres como máximo**, contando `type`, `scope`, `: ` y `subject`.
- `subject`:
  - en imperativo y presente ("add", no "added" ni "adds");
  - empieza en minúscula y no termina en punto;
  - dice qué cambia para quien usa el sistema, no qué archivos tocaste.
- `body` (opcional, tras una línea en blanco):
  - explica **por qué** y cualquier efecto no obvio;
  - líneas de 100 caracteres como máximo.
- `footer` (opcional): `BREAKING CHANGE: <qué se rompe y cómo migrar>`, `Refs: #123`, `Closes #123` y trailers como `Co-Authored-By:`.

## Tipos

| Tipo | Úsalo cuando |
|---|---|
| `feat` | Añades una capacidad nueva para el usuario o para otro servicio |
| `fix` | Corriges un comportamiento incorrecto |
| `perf` | Mejoras el rendimiento sin cambiar el comportamiento |
| `refactor` | Cambias la estructura del código sin cambiar el comportamiento |
| `test` | Añades o corriges tests sin tocar el código de producción |
| `docs` | Solo documentación (README, specs, runbooks, comentarios) |
| `build` | Sistema de build o dependencias (`build(deps): bump vite to 8.0.12`) |
| `ci` | Pipelines y workflows de CI/CD |
| `style` | Formato sin efecto en el código (espacios, comas, orden de imports) |
| `revert` | Reviertes un commit anterior (`revert: feat(x): …` + `This reverts commit <sha>.`) |

No uses `chore`: no es un tipo de Angular. Usa `build`, `ci`, `refactor` o `docs` según lo que cambie.

Un cambio incompatible lleva `!` tras el scope (`feat(fleet)!: …`) **y** el footer `BREAKING CHANGE:`.

## Scope

Opcional pero recomendado. Va en minúsculas y en kebab-case, y nombra el área afectada:

| Repo | Scope | Ejemplos |
|---|---|---|
| backend | servicio sin el sufijo `-service` | `fleet`, `ai-validation`, `desktop-bff`, `report` |
| frontend | feature de `src/features/` o capa compartida | `alerts`, `dashboard`, `routes`, `maintenance`, `ui` |
| iac | módulo o entorno de Terraform | `compute`, `data`, `edge`, `dev` |
| mobile | feature de la app | `auth`, `evidence`, `incidents` |

Si un commit necesita dos scopes, probablemente son dos commits. Si de verdad es transversal, omite el scope.

## Commits atómicos

1. **Un commit = un cambio lógico** que se entiende y se puede revertir por sí solo.
2. **Cada commit compila y pasa los tests.** La rama principal tiene que poder desplegarse en cualquier commit; esto prepara el paso a trunk-based development.
3. **Los tests van en el mismo commit** que el código que prueban.
4. **No mezcles** un refactor con un cambio de comportamiento, ni formato con lógica.
5. **Commitea a medida que terminas cada cambio.** Partir un diff grande al final da commits que no compilan o que mezclan cosas.
6. Si para escribir la cabecera necesitas un "and", sepáralo en dos commits.

## Ejemplos

Bien:

```
fix(alerts): keep driver and route context in alert detail
feat(desktop-bff): expose alert detail with operational context
refactor(fleet): move capacity check into the route aggregate
build(deps): bump @tanstack/react-query to 5.101.0
docs(specs): align route assignment spec with backend rules
```

Mal:

```
Fix stuff                                    → sin tipo, sin contenido
feat: Added new dashboard widgets.           → pasado, mayúscula, punto final
fix(dashboard,alerts): several fixes         → dos scopes; deben ser dos commits
chore: update deps                           → chore no es un tipo de Angular → build(deps)
feat(fleet): add route timing columns and capacity checks to the routes API
                                             → 75 caracteres (máximo 65) y contiene "and"
fix(maintenance): corregir umbrales vacios   → no está en inglés
```

## Ramas y pull requests (provisional)

Hasta que adoptemos trunk-based development:

- Trabaja en ramas cortas creadas desde la rama por defecto del repo y nombradas `<type>/<tema-en-kebab-case>` (`fix/ola-0-ui`, `feat/dispatch-availability`).
- Abre PRs pequeños contra esa misma rama. En `cobox-platform-frontend` es `main`.
- El título del PR sigue el mismo formato que la cabecera de un commit.

## Comprobación antes de hacer push

Hasta que existan los hooks, comprueba a mano que ninguna cabecera supera el límite:

```bash
git log --format=%s origin/<rama-por-defecto>..HEAD | awk 'length > 65 { print length": "$0 }'
```

La salida debe estar vacía.
