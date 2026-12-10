import { useEffect, useState } from 'react';
import { BirdnetSpike } from './BirdnetSpike';
import { MicSpike } from './MicSpike';
import { StorageSpike } from './StorageSpike';

const SPIKES = {
  mic: { title: 'A · Mic', component: MicSpike },
  birdnet: { title: 'B · BirdNET', component: BirdnetSpike },
  storage: { title: 'C · Storage', component: StorageSpike },
} as const;

type SpikeId = keyof typeof SPIKES;
const IDS: readonly SpikeId[] = ['mic', 'birdnet', 'storage'];

function fromHash(): SpikeId {
  const id = location.hash.slice(1);
  return id === 'birdnet' || id === 'storage' ? id : 'mic';
}

// Outside JSX: jsx-a11y can't resolve `import.meta` in a prop, and warns on every lint
const APP_HREF = import.meta.env.BASE_URL;

export function SpikesApp() {
  const [spike, setSpike] = useState<SpikeId>(fromHash);
  useEffect(() => {
    const onHash = () => {
      setSpike(fromHash());
    };
    addEventListener('hashchange', onHash);
    return () => {
      removeEventListener('hashchange', onHash);
    };
  }, []);
  const Spike = SPIKES[spike].component;
  return (
    <main>
      <h1>Phase 0 spikes</h1>
      <p>
        Run each spike on a real phone, then paste the results into <code>docs/ADR.md</code>.{' '}
        <a href={APP_HREF}>Back to the app</a>
      </p>
      <nav aria-label="Spikes">
        {IDS.map((id) => (
          <a key={id} href={`#${id}`} aria-current={id === spike ? 'page' : undefined}>
            {SPIKES[id].title}
          </a>
        ))}
      </nav>
      <Spike key={spike} />
    </main>
  );
}
