import { useEffect } from 'react';
import { Backup } from './app/Backup';
import { Credits } from './app/Credits';
import { FindPage } from './app/FindPage';
import { Journal } from './app/Journal';
import { Listen } from './app/Listen';
import { Snap } from './app/Snap';
import { Home } from './app/Home';
import { useRoute } from './app/route';
import { Specimen } from './app/Specimen';
import { Tracks } from './app/Tracks';
import { isInstalled, requestPersistence } from './notebook/device';
import { UpdatePrompt } from './pwa/UpdatePrompt';
import { watchQueue } from './snap/queue-runner';
import { InkDefs } from './ui/draw/Drawn';

export function App() {
  const route = useRoute();
  useEffect(() => {
    // Installed apps are granted persistence without a prompt; elsewhere, ask on Backup
    if (isInstalled()) void requestPersistence();
  }, []);
  // Photos saved without signal go to Pl@ntNet once the phone is back online
  useEffect(watchQueue, []);
  return (
    <>
      <InkDefs />
      {route.page === 'find' ? (
        <FindPage key={route.id} id={route.id} />
      ) : route.page === 'journal' ? (
        <Journal />
      ) : route.page === 'specimen' ? (
        <Specimen />
      ) : route.page === 'backup' ? (
        <Backup />
      ) : route.page === 'credits' ? (
        <Credits />
      ) : route.page === 'listen' ? (
        <Listen />
      ) : route.page === 'snap' ? (
        <Snap />
      ) : route.page === 'tracks' ? (
        <Tracks />
      ) : (
        <Home />
      )}
      <UpdatePrompt />
    </>
  );
}
