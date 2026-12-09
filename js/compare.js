/* Dlonem — live numbers for the "which mod should I use?" tables.

   Each table.cmp row carries its Workshop id (data-wid). On load this asks
   feed.dlonem.com/workshop (Steam's public numbers, refreshed hourly by the
   Worker) and, for every row Steam answered for:
     - writes the subscriber count, the last-update date and the Workshop picture,
     - stamps the row "Out of date" or clears the stamp, by the table's rule,
     - re-sorts: pinned rows first, then current mods by subscribers, then
       stamped mods by subscribers.
   The same answer carries CK3's newest major update, written into any
   [data-ck3-major] on the page.
   Without JavaScript, or if the Worker does not answer, the table keeps what
   was written into the page at the last site update (same rule, same order).

   The rules (build_search_pages.py applies the same ones to the written copy):
     data-rule="base"  stamped when its last update came more than 14 days
                       before the base mod's (data-base, A Game of Thrones)
     data-rule="age"   stamped after 183 days with no update, or when a major
                       CK3 update has been out for 91 days and the mod has not
                       updated since; rows marked data-own are exempt
     both              stamped when the title says it is deprecated,
                       discontinued or abandoned                              */
(function () {
  'use strict';
  var tables = [].slice.call(document.querySelectorAll('table.cmp[data-rule]'));
  if (!tables.length || !window.fetch) return;

  var DAY = 86400, AGE_DAYS = 183, GRACE_DAYS = 14, MAJOR_DAYS = 91;
  var RETIRED = /^\s*[\[(]?\s*(deprecated|discontinued|abandoned)\b/i;
  var PIC = /^https:\/\/images\.steamusercontent\.com\/ugc\/\d+\/[0-9A-F]+\/$/i;
  var THUMB = '?imw=128&imh=128&ima=fit&impolicy=Letterbox&imcolor=%23000000&letterbox=true';
  var fmtDate = function (t) {
    try {
      return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/New_York' })
        .format(new Date(t * 1000));
    } catch (e) { return new Date(t * 1000).toDateString(); }
  };
  var isoDate = function (t) {
    try {
      var p = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'America/New_York' })
        .format(new Date(t * 1000));
      return /^\d{4}-\d{2}-\d{2}$/.test(p) ? p : new Date(t * 1000).toISOString().slice(0, 10);
    } catch (e) { return new Date(t * 1000).toISOString().slice(0, 10); }
  };
  var majorName = function (m) { return 'CK3 ' + m.version + (m.name ? ' “' + m.name + '”' : ''); };

  function verdict(table, row, item, items, major, now) {
    if (RETIRED.test(item.title || '')) return ['retired', 'Its author has retired it.'];
    var rule = table.getAttribute('data-rule');
    if (rule === 'base') {
      var base = items[table.getAttribute('data-base')];
      if (base && base.updated && item.updated && item.updated < base.updated - GRACE_DAYS * DAY) {
        return ['base', 'Made before the current build of ' + (table.getAttribute('data-base-name') || 'its base mod') + ' (' + fmtDate(base.updated) + ').'];
      }
    } else if (rule === 'age' && !row.hasAttribute('data-own') && item.updated) {
      if (now - item.updated > AGE_DAYS * DAY) return ['age', 'No update since ' + fmtDate(item.updated) + '.'];
      if (major && major.date && item.updated < major.date && now - major.date > MAJOR_DAYS * DAY) {
        return ['major', 'Not updated since ' + majorName(major) + ' came out (' + fmtDate(major.date) + ').'];
      }
    }
    return ['ok', ''];
  }

  /* the "Out of date" stamp sits over the Workshop picture, or in the name cell
     of a row without one, and only on a stamped row */
  function stamp(row, on) {
    var s = row.querySelector('.cmp-stamp');
    if (on && !s) {
      s = document.createElement('span');
      s.className = 'cmp-stamp';
      s.textContent = 'Out of date';
      (row.querySelector('.cmp-pic') || row.querySelector('.cmp-name') || row.cells[0]).appendChild(s);
    } else if (!on && s) {
      s.parentNode.removeChild(s);
    }
  }

  function paint(table, items, major, fetched) {
    var now = Date.now() / 1000;
    var body = table.tBodies[0];
    var rows = [].slice.call(body.rows);
    rows.forEach(function (row) {
      var item = items[row.getAttribute('data-wid')];
      if (!item) return;                                    /* Steam said nothing: keep the written copy */
      if (item.gone) {
        row.classList.add('is-stale');
        row.setAttribute('data-state', 'gone');
        stamp(row, true);
        var w0 = row.querySelector('.cmp-why');
        if (w0) w0.textContent = 'No longer on the Workshop.';
        return;
      }
      var subs = row.querySelector('.cmp-subs');
      if (subs && typeof item.subs === 'number') {
        subs.textContent = item.subs.toLocaleString('en-US');
        row.setAttribute('data-subs', String(item.subs));
      }
      var when = row.querySelector('.cmp-upd time');
      if (when && item.updated) {
        when.textContent = fmtDate(item.updated);
        when.setAttribute('datetime', isoDate(item.updated));
        row.setAttribute('data-upd', String(item.updated));
      }
      var img = row.querySelector('.cmp-pic img');
      if (img && typeof item.preview === 'string' && PIC.test(item.preview) && img.getAttribute('src') !== item.preview + THUMB) {
        img.setAttribute('src', item.preview + THUMB);
      }
      var v = verdict(table, row, item, items, major, now);
      row.setAttribute('data-state', v[0]);
      row.classList.toggle('is-stale', v[0] !== 'ok');
      stamp(row, v[0] !== 'ok');
      var why = row.querySelector('.cmp-why');
      if (why) why.textContent = v[1];
    });
    rows.sort(function (a, b) {
      var pa = a.hasAttribute('data-pin') ? 0 : 1, pb = b.hasAttribute('data-pin') ? 0 : 1;
      if (pa !== pb) return pa - pb;
      var sa = a.classList.contains('is-stale') ? 1 : 0, sb = b.classList.contains('is-stale') ? 1 : 0;
      if (sa !== sb) return sa - sb;
      return (+b.getAttribute('data-subs') || 0) - (+a.getAttribute('data-subs') || 0);
    });
    rows.forEach(function (r) { body.appendChild(r); });
    var note = document.querySelector('[data-cmp-note="' + table.getAttribute('data-cmp') + '"]');
    if (note && fetched) {
      var t = new Date(fetched);
      if (!isNaN(t)) note.textContent = 'Subscribers and dates: live from Steam, read ' + fmtDate(t.getTime() / 1000) + '.';
    }
  }

  /* the written major update (data-ck3-major-date on the table) until the live one arrives */
  function writtenMajor() {
    var t = document.querySelector('table.cmp[data-ck3-major-date]');
    if (!t) return null;
    var d = +t.getAttribute('data-ck3-major-date');
    return d ? { date: d, version: t.getAttribute('data-ck3-major-version') || '', name: t.getAttribute('data-ck3-major-name') || '' } : null;
  }

  var ctl = window.AbortController ? new AbortController() : null;
  var timer = setTimeout(function () { if (ctl) ctl.abort(); }, 8000);
  fetch('https://feed.dlonem.com/workshop', { credentials: 'omit', signal: ctl ? ctl.signal : undefined })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (d) {
      clearTimeout(timer);
      if (!d || !d.ok || !d.items) return;
      var m = d.ck3 && d.ck3.major;
      var major = (m && typeof m.date === 'number' && /^1\.\d+$/.test(String(m.version))) ? m : writtenMajor();
      if (m && major === m) {
        [].slice.call(document.querySelectorAll('[data-ck3-major]')).forEach(function (e) {
          e.textContent = majorName(m).replace(/^CK3 /, '') + ', ' + fmtDate(m.date);
        });
      }
      tables.forEach(function (t) { paint(t, d.items, major, d.fetched); });
    })
    .catch(function () { clearTimeout(timer); });
})();
