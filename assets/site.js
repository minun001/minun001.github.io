(function(){
  function announce(message) {
    var region = document.getElementById('site-live-region');
    if (!region) return;
    region.textContent = '';
    window.setTimeout(function () {
      region.textContent = message;
    }, 20);
  }

  function escapeHtml(value) {
    return String(value || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function escapeAttribute(value) {
    return escapeHtml(value).replace(/\r?\n/g, '&#10;');
  }

  function normalizeSearchText(value) {
    return (value || '')
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function toSearchTokens(value) {
    return normalizeSearchText(value)
      .split(' ')
      .filter(Boolean);
  }

  function formatPaperCount(count) {
    return count + ' ' + (count === 1 ? 'paper' : 'papers');
  }

  function buildPublicationSearchData(item) {
    return normalizeSearchText(
      [
        item.title,
        item.venue,
        item.authors,
        item.summary,
        item.details,
        item.category,
        Array.isArray(item.keywords) ? item.keywords.join(' ') : ''
      ].join(' ')
    );
  }

  function renderPublicationMedia(item) {
    if (item.image) {
      return (
        '<div class="pub-image">' +
          '<img src="' + escapeHtml(item.image) + '" alt="' + escapeHtml(item.image_alt || item.title) + '" loading="lazy">' +
        '</div>'
      );
    }

    var markerLabel = item.category && item.category.indexOf('journals') !== -1 ? 'Journal Paper' : 'Conference Paper';
    var markerYear = item.year ? String(item.year) : '';
    return (
      '<aside class="pub-marker" aria-hidden="true">' +
        '<div class="pub-marker-head">' +
          '<span class="pub-marker-label">' + escapeHtml(markerLabel) + '</span>' +
          '<p class="pub-marker-title">' + escapeHtml(item.topic_title || 'Research Paper') + '</p>' +
          '<p class="pub-marker-copy">' + escapeHtml(item.topic_copy || 'Synchronized from the Google Scholar archive.') + '</p>' +
        '</div>' +
        '<span class="pub-marker-year">' + escapeHtml(markerYear) + '</span>' +
      '</aside>'
    );
  }

  function renderPublicationActions(item) {
    var actions = [];
    if (item.scholar_url) {
      actions.push(
        '<a class="pub-action" href="' + escapeHtml(item.scholar_url) + '" target="_blank" rel="noopener">Google Scholar</a>'
      );
    }
    if (item.bibtex && item.category && item.category.indexOf('journals') !== -1) {
      actions.push(
        '<button class="pub-action" type="button" data-bibtex-content="' + escapeAttribute(item.bibtex) + '">Cite</button>'
      );
    }
    if (!actions.length) return '';
    return '<div class="pub-actions">' + actions.join('') + '</div>';
  }

  function getTopPercentBadgeStyle(topPercent) {
    var value = Number(topPercent);
    if (!Number.isFinite(value)) value = 25;
    value = Math.max(1, Math.min(50, value));

    var intensity = 1 - ((value - 1) / 49);
    var fromLightness = Math.round(86 - (intensity * 24));
    var midLightness = Math.round(72 - (intensity * 22));
    var toLightness = Math.round(60 - (intensity * 18));
    var fromSaturation = Math.round(70 + (intensity * 14));
    var midSaturation = Math.round(76 + (intensity * 14));
    var toSaturation = Math.round(80 + (intensity * 12));
    var shadowAlpha = (0.11 + (intensity * 0.16)).toFixed(2);

    return (
      '--chip-red-from:hsl(10 ' + fromSaturation + '% ' + fromLightness + '%);' +
      '--chip-red-mid:hsl(6 ' + midSaturation + '% ' + midLightness + '%);' +
      '--chip-red-to:hsl(2 ' + toSaturation + '% ' + toLightness + '%);' +
      '--chip-red-shadow:' + shadowAlpha + ';'
    );
  }

  function getQuartileBadgeStyle(quartileLabel) {
    var match = String(quartileLabel || '').match(/q(\d+)/i);
    var quartile = match ? Number(match[1]) : 4;
    quartile = Math.max(1, Math.min(4, quartile));

    var intensity = 1 - ((quartile - 1) / 3);
    var fromLightness = Math.round(82 - (intensity * 20));
    var midLightness = Math.round(66 - (intensity * 18));
    var toLightness = Math.round(52 - (intensity * 16));
    var fromSaturation = Math.round(52 + (intensity * 18));
    var midSaturation = Math.round(58 + (intensity * 18));
    var toSaturation = Math.round(62 + (intensity * 16));
    var shadowAlpha = (0.08 + (intensity * 0.14)).toFixed(2);

    return (
      '--chip-green-from:hsl(144 ' + fromSaturation + '% ' + fromLightness + '%);' +
      '--chip-green-mid:hsl(142 ' + midSaturation + '% ' + midLightness + '%);' +
      '--chip-green-to:hsl(140 ' + toSaturation + '% ' + toLightness + '%);' +
      '--chip-green-shadow:' + shadowAlpha + ';'
    );
  }

  function getImpactFactorBadgeStyle(impactFactor) {
    var value = Number(impactFactor);
    if (!Number.isFinite(value)) value = 0;
    value = Math.max(0, Math.min(15, value));

    var intensity = value / 15;
    var fromLightness = Math.round(84 - (intensity * 22));
    var midLightness = Math.round(70 - (intensity * 20));
    var toLightness = Math.round(58 - (intensity * 18));
    var fromSaturation = Math.round(62 + (intensity * 18));
    var midSaturation = Math.round(66 + (intensity * 18));
    var toSaturation = Math.round(70 + (intensity * 16));
    var shadowAlpha = (0.08 + (intensity * 0.16)).toFixed(2);

    return (
      '--chip-blue-from:hsl(207 ' + fromSaturation + '% ' + fromLightness + '%);' +
      '--chip-blue-mid:hsl(213 ' + midSaturation + '% ' + midLightness + '%);' +
      '--chip-blue-to:hsl(219 ' + toSaturation + '% ' + toLightness + '%);' +
      '--chip-blue-shadow:' + shadowAlpha + ';'
    );
  }

  function renderJournalVenue(item) {
    var venueName = escapeHtml(item.venue || '');
    var metrics = item.journal_metrics;
    if (!metrics || !venueName) return venueName;

    var badges = [];
    if (metrics.top_label) {
      badges.push(
        '<button type="button" class="pub-journal-chip pub-journal-chip--top" aria-label="' + escapeAttribute(metrics.top_label + ': play celebration') + '" style="' + escapeAttribute(getTopPercentBadgeStyle(metrics.top_percent)) + '">' +
          escapeHtml(metrics.top_label) +
        '</button>'
      );
    }
    if (metrics.quartile_label) {
      badges.push(
        '<button type="button" class="pub-journal-chip pub-journal-chip--quartile" aria-label="' + escapeAttribute(metrics.quartile_label + ': play celebration') + '" style="' + escapeAttribute(getQuartileBadgeStyle(metrics.quartile_label)) + '">' +
          escapeHtml(metrics.quartile_label) +
        '</button>'
      );
    }
    if (metrics.if_label) {
      badges.push(
        '<button type="button" class="pub-journal-chip pub-journal-chip--if" aria-label="' + escapeAttribute(metrics.if_label + ': play celebration') + '" style="' + escapeAttribute(getImpactFactorBadgeStyle(metrics.impact_factor)) + '">' +
          escapeHtml(metrics.if_label) +
        '</button>'
      );
    }
    if (!badges.length) return venueName;

    return (
      '<span class="pub-journal-line">' +
        '<span class="pub-journal-name">' + venueName + '</span>' +
        '<span class="pub-journal-metrics">' + badges.join('') + '</span>' +
      '</span>'
    );
  }

  function renderPublicationCard(item) {
    var cardClass = item.image ? 'pub-item' : 'pub-item pub-item-text';
    var searchData = escapeHtml(buildPublicationSearchData(item));
    var doiMarkup = item.doi ? '<p class="pub-note">DOI: ' + escapeHtml(item.doi) + '</p>' : '';
    var venueLabel = item.category && item.category.indexOf('journals') !== -1 ? 'Journal' : 'Venue';
    var detailsMarkup = item.details
      ? '<div class="pub-meta-row"><span class="pub-meta-label">Details</span><span class="pub-meta-value">' + escapeHtml(item.details) + '</span></div>'
      : '';

    return (
      '<article class="' + cardClass + '" data-publication-item data-search="' + searchData + '">' +
        '<h3>' + escapeHtml(item.title) + '</h3>' +
        '<div class="pub-meta">' +
          '<div class="pub-meta-row"><span class="pub-meta-label">' + venueLabel + '</span><span class="pub-meta-value">' + renderJournalVenue(item) + '</span></div>' +
          '<div class="pub-meta-row"><span class="pub-meta-label">Authors</span><span class="pub-meta-value">' + escapeHtml(item.authors || '') + '</span></div>' +
          detailsMarkup +
        '</div>' +
        doiMarkup +
        renderPublicationMedia(item) +
        renderPublicationActions(item) +
      '</article>'
    );
  }

  function renderPublicationArchive(archive) {
    var root = document.querySelector('[data-publications-root]');
    if (!root || !archive || !Array.isArray(archive.sections)) return false;

    archive.sections.forEach(function (section) {
      var grid = root.querySelector('[data-publication-grid="' + section.key + '"]');
      if (grid) {
        grid.innerHTML = (section.items || []).map(renderPublicationCard).join('');
      }

      var summaryCard = root.querySelector('[data-publication-summary="' + section.key + '"]');
      if (summaryCard) {
        var countTarget = summaryCard.querySelector('[data-publication-summary-count]');
        if (countTarget) countTarget.textContent = formatPaperCount(section.count || 0);
      }
    });

    var totalCountTarget = root.querySelector('[data-publication-count]');
    if (totalCountTarget && typeof archive.total_records === 'number') {
      totalCountTarget.textContent = archive.total_records + ' total records';
    }

    return true;
  }

  function loadPublicationArchive() {
    // Publications now render statically from Jekyll _data.
    return Promise.resolve(false);
  }

  function applyTheme() {
    document.body.classList.add('theme-day');
    document.body.classList.remove('theme-night');
  }

  function bindCopyButtons() {
    document.querySelectorAll('[data-copy-email]').forEach(function (button) {
      if (button.dataset.boundCopy === '1') return;
      button.dataset.boundCopy = '1';

      button.addEventListener('click', async function () {
        var email = button.getAttribute('data-copy-email');
        var labelTarget = button.querySelector('[data-copy-text]');
        var original = button.getAttribute('data-copy-label') || (labelTarget ? labelTarget.textContent : button.textContent);
        if (!email) return;

        try {
          await navigator.clipboard.writeText(email);
          if (labelTarget) labelTarget.textContent = 'Email Copied';
          else button.textContent = 'Email Copied';
          announce('Email address copied.');
        } catch (error) {
          if (labelTarget) labelTarget.textContent = 'Copy Failed';
          else button.textContent = 'Copy Failed';
          announce('Copy failed.');
        }

        window.setTimeout(function () {
          if (labelTarget) labelTarget.textContent = original;
          else button.textContent = original;
        }, 1600);
      });
    });
  }

  function installTopButton() {
    if (document.querySelector('.top-fab')) return;

    var clearArea = document.querySelector('[data-top-clear-area]');
    var button = document.createElement('button');
    button.className = 'top-fab';
    button.type = 'button';
    button.textContent = 'Top';
    document.body.appendChild(button);

    function coversProtectedArea() {
      if (!clearArea) return false;
      var protectedBounds = clearArea.getBoundingClientRect();
      if (!protectedBounds.width || !protectedBounds.height) return false;
      var buttonBounds = button.getBoundingClientRect();
      var gap = 8;
      return buttonBounds.left < protectedBounds.right + gap &&
        buttonBounds.right > protectedBounds.left - gap &&
        buttonBounds.top < protectedBounds.bottom + gap &&
        buttonBounds.bottom > protectedBounds.top - gap;
    }

    function syncVisibility() {
      button.classList.toggle('is-visible', window.scrollY > 520 && !coversProtectedArea());
    }

    button.addEventListener('click', function () {
      var behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
      window.scrollTo({ top: 0, behavior: behavior });
    });

    syncVisibility();
    window.addEventListener('scroll', syncVisibility, { passive: true });
    if (clearArea) {
      window.addEventListener('resize', syncVisibility, { passive: true });
      window.addEventListener('load', syncVisibility, { once: true });
    }
  }

  function bindPublicationSearch() {
    var root = document.querySelector('[data-publications-root]');
    if (!root) return;

    var input = root.querySelector('[data-publication-search]');
    var results = root.querySelector('[data-publication-results]');
    var reset = root.querySelector('[data-publication-reset]');
    var count = root.querySelector('[data-publication-count]');
    var empty = root.querySelector('[data-publication-empty]');
    var items = Array.prototype.slice.call(root.querySelectorAll('[data-publication-item]'));
    var sections = Array.prototype.slice.call(root.querySelectorAll('[data-publication-section]'));
    var summaries = Array.prototype.map.call(root.querySelectorAll('[data-publication-summary]'), function (link) {
      return {
        link: link,
        href: link.getAttribute('href'),
        count: link.querySelector('[data-publication-summary-count]'),
        countOnly: link.hasAttribute('data-publication-count-only'),
        label: link.querySelector('span').textContent.trim()
      };
    });
    var params = new URLSearchParams(window.location.search);
    if (!input || !count || !items.length) return;
    var publicationKindPriority = {
      'international journals': 0,
      'domestic journals': 1,
      'international conferences': 2,
      'domestic conferences': 3
    };

    var records = items.map(function (item, index) {
      var titleNode = item.querySelector('h3');
      var metaValues = Array.prototype.slice.call(item.querySelectorAll('.pub-meta-value'));
      var detailsNode = item.querySelector('[data-publication-details]');
      var kindLabel = item.closest('[data-publication-section]') && item.closest('[data-publication-section]').querySelector('h2');
      var title = titleNode ? titleNode.textContent.trim() : 'Publication';
      var venue = metaValues[0] ? metaValues[0].textContent.trim() : '';
      var details = detailsNode ? detailsNode.textContent.trim() : '';
      var kind = kindLabel ? kindLabel.textContent.trim() : 'Publication';
      var anchorId = item.id || 'publication-record-' + (index + 1);

      item.id = anchorId;
      if (!item.hasAttribute('tabindex')) item.setAttribute('tabindex', '-1');

      return {
        item: item,
        anchorId: anchorId,
        title: title,
        shortTitle: item.getAttribute('data-short-title') || title,
        venue: venue,
        details: details,
        kind: kind,
        kindPriority: Object.prototype.hasOwnProperty.call(publicationKindPriority, normalizeSearchText(kind))
          ? publicationKindPriority[normalizeSearchText(kind)]
          : 99,
        titleNorm: normalizeSearchText(title),
        venueNorm: normalizeSearchText(venue),
        detailsNorm: normalizeSearchText(details),
        searchNorm: normalizeSearchText(item.getAttribute('data-search') || '')
      };
    });

    function scoreRecord(record, query, queryTokens) {
      if (!queryTokens.length) return { score: 0, matchedTokens: 0 };

      var score = 0;
      var matchedTokens = 0;

      queryTokens.forEach(function (token) {
        var tokenMatched = false;
        if (record.titleNorm.indexOf(token) !== -1) {
          score += 40;
          tokenMatched = true;
        } else if (record.venueNorm.indexOf(token) !== -1) {
          score += 24;
          tokenMatched = true;
        } else if (record.detailsNorm.indexOf(token) !== -1) {
          score += 14;
          tokenMatched = true;
        } else if (record.searchNorm.indexOf(token) !== -1) {
          score += 12;
          tokenMatched = true;
        }

        if (tokenMatched) matchedTokens += 1;
      });

      if (record.titleNorm.indexOf(query) !== -1) score += 80;
      if (record.venueNorm.indexOf(query) !== -1) score += 40;
      if (record.searchNorm.indexOf(query) !== -1) score += 22;
      if (record.titleNorm.slice(0, query.length) === query) score += 24;
      if (matchedTokens === queryTokens.length) score += 36;

      return { score: score, matchedTokens: matchedTokens };
    }

    function renderResults(matches, query) {
      if (!results) return;

      // The filtered archive is the result view; shortcuts only help when there are multiple matches.
      if (!query || matches.length < 2) {
        results.hidden = true;
        results.innerHTML = '';
        input.setAttribute('aria-expanded', 'false');
        return;
      }

      input.setAttribute('aria-expanded', 'true');

      var topMatches = matches.slice(0, 4);
      var listMarkup = topMatches.map(function (entry) {
        var record = entry.record;
        return (
          '<a class="pub-search-result" href="#' + escapeHtml(record.anchorId) + '" aria-label="Jump to ' + escapeHtml(record.title) + '" data-publication-result="' + escapeHtml(record.anchorId) + '">' +
            escapeHtml(record.shortTitle) +
          '</a>'
        );
      }).join('');

      results.hidden = false;
      results.innerHTML =
        '<div class="pub-search-results-head"><span>Jump to a match</span></div>' +
        '<div class="pub-search-result-list">' + listMarkup + '</div>';
    }

    function update(shouldSync) {
      var rawValue = input.value.trim();
      var query = normalizeSearchText(rawValue);
      var queryTokens = toSearchTokens(rawValue);
      var visibleCount = 0;
      var matchedRecords = [];

      records.forEach(function (record) {
        var recordScore = scoreRecord(record, query, queryTokens);
        var matches = !queryTokens.length || (
          recordScore.score > 0 && (
            recordScore.matchedTokens === queryTokens.length ||
            recordScore.matchedTokens >= Math.max(1, Math.ceil(queryTokens.length / 2)) ||
            record.titleNorm.indexOf(query) !== -1 ||
            record.searchNorm.indexOf(query) !== -1
          )
        );

        record.item.hidden = !matches;
        if (matches) {
          visibleCount += 1;
          if (queryTokens.length) matchedRecords.push({ record: record, score: recordScore.score });
        }
      });

      sections.forEach(function (section) {
        var hasVisibleItem = Array.prototype.some.call(
          section.querySelectorAll('[data-publication-item]'),
          function (item) {
            return !item.hidden;
          }
        );
        section.hidden = !hasVisibleItem;
      });

      summaries.forEach(function (summary) {
        var section = root.querySelector(summary.href);
        var sectionItems = section ? Array.prototype.slice.call(section.querySelectorAll('[data-publication-item]')) : [];
        var matchingCount = sectionItems.filter(function (item) { return !item.hidden; }).length;
        var total = sectionItems.length;
        var disabled = matchingCount === 0;
        if (disabled) {
          summary.link.removeAttribute('href');
          summary.link.setAttribute('aria-disabled', 'true');
          summary.link.setAttribute('tabindex', '-1');
          summary.link.classList.remove('is-active');
        } else {
          summary.link.setAttribute('href', summary.href);
          summary.link.removeAttribute('aria-disabled');
          summary.link.removeAttribute('tabindex');
        }
        var unit = summary.countOnly ? (total === 1 ? ' record' : ' records') : (total === 1 ? ' paper' : ' papers');
        if (summary.count) summary.count.textContent = query ? matchingCount + ' / ' + total : total + (summary.countOnly ? '' : unit);
        summary.link.setAttribute('aria-label', summary.label + ', ' + (query ? matchingCount + ' of ' : '') + total + unit);
      });

      matchedRecords.sort(function (left, right) {
        if (right.score !== left.score) return right.score - left.score;
        if (left.record.kindPriority !== right.record.kindPriority) {
          return left.record.kindPriority - right.record.kindPriority;
        }
        return left.record.title.localeCompare(right.record.title);
      });

      renderResults(matchedRecords, query);
      count.textContent = query ? visibleCount + ' of ' + items.length + ' records' : items.length + ' total records';
      if (reset) reset.hidden = !query;
      if (empty) empty.hidden = visibleCount !== 0;
      if (shouldSync !== false) {
        if (rawValue) params.set('q', rawValue);
        else params.delete('q');
        var nextQuery = params.toString();
        var nextUrl = window.location.pathname + (nextQuery ? '?' + nextQuery : '') + window.location.hash;
        window.history.replaceState({}, '', nextUrl);
      }
      announce(query ? visibleCount + ' publication records shown.' : 'Showing all publication records.');
    }

    input.addEventListener('input', function () {
      update(true);
    });
    function jumpToRecord(item) {
      if (!item || item.hidden) return;
      item.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
      item.focus({ preventScroll: true });
    }

    input.addEventListener('keydown', function (event) {
      if (event.key !== 'Enter') return;
      var firstMatch = records.find(function (record) { return !record.item.hidden; });
      if (!firstMatch) return;
      event.preventDefault();
      jumpToRecord(firstMatch.item);
    });
    if (reset) {
      reset.addEventListener('click', function () {
        input.value = '';
        update(true);
        input.focus();
      });
    }

    if (results) {
      results.addEventListener('click', function (event) {
        var target = event.target;
        if (!(target instanceof Element)) return;
        var resultLink = target.closest('.pub-search-result');
        if (!resultLink) return;

        var recordId = resultLink.getAttribute('data-publication-result');
        var anchorTarget = recordId ? document.getElementById(recordId) : null;
        if (!resultLink.getAttribute('target') && anchorTarget) {
          event.preventDefault();
          jumpToRecord(anchorTarget);
        }
      });
    }

    if (params.get('q')) input.value = params.get('q');
    update(false);
  }

  function bindScholarMetrics() {
    // Scholar metrics now render statically from Jekyll _data.
  }

  function bindNewsFilter() {
    var root = document.querySelector('[data-news-root]');
    if (!root) return;

    var buttons = Array.prototype.slice.call(root.querySelectorAll('[data-news-filter]'));
    var items = Array.prototype.slice.call(root.querySelectorAll('[data-news-item]'));
    var years = Array.prototype.slice.call(root.querySelectorAll('[data-news-year]'));
    var yearLinks = Array.prototype.slice.call(root.querySelectorAll('.news-jump a[href^="#"]'));
    var empty = root.querySelector('[data-news-empty]');
    var params = new URLSearchParams(window.location.search);
    if (!buttons.length || !items.length) return;
    var allowedFilters = buttons
      .map(function (button) {
        return button.getAttribute('data-news-filter') || '';
      })
      .filter(Boolean);

    function sanitizeFilter(nextKind) {
      return allowedFilters.indexOf(nextKind) !== -1 ? nextKind : 'all';
    }

    function setFilter(nextKind, shouldSync) {
      nextKind = sanitizeFilter(nextKind || 'all');
      var visibleCount = 0;

      buttons.forEach(function (button) {
        var isActive = button.getAttribute('data-news-filter') === nextKind;
        button.classList.toggle('is-active', isActive);
        button.setAttribute('aria-pressed', isActive ? 'true' : 'false');
      });

      items.forEach(function (item) {
        var kind = item.getAttribute('data-news-kind') || 'all';
        var matches = nextKind === 'all' || kind === nextKind;
        item.hidden = !matches;
        if (matches) visibleCount += 1;
      });

      years.forEach(function (year) {
        var hasVisibleItem = Array.prototype.some.call(
          year.querySelectorAll('[data-news-item]'),
          function (item) {
            return !item.hidden;
          }
        );
        year.hidden = !hasVisibleItem;
      });

      yearLinks.forEach(function (link) {
        var year = root.querySelector(link.getAttribute('href'));
        link.hidden = !year || year.hidden;
        if (link.hidden) link.classList.remove('is-active');
      });

      if (empty) empty.hidden = visibleCount !== 0;
      var hash = window.location.hash;
      var target = hash ? document.getElementById(hash.slice(1)) : null;
      var nextHash = target && root.contains(target) && target.closest('[hidden]') ? '' : hash;
      if (shouldSync !== false || nextHash !== hash) {
        if (shouldSync !== false) {
          if (nextKind !== 'all') params.set('news', nextKind);
          else params.delete('news');
        }
        var nextQuery = params.toString();
        var nextUrl = window.location.pathname + (nextQuery ? '?' + nextQuery : '') + nextHash;
        window.history.replaceState({}, '', nextUrl);
      }
      announce((nextKind === 'all' ? 'All' : nextKind) + ' news filter applied.');
    }

    buttons.forEach(function (button) {
      button.addEventListener('click', function () {
        setFilter(button.getAttribute('data-news-filter') || 'all', true);
      });
    });

    var requestedFilter = params.get('news') || 'all';
    var initialFilter = sanitizeFilter(requestedFilter);
    setFilter(initialFilter, requestedFilter !== initialFilter);
  }

  function bindSectionIndex() {
    document.querySelectorAll('.page-index').forEach(function (nav) {
      var links = Array.prototype.slice.call(nav.querySelectorAll('a[href^="#"]'));
      if (!links.length) return;

      var sectionMap = links
        .map(function (link) {
          var targetId = link.getAttribute('href');
          if (!targetId) return null;
          var section = document.querySelector(targetId);
          if (!section) return null;
          return { link: link, section: section };
        })
        .filter(Boolean);

      if (!sectionMap.length) return;

      function setActive(id) {
        sectionMap.forEach(function (entry) {
          entry.link.classList.toggle('is-active', !entry.section.hidden && entry.link.getAttribute('aria-disabled') !== 'true' && '#' + entry.section.id === id);
        });
      }

      setActive(window.location.hash || '#' + sectionMap[0].section.id);

      var observer = new IntersectionObserver(
        function (entries) {
          var visible = entries
            .filter(function (entry) {
              return entry.isIntersecting;
            })
            .sort(function (a, b) {
              return a.boundingClientRect.top - b.boundingClientRect.top;
            });

          if (visible.length) {
            setActive('#' + visible[0].target.id);
          }
        },
        {
          rootMargin: '-18% 0px -62% 0px',
          threshold: [0.1, 0.35, 0.6]
        }
      );

      sectionMap.forEach(function (entry) {
        observer.observe(entry.section);
      });

      links.forEach(function (link) {
        link.addEventListener('click', function () {
          setActive(link.getAttribute('href'));
        });
      });
    });
  }

  function bindMobileNav() {
    var toggle = document.querySelector('[data-mobile-nav-toggle]');
    var navRoot = document.querySelector('[data-mobile-nav]');
    if (!toggle || !navRoot) return;

    var closeButton = navRoot.querySelector('[data-mobile-nav-close]');
    var panel = navRoot.querySelector('.mobile-nav__panel');
    var links = Array.prototype.slice.call(navRoot.querySelectorAll('.mobile-nav__links a'));
    var inertBackground = [];

    function setState(isOpen) {
      var wasOpen = document.body.classList.contains('mobile-nav-open');
      document.body.classList.toggle('mobile-nav-open', isOpen);
      toggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      toggle.setAttribute('aria-label', isOpen ? 'Close navigation menu' : 'Open navigation menu');
      if (panel) {
        panel.setAttribute('aria-hidden', isOpen ? 'false' : 'true');
        if (isOpen) panel.removeAttribute('inert');
        else panel.setAttribute('inert', '');
      }
      links.forEach(function (link) {
        if (isOpen) {
          var previousTabIndex = link.getAttribute('data-mobile-nav-tabindex');
          if (previousTabIndex === null || previousTabIndex === '') link.removeAttribute('tabindex');
          else link.setAttribute('tabindex', previousTabIndex);
          link.removeAttribute('data-mobile-nav-tabindex');
        } else if (!link.hasAttribute('data-mobile-nav-tabindex')) {
          link.setAttribute('data-mobile-nav-tabindex', link.getAttribute('tabindex') || '');
          link.setAttribute('tabindex', '-1');
        }
      });

      if (isOpen) {
        inertBackground = Array.prototype.filter.call(
          document.querySelectorAll('.skip-link, .brand-lockup, .site-header .nav, #main-content, footer, .top-fab'),
          function (element) { return !element.hasAttribute('inert'); }
        );
        inertBackground.forEach(function (element) { element.setAttribute('inert', ''); });
        (links[0] || toggle).focus({ preventScroll: true });
      } else {
        inertBackground.forEach(function (element) { element.removeAttribute('inert'); });
        inertBackground = [];
        if (wasOpen) {
          var returnTarget = window.innerWidth <= 720 ? toggle :
            document.querySelector('.site-header .nav [aria-current="page"]') ||
            document.querySelector('.site-header .nav a');
          if (returnTarget) returnTarget.focus({ preventScroll: true });
        }
      }
    }

    function closeNav() {
      if (!document.body.classList.contains('mobile-nav-open')) return;
      setState(false);
    }

    toggle.addEventListener('click', function () {
      setState(!document.body.classList.contains('mobile-nav-open'));
    });

    if (closeButton) {
      closeButton.addEventListener('click', closeNav);
    }

    links.forEach(function (link) {
      link.addEventListener('click', closeNav);
    });

    document.addEventListener('keydown', function (event) {
      if (!document.body.classList.contains('mobile-nav-open')) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        closeNav();
      } else if (event.key === 'Tab') {
        var controls = [toggle].concat(links);
        var index = controls.indexOf(document.activeElement);
        if (index < 0 || (event.shiftKey ? index === 0 : index === controls.length - 1)) {
          event.preventDefault();
          controls[event.shiftKey ? controls.length - 1 : 0].focus();
        }
      }
    });

    window.addEventListener('resize', function () {
      if (window.innerWidth > 720) closeNav();
    });

    setState(false);
  }

  function createCelebrationBurst(rect, palette, options) {
    if (!rect || !rect.width || !rect.height) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    var burst = document.createElement('span');
    var className = options && options.className ? options.className : 'pub-chip-burst';
    var sparkClassName = options && options.sparkClassName ? options.sparkClassName : 'pub-chip-spark';
    var count = options && options.count ? options.count : 12;
    var minDistance = options && options.minDistance ? options.minDistance : 24;
    var maxDistance = options && options.maxDistance ? options.maxDistance : 52;
    var duration = options && options.duration ? options.duration : 900;
    var anchor = options && options.anchor;

    burst.className = className;
    burst.setAttribute('aria-hidden', 'true');
    function positionBurst() {
      var bounds = anchor && anchor.isConnected ? anchor.getBoundingClientRect() : rect;
      burst.style.left = (bounds.left + (bounds.width / 2)) + 'px';
      burst.style.top = (bounds.top + (bounds.height / 2)) + 'px';
    }
    positionBurst();

    for (var index = 0; index < count; index += 1) {
      var spark = document.createElement('span');
      spark.className = sparkClassName;
      var angle = (Math.PI * 2 * index) / count + ((Math.random() - 0.5) * 0.32);
      var distance = minDistance + Math.random() * (maxDistance - minDistance);
      var dx = Math.cos(angle) * distance;
      var dy = Math.sin(angle) * distance;
      var size = 5 + Math.random() * 5;
      var rotate = -24 + Math.random() * 48;
      spark.style.setProperty('--dx', dx.toFixed(2) + 'px');
      spark.style.setProperty('--dy', dy.toFixed(2) + 'px');
      spark.style.setProperty('--spark-size', size.toFixed(2) + 'px');
      spark.style.setProperty('--spark-rotate', rotate.toFixed(2) + 'deg');
      spark.style.setProperty('--spark-color', palette[index % palette.length]);
      spark.style.animationDelay = (Math.random() * 90).toFixed(0) + 'ms';
      burst.appendChild(spark);
    }

    document.body.appendChild(burst);
    // Keyboard focus may smooth-scroll the badge after the celebration starts.
    if (anchor) {
      window.addEventListener('scroll', positionBurst, { capture: true, passive: true });
      window.addEventListener('resize', positionBurst, { passive: true });
    }
    window.setTimeout(function () {
      if (anchor) {
        window.removeEventListener('scroll', positionBurst, true);
        window.removeEventListener('resize', positionBurst);
      }
      burst.remove();
    }, duration);
  }

  function bindPublicationChipEffects() {
    if (document.documentElement.hasAttribute('data-chip-effects-bound')) return;
    document.documentElement.setAttribute('data-chip-effects-bound', 'true');

    function triggerChipBurst(chip) {
      if (!chip) return;

      var now = Date.now();
      var lastBurst = Number(chip.getAttribute('data-chip-burst-at') || '0');
      if (now - lastBurst < 900) return;
      chip.setAttribute('data-chip-burst-at', String(now));

      var rect = chip.getBoundingClientRect();
      var palette = ['#ffd166', '#ff7b72', '#72e0a3', '#72b6ff', '#ffffff'];
      if (chip.classList.contains('pub-journal-chip--top')) {
        palette = ['#ffd166', '#ff938a', '#ff5f52', '#ffffff'];
      } else if (chip.classList.contains('pub-journal-chip--quartile')) {
        palette = ['#dcffe9', '#8ef0b5', '#49c47b', '#ffffff'];
      } else if (chip.classList.contains('pub-journal-chip--if')) {
        palette = ['#e3f1ff', '#9ecfff', '#5aa1ff', '#ffffff'];
      }
      createCelebrationBurst(rect, palette, {
        anchor: chip,
        className: 'pub-chip-burst',
        sparkClassName: 'pub-chip-spark',
        count: 12,
        minDistance: 24,
        maxDistance: 52,
        duration: 900
      });
    }

    document.addEventListener('pointerover', function (event) {
      var target = event.target;
      if (!(target instanceof Element)) return;
      var chip = target.closest('.pub-journal-chip');
      if (!chip) return;

      var from = event.relatedTarget;
      if (from instanceof Element && chip.contains(from)) return;
      triggerChipBurst(chip);
    });

    document.addEventListener('focusin', function (event) {
      var target = event.target;
      if (!(target instanceof Element)) return;
      var chip = target.closest('.pub-journal-chip');
      if (!chip) return;
      triggerChipBurst(chip);
    });

    document.addEventListener('click', function (event) {
      var target = event.target;
      if (!(target instanceof Element)) return;
      var chip = target.closest('.pub-journal-chip');
      if (!chip) return;
      triggerChipBurst(chip);
    });
  }

  function bindNewsBadgeEffects() {
    if (document.documentElement.hasAttribute('data-news-effects-bound')) return;
    document.documentElement.setAttribute('data-news-effects-bound', 'true');

    function triggerBadgeBurst(badge) {
      if (!badge || !badge.classList.contains('award')) return;

      var now = Date.now();
      var lastBurst = Number(badge.getAttribute('data-badge-burst-at') || '0');
      if (now - lastBurst < 900) return;
      badge.setAttribute('data-badge-burst-at', String(now));

      createCelebrationBurst(badge.getBoundingClientRect(), ['#fff3d6', '#ffd36f', '#f3a81d', '#ffffff'], {
        anchor: badge,
        className: 'news-badge-burst',
        sparkClassName: 'news-badge-spark',
        count: 14,
        minDistance: 26,
        maxDistance: 58,
        duration: 920
      });
    }

    document.addEventListener('pointerover', function (event) {
      var target = event.target;
      if (!(target instanceof Element)) return;
      var badge = target.closest('.news-badge');
      if (!badge) return;

      var from = event.relatedTarget;
      if (from instanceof Element && badge.contains(from)) return;
      triggerBadgeBurst(badge);
    });
    ['click', 'focusin'].forEach(function (type) {
      document.addEventListener(type, function (event) {
        if (!(event.target instanceof Element)) return;
        triggerBadgeBurst(event.target.closest('.news-badge.award'));
      });
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    applyTheme();
    bindMobileNav();
    bindCopyButtons();
    installTopButton();
    bindNewsBadgeEffects();
    bindNewsFilter();
    bindSectionIndex();
    bindPublicationChipEffects();
    bindPublicationSearch();
  });
})();
