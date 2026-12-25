/* 墨问 · 线性图标集 */
(function () {
  'use strict';
  const M = (window.MOWEN = window.MOWEN || {});

  const P = {
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.2 4.2"/>',
    sun: '<circle cx="12" cy="12" r="3.6"/><path d="M12 2.8v2.1M12 19.1v2.1M4.5 4.5l1.5 1.5M18 18l1.5 1.5M2.8 12h2.1M19.1 12h2.1M4.5 19.5 6 18M18 6l1.5-1.5"/>',
    moon: '<path d="M20.2 14.2A8.2 8.2 0 0 1 9.8 3.8a8.4 8.4 0 1 0 10.4 10.4Z"/>',
    arrowRight: '<path d="M4 12h15"/><path d="m13 6 6 6-6 6"/>',
    arrowLeft: '<path d="M20 12H5"/><path d="m11 6-6 6 6 6"/>',
    arrowUpRight: '<path d="M7 17 17 7"/><path d="M8 7h9v9"/>',
    bookmark: '<path d="M6.5 4.5A2 2 0 0 1 8.5 3h7a2 2 0 0 1 2 1.5V21l-5.5-3.4L6.5 21V4.5Z"/>',
    bookmarkFilled: '<path d="M6.5 4.5A2 2 0 0 1 8.5 3h7a2 2 0 0 1 2 1.5V21l-5.5-3.4L6.5 21V4.5Z" fill="currentColor" stroke="currentColor"/>',
    check: '<path d="m4.5 12.5 4.8 4.8L19.5 6.8"/>',
    x: '<path d="m6 6 12 12M18 6 6 18"/>',
    info: '<circle cx="12" cy="12" r="8.6"/><path d="M12 10.6v5.2"/><path d="M12 7.5v.2"/>',
    auto: '<path d="m12 3 1.6 4.6L18 9.2l-4.4 1.6L12 15.4l-1.6-4.6L6 9.2l4.4-1.6L12 3Z"/><path d="m18.5 15 .8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z"/><path d="m5 16 .5 1.5L7 18l-1.5.5L5 20l-.5-1.5L3 18l1.5-.5L5 16Z"/>',
    clock: '<circle cx="12" cy="12" r="8.6"/><path d="M12 7.4V12l3.1 2"/>',
    book: '<path d="M4 5.2A2.2 2.2 0 0 1 6.2 3H20v15.4H6.2A2.2 2.2 0 0 0 4 20.6V5.2Z"/><path d="M4 20.6A2.2 2.2 0 0 1 6.2 18.4H20"/><path d="M8 7.2h8M8 10.8h5"/>',
    library: '<rect x="3.5" y="4" width="4" height="16" rx="1"/><rect x="10" y="4" width="4" height="16" rx="1"/><path d="m17 5 3.2 14.4-3.8.8L13.4 6l3.6-.8Z"/>',
    pen: '<path d="m4 20 4.6-1 10.6-10.6a2.2 2.2 0 0 0-3.1-3.1L5.5 15.9 4 20Z"/><path d="m14.8 6.6 2.6 2.6"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3.5 12 8.5 4.7 8.5-4.7"/><path d="m3.5 16 8.5 4.7 8.5-4.7"/>',
    folder: '<path d="M3.5 6.8A1.8 1.8 0 0 1 5.3 5h4l1.8 2.2h7.6a1.8 1.8 0 0 1 1.8 1.8v8.2a1.8 1.8 0 0 1-1.8 1.8H5.3a1.8 1.8 0 0 1-1.8-1.8V6.8Z"/>',
    home: '<path d="m3.5 11 8.5-7 8.5 7"/><path d="M5.5 9.6V20h5v-5.4h3V20h5V9.6"/>',
    chevronDown: '<path d="m6 9.5 6 6 6-6"/>',
    chevronRight: '<path d="m9.5 6 6 6-6 6"/>',
    trash: '<path d="M4 7h16"/><path d="M9 7V4.5h6V7"/><path d="m6.5 7 .8 12.2A1.8 1.8 0 0 0 9.1 21h5.8a1.8 1.8 0 0 0 1.8-1.8L17.5 7"/><path d="M10 11v5M14 11v5"/>',
    refresh: '<path d="M20 7v4.5h-4.5"/><path d="M4 17v-4.5h4.5"/><path d="M6.2 8.4A7.3 7.3 0 0 1 19.4 11M17.8 15.6A7.3 7.3 0 0 1 4.6 13"/>',
    play: '<path d="M8 5.5 18.5 12 8 18.5v-13Z"/>',
    image: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.2"/><circle cx="8.5" cy="9.5" r="1.6"/><path d="m4 17 5-4.5 3.2 2.8 3-2.8 4.8 4.5"/>',
    alert: '<path d="M12 3.8 21 19.5H3L12 3.8Z"/><path d="M12 9.2v4.6"/><path d="M12 16.7v.2"/>',
    target: '<circle cx="12" cy="12" r="8.6"/><circle cx="12" cy="12" r="4.7"/><circle cx="12" cy="12" r="1" fill="currentColor" stroke="none"/>',
    filter: '<path d="M4 6h16M7 12h10M10 18h4"/>',
    arrowDown: '<path d="M12 4v15"/><path d="m6 13 6 6 6-6"/>',
    external: '<path d="M14 4h6v6"/><path d="M20 4 10 14"/><path d="M18 14v4.2a2 2 0 0 1-2 2H6.2a2 2 0 0 1-2-2V8.2a2 2 0 0 1 2-2H10"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4.2 6h.2M4.2 12h.2M4.2 18h.2"/>',
    quote: '<path d="M9.5 6.5c-2.6 1.3-4 3.5-4 6.7V18h5.2v-5.2H7.6c0-1.7.7-2.8 2.4-3.6l-.5-2.7ZM19 6.5c-2.6 1.3-4 3.5-4 6.7V18h5.2v-5.2h-3.1c0-1.7.7-2.8 2.4-3.6L19 6.5Z"/>',
    graduation: '<path d="m3 9.2 9-4.3 9 4.3-9 4.3-9-4.3Z"/><path d="M6.5 11.2v4.6c2.9 2 8.1 2 11 0v-4.6"/><path d="M21 9.2v5"/>',
    dot: '<circle cx="12" cy="12" r="3" fill="currentColor" stroke="none"/>',
    minus: '<path d="M5 12h14"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    eye: '<path d="M2.8 12S6.5 5.8 12 5.8 21.2 12 21.2 12 17.5 18.2 12 18.2 2.8 12 2.8 12Z"/><circle cx="12" cy="12" r="2.8"/>',
    insights: '<circle cx="12" cy="12" r="8.8"/><path d="M12 3.2v17.6M3.2 12h17.6"/><path d="m12 12 5.8-5.8"/><circle cx="12" cy="12" r="2" fill="currentColor" stroke="none"/>'
  };

  M.icon = function (name, cls) {
    const body = P[name] || P.dot;
    return '<svg class="icon ' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + body + '</svg>';
  };
  M.icons = P;
})();
