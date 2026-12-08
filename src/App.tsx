import { UpdatePrompt } from './pwa/UpdatePrompt';

/** The Phase 0 shell: installable and offline. The notebook itself arrives in Phase 1. */
export function App() {
  return (
    <main>
      <h1 lang="uk">Стежка</h1>
      <p>Stezhka · a pocket naturalist’s notebook</p>
      <p>
        <a href={`${import.meta.env.BASE_URL}spikes/`}>Phase 0 spikes</a>
      </p>
      <UpdatePrompt />
    </main>
  );
}
