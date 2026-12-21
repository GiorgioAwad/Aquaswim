const PATHS = {
  box: 'M4 4h16v16H4z M8 9h8 M8 13h8 M8 17h5',
  transfer: 'M3 7h17l-4-4 M21 17H4l4 4 M20 7l-4 4 M4 17l4-4',
  photo: 'M3 4h18v16H3z M3 17l6-6 4 4 3-3 5 5 M16 8a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
  text: 'M4 7V4h16v3 M12 4v16 M8 20h8',
  hero: 'M3 10 12 3l9 7v10H3z M9 20v-7h6v7',
  stats: 'M4 20V10h3v10z M11 20V4h3v16z M18 20v-7h3v7z',
  programs: 'm2 8 10-5 10 5-10 5z M2 12l10 5 10-5 M2 16l10 5 10-5',
  institutional: 'M12 21a9 9 0 1 0 0-18 9 9 0 1 0 0 18 M12 11v5 M12 7.5v.1',
  method: 'M2 6q2.5-3 5 0t5 0 5 0 5 0 M2 12q2.5-3 5 0t5 0 5 0 5 0 M2 18q2.5-3 5 0t5 0 5 0 5 0',
  team: 'M8 11a4 4 0 1 0 0-8 4 4 0 1 0 0 8 M2 21v-2a6 5 0 0 1 12 0v2 M16 4a4 4 0 0 1 0 7 M17 14q5 1 5 7',
  reels: 'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2 M3 9h18 M8 3l3 6 M14 3l3 6 M10 12l5 2.8-5 2.7z',
  resources: 'M5 2h9l5 5v15H5z M14 2v6h5 M9 12h6 M9 16h4',
  location: 'M20 10q0 5-8 12-8-7-8-12a8 8 0 1 1 16 0 M12 13a3 3 0 1 0 0-6 3 3 0 1 0 0 6',
  signup: 'M15 4h4v17H5V4h4 M9 2h6v4H9z M8 14l3 3 5-6',
  seo: 'M10 17a7 7 0 1 0 0-14 7 7 0 1 0 0 14 M15 15l6 6',
  organization: 'M4 21V3h11v18 M15 9h5v12 M2 21h20 M8 7h3 M8 11h3 M8 15h3',
  contact: 'M4 3h5l1 5-3 2q2 5 7 7l2-3 5 1v5q0 2-4 1Q4 18 3 6q0-3 1-3',
  social: 'M6 15a3 3 0 1 0 0-6 3 3 0 1 0 0 6 M18 8a3 3 0 1 0 0-6 3 3 0 1 0 0 6 M18 22a3 3 0 1 0 0-6 3 3 0 1 0 0 6 M9 10l6-4 M9 14l6 4',
  header: 'M3 4h18v16H3z M3 9h18',
  footer: 'M3 4h18v16H3z M3 15h18',
  upload: 'M12 16V3 M6 9l6-6 6 6 M3 15v5h18v-5',
  publish: 'M3 10 21 3l-7 18-3-8z M11 13 21 3',
  desktop: 'M2 4h20v13H2z M12 17v4 M8 21h8',
  mobile: 'M7 2h10q1 0 1 2v16q0 2-1 2H7q-1 0-1-2V4q0-2 1-2 M11 18h2',
  expand: 'M4 9V4h5 M15 4h5v5 M4 15v5h5 M20 15v5h-5',
  close: 'M5 5l14 14 M5 19 19 5',
  external: 'M14 4h6v6 M20 4 10 14 M10 5H4v15h15v-6',
  check: 'M4 12l5 5L20 6',
  history: 'M3 4v6h6 M3 10a9 9 0 1 1 1 7 M12 7v5l3 2',
  undo: 'M9 5 3 11l6 6 M3 11h12q6 0 6 7',
  order: 'M7 20V4L3 8 M7 4l4 4 M17 4v16l-4-4 M17 20l4-4',
  eye: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
  eyeOff: 'M3 3l18 18 M10.6 5.1A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.1 M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7c1.7 0 3.2-.5 4.5-1.2',
  up: 'm6 15 6-6 6 6',
  down: 'm6 9 6 6 6-6',
  trash: 'M4 7h16 M10 11v6 M14 11v6 M6 7l1 13h10l1-13 M9 7V4h6v3',
  plus: 'M12 5v14 M5 12h14',
  back: 'M15 18l-6-6 6-6'
};

/** Ícono de línea; el texto accesible lo da el botón que lo contiene. */
export function Icon({ name }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d={PATHS[name]} />
    </svg>
  );
}
