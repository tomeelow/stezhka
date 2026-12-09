import { useEffect } from 'react';
import { Backup } from './app/Backup';
import { Credits } from './app/Credits';
import { FindPage } from './app/FindPage';
import { Journal } from './app/Journal';
import { Listen } from './app/Listen';
import { Home, SENSES } from './app/Home';
import { useRoute } from './app/route';
import { SensePage } from './app/SensePage';
import { Specimen } from './app/Specimen';
import { isInstalled, requestPersistence } from './notebook/device';
import { UpdatePrompt } from './pwa/UpdatePrompt';
import { InkDefs } from './ui/draw/Drawn';

export function App() {
  const route = useRoute();
  useEffect(() => {
    // Installed apps are granted persistence without a prompt; elsewhere, ask on Backup
    if (isInstalled()) void requestPersistence();
  }, []);
  const sense = SENSES.find((candidate) => candidate.route === route.page);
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
      ) : sense ? (
        <SensePage sense={sense} />
      ) : (
        <Home />
      )}
      <UpdatePrompt />
    </>
  );
}
