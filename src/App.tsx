import { useCallback, useState } from 'react';
import type { Event, EventType } from './data/schema';
import { Intro } from './components/Intro';
import { Dashboard } from './components/Dashboard';
import { ProjectSetup } from './components/ProjectSetup';
import { EventEditor } from './components/EventEditor';
import { saveProject } from './lib/projects';

type Screen = 'intro' | 'dashboard' | 'setup' | 'editor';

export default function App() {
  const [screen, setScreen] = useState<Screen>('intro');
  const [setupType, setSetupType] = useState<EventType>('xv');
  const [project, setProject] = useState<Event | null>(null);

  const goDashboard = useCallback(() => setScreen('dashboard'), []);

  const startNewProject = useCallback((type: EventType) => {
    setSetupType(type);
    setScreen('setup');
  }, []);

  const openProject = useCallback((event: Event) => {
    setProject(event);
    setScreen('editor');
  }, []);

  const createProject = useCallback(async (event: Event) => {
    try {
      await saveProject(event);
    } catch {
      // Sin servidor el editor sigue funcionando en memoria y avisa al guardar.
    }
    setProject(event);
    setScreen('editor');
  }, []);

  const exitEditor = useCallback(() => {
    setProject(null);
    setScreen('dashboard');
  }, []);

  if (screen === 'intro') {
    return <Intro onDone={goDashboard} />;
  }

  if (screen === 'dashboard') {
    return <Dashboard onNewProject={startNewProject} onOpenProject={openProject} />;
  }

  if (screen === 'setup') {
    return <ProjectSetup type={setupType} onBack={goDashboard} onCreate={createProject} />;
  }

  if (!project) {
    return <Dashboard onNewProject={startNewProject} onOpenProject={openProject} />;
  }

  return <EventEditor key={project.id} event={project} onExit={exitEditor} />;
}
