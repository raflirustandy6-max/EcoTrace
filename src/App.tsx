/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { LoginScreen } from './components/LoginScreen';
import { OperasionalScreen } from './components/OperasionalScreen';
import { OperatorLoginScreen } from './components/OperatorLoginScreen';
import { OpenPublikScreen } from './components/OpenPublikScreen';
import { ComplaintAdminScreen } from './components/complaints/ComplaintAdminScreen';
import { CarbonProject, createEmptyProject, isPublished } from './utils/carbonCalc';
import { fetchProjects, saveProject, deleteProject, loadLocalDraft, saveLocalDraft } from './utils/projectsApi';

type AppMode = 'login' | 'operasional' | 'publik' | 'pengaduan-admin';
const OPERATOR_SESSION_KEY = 'kk_operator_session';

export default function App() {
  const [mode, setMode] = useState<AppMode>('login');
  const [operatorName, setOperatorName] = useState<string>('Teknisi Verifikasi');
  // Sesi masuk Panel Operator (demo, hanya di peramban). Hilang saat tab ditutup atau operator keluar.
  const [operatorAuthed, setOperatorAuthed] = useState<boolean>(() => sessionStorage.getItem(OPERATOR_SESSION_KEY) === '1');
  const operatorLogout = () => {
    sessionStorage.removeItem(OPERATOR_SESSION_KEY);
    setOperatorAuthed(false);
    setMode('login');
  };
  // Portal mulai kosong. Data proyek dimuat dari server (data/projects.json) dan hanya berisi isian operator.
  const [projects, setProjects] = useState<CarbonProject[]>([]);
  const [projectsStatus, setProjectsStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [draftProject, setDraftProject] = useState<CarbonProject>(() => loadLocalDraft() ?? createEmptyProject());

  const loadProjects = React.useCallback(async () => {
    setProjectsStatus('loading');
    try {
      setProjects(await fetchProjects('all'));
      setProjectsStatus('ready');
    } catch {
      setProjectsStatus('error');
    }
  }, []);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  // Draf yang sedang diketik disimpan di peramban agar tidak hilang saat halaman dimuat ulang.
  useEffect(() => {
    saveLocalDraft(draftProject);
  }, [draftProject]);
  const [selectedPublikProjectId, setSelectedPublikProjectId] = useState<string | null>(null);
  // Pratinjau Open Publik untuk draf yang belum dipublikasikan (tidak tersimpan ke server).
  const [previewProject, setPreviewProject] = useState<CarbonProject | null>(null);
  const publishedProjects = projects.filter(isPublished);

  // Support ?autostart=1 to jump directly to Open Publik main view
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      setMode('publik');
    } else if (params.get('mode') === 'operasional') {
      setMode('operasional');
    } else if (params.get('mode') === 'pengaduan-admin') {
      setMode('pengaduan-admin');
    }
  }, []);

  const handleLoginOperasional = (username: string) => {
    setOperatorName(username);
    setMode('operasional');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenPublik = () => {
    setSelectedPublikProjectId(null);
    setMode('publik');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  /** Menyimpan proyek ke server. Daftar lokal hanya diperbarui bila server menerima data. */
  const handlePublishDraft = async (publishedProject: CarbonProject): Promise<{ ok: boolean; error?: string }> => {
    const result = await saveProject(publishedProject);
    if (!result.ok || !result.project) return { ok: false, error: result.error };
    const saved = result.project;
    setProjects((prev) => [saved, ...prev.filter((p) => p.id !== saved.id)]);
    setDraftProject(saved);
    return { ok: true };
  };

  /** Simpan tanpa mengganti draf yang sedang dibuka (dipakai oleh impor massal). */
  const handleSaveImported = async (project: CarbonProject): Promise<{ ok: boolean; error?: string }> => {
    const result = await saveProject(project);
    if (!result.ok || !result.project) return { ok: false, error: result.error };
    const saved = result.project;
    setProjects((prev) => [saved, ...prev.filter((p) => p.id !== saved.id)]);
    return { ok: true };
  };

  const handleDeleteProject = async (projectId: string): Promise<{ ok: boolean; error?: string }> => {
    const result = await deleteProject(projectId);
    if (!result.ok) return result;
    setProjects((prev) => prev.filter((p) => p.id !== projectId));
    if (draftProject.id === projectId) setDraftProject(createEmptyProject());
    return { ok: true };
  };

  const handleSelectProjectToEdit = (project: CarbonProject) => {
    setDraftProject({ ...project });
    setMode('operasional');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSwitchToOpenPublikFromOperasional = (projectId?: string) => {
    // Hanya proyek yang sudah diterbitkan (tersimpan di server) yang tampil di Open Publik.
    const existsInProjects = !!projectId && publishedProjects.some((p) => p.id === projectId);
    setSelectedPublikProjectId(existsInProjects ? projectId! : null);
    setMode('publik');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (mode === 'login') {
    return (
      <LoginScreen
        onLoginOperasional={handleLoginOperasional}
        onOpenPublik={handleOpenPublik}
        onOpenComplaintAdmin={() => setMode('pengaduan-admin')}
      />
    );
  }

  if (mode === 'pengaduan-admin') {
    return <ComplaintAdminScreen onExit={() => setMode('login')} />;
  }

  if (mode === 'operasional' && !operatorAuthed) {
    return (
      <OperatorLoginScreen
        onLogin={() => {
          sessionStorage.setItem(OPERATOR_SESSION_KEY, '1');
          setOperatorAuthed(true);
          window.scrollTo({ top: 0 });
        }}
        onExit={() => setMode('login')}
      />
    );
  }

  if (mode === 'operasional' && previewProject) {
    return (
      <div>
        <div role="status" className="sticky top-0 z-[70] flex flex-wrap items-center justify-center gap-3 bg-amber-100 border-b border-amber-300 px-4 py-2 text-sm font-semibold text-amber-950">
          <span>Pratinjau — belum dipublikasikan. Hanya Anda yang melihat tampilan ini.</span>
          <button
            type="button"
            onClick={() => {
              setPreviewProject(null);
              window.scrollTo({ top: 0 });
            }}
            className="rounded-lg bg-amber-950 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
          >
            Kembali ke Panel Operator
          </button>
        </div>
        <OpenPublikScreen
          projects={[previewProject]}
          projectsStatus="ready"
          selectedProjectId={previewProject.id}
          onSelectProject={() => undefined}
          onSwitchToLogin={() => setPreviewProject(null)}
          onSwitchToOperasional={() => setPreviewProject(null)}
        />
      </div>
    );
  }

  if (mode === 'operasional') {
    return (
      <OperasionalScreen
        operatorName={operatorName}
        projects={projects}
        projectsStatus={projectsStatus}
        draftProject={draftProject}
        onUpdateDraft={setDraftProject}
        onSaveProject={handlePublishDraft}
        onSaveImported={handleSaveImported}
        onPreview={(p) => {
          setPreviewProject({ ...p });
          window.scrollTo({ top: 0 });
        }}
        onDeleteProject={handleDeleteProject}
        onNewDraft={() => setDraftProject(createEmptyProject())}
        onSelectProjectToEdit={handleSelectProjectToEdit}
        onSwitchToOpenPublik={handleSwitchToOpenPublikFromOperasional}
        onLogout={operatorLogout}
      />
    );
  }

  return (
    <OpenPublikScreen
      projects={publishedProjects}
      projectsStatus={projectsStatus}
      onRetryLoad={loadProjects}
      selectedProjectId={selectedPublikProjectId}
      onSelectProject={setSelectedPublikProjectId}
      onSwitchToLogin={() => setMode('login')}
      onSwitchToOperasional={(projectToEdit) => {
        if (projectToEdit) {
          setDraftProject({ ...projectToEdit });
        }
        setMode('operasional');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }}
    />
  );
}
