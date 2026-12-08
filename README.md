# Lanuri

Juego para adivinar el número de 4 dígitos del otro. Cada quien juega en su celular.

## Subir a Vercel

**Opción A (sin instalar nada):**
1. Descomprime el .zip.
2. Sube la carpeta a un repositorio de GitHub.
3. En vercel.com: Add New → Project → importa el repositorio.
4. Framework Preset: **Other**. No hace falta Build Command ni Output Directory.
5. Deploy.

**Opción B (CLI):**
```bash
npm i -g vercel
cd lanuri
vercel --prod
```

## Archivos
- `index.html` estructura
- `styles.css` diseño y animaciones
- `app.js` lógica del juego (se guarda en localStorage de cada celular)
- `logo.svg` logo y favicon
