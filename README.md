# PrestaHD Versión Nativa (React Native + Expo)

Esta es la versión **100% Nativa** de PrestaHD. A diferencia de la versión anterior que corría dentro de un navegador (WebView), esta versión utiliza componentes nativos de Android para una experiencia mucho más fluida.

## 🚀 Cómo ejecutar esta versión

1. **Instalar Dependencias**:
   Abre una terminal en esta carpeta (`native_version`) y ejecuta:
   ```bash
   npm install
   ```

2. **Iniciar el Servidor de Desarrollo**:
   ```bash
   npx expo start
   ```

3. **Ver en tu celular**:
   - Descarga la app **Expo Go** desde la Play Store en tu Android.
   - Escanea el código QR que aparecerá en tu terminal.

## 📁 Estructura del Proyecto
- `App.tsx`: Punto de entrada y configuración de navegación.
- `src/firebase.ts`: Conexión con tu base de datos actual.
- `src/screens/`: Aquí estarán todas las pantallas nativas (actualmente DashboardScreen).

## 🛠️ Estado de la Migración
He comenzado la migración con el **Dashboard**. Notarás que la fluidez es muy superior y los componentes se sienten "reales".
- [x] Configuración Inicial
- [x] Conexión Firebase
- [x] Pantalla de Dashboard (Prototipo Nativo)
- [ ] Pantalla de Clientes
- [ ] Pantalla de Préstamos
- [ ] Pantalla de Abonos
