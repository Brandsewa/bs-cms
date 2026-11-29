export { Section, type SectionProps } from './section.js';
export { Container, type ContainerProps } from './container.js';
export { Block, type BlockProps } from './block.js';
export { Text, type TextProps, type TextSettings } from './text.js';
export {
  Heading,
  type HeadingProps,
  type HeadingSettings,
  defaultHeadingSettings,
} from './heading.js';
export {
  RichText,
  type RichTextProps,
  defaultRichTextSettings,
} from './rich-text.js';
export {
  ImageBlock,
  type ImageBlockProps,
  defaultImageField,
} from './image-block.js';
export { Button, type ButtonProps } from './button.js';
export { Video, type VideoProps, extractYouTubeId, extractVimeoId } from './video.js';
export { Divider, type DividerProps } from './divider.js';
export { Spacer, type SpacerProps } from './spacer.js';
export { Accordion, type AccordionProps, type AccordionItem } from './accordion.js';
export { Tabs, type TabsProps, type TabItem } from './tabs.js';
export { NavMenu, type NavMenuProps, type NavMenuItem } from './nav-menu.js';
export { ContactForm, type ContactFormProps } from './contact-form.js';
export { CollectionLoop, type CollectionLoopProps } from './collection-loop.js';
export { CustomHtml, type CustomHtmlProps } from './custom-html.js';
export {
  DynamicField,
  type DynamicFieldProps,
  type DynamicFieldSource,
} from './dynamic-field.js';
export {
  Icon,
  type IconProps,
  type IconSettings,
  defaultIconSettings,
  computeIconWrapperStyles,
  computeIconBadgeStyles,
  parseIconSize,
} from './icon.js';
export {
  LucideIcon,
  type LucideIconProps,
  toPascalCase,
  toKebabCase,
  getAllIconNames,
} from './lucide-icon.js';
export {
  IconPicker,
  type IconPickerProps,
} from './bricks-controls/icon-picker.js';
export {
  IconPickerModal,
  type IconPickerModalProps,
} from './bricks-controls/icon-picker-modal.js';
export {
  BrxSelect,
  type BrxSelectOption,
  type BrxSelectProps,
} from './bricks-controls/brx-select.js';
export {
  type LayoutSettings,
  type LayoutHtmlTag,
  type SpacingValue,
  defaultSectionSettings,
  defaultContainerSettings,
  defaultBlockSettings,
  computeLayoutStyles,
} from './layout-common.js';

/**
 * Every page-builder component type name, keyed exactly as serialized into
 * Puck data. This list IS the data contract: content rows referencing other
 * type names are dropped by `sanitizePuckData`.
 */
export const componentTypes = [
  'Section',
  'Container',
  'Block',
  'Heading',
  'Text',
  'RichText',
  'Button',
  'Icon',
  'ImageBlock',
  'Video',
  'Divider',
  'Spacer',
  'Accordion',
  'Tabs',
  'NavMenu',
  'ContactForm',
  'CollectionLoop',
  'CustomHtml',
  'DynamicField',
] as const;

export type ComponentType = (typeof componentTypes)[number];
