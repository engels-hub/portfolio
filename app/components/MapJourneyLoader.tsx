'use client';

import dynamic from 'next/dynamic';

const MapJourney = dynamic(() => import('./MapJourney'), { ssr: false });

export default MapJourney;
