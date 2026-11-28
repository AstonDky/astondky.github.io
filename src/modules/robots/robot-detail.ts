document.querySelectorAll<HTMLElement>('[data-robot-detail]').forEach(detail=>{
  const buttons=[...detail.querySelectorAll<HTMLButtonElement>('[data-select-photo]')];
  const selectPhoto=(id:string)=>{
    if(!buttons.some(button=>button.dataset.selectPhoto===id))return;
    detail.querySelectorAll<HTMLElement>('[data-detail-photo]').forEach(photo=>{photo.hidden=photo.dataset.detailPhoto!==id;});
    buttons.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.selectPhoto===id)));
  };
  const initial = buttons.find(button => button.getAttribute('aria-pressed') === 'true') ?? buttons[0];
  selectPhoto(initial?.dataset.selectPhoto??'');
  selectPhoto(new URLSearchParams(location.search).get('photo')??'');
  buttons.forEach(button=>button.addEventListener('click',()=>{
    const id=button.dataset.selectPhoto!;
    selectPhoto(id);
    const url = new URL(location.href);
    url.searchParams.set('photo', id);
    history.replaceState(history.state, '', url);
  }));
  const picker=detail.querySelector<HTMLElement>('[data-photo-picker]');
  if(picker)picker.hidden=false;
});
const returnLink = document.querySelector<HTMLAnchorElement>('[data-return-robots]');
if (returnLink) {
  const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  const referrer = document.referrer ? new URL(document.referrer) : null;
  const homepage = new URL(returnLink.href);
  const canReturn = history.state?.homepageRobotsReturn === true
    || (navigation?.type === 'navigate' && history.length > 1
      && referrer?.origin === location.origin && referrer.pathname === homepage.pathname);
  if (canReturn) {
    try {
      history.replaceState({ ...history.state, homepageRobotsReturn: true }, '');
    } catch {
      // Returning in this document still works when history metadata cannot be saved.
    }
    returnLink.addEventListener('click', (event) => {
      if (event.defaultPrevented || event.button !== 0 || history.length <= 1
        || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey
        || returnLink.hasAttribute('download') || (returnLink.target && returnLink.target !== '_self')) return;
      event.preventDefault();
      history.back();
    });
  }
}
