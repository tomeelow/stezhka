import { useRegisterSW } from 'virtual:pwa-register/react';

/** A new version waits until the user says so: reloading mid-recording would lose it. */
export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW();
  if (!needRefresh) return null;
  return (
    <div className="update" role="status">
      <span>A new version of Stezhka is ready.</span>
      <button type="button" onClick={() => void updateServiceWorker(true)}>
        Reload
      </button>
    </div>
  );
}
