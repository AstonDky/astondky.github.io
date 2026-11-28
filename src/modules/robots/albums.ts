import { getCollection } from 'astro:content';

export async function getRobotAlbums() {
  const [albums, projects] = await Promise.all([getCollection('robots'), getCollection('projects')]);
  const projectTitles = new Map(projects.map(project => [project.id, project.data.title]));
  return albums.map(album => {
    const title = album.data.projectId && projectTitles.get(album.data.projectId);
    // Standalone albums also work when the Projects module is unavailable.
    return title ? { ...album, data: { ...album.data, title } } : album;
  });
}
