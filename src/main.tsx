import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

const root = createRoot(document.getElementById('root')!);

if (import.meta.env.VITE_STATIC_DEMO === 'true') {
  // Versi GitHub Pages: API ditiru di peramban (lihat src/demo/mockApi.ts).
  Promise.all([import('./demo/mockApi'), import('./demo/DemoBanner')]).then(([api, banner]) => {
    api.installMockApi();
    const DemoBanner = banner.default;
    root.render(
      <>
        <DemoBanner />
        <App />
      </>
    );
  });
} else {
  root.render(<App />);
}
