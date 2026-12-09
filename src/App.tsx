import { Home, SENSES } from './app/Home';
import { useRoute } from './app/route';
import { SensePage } from './app/SensePage';
import { Specimen } from './app/Specimen';
import { UpdatePrompt } from './pwa/UpdatePrompt';
import { InkDefs } from './ui/draw/Drawn';

export function App() {
  const route = useRoute();
  const sense = SENSES.find((candidate) => candidate.route === route);
  return (
    <>
      <InkDefs />
      {route === 'specimen' ? <Specimen /> : sense ? <SensePage sense={sense} /> : <Home />}
      <UpdatePrompt />
    </>
  );
}
