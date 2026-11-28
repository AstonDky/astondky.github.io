export const HOME_SECTIONS = [
  { id: 'about', label: 'About', title: 'About' },
  { id: 'research', label: 'Research', title: 'Ongoing Research' },
  { id: 'projects', label: 'Projects', title: 'Projects' },
  { id: 'robots', label: 'Robots', title: 'Robots' },
];

export const NAV_LINKS = HOME_SECTIONS.map(({ id, label }) => ({ href: '/#' + id, label }));
