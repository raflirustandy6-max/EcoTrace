import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { installRevealAnimations } from './utils/animations';

installRevealAnimations();

const root = createRoot(document.getElementById('root')!);

if (import.meta.env.VITE_STATIC_DEMO === 'true') {
  // Versi GitHub Pages: API ditiru di peramban (lihat src/demo/mockApi.ts).
  import('./demo/mockApi').then((api) => {
    api.installMockApi();
    root.render(<App />);
  });
} else {
  root.render(<App />);
}
