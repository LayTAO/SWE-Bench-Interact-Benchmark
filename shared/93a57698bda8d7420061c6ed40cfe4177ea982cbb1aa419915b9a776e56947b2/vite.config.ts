import {candidateWorkspace} from './candidate-workspace.mjs'
import react from '@vitejs/plugin-react'
import {defineConfig} from 'vite'

export default defineConfig({
  plugins: [candidateWorkspace(), react()],
  resolve: {dedupe: ['react', 'react-dom']},
  // Workspace source is excluded from optimization. Discover its external
  // dependencies before the browser loads, so a late optimizer pass cannot
  // remove chunks that the initial page is still requesting. The nested root
  // points to the prepared candidate, not the published react-aria-components.
  optimizeDeps: {
    include: [
      'react', 'react-dom', 'react-dom/client', 'react/jsx-runtime', 'react/jsx-dev-runtime',
      'repro-candidate-workspace > client-only',
      'repro-candidate-workspace > use-sync-external-store/shim/index.js',
      'repro-candidate-workspace > clsx',
      'repro-candidate-workspace > intl-messageformat',
    ],
  },
  server: {host: '127.0.0.1', port: 5173, strictPort: true},
})
