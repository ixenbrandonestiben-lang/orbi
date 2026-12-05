# Cómo contribuir a Orbi

## 🌿 Estrategia de ramas

```
main ──●────────────●────────────●   (versiones estables, con tag)
        \          / \          /
dev  ────●──●──●──●───●──●──●──●     (integración)
          \  /  \  /   \  /
feature/*  ●●    ●●     ●●           (una rama por funcionalidad)
```

| Rama | Uso |
| :--- | :--- |
| `main` | Solo versiones estables. Cada merge desde `dev` lleva un tag `vX.Y.Z`. |
| `dev` | Rama de integración. Aquí se unen las features terminadas. |
| `feature/<nombre>` | Una funcionalidad o corrección. Sale de `dev` y vuelve a `dev`. |

### Flujo

```bash
git checkout dev
git pull
git checkout -b feature/mi-funcionalidad
# ... commits ...
git push -u origin feature/mi-funcionalidad
# Abre un Pull Request hacia dev
```

Para publicar una versión: merge de `dev` a `main` con `--no-ff` y tag `vX.Y.Z`.

## ✍️ Convención de commits

```
feat(<pantalla>): <explicación>   # nueva funcionalidad
fix(<pantalla>): <explicación>    # corrección de un error
```

- El alcance (`<pantalla>`) es obligatorio: `overlay`, `burbujas`, `minipestana`, `ajustes`, `dock`, `explosion`, `instalador`, `docs`...
- Explicación corta, en español y en minúsculas.

Ejemplos:

```
feat(ajustes): agrega selector de tamano de burbujas
fix(overlay): evita instancias duplicadas al abrir la app
```
