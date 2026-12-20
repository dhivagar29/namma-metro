import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// Keep React in the menu entry: the renderer loads only on entering a drive.
export default defineConfig({plugins:[react()],build:{rollupOptions:{output:{manualChunks:{three:['three']}}}}});
