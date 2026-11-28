const sections=[...document.querySelectorAll<HTMLElement>('.home-section')];
const links=[...document.querySelectorAll<HTMLAnchorElement>('.nav-link')];
function updateNavigation(){
  const section=sections.filter(section=>section.getBoundingClientRect().top<=120).at(-1)??sections[0];
  const id=section?.id??location.pathname.split('/')[1];
  links.forEach(link=>{const active=link.hash==='#'+id;link.classList.toggle('active',active);if(active)link.setAttribute('aria-current','location');else link.removeAttribute('aria-current');});
}
updateNavigation();
window.addEventListener('scroll',updateNavigation,{passive:true});
