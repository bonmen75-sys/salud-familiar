# Salud Familiar (versión web) — Bonmen Systems

App web instalable (PWA) para llevar las **citas médicas, medicamentos, recetas/estudios, médicos y datos de salud** de toda la familia. Funciona en Android, iPhone y PC desde el navegador, y se instala en la pantalla de inicio como una app.

Usa **la misma base de Firebase que la app Android** de Salud Familiar: si después instalas el APK, ambas ven los mismos datos.

© Bonmen Systems. Todos los derechos reservados. Prohibida su copia, modificación o distribución sin autorización.

---

## Qué trae

- **Cuentas reales** (correo y contraseña) y **grupo familiar con código de 6 letras**. Cada familia solo ve lo suyo (reglas de seguridad de Firestore).
- **Citas:** familiar, motivo con atajos de especialidad, médico del directorio, fecha y hora, lugar con mapa, avisos (1 semana a la hora exacta), **checklist de preparación** con barra de avance, notas.
- **Completar consulta:** diagnóstico, indicaciones y botón para **agendar el seguimiento**. Pestaña **Historial**.
- **Alarmas con la app cerrada:** cada cita y cada medicamento tiene botón **Alarma** que lo agrega a **Google Calendar** (o descarga un `.ics` para cualquier calendario). En medicamentos crea un evento **diario que se repite** hasta la fecha de fin.
- **Medicamentos:** horarios (atajos cada 8/12/24 h), inicio, fin, indicaciones; en Inicio se marcan las tomas del día.
- **Familia:** color por familiar, tipo de sangre, alergias, padecimientos, seguro, mediciones (peso, presión, glucosa…).
- **Médicos:** directorio con llamar, WhatsApp y mapa.
- **Recetas y estudios:** foto con la cámara o PDF; las fotos se comprimen solas (máx. 6 MB).
- **Compartir** cita por WhatsApp e **invitar** familiares con el código.
- Funciona **sin internet** y sube los cambios al reconectar. Se adapta a cualquier tamaño de pantalla y de letra.
- **Protección:** aviso de propiedad, bloqueo si la copian a otro dominio (`config.js`) y datos protegidos por cuenta y reglas.

---

## Pasos para publicarla

### 1. Probarla en tu PC sin Firebase (opcional)
En la carpeta del proyecto abre una terminal y ejecuta:
```
python -m http.server 8080
```
Entra a `http://localhost:8080/?prueba=1`. Los datos de este modo se guardan solo en ese navegador.

### 2. Firebase (si ya lo creaste para la app Android, usa el mismo proyecto)
1. https://console.firebase.google.com → tu proyecto (o **Agregar proyecto** «Salud Familiar»).
2. **Authentication → Método de acceso → Correo electrónico/contraseña → Habilitar**.
3. **Firestore Database → Crear base de datos** (modo producción). En **Reglas** pega `firestore.rules` y **Publicar**.
4. **Configuración del proyecto (engrane) → Tus apps → icono `</>` (Web)** → nombre «Salud Familiar Web» → Registrar.
   Copia el objeto `firebaseConfig` que te muestra y pégalo en **`config.js`**.

### 3. Publicar en GitHub Pages (gratis)
1. En GitHub (cuenta **bonmen75-sys**) crea un repositorio, p. ej. `salud-familiar`.
   - Para Pages gratis el repositorio debe ser **público** (los datos NO están en el código, están protegidos en Firebase).
2. Sube todos los archivos de esta carpeta (botón **Add file → Upload files**).
3. **Settings → Pages → Branch: main / (root) → Save**. En 1–2 minutos queda en:
   `https://bonmen75-sys.github.io/salud-familiar/`
4. En Firebase: **Authentication → Configuración → Dominios autorizados → Agregar dominio** → `bonmen75-sys.github.io`.

### 4. Blindarla contra copias (recomendado)
- En `config.js`, `dominiosPermitidos` ya trae `bonmen75-sys.github.io`: si alguien copia el código a otro sitio, se bloquea.
- En Firebase deja **solo** tus dominios autorizados (paso 3.4): una copia en otro dominio no puede iniciar sesión.
- En Google Cloud Console → **APIs y servicios → Credenciales** → tu clave de API → **Restricciones de aplicaciones: Sitios web** → agrega `https://bonmen75-sys.github.io/*`.

### 5. Primer uso
1. Abre el enlace en tu celular → **Crear cuenta** → **Crear grupo** («Familia Bonilla»).
2. **Familia → + Familiar** para cada integrante (aunque no tenga celular).
3. En **Familia**, entra a la ficha de cada familiar y toca **Invitar**: le llega por WhatsApp el enlace y su código personal. Crea su cuenta y elige **Unirme con un código**.
4. Instálala: Android (Chrome) menú ⋮ → **Instalar aplicación**; iPhone (Safari) Compartir → **Agregar a inicio**.
5. **Más → Ajustes → Activar notificaciones**. Tú recibes los de todos; cada familiar, solo los suyos.

## Administrador y familiares
- **Administrador:** quien crea el grupo. Ve y edita a toda la familia y recibe los avisos de todos (en Ajustes puede limitarlos).
- **Familiar:** el administrador entra a su ficha (**Familia › nombre › Invitar**) y le manda su **código personal**. Con ese código su cuenta queda ligada a su perfil: **solo ve, edita y recibe avisos de lo suyo**. Las reglas de Firebase lo hacen cumplir, no solo la pantalla.
- **Quien cuida a otro** (p. ej. mamá de un niño): mándale también el código del niño; verá ambos perfiles.
- **Quitar acceso:** en la ficha del familiar › Acceso desde otros celulares › Quitar.
- **Código de administrador** (en Familia): da acceso total; compártelo solo con otro administrador (p. ej. tu pareja).
- Cuando alguien se liga, lo que ya estaba registrado de esa persona le aparece en cuanto el administrador abre la app.
- La app Android todavía no tiene estos permisos: úsala solo tú (administrador) hasta actualizarla.

## Sobre los avisos
- Con la app abierta (o en segundo plano reciente), el navegador muestra los avisos de citas y tomas.
- **Para que suene aunque la app esté cerrada**, usa el botón **Alarma** (Google Calendar). Es gratis y usa las notificaciones del calendario de tu celular.
- La app Android (APK) sí programa alarmas propias sin calendario; es la opción si algún familiar necesita recordatorios estrictos de medicamentos.

## Archivos
```
index.html            Pantalla y estilos
app.js                Lógica de la app (pantallas, formularios, alarmas)
datos-firebase.js     Conexión con Firebase (misma estructura que la app Android)
datos-prueba.js       Modo de prueba sin Firebase (solo localhost)
config.js             Configuración de Firebase y dominios permitidos  ← editar
sw.js                 Funcionamiento sin internet
manifest.webmanifest  Datos para instalarla como app
icon-*.png, icon.svg  Íconos
firestore.rules       Reglas de seguridad para Firebase
```
