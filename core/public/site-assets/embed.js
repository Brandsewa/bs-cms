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

    container.innerHTML = '';
    container.appendChild(iframe);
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
        container.innerHTML = '<div style="padding: 1rem; color: #6b7280; font-size: 0.9rem;">Loading form...</div>';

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

        if (gridEl.querySelector('.bs-collection-loop__placeholder')) {
          fetchResults();
        }
      })(loops[i]);
    }
  }

  // Small screens: collapse the header links behind a "Menu" button. Without JavaScript the
  // links simply stay visible and wrap, as before.
  function initNavToggle(root) {
    var doc = root || (typeof document !== 'undefined' ? document : null);
    if (!doc || typeof doc.querySelectorAll !== 'function') return;
    var navs = doc.querySelectorAll('header > .site-nav');
    for (var i = 0; i < navs.length; i++) {
      (function (nav, n) {
        var links = nav.querySelector('.nav-links');
        if (!links || nav.querySelector('.nav-toggle')) return;
        if (!links.id) links.id = 'bs-nav-links-' + n;
        var button = nav.ownerDocument.createElement('button');
        button.type = 'button';
        button.className = 'nav-toggle';
        button.textContent = 'Menu';
        button.setAttribute('aria-expanded', 'false');
        button.setAttribute('aria-controls', links.id);
        var setOpen = function (open) {
          button.setAttribute('aria-expanded', open ? 'true' : 'false');
          nav.classList.toggle('is-open', open);
        };
        button.addEventListener('click', function () {
          setOpen(button.getAttribute('aria-expanded') !== 'true');
        });
        nav.addEventListener('keydown', function (event) {
          if (event.key === 'Escape' && nav.classList.contains('is-open')) {
            setOpen(false);
            button.focus();
          }
        });
        nav.insertBefore(button, links);
        nav.classList.add('has-toggle');
      })(navs[i], i);
    }
  }

  function initTabs(root) {
    var doc = root || (typeof document !== 'undefined' ? document : null);
    if (!doc || typeof doc.querySelectorAll !== 'function') return;

    var tabGroups = doc.querySelectorAll('[data-bs-tabs]');
    for (var i = 0; i < tabGroups.length; i++) {
      (function (group) {
        if (group.getAttribute('data-bs-tabs-initialized')) return;
        group.setAttribute('data-bs-tabs-initialized', 'true');

        var tabs = group.querySelectorAll('[role="tab"]');
        var panels = group.querySelectorAll('[role="tabpanel"]');

        for (var j = 0; j < tabs.length; j++) {
          (function (idx) {
            tabs[idx].addEventListener('click', function () {
              for (var k = 0; k < tabs.length; k++) {
                var active = k === idx;
                tabs[k].setAttribute('aria-selected', active ? 'true' : 'false');
                tabs[k].setAttribute('tabindex', active ? '0' : '-1');
                if (active) {
                  tabs[k].classList.add('is-active');
                } else {
                  tabs[k].classList.remove('is-active');
                }
                if (panels[k]) {
                  panels[k].hidden = !active;
                  if (active) {
                    panels[k].classList.add('is-active');
                  } else {
                    panels[k].classList.remove('is-active');
                  }
                }
              }
            });
          })(j);
        }
      })(tabGroups[i]);
    }
  }

  function initCarousels(root) {
    var doc = root || (typeof document !== 'undefined' ? document : null);
    if (!doc || typeof doc.querySelectorAll !== 'function') return;

    var carousels = doc.querySelectorAll('[data-bs-carousel]');
    var reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    for (var i = 0; i < carousels.length; i++) {
      (function (carousel) {
        if (carousel.getAttribute('data-bs-carousel-initialized')) return;
        carousel.setAttribute('data-bs-carousel-initialized', 'true');

        var track = carousel.querySelector('.bs-carousel__track');
        if (!track) return;

        var slides = track.querySelectorAll('[data-bs-slide]');
        var prevBtn = carousel.querySelector('[data-direction="previous"]');
        var nextBtn = carousel.querySelector('[data-direction="next"]');
        var dots = carousel.querySelectorAll('[data-bs-carousel-dot]');
        var statusEl = carousel.querySelector('[data-bs-carousel-status]');
        var total = slides.length;
        if (total === 0) return;

        var loopAttr = carousel.getAttribute('data-loop');
        var loop = loopAttr === 'true' || (loopAttr !== 'false' && total >= 3);
        var currentIndex = 0;
        var autoplayTimer = null;

        function getMaxIndex() {
          if (typeof track.clientWidth !== 'number' || typeof track.scrollWidth !== 'number') {
            return Math.max(0, total - 1);
          }
          var maxScroll = track.scrollWidth - track.clientWidth;
          if (maxScroll <= 1) return 0;
          var trackLeft = track.offsetLeft || 0;
          for (var s = 0; s < total; s++) {
            if (slides[s].offsetLeft - trackLeft >= maxScroll - 2) {
              return s;
            }
          }
          return Math.max(0, total - 1);
        }

        function updateUI(idx) {
          currentIndex = idx;
          var maxIdx = getMaxIndex();
          for (var d = 0; d < dots.length; d++) {
            var isCurrent = d === idx;
            dots[d].setAttribute('aria-current', isCurrent ? 'true' : 'false');
            dots[d].classList.toggle('is-active', isCurrent);
          }
          if (!loop && prevBtn && nextBtn) {
            var prevDisabled = idx <= 0;
            var nextDisabled = idx >= maxIdx;
            if (prevDisabled && doc.activeElement === prevBtn) {
              nextBtn.focus();
            } else if (nextDisabled && doc.activeElement === nextBtn) {
              prevBtn.focus();
            }
            prevBtn.disabled = prevDisabled;
            nextBtn.disabled = nextDisabled;
          }
          if (statusEl) {
            statusEl.textContent = 'Slide ' + (idx + 1) + ' of ' + total;
          }
        }

        function goTo(idx) {
          var maxIdx = getMaxIndex();
          var targetIdx = idx;
          if (loop) {
            if (maxIdx > 0 && targetIdx > maxIdx) {
              targetIdx = 0;
            } else if (maxIdx > 0 && targetIdx < 0) {
              targetIdx = maxIdx;
            } else {
              targetIdx = ((idx % total) + total) % total;
            }
          } else {
            targetIdx = Math.max(0, Math.min(maxIdx, idx));
          }
          var targetSlide = slides[targetIdx];
          if (targetSlide && typeof track.scrollTo === 'function') {
            track.scrollTo({
              left: targetSlide.offsetLeft - track.offsetLeft,
              behavior: reducedMotion ? 'auto' : 'smooth',
            });
          }
          updateUI(targetIdx);
        }

        if (prevBtn) {
          prevBtn.addEventListener('click', function () {
            goTo(currentIndex - 1);
          });
        }
        if (nextBtn) {
          nextBtn.addEventListener('click', function () {
            goTo(currentIndex + 1);
          });
        }

        for (var j = 0; j < dots.length; j++) {
          (function (dotIdx) {
            dots[dotIdx].addEventListener('click', function () {
              goTo(dotIdx);
            });
          })(j);
        }

        // Sync currentIndex from scrollLeft (handles multi-slide tracks & manual drag/swipe)
        var scrollRaf = null;
        if (typeof track.addEventListener === 'function') {
          track.addEventListener('scroll', function () {
            if (scrollRaf) return;
            var compute = function () {
              scrollRaf = null;
              var trackLeft = track.offsetLeft || 0;
              var scrollLeft = track.scrollLeft || 0;
              var closest = 0;
              var closestDist = Infinity;
              for (var s = 0; s < total; s++) {
                var dist = Math.abs((slides[s].offsetLeft - trackLeft) - scrollLeft);
                if (dist < closestDist) {
                  closestDist = dist;
                  closest = s;
                }
              }
              if (closest !== currentIndex) {
                updateUI(closest);
              }
            };
            if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
              scrollRaf = window.requestAnimationFrame(compute);
            } else {
              compute();
            }
          });

          // Mouse drag-to-slide support for desktop users
          var isDragging = false;
          var startX = 0;
          var startScroll = 0;
          var dragged = false;

          track.addEventListener('pointerdown', function (e) {
            if (e.pointerType !== 'mouse' || e.button !== 0) return;
            isDragging = true;
            dragged = false;
            startX = e.clientX;
            startScroll = track.scrollLeft || 0;
            track.classList.add('is-dragging');
          });
          track.addEventListener('pointermove', function (e) {
            if (!isDragging) return;
            var dx = e.clientX - startX;
            if (Math.abs(dx) > 4) dragged = true;
            track.scrollLeft = startScroll - dx;
          });
          var endDrag = function () {
            if (!isDragging) return;
            isDragging = false;
            track.classList.remove('is-dragging');
          };
          track.addEventListener('pointerup', endDrag);
          track.addEventListener('pointerleave', endDrag);
          track.addEventListener('pointercancel', endDrag);
          track.addEventListener('click', function (e) {
            if (dragged) {
              e.preventDefault();
              dragged = false;
            }
          }, true);

          // Keyboard arrow navigation when track is focused
          track.addEventListener('keydown', function (e) {
            if (e.key === 'ArrowRight') {
              e.preventDefault();
              goTo(currentIndex + 1);
            } else if (e.key === 'ArrowLeft') {
              e.preventDefault();
              goTo(currentIndex - 1);
            }
          });
        }

        if (typeof IntersectionObserver === 'function') {
          var observer = new IntersectionObserver(
            function (entries) {
              var bestIdx = -1;
              for (var e = 0; e < entries.length; e++) {
                if (entries[e].isIntersecting && entries[e].intersectionRatio >= 0.6) {
                  for (var s = 0; s < slides.length; s++) {
                    if (slides[s] === entries[e].target && (bestIdx === -1 || s < bestIdx)) {
                      bestIdx = s;
                      break;
                    }
                  }
                }
              }
              if (bestIdx >= 0 && bestIdx !== currentIndex) {
                updateUI(bestIdx);
              }
            },
            { root: track, threshold: 0.6 }
          );
          for (var s = 0; s < slides.length; s++) {
            observer.observe(slides[s]);
          }
        }

        var autoplay = carousel.getAttribute('data-autoplay') === 'true' && !reducedMotion && total > 1;
        var intervalMs = parseInt(carousel.getAttribute('data-interval') || '5000', 10);
        if (isNaN(intervalMs) || intervalMs < 1500) intervalMs = 5000;

        function startAutoplay() {
          if (!autoplay || autoplayTimer) return;
          autoplayTimer = setInterval(function () {
            if (typeof doc.hidden === 'boolean' && doc.hidden) return;
            goTo(currentIndex + 1);
          }, intervalMs);
        }

        function stopAutoplay() {
          if (autoplayTimer) {
            clearInterval(autoplayTimer);
            autoplayTimer = null;
          }
        }

        if (autoplay) {
          carousel.addEventListener('pointerenter', stopAutoplay);
          carousel.addEventListener('pointerleave', startAutoplay);
          carousel.addEventListener('focusin', stopAutoplay);
          carousel.addEventListener('focusout', startAutoplay);
          startAutoplay();
        }

        updateUI(0);
      })(carousels[i]);
    }
  }

  function initLightbox(root) {
    var doc = root || (typeof document !== 'undefined' ? document : null);
    if (!doc || typeof doc.addEventListener !== 'function') return;
    if (doc._bsLightboxInitialized) return;
    doc._bsLightboxInitialized = true;

    var dialog = null;

    function ensureDialog() {
      if (dialog) return dialog;
      dialog = doc.createElement('dialog');
      dialog.className = 'bs-lightbox';
      dialog.setAttribute('aria-label', 'Image preview');

      var closeBtn = doc.createElement('button');
      closeBtn.type = 'button';
      closeBtn.className = 'bs-lightbox__close';
      closeBtn.setAttribute('aria-label', 'Close image preview');
      closeBtn.textContent = '\u00d7';

      var figure = doc.createElement('figure');
      figure.className = 'bs-lightbox__figure';

      var img = doc.createElement('img');
      img.className = 'bs-lightbox__img';
      img.alt = '';

      var caption = doc.createElement('figcaption');
      caption.className = 'bs-lightbox__caption';

      figure.appendChild(img);
      figure.appendChild(caption);
      dialog.appendChild(closeBtn);
      dialog.appendChild(figure);

      closeBtn.addEventListener('click', function () {
        if (typeof dialog.close === 'function') dialog.close();
      });
      dialog.addEventListener('click', function (e) {
        if (e.target === dialog && typeof dialog.close === 'function') {
          dialog.close();
        }
      });

      if (doc.body) doc.body.appendChild(dialog);
      return dialog;
    }

    doc.addEventListener('click', function (event) {
      var target = event.target;
      if (!target || typeof target.closest !== 'function') return;
      var trigger = target.closest('[data-bs-lightbox-src]');
      if (!trigger) return;

      var src = trigger.getAttribute('data-bs-lightbox-src');
      if (!src) return;
      event.preventDefault();

      var dlg = ensureDialog();
      var img = dlg.querySelector('.bs-lightbox__img');
      var cap = dlg.querySelector('.bs-lightbox__caption');
      var alt = trigger.getAttribute('data-bs-lightbox-alt') || '';
      var captionText = trigger.getAttribute('data-bs-lightbox-caption') || '';

      if (img) {
        img.src = src;
        img.alt = alt;
      }
      if (cap) {
        cap.textContent = captionText;
        cap.style.display = captionText ? '' : 'none';
      }
      if (typeof dlg.showModal === 'function') {
        dlg.showModal();
      } else {
        dlg.setAttribute('open', 'true');
      }
    });
  }

  function initShareButtons(root) {
    var doc = root || (typeof document !== 'undefined' ? document : null);
    if (!doc || typeof doc.addEventListener !== 'function') return;
    if (doc._bsShareInitialized) return;
    doc._bsShareInitialized = true;

    function showStatus(btn, msg) {
      var status = btn.querySelector('.bs-share-btn__status');
      if (!status) return;
      status.textContent = msg;
      setTimeout(function () {
        if (status.textContent === msg) status.textContent = '';
      }, 2500);
    }

    doc.addEventListener('click', function (event) {
      var target = event.target;
      if (!target || typeof target.closest !== 'function') return;
      var btn = target.closest('[data-bs-share]');
      if (!btn) return;

      var url = btn.getAttribute('data-share-url') || (typeof window !== 'undefined' ? window.location.href : '');
      var title = btn.getAttribute('data-share-title') || doc.title || '';
      var text = btn.getAttribute('data-share-text') || '';

      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        var payload = { title: title, url: url };
        if (text) payload.text = text;
        navigator.share(payload).catch(function (err) {
          if (err && err.name === 'AbortError') return;
          if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
            navigator.clipboard.writeText(url).then(function () {
              showStatus(btn, 'Link copied!');
            });
          }
        });
        return;
      }

      if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(url).then(function () {
          showStatus(btn, 'Link copied!');
        });
      }
    });
  }

  var BSEmbed = {
    ALLOWED_EMBED_DOMAINS: ALLOWED_EMBED_DOMAINS,
    isAllowedEmbedOrigin: isAllowedEmbedOrigin,
    handleEmbedActivation: handleEmbedActivation,
    initEmbedLoader: initEmbedLoader,
    initContactForms: initContactForms,
    initCollectionLoops: initCollectionLoops,
    initTabs: initTabs,
    initNavToggle: initNavToggle,
    initCarousels: initCarousels,
    initLightbox: initLightbox,
    initShareButtons: initShareButtons,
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
    var initAll = function () {
      initEmbedLoader(document);
      initContactForms(document);
      initCollectionLoops(document);
      initTabs(document);
      initNavToggle(document);
      initCarousels(document);
      initLightbox(document);
      initShareButtons(document);
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initAll);
    } else {
      initAll();
    }
  }
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this);
