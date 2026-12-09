const costumeStudyDimension = '中国古代衣冠与定妆';

function costumeComparisonIsActive() {
 return category === 'fashion_history' && $('dimension-filter').value === costumeStudyDimension && !query && !styleFilter;
}

function renderCostumeNavigation() {
 const nav = $('costume-atlas-nav');
 nav.hidden = category !== 'fashion_history' || view !== 'terms';
 if (nav.hidden) return;
 const current = $('dimension-filter').value;
 const dimensions = [costumeStudyDimension, ...D.costume_atlas.tracks.map(track => track.name)];
 nav.innerHTML = dimensions.map(dimension => {
  const params = new URLSearchParams({section: 'fashion_history', dimension, lang: AtlasI18n.locale});
  return `<a class="btn" href="?${esc(params)}"${current === dimension ? ' aria-current="page"' : ''}>${esc(localizedText(dimension))}</a>`;
 }).join('');
}

function costumeComparisonColumn(entry) {
 const visual = displayedEntryVisual(entry, 'auto');
 const width = Math.min(100, visual ? 150 * visual.aspect : 100);
 return `<th scope="col"><button type="button" class="costume-compare-entry" data-detail="${esc(entry.id)}">
  <span class="costume-compare-image" style="--fit:${width}%">${thumb(entry, 'auto', visual)}</span>
  <strong>${esc(entryName(entry))}</strong><small>${esc(localizedText(entry.history_period))}</small>
 </button></th>`;
}

function renderCostumeComparisons() {
 const {comparisons, fields} = D.costume_atlas;
 const locale = AtlasI18n.locale;
 $('costume-comparisons').innerHTML = `<nav class="costume-comparison-links" aria-label="${esc(t('选择对照专题'))}">
  ${comparisons.map(group => `<a href="#costume-${esc(group.id)}">${esc(t(group.title))} <span aria-hidden="true">↓</span></a>`).join('')}
 </nav>${comparisons.map(group => {
  const title = t(group.title);
  return `<section class="costume-compare-group" id="costume-${esc(group.id)}" aria-labelledby="costume-title-${esc(group.id)}">
   <h2 id="costume-title-${esc(group.id)}">${esc(title)}</h2>
   <div class="costume-compare-scroll" role="region" tabindex="0" aria-label="${esc(title)}">
    <table class="costume-compare-table" style="--costume-columns:${group.items.length}">
     <thead><tr><th scope="col">${esc(t('观察项'))}</th>${group.items.map(item => costumeComparisonColumn(E.get(item.id))).join('')}</tr></thead>
     <tbody>${fields.map((field, index) => `<tr><th scope="row">${esc(t(field))}</th>${group.items.map(item => `<td>${esc(item.traits[index][locale] ?? item.traits[index].zh)}</td>`).join('')}</tr>`).join('')}</tbody>
    </table>
   </div>
  </section>`;
 }).join('')}`;
}

function costumeRelatedEntries(entry) {
 const references = D.costume_atlas.links[entry.id];
 if (!references?.length) return '';
 return `<section class="costume-related" aria-labelledby="costume-related-title">
  <h3 id="costume-related-title">${esc(t('相关服饰与细节'))}</h3>
  <div class="costume-related-grid">${references.map(id => {
   const related = E.get(id);
   const visual = displayedEntryVisual(related, 'auto');
   const width = Math.min(100, visual ? 75 * visual.aspect : 100);
   return `<button type="button" data-detail="${esc(id)}">
    <span class="costume-related-image" style="--fit:${width}%">${thumb(related, 'auto', visual)}</span>
    <span>${esc(entryName(related))}</span>
   </button>`;
  }).join('')}</div>
 </section>`;
}

function isCostumePlate(entry) {
 return D.costume_atlas.tracks.some(track => track.id === entry.history_track);
}
