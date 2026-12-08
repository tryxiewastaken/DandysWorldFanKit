# Dandy's World Fan Kit (no oficial)

Galería de assets de Dandy's World que lee **en vivo** la API pública de la [Dandy's World Wiki](https://dandys-world-robloxhorror.fandom.com) (MediaWiki). No aloja imágenes: indexa, clasifica y descarga los archivos tal como están en la wiki.

## Funciones

- Índice de todas las imágenes de la wiki (`generator=allimages` + `imageinfo` + `categories`), cacheado 12 h en IndexedDB.
- Estadísticas del hero con las mismas plantillas que usa la *Dandy's World API Library*: `Template:TOTDName`, `Template:ToonAmount`, `Template:TwistedAmount`.
- Filtros: tipo de asset (Render, Full Render, Icon, Full Icon, Skins, Trinkets, Objetos…), rareza, formato, categoría de la wiki, búsqueda y personaje (Toon / Twisted / ambos).
- Vista agrupada por tipo con **Descargar sección** y **Seleccionar sección**.
- Banner de personaje con **Descargar todo de X**.
- Selección múltiple y **Descargar filtrados**; los ZIP se organizan en `Personaje/Tipo/archivo` e incluyen `_fuentes.txt` (y `_errores.txt` si algo falló). Se parten en bloques de 400 archivos.
- Calidad del ZIP: original o reescalado (2048/1024/512/256 px) mediante el redimensionado de Fandom.
- Visor: zoom, fondo cuadrícula/oscuro/claro, flechas ← →, enlace directo (`#f=Nombre.png`), descarga por calidad y conversión a PNG/JPG/WEBP.

## Publicar en GitHub Pages

1. Crea un repositorio y sube **todos los archivos a la raíz** (sin carpetas).
2. *Settings → Pages → Build and deployment → Deploy from a branch → `main` / `(root)`*.
3. Abre `https://TU_USUARIO.github.io/TU_REPO/`.

El archivo `.nojekyll` evita que GitHub procese el sitio con Jekyll.

## Probar en local

Los módulos se cargan con `fetch`, así que usa un servidor, no `file://`:

```bash
python -m http.server 8080
```

## Ajustes

Todo lo configurable está en `config.js`: patrones de tipo de asset, lista de personajes y rarezas (portada de la librería Lua), calidades, concurrencia y tamaño de los ZIP.

## Créditos

Proyecto de fans, no afiliado a BlushCrunch Studio, Roblox ni Fandom. Las imágenes pertenecen a sus autores.
