import React, { useState, useMemo, useEffect, useRef } from 'react';
import { LucideIcon, getAllIconNames } from '../lucide-icon.js';

export interface IconPickerModalProps {
  open: boolean;
  onClose: () => void;
  onSelect: (iconName: string) => void;
  currentIcon?: string;
}

const CATEGORIES: { label: string; keywords: string[] }[] = [
  { label: 'All', keywords: [] },
  { label: 'Popular', keywords: ['star', 'heart', 'check', 'user', 'settings', 'search', 'home', 'bell', 'plus', 'trash', 'edit', 'share', 'arrow-right', 'mail', 'phone'] },
  { label: 'Arrows', keywords: ['arrow', 'chevron', 'corner', 'move', 'navigation', 'rotate'] },
  { label: 'Communication', keywords: ['mail', 'message', 'phone', 'chat', 'send', 'inbox', 'at-sign', 'contact'] },
  { label: 'Media', keywords: ['play', 'video', 'audio', 'music', 'image', 'camera', 'mic', 'volume', 'film', 'speaker'] },
  { label: 'Commerce', keywords: ['shopping', 'cart', 'bag', 'tag', 'credit', 'dollar', 'percent', 'wallet', 'store'] },
  { label: 'Layout & Design', keywords: ['layout', 'grid', 'columns', 'box', 'maximize', 'minimize', 'layers', 'palette', 'crop'] },
  { label: 'Devices & Tech', keywords: ['smartphone', 'laptop', 'monitor', 'cpu', 'wifi', 'battery', 'database', 'server', 'bluetooth'] },
  { label: 'Security', keywords: ['lock', 'shield', 'key', 'fingerprint', 'eye', 'unlock', 'safe'] },
];

const ICONS_PER_BATCH = 72;

export function IconPickerModal({
  open,
  onClose,
  onSelect,
  currentIcon = '',
}: IconPickerModalProps) {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [visibleCount, setVisibleCount] = useState(ICONS_PER_BATCH);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  // All icon names in kebab-case
  const allNames = useMemo(() => getAllIconNames(), []);

  // Filter icons based on search query and category
  const filteredNames = useMemo(() => {
    let list = allNames;
    const q = search.trim().toLowerCase();

    if (selectedCategory !== 'All') {
      const cat = CATEGORIES.find((c) => c.label === selectedCategory);
      if (cat && cat.keywords.length > 0) {
        list = list.filter((name) =>
          cat.keywords.some((kw) => name.includes(kw))
        );
      }
    }

    if (q) {
      list = list.filter((name) => name.toLowerCase().includes(q));
    }

    return list;
  }, [allNames, search, selectedCategory]);

  // Reset pagination when search or category changes
  useEffect(() => {
    setVisibleCount(ICONS_PER_BATCH);
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  }, [search, selectedCategory]);

  // Sync native <dialog> modal state & auto-focus search input when opening
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      setSearch('');
      setSelectedCategory('All');
      setVisibleCount(ICONS_PER_BATCH);
      if (typeof dialog.showModal === 'function' && !dialog.open) {
        dialog.showModal();
      }
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 50);
    } else if (typeof dialog.close === 'function' && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Handle infinite scroll batching
  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const { scrollTop, scrollHeight, clientHeight } = e.currentTarget;
    if (scrollTop + clientHeight >= scrollHeight - 120) {
      if (visibleCount < filteredNames.length) {
        setVisibleCount((prev) => prev + ICONS_PER_BATCH);
      }
    }
  };

  if (!open) {
    return null;
  }

  const displayedIcons = filteredNames.slice(0, visibleCount);

  return (
    <dialog
      ref={dialogRef}
      className="brx-icon-modal"
      aria-label="Select Icon"
      {...({ closedby: 'any' } as Record<string, string>)}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
    >
        {/* Header */}
        <div className="brx-icon-modal__header">
          <div className="brx-icon-modal__title-box">
            <h2 className="brx-icon-modal__title">Icon Library</h2>
            <span className="brx-icon-modal__subtitle">
              {allNames.length}+ Lucide SVG Icons
            </span>
          </div>
          <button
            type="button"
            className="brx-icon-modal__close-btn"
            onClick={onClose}
            aria-label="Close dialog"
          >
            ✕
          </button>
        </div>

        {/* Search Input */}
        <div className="brx-icon-modal__search-bar">
          <div className="brx-icon-modal__search-wrapper">
            <svg
              className="brx-icon-modal__search-icon"
              viewBox="0 0 20 20"
              fill="currentColor"
              width="16"
              height="16"
            >
              <path
                fillRule="evenodd"
                d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z"
                clipRule="evenodd"
              />
            </svg>
            <input
              ref={searchInputRef}
              type="text"
              className="brx-icon-modal__search-input"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search icons by name (e.g. star, user, heart, phone)..."
            />
            {search && (
              <button
                type="button"
                className="brx-icon-modal__search-clear"
                onClick={() => setSearch('')}
                title="Clear search"
              >
                ✕
              </button>
            )}
          </div>
        </div>

        {/* Category Pills */}
        <div className="brx-icon-modal__categories">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.label}
              type="button"
              className={`brx-icon-modal__cat-pill ${
                selectedCategory === cat.label ? 'active' : ''
              }`}
              onClick={() => setSelectedCategory(cat.label)}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Icons Grid */}
        <div
          ref={scrollContainerRef}
          className="brx-icon-modal__grid-container"
          onScroll={handleScroll}
        >
          {displayedIcons.length === 0 ? (
            <div className="brx-icon-modal__empty">
              <p>No icons found matching &ldquo;{search}&rdquo;</p>
              <button
                type="button"
                className="brx-tag-pill"
                onClick={() => {
                  setSearch('');
                  setSelectedCategory('All');
                }}
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div className="brx-icon-modal__grid">
              {displayedIcons.map((iconName) => {
                const isSelected =
                  currentIcon.toLowerCase() === iconName.toLowerCase();
                return (
                  <button
                    key={iconName}
                    type="button"
                    className={`brx-icon-card ${isSelected ? 'selected' : ''}`}
                    onClick={() => {
                      onSelect(iconName);
                      onClose();
                    }}
                    title={iconName}
                  >
                    <div className="brx-icon-card__preview">
                      <LucideIcon name={iconName} size={24} />
                    </div>
                    <span className="brx-icon-card__label">{iconName}</span>
                    {isSelected && (
                      <span className="brx-icon-card__check">✓</span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="brx-icon-modal__footer">
          <span className="brx-icon-modal__count">
            {filteredNames.length} {filteredNames.length === 1 ? 'icon' : 'icons'}
            {search ? ` matching "${search}"` : ''}
          </span>
          <div className="brx-icon-modal__footer-actions">
            {currentIcon && (
              <button
                type="button"
                className="brx-icon-modal__remove-btn"
                onClick={() => {
                  onSelect('');
                  onClose();
                }}
              >
                Remove Icon
              </button>
            )}
            <button
              type="button"
              className="brx-icon-modal__close-action"
              onClick={onClose}
            >
              Close
            </button>
          </div>
        </div>
      </dialog>
  );
}
