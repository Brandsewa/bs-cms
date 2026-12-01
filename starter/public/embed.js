/**
 * BS CMS Privacy-Friendly Embed Loader (Classic Script)
 * Compliant with Content-Security-Policy: script-src 'self'
 * Zero third-party scripts loaded at build time or page load.
 * Only loads iframes upon explicit user activation (click).
 */
(function (global) {
  'use strict';

  var ALLOWED_EMBED_DOMAINS = [
    'youtube.com',
    'www.youtube.com',
    'youtube-nocookie.com',
    'www.youtube-nocookie.com',
    'youtu.be',
    'vimeo.com',
    'player.vimeo.com',
    'twitter.com',
    'x.com',
    'open.spotify.com',
    'soundcloud.com',
    'w.soundcloud.com',
    'codepen.io',
  ];

  function isAllowedEmbedOrigin(rawUrl) {
    if (!rawUrl || typeof rawUrl !== 'string') return false;
    var trimmed = rawUrl.trim();
    if (!trimmed.startsWith('https://')) return false;

    try {
      var parsed = new URL(trimmed);
      if (parsed.protocol !== 'https:') return false;
      var hostname = parsed.hostname.toLowerCase();
      for (var i = 0; i < ALLOWED_EMBED_DOMAINS.length; i++) {
        var domain = ALLOWED_EMBED_DOMAINS[i];
        if (hostname === domain || hostname.endsWith('.' + domain)) {
          return true;
        }
      }
      return false;
    } catch (e) {
      return false;
    }
  }

  function handleEmbedActivation(targetElement) {
    if (!targetElement || typeof targetElement.closest !== 'function') return;
    var container = targetElement.closest('.embed-placeholder');
    if (!container) return;

    var src = container.getAttribute('data-embed-src');
    if (!src || !isAllowedEmbedOrigin(src)) {
      console.warn('[BS Embed] Blocked unauthorized or insecure embed source:', src);
      return;
    }

    var doc = container.ownerDocument || (typeof document !== 'undefined' ? document : null);
    if (!doc) return;

    var iframe = doc.createElement('iframe');
    iframe.setAttribute('src', src);
    iframe.setAttribute('frameborder', '0');
    iframe.setAttribute('allowfullscreen', 'true');
    iframe.setAttribute(
      'allow',
      'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share'
    );
    iframe.className = 'embed-iframe';
    iframe.loading = 'lazy';

    container.replaceChildren(iframe);
  }

  function initEmbedLoader(root) {
    var doc = root || (typeof document !== 'undefined' ? document : null);
    if (!doc || typeof doc.addEventListener !== 'function') return;

    doc.addEventListener('click', function (event) {
      var target = event.target;
      if (!target || typeof target !== 'object') return;

      var isButton = false;
      if (target.classList && target.classList.contains('embed-load-button')) {
        isButton = true;
      } else if (typeof target.closest === 'function' && target.closest('.embed-load-button')) {
        isButton = true;
      }

      if (isButton) {
        if (typeof event.preventDefault === 'function') {
          event.preventDefault();
        }
        handleEmbedActivation(target);
      }
    });
  }

  function initContactForms(root) {
    var doc = root || (typeof document !== 'undefined' ? document : null);
    if (!doc || typeof doc.querySelectorAll !== 'function') return;

    var containers = doc.querySelectorAll('[data-bs-form]');
    for (var i = 0; i < containers.length; i++) {
      (function (container) {
        if (container.getAttribute('data-bs-form-initialized')) return;
        container.setAttribute('data-bs-form-initialized', 'true');

        var handle = container.getAttribute('data-bs-form');
        if (!handle) return;

        // Render loading state
        var loadingEl = doc.createElement('div');
        loadingEl.style.cssText = 'padding: 1rem; color: #6b7280; font-size: 0.9rem;';
        loadingEl.textContent = 'Loading form...';
        container.replaceChildren(loadingEl);

        var apiUrl = '/api/v1/public/forms/' + encodeURIComponent(handle);
        fetch(apiUrl)
          .then(function (res) {
            if (!res.ok) throw new Error('Form not found or unpublished');
            return res.json();
          })
          .then(function (json) {
            var formDef = json.data;
            if (!formDef) throw new Error('Invalid form response');

            var formEl = document.createElement('form');
            formEl.className = 'bs-dynamic-form';
            formEl.style.cssText = 'display:flex; flex-direction:column; gap:1rem;';

            // Honeypot field (hidden from real users)
            var hpWrap = document.createElement('div');
            hpWrap.style.cssText = 'display:none !important;';
            hpWrap.setAttribute('aria-hidden', 'true');
            var hpInput = document.createElement('input');
            hpInput.type = 'text';
            hpInput.name = '_hp_check';
            hpInput.tabIndex = -1;
            hpInput.autocomplete = 'off';
            hpWrap.appendChild(hpInput);
            formEl.appendChild(hpWrap);

            var fields = formDef.fields || [];
            for (var j = 0; j < fields.length; j++) {
              var f = fields[j] || {};
              var fieldName = String(f.name || '');
              var group = document.createElement('div');
              group.className = 'bs-form-group';
              group.style.cssText = 'display:flex; flex-direction:column; gap:0.25rem;';

              var labelEl = document.createElement('label');
              labelEl.style.cssText = 'font-size:0.875rem; font-weight:500;';
              labelEl.textContent = String(f.label || fieldName);
              if (f.required) {
                labelEl.appendChild(document.createTextNode(' '));
                var reqSpan = document.createElement('span');
                reqSpan.style.color = '#ef4444';
                reqSpan.textContent = '*';
                labelEl.appendChild(reqSpan);
              }
              group.appendChild(labelEl);

              var inputStyle = 'width:100%; padding:0.5rem 0.75rem; border:1px solid #d1d5db; border-radius:6px; font-family:inherit; font-size:0.9rem; background:transparent; color:inherit;';
              var control;
              if (f.type === 'textarea') {
                control = document.createElement('textarea');
                control.rows = 4;
                control.placeholder = String(f.placeholder || '');
              } else if (f.type === 'select') {
                control = document.createElement('select');
                var options = Array.isArray(f.options) ? f.options : [];
                for (var o = 0; o < options.length; o++) {
                  var opt = document.createElement('option');
                  opt.value = String(options[o]);
                  opt.textContent = String(options[o]);
                  control.appendChild(opt);
                }
              } else {
                control = document.createElement('input');
                control.type = f.type === 'email' ? 'email' : (f.type === 'phone' ? 'tel' : 'text');
                control.placeholder = String(f.placeholder || '');
              }
              control.name = fieldName;
              if (f.type === 'email') control.autocomplete = 'email';
              else if (f.type === 'phone') control.autocomplete = 'tel';
              else if (/name/i.test(fieldName)) control.autocomplete = 'name';
              if (f.required) control.required = true;
              control.style.cssText = inputStyle;
              group.appendChild(control);

              var fieldErr = document.createElement('span');
              fieldErr.className = 'bs-field-error';
              fieldErr.style.cssText = 'color:#ef4444; font-size:0.8rem; display:none;';
              group.appendChild(fieldErr);

              formEl.appendChild(group);
            }

            var statusEl = document.createElement('div');
            statusEl.className = 'bs-form-status';
            statusEl.setAttribute('role', 'status');
            statusEl.setAttribute('aria-live', 'polite');
            statusEl.style.cssText = 'display:none; padding:0.75rem; border-radius:6px; font-size:0.875rem;';
            formEl.appendChild(statusEl);

            var submitBtn = document.createElement('button');
            submitBtn.type = 'submit';
            submitBtn.className = 'btn btn-brand';
            submitBtn.style.cssText = 'align-self:flex-start; padding:0.6rem 1.25rem; font-weight:600; cursor:pointer;';
            submitBtn.textContent = String(formDef.submit_label || 'Send Message');
            formEl.appendChild(submitBtn);

            container.textContent = '';
            container.appendChild(formEl);

            formEl.addEventListener('submit', function (ev) {
              ev.preventDefault();

              var btn = formEl.querySelector('button[type=submit]');
              if (btn) {
                btn.disabled = true;
                btn.textContent = 'Sending...';
              }

              // Clear previous errors
              var errorSpans = formEl.querySelectorAll('.bs-field-error');
              for (var k = 0; k < errorSpans.length; k++) {
                errorSpans[k].textContent = '';
                errorSpans[k].style.display = 'none';
              }
              if (statusEl) statusEl.style.display = 'none';

              var formData = new FormData(formEl);
              var payload = {};
              formData.forEach(function (value, key) {
                payload[key] = value;
              });

              fetch('/api/v1/public/forms/' + encodeURIComponent(handle) + '/submit', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify(payload),
              })
                .then(function (subRes) {
                  return subRes.json().then(function (subData) {
                    return { ok: subRes.ok, data: subData };
                  });
                })
                .then(function (result) {
                  if (btn) {
                    btn.disabled = false;
                    btn.textContent = formDef.submit_label || 'Send Message';
                  }

                  if (result.ok && result.data.success) {
                    var successBox = document.createElement('div');
                    successBox.style.cssText = 'padding:1.5rem; background:rgba(52,211,153,0.15); border:1px solid #34d399; border-radius:8px; color:#065f46; text-align:center;';
                    var h4 = document.createElement('h4');
                    h4.style.cssText = 'margin:0 0 0.5rem; font-size:1.1rem; font-weight:600;';
                    h4.textContent = 'Message Received';
                    var msgP = document.createElement('p');
                    msgP.style.margin = '0';
                    msgP.textContent = String(result.data.message || 'Thank you! Your message has been sent.');
                    successBox.appendChild(h4);
                    successBox.appendChild(msgP);
                    formEl.textContent = '';
                    formEl.appendChild(successBox);
                  } else {
                    if (result.data.errors) {
                      for (var errKey in result.data.errors) {
                        if (!Object.prototype.hasOwnProperty.call(result.data.errors, errKey)) continue;
                        var controls = formEl.querySelectorAll('input, textarea, select');
                        for (var cIdx = 0; cIdx < controls.length; cIdx++) {
                          if (controls[cIdx].name === errKey && controls[cIdx].parentElement) {
                            var errSpan = controls[cIdx].parentElement.querySelector('.bs-field-error');
                            if (errSpan) {
                              errSpan.textContent = Array.isArray(result.data.errors[errKey])
                                ? result.data.errors[errKey].join(' ')
                                : String(result.data.errors[errKey]);
                              errSpan.style.display = 'block';
                            }
                          }
                        }
                      }
                    } else if (statusEl) {
                      statusEl.textContent = result.data.message || 'Failed to submit form. Please try again.';
                      statusEl.style.background = 'rgba(248,113,113,0.15)';
                      statusEl.style.color = '#991b1b';
                      statusEl.style.display = 'block';
                    }
                  }
                })
                .catch(function () {
                  if (btn) {
                    btn.disabled = false;
                    btn.textContent = formDef.submit_label || 'Send Message';
                  }
                  if (statusEl) {
                    statusEl.textContent = 'An unexpected network error occurred.';
                    statusEl.style.background = 'rgba(248,113,113,0.15)';
                    statusEl.style.color = '#991b1b';
                    statusEl.style.display = 'block';
                  }
                });
            });
          })
          .catch(function (err) {
            // Visitors must not see authoring errors (missing/unpublished form, plugin not installed):
            // hide the whole contact-form section and leave a hint for site admins in the console.
            if (window.console && console.warn) {
              console.warn('[BS CMS] Contact form "' + handle + '" could not be loaded: ' + ((err && err.message) || 'error'));
            }
            var section = container.closest ? container.closest('.bs-contact-form') : null;
            (section || container).hidden = true;
          });
      })(containers[i]);
    }
  }

  function isSafeHref(rawUrl) {
    if (!rawUrl || typeof rawUrl !== 'string') return false;
    var trimmed = rawUrl.trim();
    return trimmed.startsWith('/') || trimmed.startsWith('https://') || trimmed.startsWith('http://');
  }

  function initCollectionLoops(root) {
    var doc = root || (typeof document !== 'undefined' ? document : null);
    if (!doc || typeof doc.querySelectorAll !== 'function') return;

    var loops = doc.querySelectorAll('[data-bs-collection]');
    for (var i = 0; i < loops.length; i++) {
      (function (section) {
        if (section.getAttribute('data-bs-loop-initialized')) return;
        section.setAttribute('data-bs-loop-initialized', 'true');

        var collection = (section.getAttribute('data-bs-collection') || '').trim();
        if (!collection) return;

        var limit = parseInt(section.getAttribute('data-bs-limit') || '12', 10) || 12;
        var sort = (section.getAttribute('data-bs-sort') || '-published_at').trim();
        var filtersRaw = (section.getAttribute('data-bs-filters') || '').trim();
        var fieldsRaw = (section.getAttribute('data-bs-fields') || '').trim();
        var enableSearch = section.getAttribute('data-bs-search') !== '0';
        var emptyText = section.getAttribute('data-bs-empty') || 'No matching items found.';

        var filterKeys = filtersRaw ? filtersRaw.split(',').map(function (s) { return s.trim(); }).filter(Boolean) : [];
        var displayKeys = fieldsRaw ? fieldsRaw.split(',').map(function (s) { return s.trim(); }).filter(Boolean) : [];

        var controlsEl = section.querySelector('[data-bs-loop-controls]');
        var gridEl = section.querySelector('[data-bs-loop-grid]');
        if (!gridEl) return;

        var state = { search: '', filters: {} };
        var debounceTimer = null;

        function renderCards(items) {
          gridEl.textContent = '';
          if (!items || items.length === 0) {
            var emptyP = doc.createElement('p');
            emptyP.className = 'bs-collection-loop__empty';
            emptyP.textContent = emptyText;
            gridEl.appendChild(emptyP);
            return;
          }

          var baseUrl = collection === 'posts' ? '/blog/' : '/' + encodeURIComponent(collection) + '/';
          for (var j = 0; j < items.length; j++) {
            var item = items[j] || {};
            var slug = String(item.slug || '');
            var rawHref = baseUrl + encodeURIComponent(slug) + '/';
            var href = isSafeHref(rawHref) ? rawHref : '/';

            var card = doc.createElement('article');
            card.className = 'bs-loop-card';

            var h3 = doc.createElement('h3');
            h3.className = 'bs-loop-card__title';
            var link = doc.createElement('a');
            link.href = href;
            link.textContent = String(item.title || slug || 'Untitled');
            h3.appendChild(link);
            card.appendChild(h3);

            var dataObj = item.data && typeof item.data === 'object' ? item.data : {};
            if (displayKeys.length > 0) {
              var metaDiv = doc.createElement('div');
              metaDiv.className = 'bs-loop-card__meta';
              var badgeCount = 0;
              for (var k = 0; k < displayKeys.length; k++) {
                var key = displayKeys[k];
                var val = item[key] !== undefined ? item[key] : dataObj[key];
                if (val !== undefined && val !== null && val !== '') {
                  var badge = doc.createElement('span');
                  badge.className = 'bs-loop-card__badge';
                  var strong = doc.createElement('strong');
                  strong.textContent = key.replace(/_/g, ' ') + ': ';
                  badge.appendChild(strong);
                  badge.appendChild(doc.createTextNode(val === true ? 'Yes' : val === false ? 'No' : String(val)));
                  metaDiv.appendChild(badge);
                  badgeCount++;
                }
              }
              if (badgeCount > 0) card.appendChild(metaDiv);
            }

            var excerptText = item.summary || item.excerpt || dataObj.summary || dataObj.excerpt || '';
            if (excerptText) {
              var p = doc.createElement('p');
              p.className = 'bs-loop-card__excerpt';
              p.textContent = String(excerptText);
              card.appendChild(p);
            }

            var more = doc.createElement('a');
            more.className = 'bs-loop-card__link';
            more.href = href;
            more.textContent = 'View \u2192';
            card.appendChild(more);

            gridEl.appendChild(card);
          }
        }

        function fetchResults() {
          var params = new URLSearchParams();
          params.set('size', String(limit));
          if (sort) params.set('sort', sort);
          if (state.search) params.set('search', state.search);
          for (var fKey in state.filters) {
            if (!Object.prototype.hasOwnProperty.call(state.filters, fKey)) continue;
            var fVal = state.filters[fKey];
            if (fVal !== '') {
              var op = (fVal === 'true' || fVal === 'false' || fVal === '1' || fVal === '0' || /^-?\d+(\.\d+)?$/.test(fVal)) ? 'eq' : 'like';
              params.set('filter[' + fKey + '][' + op + ']', fVal);
            }
          }

          var url = '/api/v1/public/collections/' + encodeURIComponent(collection) + '/entries?' + params.toString();
          fetch(url)
            .then(function (res) { return res.ok ? res.json() : null; })
            .then(function (json) {
              if (json && Array.isArray(json.data)) {
                renderCards(json.data);
              }
            })
            .catch(function () {
              // Preserve server-rendered fallback HTML when offline/unreachable
            });
        }

        if (controlsEl && (enableSearch || filterKeys.length > 0)) {
          controlsEl.textContent = '';
          var bar = doc.createElement('div');
          bar.className = 'bs-loop-controls';

          if (enableSearch) {
            var searchInput = doc.createElement('input');
            searchInput.type = 'search';
            searchInput.className = 'bs-loop-controls__input';
            searchInput.placeholder = 'Search ' + collection + '...';
            searchInput.setAttribute('aria-label', 'Search ' + collection);
            searchInput.addEventListener('input', function (e) {
              state.search = String(e.target.value || '').trim();
              clearTimeout(debounceTimer);
              debounceTimer = setTimeout(fetchResults, 220);
            });
            bar.appendChild(searchInput);
          }

          for (var fIdx = 0; fIdx < filterKeys.length; fIdx++) {
            (function (key) {
              var input = doc.createElement('input');
              input.type = 'text';
              input.className = 'bs-loop-controls__filter';
              input.placeholder = 'Filter ' + key.replace(/_/g, ' ') + '...';
              input.setAttribute('aria-label', 'Filter by ' + key.replace(/_/g, ' '));
              input.addEventListener('input', function (e) {
                state.filters[key] = String(e.target.value || '').trim();
                clearTimeout(debounceTimer);
                debounceTimer = setTimeout(fetchResults, 220);
              });
              bar.appendChild(input);
            })(filterKeys[fIdx]);
          }

          controlsEl.appendChild(bar);
        }

        // Hydrate placeholder-only blocks (e.g. static Astro builds) immediately
        if (gridEl.querySelector('.bs-collection-loop__placeholder')) {
          fetchResults();
        }
      })(loops[i]);
    }
  }

  function initTabs(root) {
    var doc = root || (typeof document !== 'undefined' ? document : null);
    if (!doc || typeof doc.querySelectorAll !== 'function') return;

    var tabWidgets = doc.querySelectorAll('[data-bs-tabs]');
    for (var i = 0; i < tabWidgets.length; i++) {
      (function (widget) {
        if (widget.getAttribute('data-bs-tabs-initialized')) return;
        widget.setAttribute('data-bs-tabs-initialized', 'true');

        var tablist = widget.querySelector('[role="tablist"]');
        var tabs = Array.prototype.slice.call(widget.querySelectorAll('[role="tab"]'));
        var panels = Array.prototype.slice.call(widget.querySelectorAll('[role="tabpanel"]'));
        if (!tabs.length || !panels.length) return;

        var isVertical = tablist && tablist.getAttribute('aria-orientation') === 'vertical';

        for (var initIdx = 0; initIdx < panels.length; initIdx++) {
          if (panels[initIdx].hasAttribute('hidden')) {
            panels[initIdx].setAttribute('hidden', 'until-found');
          }
        }

        function activate(idx, moveFocus) {
          if (idx < 0 || idx >= tabs.length) return;
          for (var j = 0; j < tabs.length; j++) {
            var active = j === idx;
            var t = tabs[j];
            t.setAttribute('aria-selected', active ? 'true' : 'false');
            t.tabIndex = active ? 0 : -1;
            if (active) {
              t.setAttribute('focusgroupstart', '');
              t.classList.add('is-active');
            } else {
              t.removeAttribute('focusgroupstart');
              t.classList.remove('is-active');
            }
          }
          for (var k = 0; k < panels.length; k++) {
            var p = panels[k];
            var pActive = k === idx;
            if (pActive) {
              p.removeAttribute('hidden');
              p.setAttribute('tabindex', '0');
              p.classList.add('is-active');
            } else {
              p.setAttribute('hidden', 'until-found');
              p.removeAttribute('tabindex');
              p.classList.remove('is-active');
            }
          }
          if (moveFocus && typeof tabs[idx].focus === 'function') {
            tabs[idx].focus();
          }
        }

        for (var tIdx = 0; tIdx < tabs.length; tIdx++) {
          (function (idx) {
            tabs[idx].addEventListener('click', function () {
              activate(idx, false);
            });
            tabs[idx].addEventListener('keydown', function (e) {
              var prevKey = isVertical ? 'ArrowUp' : 'ArrowLeft';
              var nextKey = isVertical ? 'ArrowDown' : 'ArrowRight';
              var targetIdx = null;
              if (e.key === nextKey) targetIdx = (idx + 1) % tabs.length;
              else if (e.key === prevKey) targetIdx = (idx - 1 + tabs.length) % tabs.length;
              else if (e.key === 'Home') targetIdx = 0;
              else if (e.key === 'End') targetIdx = tabs.length - 1;
              if (targetIdx === null) return;
              e.preventDefault();
              activate(targetIdx, true);
            });
          })(tIdx);
        }

        widget.addEventListener('beforematch', function (e) {
          var target = e.target;
          var panel = target && typeof target.closest === 'function' ? target.closest('[role="tabpanel"]') : null;
          if (!panel) return;
          var idx = panels.indexOf(panel);
          if (idx !== -1) activate(idx, false);
        });
      })(tabWidgets[i]);
    }
  }

  var BSEmbed = {
    ALLOWED_EMBED_DOMAINS: ALLOWED_EMBED_DOMAINS,
    isAllowedEmbedOrigin: isAllowedEmbedOrigin,
    handleEmbedActivation: handleEmbedActivation,
    initEmbedLoader: initEmbedLoader,
    initContactForms: initContactForms,
    initCollectionLoops: initCollectionLoops,
    initTabs: initTabs,
  };

  // Attach to window / global
  if (typeof global !== 'undefined') {
    global.BSEmbed = BSEmbed;
  }

  // Node / CommonJS environment support for tests
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = BSEmbed;
  }

  // Auto-initialize when running in browser
  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', function () {
        initEmbedLoader(document);
        initContactForms(document);
        initCollectionLoops(document);
        initTabs(document);
      });
    } else {
      initEmbedLoader(document);
      initContactForms(document);
      initCollectionLoops(document);
      initTabs(document);
    }
  }
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this);
