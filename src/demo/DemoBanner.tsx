import { resetDemoData } from './mockApi';

/** Pita tipis yang hanya tampil pada versi demo statis (GitHub Pages). */
export default function DemoBanner() {
  return (
    <div className="bg-slate-900 text-slate-100 text-xs">
      <div className="max-w-7xl mx-auto px-4 py-1.5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center">
        <span>Versi demo. Data yang diisi hanya tersimpan di peramban ini dan tidak terhubung dengan instansi pemerintah.</span>
        <button
          type="button"
          onClick={() => {
            resetDemoData();
            window.location.reload();
          }}
          className="font-semibold underline underline-offset-2 hover:text-white"
        >
          Atur ulang data demo
        </button>
      </div>
    </div>
  );
}
