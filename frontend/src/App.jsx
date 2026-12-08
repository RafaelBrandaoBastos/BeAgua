import { useEffect, useState } from 'react';
import { getHealth } from './services/api.js';

export default function App() {
  const [status, setStatus] = useState('...');

  useEffect(() => {
    getHealth().then((d) => setStatus(d.status)).catch(() => setStatus('offline'));
  }, []);

  return (
    <main>
      <h1>BeAgua</h1>
      <p>API: {status}</p>
    </main>
  );
}
