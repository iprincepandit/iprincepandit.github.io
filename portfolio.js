'use strict';
document.documentElement.classList.remove('no-js');
const $ = selector => document.querySelector(selector);
const header = $('.site-header');
const menu = $('#menu');
const nav = $('#nav');
const navLinks = [...nav.querySelectorAll('a')];
const sections = navLinks.map(a => $(a.hash));
const extra = $('#extra');
const more = $('#more');
const dialog = $('#case-dialog');
const body = $('#case-body');
const copyButton = $('#copy');
const year = new Date().getFullYear();
if (year >= 2026) $('#year').textContent = year;

function setMenu(open) {
  header.classList.toggle('nav-open', open);
  menu.setAttribute('aria-expanded', String(open));
  menu.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  menu.querySelector('use').setAttribute('href', open ? '#i-close' : '#i-menu');
}
menu.hidden = false;
menu.addEventListener('click', () => setMenu(!header.classList.contains('nav-open')));
document.addEventListener('click', event => {
  if (header.classList.contains('nav-open') && !menu.contains(event.target)) setMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && header.classList.contains('nav-open')) {
    setMenu(false);
    menu.focus();
  }
});
header.addEventListener('focusout', event => {
  if (!header.contains(event.relatedTarget)) setMenu(false);
});
window.matchMedia('(max-width: 47.99rem)').addEventListener('change', () => setMenu(false));
let scheduled = false;
function refreshNavigation() {
  scheduled = false;
  const atEnd = Math.ceil(scrollY + innerHeight) >= document.documentElement.scrollHeight - 4;
  const threshold = header.offsetHeight + Math.min(innerHeight * 0.23, 170);
  let active = 0;
  sections.forEach((section, i) => { if (section.getBoundingClientRect().top <= threshold) active = i; });
  if (atEnd) {
    const education = sections.indexOf($('#education'));
    // A tall screen can show Education and Contact together at the end.
    const educationInView = location.hash === '#education' &&
      sections[education].getBoundingClientRect().top >= header.offsetHeight - 2;
    active = educationInView ? education : sections.length - 1;
  }
  navLinks.forEach((link,i) => {
    if (i === active) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
}
function queueRefresh() {
  if (!scheduled) {
    scheduled = true;
    requestAnimationFrame(refreshNavigation);
  }
}
window.addEventListener('scroll', queueRefresh, {passive:true});
window.addEventListener('resize', queueRefresh);
window.addEventListener('load', queueRefresh);
function showExtra(open) {
  extra.hidden = !open;
  more.setAttribute('aria-expanded',String(open));
  more.querySelector('span').textContent = open ? 'Show less' : 'View all 6';
  $('#project-heading span').textContent = open ? 'All projects' : 'Selected projects';
  queueRefresh();
}
more.hidden = false;
showExtra(false);
more.addEventListener('click', () => showExtra(extra.hidden));

// Store an addressable project in the hash so every case study has a shareable link.
function findProject() {
  const target = document.getElementById(location.hash.slice(1));
  return target?.classList.contains('project') ? target : null;
}
function showProject(project) {
  if (extra.contains(project)) showExtra(true);
  const title = document.createElement('h2');
  title.id = 'case-title';
  title.textContent = project.querySelector('h3').textContent;
  const content = document.createElement('div');
  $('#case-label').textContent = title.textContent;
  content.className = 'case-content';
  content.append(project.querySelector('.category').cloneNode(true),title,project.querySelector('.case').cloneNode(true));
  body.replaceChildren(project.querySelector('.art').cloneNode(true),content);
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  dialog.classList.remove('has-scrolled');
}
function followLocation() {
  const project = findProject();
  if (project) {
    showProject(project);
    if (!history.state?.fromProjectList) $('#projects').scrollIntoView({behavior:'instant'});
  } else if (dialog.open) dialog.close();
}
document.querySelectorAll('.case-link, .text-link').forEach(link => {
  link.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || event.button) return;
    event.preventDefault();
    history.pushState({fromProjectList:true}, '', link.hash);
    showProject(findProject());
  });
});
dialog.addEventListener('close', () => {
  if (findProject()) {
    if (history.state?.fromProjectList) history.back();
    else history.replaceState(null, '', '#projects');
  }
  body.replaceChildren();
  queueRefresh();
});
dialog.addEventListener('scroll', () => {
  dialog.classList.toggle('has-scrolled', dialog.scrollTop > 42);
}, {passive:true});
dialog.addEventListener('click', e => {
  if (e.target === dialog) dialog.close();
});
window.addEventListener('hashchange', () => { followLocation(); queueRefresh(); });
followLocation();
refreshNavigation();

