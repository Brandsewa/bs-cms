import React, { useEffect, useState } from 'react';
import type { ComponentConfig } from '@puckeditor/core';

export interface NavMenuItem {
  label: string;
  url: string;
  target?: string | null;
}

export interface NavMenuProps {
  menuHandle: 'main' | 'footer';
  orientation: 'horizontal' | 'vertical';
  align: 'left' | 'center' | 'right';
  gap: string;
  textColor?: string;
  customClass?: string;
}

const PREVIEW_ITEMS: Record<'main' | 'footer', NavMenuItem[]> = {
  main: [
    { label: 'Home', url: '/' },
    { label: 'About', url: '/about/' },
    { label: 'Blog', url: '/blog/' },
    { label: 'Contact', url: '/contact-us/' },
  ],
  footer: [
    { label: 'Privacy Policy', url: '/privacy-policy/' },
    { label: 'Terms of Service', url: '/terms/' },
    { label: 'Contact', url: '/contact-us/' },
  ],
};

function NavMenuRenderer({
  id,
  menuHandle = 'main',
  orientation = 'horizontal',
  align = 'left',
  gap = '24px',
  textColor,
  customClass,
}: NavMenuProps & { id: string }) {
  const [liveMenus, setLiveMenus] = useState<Record<string, NavMenuItem[]> | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof fetch !== 'function') return;
    let active = true;
    fetch('/api/v1/public/site')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { navigation?: NavMenuItem[]; menus?: Record<string, NavMenuItem[]> } | null) => {
        if (!active || !data) return;
        const menus: Record<string, NavMenuItem[]> = {};
        if (data.menus && typeof data.menus === 'object') {
          Object.assign(menus, data.menus);
        }
        if (Array.isArray(data.navigation) && data.navigation.length > 0 && !menus.main) {
          menus.main = data.navigation;
        }
        if (Object.keys(menus).length > 0) {
          setLiveMenus(menus);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const items =
    (liveMenus?.[menuHandle]?.length ? liveMenus[menuHandle] : undefined) ??
    PREVIEW_ITEMS[menuHandle] ??
    PREVIEW_ITEMS.main;
  const className = [
    'bs-nav-menu',
    `bs-nav-menu--${orientation}`,
    `bs-nav-menu--${align}`,
    customClass?.trim(),
  ]
    .filter(Boolean)
    .join(' ');

  const listStyle: React.CSSProperties = {};
  if (gap?.trim()) listStyle.gap = gap.trim();
  if (textColor?.trim()) listStyle.color = textColor.trim();

  return (
    <nav
      id={id}
      className={className}
      aria-label={menuHandle === 'footer' ? 'Footer Navigation' : 'Main Navigation'}
      data-bs-menu={menuHandle}
    >
      <ul className="bs-nav-menu__list" style={listStyle}>
        {items.map((item, idx) => (
          <li key={idx} className="bs-nav-menu__item">
            <a href={item.url} className="bs-nav-menu__link">
              {item.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/**
 * Bricks-aligned Navigation Menu element for global Header and Footer templates.
 * In the Puck editor it previews the selected menu (fetching live items when available);
 * on the live PHP site and Astro build it renders the published links from `c_navigation`.
 */
export const NavMenu: ComponentConfig<NavMenuProps> = {
  label: 'Nav Menu',
  fields: {
    menuHandle: {
      type: 'select',
      label: 'Menu',
      options: [
        { label: 'Main / Header Menu', value: 'main' },
        { label: 'Footer Menu', value: 'footer' },
      ],
    },
    orientation: {
      type: 'select',
      label: 'Orientation',
      options: [
        { label: 'Horizontal', value: 'horizontal' },
        { label: 'Vertical', value: 'vertical' },
      ],
    },
    align: {
      type: 'select',
      label: 'Alignment',
      options: [
        { label: 'Left', value: 'left' },
        { label: 'Center', value: 'center' },
        { label: 'Right', value: 'right' },
      ],
    },
    gap: { type: 'text', label: 'Item gap', placeholder: '24px' },
    textColor: { type: 'text', label: 'Text color (optional)', placeholder: '#0f172a' },
    customClass: { type: 'text', label: 'Custom CSS class' },
  },
  defaultProps: {
    menuHandle: 'main',
    orientation: 'horizontal',
    align: 'left',
    gap: '24px',
    textColor: '',
    customClass: '',
  },
  render: (props) => <NavMenuRenderer {...props} />,
};
