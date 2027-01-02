/**
 * @bs/page-builder — shared Puck page components for BS CMS.
 *
 * Single source of truth for the visual-editor blocks used by the admin
 * editor (React canvas) and the Astro starter (static rendering). Consumers
 * import the config/factories from this package and `styles.css` via the
 * `@bs/page-builder/styles.css` subpath export.
 */

// Component configs (the serialized data contract)
export {
  Section,
  type SectionProps,
  Container,
  type ContainerProps,
  Block,
  type BlockProps,
  Text,
  type TextProps,
  type TextSettings,
  Button,
  type ButtonProps,
  Video,
  type VideoProps,
  Divider,
  type DividerProps,
  Spacer,
  type SpacerProps,
  Accordion,
  type AccordionProps,
  type AccordionItem,
  Tabs,
  type TabsProps,
  type TabItem,
  NavMenu,
  type NavMenuProps,
  type NavMenuItem,
  Icon,
  type IconProps,
  type IconSettings,
  defaultIconSettings,
  LucideIcon,
  type LucideIconProps,
  toPascalCase,
  toKebabCase,
  getAllIconNames,
  IconPicker,
  type IconPickerProps,
  IconPickerModal,
  type IconPickerModalProps,
  BrxSelect,
  type BrxSelectOption,
  type BrxSelectProps,
  MediaPickerProvider,
  useMediaPicker,
  type MediaPickerContextValue,
  ThemePaletteProvider,
  useThemePalette,
  buildThemePalette,
  type ThemePaletteSwatch,
  BrxColorPicker,
  type BrxColorPickerProps,
  RichTextEditor,
  type RichTextEditorProps,
  Slider,
  type SliderProps,
  type SliderSlide,
  type LayoutSettings,
  type LayoutHtmlTag,
  type SpacingValue,
  defaultSectionSettings,
  defaultContainerSettings,
  defaultBlockSettings,
  computeLayoutStyles,
  componentTypes,
  type ComponentType,
} from './components/index.js';

// Config + rendering
export { createPuckConfig, puckConfig } from './config.js';
export { sanitizePuckData, sanitizeRichTextHtml } from './sanitize.js';
export {
  SECTION_CLIPBOARD_KEY,
  SECTION_CLIPBOARD_FORMAT,
  SECTION_CLIPBOARD_VERSION,
  cloneSectionSubtree,
  buildSectionClipboardPayload,
  parseSectionClipboardPayload,
  instantiateSectionFromPayload,
  insertSectionAfterInPuckData,
  appendSectionToPuckData,
  type ClonedSection,
  type SectionClipboardPayload,
} from './copy-section.js';
export { renderPuckToHtml } from './render.js';
export {
  type Breakpoint,
  type ResponsiveOverrides,
  generateResponsiveCss,
  resolveEffectiveSettings,
  getResponsiveValue,
  applyResponsivePatch,
  clearResponsiveKeys,
  hasResponsiveOverride,
  settingsToCssDeclarations,
  isSafeCssValue,
} from './responsive.js';
export {
  ResponsiveBreakpointProvider,
  useResponsiveBreakpoint,
  ResponsiveBreakpointBar,
} from './components/bricks-controls/responsive-context.js';

// Theme engine & presets
export {
  type HeadingLevel,
  type ThemeHeadingStyle,
  type ThemeBreakpointTokens,
  type ThemeColorTokens,
  type ThemeTypographyTokens,
  type ThemeShapeTokens,
  type HeaderStripSettings,
  type HeaderSettings,
  type FooterSettings,
  type PageThemeSettings,
  type ThemePreset,
  THEME_FONT_STACKS,
  THEME_SHADOWS,
  THEME_PRESETS,
  extractPageTheme,
  generateThemeCss,
  computeContrastRatio,
  wcagRating,
} from './theme.js';

// Types
export { type PuckData, type PuckFieldConfig, type CreatePuckConfigOptions } from './types.js';

// Islands (Astro hydration convention)
export {
  defineIsland,
  ISLAND_ATTRIBUTE,
  type BsIsland,
  type IslandComponent,
} from './island.js';