let resetCopy;
copyButton.hidden = false;
copyButton.addEventListener('click', async () => {
  const link = $('.email-row a');
  const value = link.textContent.trim();
  const status = $('#copied');
  clearTimeout(resetCopy);
  try {
    await navigator.clipboard.writeText(value);
    copyButton.querySelector('use').setAttribute('href','#i-check');
    status.textContent = 'Email copied';
  } catch {
    const range = document.createRange();
    range.selectNodeContents(link);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    status.textContent = document.execCommand('copy') ? 'Email copied' : 'Email selected. Copy to clipboard.';
  }
  resetCopy = setTimeout(() => {
    status.textContent = '';
    copyButton.querySelector('use').setAttribute('href','#i-copy');
  },2400);
});

// Display the original framing in the viewer. Fetch the movie only on request.
const viewer = $('#viewer');
const stage = $('#viewer-stage');
let gallery = [];
let currentScene = 0;
let gesture;
function clearStage() {
  const video = stage.querySelector('video');
  if (video) {
    video.pause();
    video.removeAttribute('src');
    video.load();
  }
  stage.replaceChildren();
}
function displayScene(index) {
  clearStage();
  currentScene = (index + gallery.length) % gallery.length;
  const scene = gallery[currentScene];
  const preview = scene.querySelector('img');
  $('#viewer-count').textContent = (currentScene + 1) + ' / ' + gallery.length;
  $('#viewer-caption').textContent = scene.dataset.caption;
  if (scene.classList.contains('film')) {
    const video = document.createElement('video');
    video.controls = true;
    video.playsInline = true;
    video.muted = true;
    video.poster = preview.src;
    video.setAttribute('aria-label',preview.alt);
    video.src = scene.href;
    video.addEventListener('error', () => {
      if (!video.hasAttribute('src')) return;
      const fallback = document.createElement('a');
      fallback.href = scene.href;
      fallback.textContent = 'Open the riverside video';
      fallback.className = 'btn outline';
      video.replaceWith(fallback);
    });
    stage.append(video);
    video.play().catch(() => { /* Use the native controls when playback requires an extra tap. */ });
  } else {
    const frame = document.createElement('div');
    frame.className = 'framed ' + (scene.closest('.dharwad') ? 'dharwad ' : '') +
      [...scene.classList].filter(c => c !== 'scene' && c !== 'lead-scene').join(' ');
    const img = preview.cloneNode();
    img.loading = 'eager';
    frame.style.setProperty('--ratio',preview.width && preview.naturalWidth ?
      preview.naturalWidth / preview.naturalHeight :
      Number(preview.getAttribute('width')) / Number(preview.getAttribute('height')));
    frame.append(img);
    stage.append(frame);
  }
}
document.querySelectorAll('.campus-gallery').forEach(group => {
  const items = [...group.querySelectorAll('.scene')];
  items.forEach((item,index) => {
    item.setAttribute('aria-haspopup','dialog');
    item.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || event.button) return;
      event.preventDefault();
      gallery = items;
      viewer.showModal();
      displayScene(index);
    });
  });
});
$('#viewer-close').addEventListener('click', () => viewer.close());
$('#prev-scene').addEventListener('click', () => displayScene(currentScene - 1));
$('#next-scene').addEventListener('click', () => displayScene(currentScene + 1));
viewer.addEventListener('click', event => { if (event.target === viewer) viewer.close(); });
viewer.addEventListener('close', () => { clearStage(); gesture = null; });
viewer.addEventListener('keydown', event => {
  if (event.target.tagName === 'VIDEO') return;
  if (event.key === 'ArrowLeft') displayScene(currentScene - 1);
  if (event.key === 'ArrowRight') displayScene(currentScene + 1);
});
stage.addEventListener('touchstart', event => {
  gesture = event.touches.length === 1 && event.target.tagName !== 'VIDEO' ? event.touches[0] : null;
}, { passive:true });
stage.addEventListener('touchend', event => {
  if (!gesture) return;
  const dx = event.changedTouches[0].clientX - gesture.clientX;
  const dy = event.changedTouches[0].clientY - gesture.clientY;
  if (Math.abs(dx) > Math.max(48,2*Math.abs(dy))) displayScene(currentScene + (dx < 0 ? 1 : -1));
  gesture = null;
}, { passive:true });
